import { declaredSkillVersion } from '../domain/anvil.js';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { codexSkillsPath, SkillError } from '../domain/skill.js';
import type { LocalSkill } from '../domain/skill.js';
import { parseAnvil } from '../schemas/anvil-schema.js';
import { pathKey } from '../schemas/skill-path.js';
import { readAnvilContent } from '../infrastructure/filesystem/anvil-repository.js';
import {
  assertSkillParents,
  entryStat,
  localSkillStatus,
  projectRoot,
  skillDirectory,
} from '../infrastructure/filesystem/skill-filesystem.js';

export async function listSkills(directory: string): Promise<LocalSkill[]> {
  const root = await projectRoot(directory);
  const original = await readAnvilContent(root);
  const manifest = parseAnvil(original);
  if (await entryStat(join(root, '.anvil-operation')))
    throw new SkillError(
      'concurrent',
      'A project operation or recovery residue exists. Inspect .anvil-operation before listing.',
    );
  const base = join(root, ...codexSkillsPath);
  try {
    await assertSkillParents(root);
  } catch (cause) {
    if (!(cause instanceof SkillError)) throw cause;
    if (!Object.keys(manifest.skills).length)
      return [{ id: '(skills directory)', path: base, status: 'Invalid' }];
    return Object.entries(manifest.skills)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([id, version]) => ({
        id,
        version,
        path: join(base, id),
        status: 'Invalid',
      }));
  }
  const names = (await entryStat(base)) ? await fs.readdir(base) : [];
  const ids = [...new Set([...Object.keys(manifest.skills), ...names])].sort();
  const results: LocalSkill[] = [];
  for (const id of ids) {
    const version = declaredSkillVersion(manifest, id);
    let status: LocalSkill['status'];
    try {
      const path = skillDirectory(root, id);
      status = names.some(
        (name) => name !== id && pathKey(name) === pathKey(id),
      )
        ? 'Invalid'
        : await localSkillStatus(path);
      if (version === undefined && status === 'Present') status = 'Unmanaged';
      else if (version === undefined && status === 'Missing')
        status = 'Invalid';
    } catch (cause) {
      if (!(cause instanceof SkillError)) throw cause;
      status = 'Invalid';
    }
    results.push({
      id,
      ...(version === undefined ? {} : { version }),
      path: join(base, id),
      status,
    });
  }
  if (
    (await entryStat(join(root, '.anvil-operation'))) ||
    (await readAnvilContent(root)) !== original
  )
    throw new SkillError(
      'concurrent',
      'Project changed while listing skills. Retry after the active operation finishes.',
    );
  return results;
}
