import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import type { AgentId } from '../domain/agent.js';
import { declaredSkill, withSkill, withoutSkill } from '../domain/anvil.js';
import { pinnedSkill, withoutLockEntries } from '../domain/lockfile.js';
import { SkillError } from '../domain/skill.js';
import type {
  SkillContentSource,
  SkillResult,
  SkillTree,
} from '../domain/skill.js';
import { projectNameSchema } from '../schemas/anvil-schema.js';
import {
  entryStat,
  verifyLocalSkill,
  verifyLockedSkill,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import {
  resultAgent,
  targetDirectory,
  withSkillTransaction,
} from './skill-operation.js';

export interface RemoveOptions {
  /** Targets to remove; every declared target when omitted. */
  agents?: readonly AgentId[];
}

export async function removeSkill(
  directory: string,
  id: string,
  source: SkillContentSource,
  signal?: AbortSignal,
  progress?: ProgressObserver,
  { agents }: RemoveOptions = {},
): Promise<SkillResult[]> {
  projectNameSchema.parse(id);
  return withSkillTransaction(
    directory,
    signal,
    async (transaction) => {
      const declared = declaredSkill(transaction.manifest, id);
      if (!declared)
        throw new SkillError(
          'conflict',
          `Skill "${id}" is not declared in anvil.json. Unmanaged skills cannot be removed.`,
        );
      const selected = agents ? [...agents] : declared.agents;
      for (const agent of selected)
        if (!declared.agents.includes(agent))
          throw new SkillError(
            'conflict',
            `Skill "${id}" is not declared for ${agent}. Declared agents: ${declared.agents.join(', ')}.`,
          );
      const remaining = declared.agents.filter(
        (agent) => !selected.includes(agent),
      );
      const installed: { agent: AgentId; path: string }[] = [];
      for (const agent of selected) {
        const path = await targetDirectory(transaction, id, agent);
        if (await entryStat(path)) installed.push({ agent, path });
      }
      const pinned = pinnedSkill(transaction.lockfile, id, declared.version);
      const changes: { agent: AgentId; oldTree: SkillTree }[] = [];
      if (pinned)
        // The locked digest verifies managed content offline.
        for (const { agent, path } of installed) {
          reportProgress(progress, { stage: 'integrity', id });
          changes.push({
            agent,
            oldTree: await verifyLockedSkill(path, pinned.integrity),
          });
        }
      else if (installed.length) {
        reportProgress(progress, { stage: 'registry', id });
        const registry = await source.getRegistry(signal);
        reportProgress(progress, { stage: 'resolve', id });
        const { release } = resolveSkillRelease(registry, id, declared.version);
        reportProgress(progress, { stage: 'tree', id });
        const oldTree = await source.getTree(release, signal);
        for (const { agent, path } of installed) {
          reportProgress(progress, { stage: 'check-local', id });
          await verifyLocalSkill(path, oldTree);
          changes.push({ agent, oldTree });
        }
      }
      await transaction.apply(
        id,
        {
          manifest: remaining.length
            ? withSkill(transaction.manifest, id, declared.version, remaining)
            : withoutSkill(transaction.manifest, id),
          // Only the last target removes the shared resolution.
          ...(transaction.lockfile && !remaining.length
            ? { lockfile: withoutLockEntries(transaction.lockfile, [id]) }
            : {}),
        },
        changes,
      );
      return selected.map((agent) => ({
        id,
        version: declared.version,
        status: 'removed' as const,
        ...resultAgent(declared.agents, agent),
      }));
    },
    progress,
    (manifest) =>
      agents ? [...agents] : (declaredSkill(manifest, id)?.agents ?? []),
  );
}
