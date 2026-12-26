import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import { supportedAgents } from '../domain/agent.js';
import type { AgentId } from '../domain/agent.js';
import { declaredSkill, withSkill } from '../domain/anvil.js';
import {
  lockEntry,
  lockedRelease,
  pinnedSkill,
  withLockEntry,
} from '../domain/lockfile.js';
import type { RegistryVersion } from '../domain/registry.js';
import { SkillError } from '../domain/skill.js';
import type { SkillContentSource, SkillResult } from '../domain/skill.js';
import {
  entryStat,
  localSkillStatus,
  verifiedLocalIntegrity,
  verifyLockedSkill,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { parseSkillReference } from './get-skill-info.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import {
  downloadVerifiedSkill,
  nonInteractiveAgents,
  resultAgent,
  targetDirectory,
  withSkillTransaction,
} from './skill-operation.js';

export interface AddOptions {
  /** Targets to add; existing targets are always retained. */
  agents?: readonly AgentId[];
}

export async function addSkill(
  directory: string,
  reference: string,
  source: SkillContentSource,
  signal?: AbortSignal,
  progress?: ProgressObserver,
  { agents }: AddOptions = {},
): Promise<SkillResult[]> {
  const { id, version } = parseSkillReference(reference);
  return withSkillTransaction(
    directory,
    signal,
    async (transaction) => {
      const declared = declaredSkill(transaction.manifest, id);
      if (declared && version && version !== declared.version)
        throw new SkillError(
          'conflict',
          `Skill "${id}" is declared at ${declared.version}. Use 'hazforge update ${id}' to change versions.`,
        );
      const targets = supportedAgents([
        ...(declared?.agents ?? []),
        ...(agents ??
          (declared ? [] : nonInteractiveAgents(transaction.manifest, id))),
      ]);
      // Every destination is checked before anything is downloaded or written.
      const present: string[] = [];
      const missing: AgentId[] = [];
      for (const agent of targets) {
        const path = await targetDirectory(transaction, id, agent);
        if (!(await entryStat(path))) {
          missing.push(agent);
          continue;
        }
        if (!declared?.agents.includes(agent))
          throw new SkillError(
            'conflict',
            `Unmanaged skill conflict: ${path}. Existing content was preserved; automatic adoption is unsupported.`,
          );
        if ((await localSkillStatus(path)) !== 'Present')
          throw new SkillError(
            'modified',
            `Existing skill "${id}" is incomplete or unsafe. Preserve its contents and resolve the inconsistency before restoring.`,
          );
        present.push(path);
      }
      // A declared version already pinned in anvil.lock is restored from its
      // immutable source without resolving it through the registry.
      const pinned = declared
        ? pinnedSkill(transaction.lockfile, id, declared.version)
        : undefined;
      if (pinned)
        for (const path of present) {
          reportProgress(progress, { stage: 'integrity', id });
          await verifyLockedSkill(path, pinned.integrity);
        }
      const results = (selected: string): SkillResult[] =>
        targets.map((agent) => ({
          id,
          version: selected,
          status: missing.includes(agent) ? 'installed' : 'present',
          ...resultAgent(targets, agent),
        }));
      if (!missing.length) return results(declared!.version);

      let selectedVersion: string;
      let release: RegistryVersion;
      if (pinned) {
        selectedVersion = pinned.version;
        release = lockedRelease(pinned);
      } else {
        reportProgress(progress, { stage: 'registry', id });
        const registry = await source.getRegistry(signal);
        reportProgress(progress, { stage: 'resolve', id });
        ({ selectedVersion, release } = resolveSkillRelease(
          registry,
          id,
          declared?.version ?? version,
        ));
      }
      let expected = pinned?.integrity;
      if (!pinned && present.length) {
        // Without a lock entry, retained installations must match the release.
        reportProgress(progress, { stage: 'tree', id });
        const published = await source.getTree(release, signal);
        for (const path of present) {
          reportProgress(progress, { stage: 'check-local', id });
          expected = await verifiedLocalIntegrity(path, published);
        }
      }
      const { tree, content, integrity } = await downloadVerifiedSkill(
        source,
        id,
        release,
        signal,
        progress,
        expected,
      );
      await transaction.apply(
        id,
        {
          manifest: withSkill(
            transaction.manifest,
            id,
            selectedVersion,
            targets,
          ),
          ...(pinned
            ? {}
            : {
                lockfile: withLockEntry(
                  transaction.lockfile,
                  id,
                  lockEntry(selectedVersion, release, integrity),
                ),
              }),
        },
        missing.map((agent) => ({
          agent,
          newTree: tree,
          content,
          integrity,
        })),
      );
      return results(selectedVersion);
    },
    progress,
    (manifest) => {
      const configured = supportedAgents(manifest.agents);
      const scope = supportedAgents([
        ...(declaredSkill(manifest, id)?.agents ?? []),
        ...(agents ?? []),
      ]);
      if (scope.length) return scope;
      return configured.length === 1 ? configured : ['codex'];
    },
  );
}
