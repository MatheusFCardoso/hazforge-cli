import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import { isCodexOnly } from '../domain/agent.js';
import type { AgentId } from '../domain/agent.js';
import { declaredSkillVersion, withSkill } from '../domain/anvil.js';
import { lockEntry, pinnedSkill, withLockEntry } from '../domain/lockfile.js';
import { compareRegistryVersions } from '../domain/registry.js';
import { SkillError } from '../domain/skill.js';
import type {
  SkillContentSource,
  SkillResult,
  SkillTree,
} from '../domain/skill.js';
import { projectNameSchema } from '../schemas/anvil-schema.js';
import { registryVersionSchema } from '../schemas/registry-schema.js';
import {
  localSkillStatus,
  verifyLocalSkill,
  verifyLockedSkill,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { declaredAgentScope } from './install-skills.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import {
  downloadVerifiedSkill,
  processSkillBatch,
  resultAgent,
  targetDirectory,
  withSkillTransaction,
} from './skill-operation.js';

export async function updateSkills(
  directory: string,
  source: SkillContentSource,
  id?: string,
  signal?: AbortSignal,
  progress?: ProgressObserver,
): Promise<SkillResult[]> {
  if (id !== undefined) projectNameSchema.parse(id);
  return withSkillTransaction(
    directory,
    signal,
    async (transaction) => {
      if (id !== undefined && !declaredSkillVersion(transaction.manifest, id))
        throw new SkillError(
          'conflict',
          `Skill "${id}" is not declared in anvil.json.`,
        );
      const ids =
        id === undefined ? Object.keys(transaction.manifest.skills) : [id];
      if (!ids.length) return [];
      reportProgress(progress, { stage: 'registry' });
      const registry = await source.getRegistry(signal);
      return processSkillBatch(
        ids,
        signal,
        async (skill) => {
          const { version: current, agents } =
            transaction.manifest.skills[skill]!;
          const installed: { agent: AgentId; path: string }[] = [];
          for (const agent of agents) {
            const path = await targetDirectory(transaction, skill, agent);
            if ((await localSkillStatus(path)) !== 'Present')
              throw new SkillError(
                'conflict',
                `Skill "${skill}" is missing or invalid${isCodexOnly(agents) ? '' : ` for ${agent}`}. Run 'hazforge install' to restore missing installations; preserve existing files before resolving invalid content.`,
              );
            installed.push({ agent, path });
          }
          const target = resolveSkillRelease(registry, skill);
          if (!registryVersionSchema.safeParse(current).success)
            resolveSkillRelease(registry, skill, current);
          reportProgress(progress, {
            stage: 'resolve',
            id: skill,
            previousVersion: current,
            version: target.selectedVersion,
          });
          if (compareRegistryVersions(target.selectedVersion, current) <= 0)
            return agents.map((agent) => ({
              id: skill,
              version: current,
              status: 'up-to-date' as const,
              ...resultAgent(agents, agent),
            }));
          const pinned = pinnedSkill(transaction.lockfile, skill, current);
          const previousTrees: { agent: AgentId; oldTree: SkillTree }[] = [];
          if (pinned)
            for (const { agent, path } of installed) {
              reportProgress(progress, { stage: 'integrity', id: skill });
              previousTrees.push({
                agent,
                oldTree: await verifyLockedSkill(path, pinned.integrity),
              });
            }
          else {
            const previous = resolveSkillRelease(registry, skill, current);
            reportProgress(progress, { stage: 'tree', id: skill });
            const oldTree = await source.getTree(previous.release, signal);
            for (const { agent, path } of installed) {
              reportProgress(progress, { stage: 'check-local', id: skill });
              await verifyLocalSkill(path, oldTree);
              previousTrees.push({ agent, oldTree });
            }
          }
          const { tree, content, integrity } = await downloadVerifiedSkill(
            source,
            skill,
            target.release,
            signal,
            progress,
          );
          await transaction.apply(
            skill,
            {
              manifest: withSkill(
                transaction.manifest,
                skill,
                target.selectedVersion,
                agents,
              ),
              lockfile: withLockEntry(
                transaction.lockfile,
                skill,
                lockEntry(target.selectedVersion, target.release, integrity),
              ),
            },
            previousTrees.map((previous) => ({
              ...previous,
              newTree: tree,
              content,
              integrity,
            })),
          );
          return agents.map((agent) => ({
            id: skill,
            version: target.selectedVersion,
            previousVersion: current,
            status: 'updated' as const,
            ...resultAgent(agents, agent),
          }));
        },
        progress,
      );
    },
    progress,
    declaredAgentScope,
  );
}
