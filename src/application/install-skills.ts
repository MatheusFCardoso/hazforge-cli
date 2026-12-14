import { SkillError } from '../domain/skill.js';
import type { SkillContentSource, SkillResult } from '../domain/skill.js';
import {
  entryStat,
  localSkillStatus,
  verifyLocalSkill,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import {
  installedManifest,
  processSkillBatch,
  targetDirectory,
  withSkillTransaction,
} from './skill-operation.js';

export async function installSkills(
  directory: string,
  source: SkillContentSource,
  signal?: AbortSignal,
): Promise<SkillResult[]> {
  return withSkillTransaction(directory, signal, async (transaction) => {
    const ids = Object.keys(transaction.manifest.skills);
    if (!ids.length) return [];
    const registry = await source.getRegistry(signal);
    return processSkillBatch(ids, signal, async (id) => {
      const version = transaction.manifest.skills[id]!;
      const path = await targetDirectory(transaction, id);
      const { release } = resolveSkillRelease(registry, id, version);
      const tree = await source.getTree(release, signal);
      if (await entryStat(path)) {
        if ((await localSkillStatus(path)) !== 'Present')
          throw new SkillError(
            'modified',
            `Existing skill "${id}" is incomplete or unsafe. Existing content was preserved.`,
          );
        await verifyLocalSkill(path, tree);
        return { id, version, status: 'present' };
      }
      const content = await source.download(id, release, tree, signal);
      await transaction.apply(
        id,
        installedManifest(transaction.manifest, id, version),
        undefined,
        tree,
        content,
      );
      return { id, version, status: 'installed' };
    });
  });
}
