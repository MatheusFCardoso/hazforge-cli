import { z } from 'zod';
import { SkillError, skillLimits } from '../domain/skill.js';
import type { SkillTree } from '../domain/skill.js';
import { assertUniquePaths } from './skill-path.js';

const treeSchema = z.object({
  truncated: z.literal(false),
  tree: z
    .array(
      z.object({
        path: z.string(),
        mode: z.string(),
        type: z.string(),
        sha: z.string().regex(/^[a-f0-9]{40}$/),
        size: z.number().int().nonnegative().safe().optional(),
      }),
    )
    .max(100_000),
});

export function parseSkillTree(value: unknown, root: string): SkillTree {
  const parsed = treeSchema.safeParse(value);
  if (!parsed.success)
    throw new SkillError(
      'content',
      'Invalid or truncated Git tree. Contact the skill publisher.',
      { cause: parsed.error },
    );
  const roots = parsed.data.tree.filter((entry) => entry.path === root);
  if (
    roots.length !== 1 ||
    roots[0]!.type !== 'tree' ||
    roots[0]!.mode !== '040000'
  )
    throw new SkillError(
      'content',
      'The published skill directory is missing or unsafe.',
    );
  const tree: SkillTree = { directories: [], files: [] };
  for (const entry of parsed.data.tree) {
    if (!entry.path.startsWith(`${root}/`)) continue;
    const path = entry.path.slice(root.length + 1);
    if (entry.type === 'tree' && entry.mode === '040000')
      tree.directories.push(path);
    else if (
      entry.type === 'blob' &&
      ['100644', '100755'].includes(entry.mode) &&
      entry.size !== undefined
    ) {
      if (entry.size > skillLimits.fileBytes)
        throw new SkillError(
          'content',
          `Skill file exceeds the size limit: ${path}.`,
        );
      tree.files.push({
        path,
        size: entry.size,
        sha: entry.sha,
        executable: entry.mode === '100755',
      });
    } else
      throw new SkillError(
        'unsafe',
        `Unsupported entry in published skill: ${path}. Links and submodules are not allowed.`,
      );
  }
  const paths = [...tree.directories, ...tree.files.map((file) => file.path)];
  assertUniquePaths(paths);
  if (
    paths.length > skillLimits.entries ||
    tree.files.length > skillLimits.files ||
    tree.files.reduce((size, file) => size + file.size, 0) >
      skillLimits.totalBytes
  )
    throw new SkillError(
      'content',
      'Published skill exceeds the file count or total size limit.',
    );
  const directories = new Set(tree.directories);
  for (const path of paths) {
    const parts = path.split('/');
    for (let i = 1; i < parts.length; i++) {
      if (!directories.has(parts.slice(0, i).join('/')))
        throw new SkillError(
          'unsafe',
          `Missing or colliding parent directory: ${path}.`,
        );
    }
  }
  if (!tree.files.some((file) => file.path === 'SKILL.md'))
    throw new SkillError('content', 'Published skill is missing SKILL.md.');
  tree.files.sort((a, b) => (a.path < b.path ? -1 : 1));
  tree.directories.sort(
    (a, b) => a.split('/').length - b.split('/').length || (a < b ? -1 : 1),
  );
  return tree;
}
