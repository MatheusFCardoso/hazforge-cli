import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import { declaredSkillVersion } from '../domain/anvil.js';
import { lockEntry, pinnedSkill, withLockEntry } from '../domain/lockfile.js';
import { compareRegistryVersions } from '../domain/registry.js';
import { SkillError } from '../domain/skill.js';
import type { SkillContentSource, SkillResult } from '../domain/skill.js';
import { projectNameSchema } from '../schemas/anvil-schema.js';
import { registryVersionSchema } from '../schemas/registry-schema.js';
import {
  localSkillStatus,
  verifyLocalSkill,
  verifyLockedSkill,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import {
  downloadVerifiedSkill,
  installedManifest,
  processSkillBatch,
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
          const current = transaction.manifest.skills[skill]!;
          const path = await targetDirectory(transaction, skill);
          if ((await localSkillStatus(path)) !== 'Present')
            throw new SkillError(
              'conflict',
              `Skill "${skill}" is missing or invalid. Run 'hazforge install' to restore missing installations; preserve existing files before resolving invalid content.`,
            );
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
            return { id: skill, version: current, status: 'up-to-date' };
          const pinned = pinnedSkill(transaction.lockfile, skill, current);
          let oldTree;
          if (pinned) {
            reportProgress(progress, { stage: 'integrity', id: skill });
            oldTree = await verifyLockedSkill(path, pinned.integrity);
          } else {
            const previous = resolveSkillRelease(registry, skill, current);
            reportProgress(progress, { stage: 'tree', id: skill });
            oldTree = await source.getTree(previous.release, signal);
            reportProgress(progress, { stage: 'check-local', id: skill });
            await verifyLocalSkill(path, oldTree);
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
              manifest: installedManifest(
                transaction.manifest,
                skill,
                target.selectedVersion,
              ),
              lockfile: withLockEntry(
                transaction.lockfile,
                skill,
                lockEntry(target.selectedVersion, target.release, integrity),
              ),
            },
            { oldTree, newTree: tree, content, integrity },
          );
          return {
            id: skill,
            version: target.selectedVersion,
            previousVersion: current,
            status: 'updated',
          };
        },
        progress,
      );
    },
    progress,
  );
}
