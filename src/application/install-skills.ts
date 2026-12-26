import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import { supportedAgents } from '../domain/agent.js';
import type { AgentId } from '../domain/agent.js';
import { withSkill } from '../domain/anvil.js';
import type { AnvilManifest } from '../domain/anvil.js';
import {
  compareLock,
  lockEntry,
  lockedRelease,
  lockfileVersion,
  pinnedSkill,
  withLockEntry,
  withoutLockEntries,
} from '../domain/lockfile.js';
import type { AnvilLock, LockEntry } from '../domain/lockfile.js';
import type { Registry } from '../domain/registry.js';
import { SkillError } from '../domain/skill.js';
import type { SkillContentSource, SkillResult } from '../domain/skill.js';
import { parseAnvil } from '../schemas/anvil-schema.js';
import { readAnvilContent } from '../infrastructure/filesystem/anvil-repository.js';
import { readLock } from '../infrastructure/filesystem/lock-repository.js';
import {
  entryStat,
  localSkillStatus,
  projectRoot,
  verifiedLocalIntegrity,
  verifyLockedSkill,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import {
  downloadVerifiedSkill,
  processSkillBatch,
  resultAgent,
  targetDirectory,
  withSkillTransaction,
} from './skill-operation.js';

export interface InstallOptions {
  /** Install exactly from anvil.lock; never resolve or write metadata. */
  frozenLockfile?: boolean;
}

export function assertSynchronizedLock(
  manifest: AnvilManifest,
  lock: AnvilLock | undefined,
): void {
  if (!lock)
    throw new SkillError(
      'conflict',
      "Frozen installation requires anvil.lock. Run 'hazforge install' without --frozen-lockfile to generate it, then commit anvil.json and anvil.lock.",
    );
  const { synchronized, missing, changed, obsolete } = compareLock(
    manifest,
    lock,
  );
  if (synchronized) return;
  const details = (
    [
      ['missing', missing],
      ['version changed', changed],
      ['obsolete', obsolete],
    ] as const
  )
    .filter(([, ids]) => ids.length)
    .map(([label, ids]) => `${label}: ${ids.join(', ')}`)
    .join('; ');
  throw new SkillError(
    'conflict',
    `anvil.lock is not synchronized with anvil.json (${details}). Run 'hazforge install' without --frozen-lockfile to reconcile it, then commit both files.`,
  );
}

export function declaredAgentScope(manifest: AnvilManifest): AgentId[] {
  const declared = supportedAgents(
    Object.values(manifest.skills).flatMap((skill) => skill.agents),
  );
  return declared.length ? declared : ['codex'];
}

/** Validates frozen preconditions before any filesystem mutation. */
async function assertFrozenProject(directory: string): Promise<void> {
  const root = await projectRoot(directory);
  const manifest = parseAnvil(await readAnvilContent(root));
  assertSynchronizedLock(manifest, await readLock(root));
}

export async function installSkills(
  directory: string,
  source: SkillContentSource,
  signal?: AbortSignal,
  progress?: ProgressObserver,
  { frozenLockfile = false }: InstallOptions = {},
): Promise<SkillResult[]> {
  if (frozenLockfile) await assertFrozenProject(directory);
  return withSkillTransaction(
    directory,
    signal,
    async (transaction) => {
      // Recheck under the project mutex: the files may have changed since.
      if (frozenLockfile)
        assertSynchronizedLock(transaction.manifest, transaction.lockfile);
      const legacy = transaction.lockfile === undefined;
      const declared = transaction.manifest.skills;
      const ids = Object.keys(declared);
      const pinned = (id: string) =>
        pinnedSkill(transaction.lockfile, id, declared[id]!.version);
      let registry: Registry | undefined;
      if (!frozenLockfile && ids.some((id) => !pinned(id))) {
        reportProgress(progress, { stage: 'registry' });
        registry = await source.getRegistry(signal);
      }
      // A legacy lockfile is published only once every declaration resolved.
      const resolved = new Map<string, LockEntry>();
      const results = await processSkillBatch(
        ids,
        signal,
        async (id) => {
          const { version, agents } = transaction.manifest.skills[id]!;
          const entry = pinned(id);
          // Every destination is inspected before any of them is restored.
          const present: string[] = [];
          const missing: AgentId[] = [];
          for (const agent of agents) {
            const path = await targetDirectory(transaction, id, agent);
            if (!(await entryStat(path))) {
              missing.push(agent);
              continue;
            }
            if ((await localSkillStatus(path)) !== 'Present')
              throw new SkillError(
                'modified',
                `Existing skill "${id}" is incomplete or unsafe. Existing content was preserved.`,
              );
            present.push(path);
          }
          const release = entry
            ? lockedRelease(entry)
            : resolveSkillRelease(registry!, id, version).release;
          let expected = entry?.integrity;
          if (entry)
            for (const path of present) {
              reportProgress(progress, { stage: 'integrity', id });
              await verifyLockedSkill(path, entry.integrity);
            }
          else if (present.length) {
            reportProgress(progress, { stage: 'tree', id });
            const published = await source.getTree(release, signal);
            for (const path of present) {
              reportProgress(progress, { stage: 'check-local', id });
              expected = await verifiedLocalIntegrity(path, published);
            }
          }
          const restored = (): SkillResult[] =>
            agents.map((agent) => ({
              id,
              version,
              status: missing.includes(agent) ? 'installed' : 'present',
              ...resultAgent(agents, agent),
            }));
          if (!missing.length) {
            if (entry) return restored();
            const recorded = lockEntry(version, release, expected!);
            if (legacy) resolved.set(id, recorded);
            else
              await transaction.writeMetadata(
                {
                  manifest: transaction.manifest,
                  lockfile: withLockEntry(transaction.lockfile, id, recorded),
                },
                id,
              );
            return restored();
          }
          const { tree, content, integrity } = await downloadVerifiedSkill(
            source,
            id,
            release,
            signal,
            progress,
            expected,
          );
          const recorded = lockEntry(version, release, integrity);
          await transaction.apply(
            id,
            {
              manifest: frozenLockfile
                ? transaction.manifest
                : withSkill(transaction.manifest, id, version, agents),
              ...(legacy || entry
                ? {}
                : {
                    lockfile: withLockEntry(transaction.lockfile, id, recorded),
                  }),
            },
            missing.map((agent) => ({
              agent,
              newTree: tree,
              content,
              integrity,
            })),
          );
          if (legacy) resolved.set(id, recorded);
          return restored();
        },
        progress,
      );
      if (
        frozenLockfile ||
        results.some((result) => result.status === 'failed')
      )
        return results;
      if (legacy)
        await transaction.writeMetadata({
          manifest: transaction.manifest,
          lockfile: { lockfileVersion, skills: Object.fromEntries(resolved) },
        });
      else {
        const { obsolete } = compareLock(
          transaction.manifest,
          transaction.lockfile!,
        );
        if (obsolete.length)
          await transaction.writeMetadata({
            manifest: transaction.manifest,
            lockfile: withoutLockEntries(transaction.lockfile!, obsolete),
          });
      }
      return results;
    },
    progress,
    declaredAgentScope,
  );
}
