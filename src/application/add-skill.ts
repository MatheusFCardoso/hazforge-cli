import { declaredSkillVersion } from '../domain/anvil.js';
import { SkillError } from '../domain/skill.js';
import type { SkillContentSource, SkillResult } from '../domain/skill.js';
import {
  entryStat,
  localSkillStatus,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { parseSkillReference } from './get-skill-info.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import {
  installedManifest,
  targetDirectory,
  withSkillTransaction,
} from './skill-operation.js';

export async function addSkill(
  directory: string,
  reference: string,
  source: SkillContentSource,
  signal?: AbortSignal,
): Promise<SkillResult[]> {
  const { id, version } = parseSkillReference(reference);
  return withSkillTransaction(directory, signal, async (transaction) => {
    const declared = declaredSkillVersion(transaction.manifest, id);
    const path = await targetDirectory(transaction, id);
    if (declared && version && version !== declared)
      throw new SkillError(
        'conflict',
        `Skill "${id}" is declared at ${declared}. Use 'hazforge update ${id}' to change versions.`,
      );
    if (await entryStat(path)) {
      if (!declared)
        throw new SkillError(
          'conflict',
          `Unmanaged skill conflict: ${path}. Existing content was preserved; automatic adoption is unsupported.`,
        );
      if ((await localSkillStatus(path)) !== 'Present')
        throw new SkillError(
          'modified',
          `Existing skill "${id}" is incomplete or unsafe. Preserve its contents and resolve the inconsistency before restoring.`,
        );
      return [{ id, version: declared, status: 'present' }];
    }
    const { selectedVersion, release } = resolveSkillRelease(
      await source.getRegistry(signal),
      id,
      declared ?? version,
    );
    const tree = await source.getTree(release, signal);
    const content = await source.download(id, release, tree, signal);
    await transaction.apply(
      id,
      installedManifest(transaction.manifest, id, selectedVersion),
      undefined,
      tree,
      content,
    );
    return [{ id, version: selectedVersion, status: 'installed' }];
  });
}
