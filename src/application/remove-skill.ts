import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import { declaredSkillVersion } from '../domain/anvil.js';
import { pinnedSkill, withoutLockEntries } from '../domain/lockfile.js';
import { SkillError } from '../domain/skill.js';
import type { SkillContentSource, SkillResult } from '../domain/skill.js';
import { projectNameSchema } from '../schemas/anvil-schema.js';
import {
  entryStat,
  verifyLocalSkill,
  verifyLockedSkill,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import { targetDirectory, withSkillTransaction } from './skill-operation.js';

export async function removeSkill(
  directory: string,
  id: string,
  source: SkillContentSource,
  signal?: AbortSignal,
  progress?: ProgressObserver,
): Promise<SkillResult[]> {
  projectNameSchema.parse(id);
  return withSkillTransaction(
    directory,
    signal,
    async (transaction) => {
      const version = declaredSkillVersion(transaction.manifest, id);
      if (!version)
        throw new SkillError(
          'conflict',
          `Skill "${id}" is not declared in anvil.json. Unmanaged skills cannot be removed.`,
        );
      const path = await targetDirectory(transaction, id);
      let tree;
      const pinned = pinnedSkill(transaction.lockfile, id, version);
      if ((await entryStat(path)) && pinned) {
        // The locked digest verifies managed content offline.
        reportProgress(progress, { stage: 'integrity', id });
        tree = await verifyLockedSkill(path, pinned.integrity);
      } else if (await entryStat(path)) {
        reportProgress(progress, { stage: 'registry', id });
        const registry = await source.getRegistry(signal);
        reportProgress(progress, { stage: 'resolve', id });
        const { release } = resolveSkillRelease(registry, id, version);
        reportProgress(progress, { stage: 'tree', id });
        tree = await source.getTree(release, signal);
        reportProgress(progress, { stage: 'check-local', id });
        await verifyLocalSkill(path, tree);
      }
      const skills = { ...transaction.manifest.skills };
      delete skills[id];
      await transaction.apply(
        id,
        {
          manifest: { ...transaction.manifest, skills },
          ...(transaction.lockfile
            ? { lockfile: withoutLockEntries(transaction.lockfile, [id]) }
            : {}),
        },
        tree ? { oldTree: tree } : {},
      );
      return [{ id, version, status: 'removed' }];
    },
    progress,
  );
}
