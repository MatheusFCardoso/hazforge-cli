import { declaredSkillVersion } from '../domain/anvil.js';
import { SkillError } from '../domain/skill.js';
import type { SkillContentSource, SkillResult } from '../domain/skill.js';
import { projectNameSchema } from '../schemas/anvil-schema.js';
import {
  entryStat,
  verifyLocalSkill,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import { targetDirectory, withSkillTransaction } from './skill-operation.js';

export async function removeSkill(
  directory: string,
  id: string,
  source: SkillContentSource,
  signal?: AbortSignal,
): Promise<SkillResult[]> {
  projectNameSchema.parse(id);
  return withSkillTransaction(directory, signal, async (transaction) => {
    const version = declaredSkillVersion(transaction.manifest, id);
    if (!version)
      throw new SkillError(
        'conflict',
        `Skill "${id}" is not declared in anvil.json. Unmanaged skills cannot be removed.`,
      );
    const path = await targetDirectory(transaction, id);
    let tree;
    if (await entryStat(path)) {
      const { release } = resolveSkillRelease(
        await source.getRegistry(signal),
        id,
        version,
      );
      tree = await source.getTree(release, signal);
      await verifyLocalSkill(path, tree);
    }
    const skills = { ...transaction.manifest.skills };
    delete skills[id];
    await transaction.apply(id, { ...transaction.manifest, skills }, tree);
    return [{ id, version, status: 'removed' }];
  });
}
