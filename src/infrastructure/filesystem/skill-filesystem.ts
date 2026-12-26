import { constants, promises as fs } from 'node:fs';
import type { Stats } from 'node:fs';
import { join, resolve } from 'node:path';
import type { AgentId } from '../../domain/agent.js';
import { SkillError, skillLimits } from '../../domain/skill.js';
import { agentAdapter } from '../agents/agent-registry.js';
import type { LocalSkillStatus, SkillTree } from '../../domain/skill.js';
import {
  assertUniquePaths,
  pathKey,
  validateSkillPath,
} from '../../schemas/skill-path.js';
import {
  assertSkillFile,
  computeSkillIntegrity,
  gitBlobHash,
} from '../skills/skill-integrity.js';

export function hasCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}

export function sameIdentity(a: Stats, b: Stats): boolean {
  return a.dev === b.dev && a.ino === b.ino && a.birthtimeMs === b.birthtimeMs;
}

export async function entryStat(path: string): Promise<Stats | undefined> {
  try {
    return await fs.lstat(path);
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return undefined;
    throw error;
  }
}

export async function projectRoot(directory: string): Promise<string> {
  const root = await fs.realpath(resolve(directory));
  if (!(await fs.lstat(root)).isDirectory())
    throw new SkillError('unsafe', 'The project root must be a directory.');
  return root;
}

export async function assertSkillParents(
  root: string,
  agent: AgentId = 'codex',
): Promise<void> {
  let path = root;
  for (const part of agentAdapter(agent).skillsPath) {
    path = join(path, part);
    const stat = await entryStat(path);
    if (!stat) return;
    if (!stat.isDirectory() || stat.isSymbolicLink())
      throw new SkillError(
        'unsafe',
        `Unsafe skills directory: ${path}. Symbolic links are not allowed.`,
      );
    if (stat.dev !== (await fs.lstat(root)).dev)
      throw new SkillError(
        'unsafe',
        'Skill storage and the project must use the same filesystem.',
      );
  }
}

export function skillDirectory(
  root: string,
  id: string,
  agent: AgentId = 'codex',
): string {
  return agentAdapter(agent).skillDirectory(root, id);
}

export async function assertNoCaseConflict(
  root: string,
  id: string,
  agent: AgentId = 'codex',
): Promise<void> {
  const parent = agentAdapter(agent).skillsRoot(root);
  const stat = await entryStat(parent);
  if (!stat) return;
  const names = await fs.readdir(parent);
  if (names.some((name) => pathKey(name) === pathKey(id) && name !== id))
    throw new SkillError(
      'conflict',
      `A local directory collides with skill "${id}". Preserve it and resolve the naming conflict first.`,
    );
}

export async function readRegularFile(
  path: string,
  limit: number = skillLimits.fileBytes,
): Promise<Buffer> {
  const before = await fs.lstat(path);
  if (
    !before.isFile() ||
    before.isSymbolicLink() ||
    before.nlink !== 1 ||
    before.size > limit
  )
    throw new SkillError(
      'unsafe',
      `Unsafe, linked or oversized file: ${path}.`,
    );
  const handle = await fs.open(
    path,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0),
  );
  try {
    const opened = await handle.stat();
    if (
      !sameIdentity(before, opened) ||
      !opened.isFile() ||
      opened.nlink !== 1 ||
      opened.size > limit
    )
      throw new SkillError(
        'concurrent',
        `File changed during inspection: ${path}.`,
      );
    // Bound reads even if another process grows the opened file.
    const chunks: Buffer[] = [];
    let size = 0;
    while (true) {
      const chunk = Buffer.alloc(Math.min(64 * 1024, limit + 1 - size));
      const { bytesRead } = await handle.read(chunk);
      if (!bytesRead) break;
      size += bytesRead;
      if (size > limit)
        throw new SkillError(
          'unsafe',
          `File exceeds the allowed size: ${path}.`,
        );
      chunks.push(chunk.subarray(0, bytesRead));
    }
    const after = await handle.stat();
    const current = await fs.lstat(path);
    if (
      !sameIdentity(before, current) ||
      before.size !== after.size ||
      before.mtimeMs !== after.mtimeMs ||
      before.ctimeMs !== after.ctimeMs
    )
      throw new SkillError(
        'concurrent',
        `File changed during inspection: ${path}.`,
      );
    return Buffer.concat(chunks);
  } finally {
    await handle.close();
  }
}

export async function inspectLocalTree(
  directory: string,
  hashes = true,
  contents?: Map<string, Uint8Array>,
): Promise<SkillTree> {
  const root = await fs.lstat(directory);
  if (!root.isDirectory() || root.isSymbolicLink())
    throw new SkillError('unsafe', `Unsafe skill directory: ${directory}.`);
  const tree: SkillTree = { directories: [], files: [] };
  let total = 0;
  async function walk(relative: string): Promise<void> {
    const path = relative ? join(directory, relative) : directory;
    const before = await fs.lstat(path);
    if (!before.isDirectory() || before.isSymbolicLink())
      throw new SkillError('unsafe', `Unsafe skill directory: ${path}.`);
    for (const name of await fs.readdir(path)) {
      const child = relative ? `${relative}/${name}` : name;
      validateSkillPath(child);
      if (tree.files.length + tree.directories.length >= skillLimits.entries)
        throw new SkillError(
          'unsafe',
          'Local skill exceeds the entry count limit.',
        );
      const stat = await fs.lstat(join(directory, child));
      if (stat.isDirectory() && !stat.isSymbolicLink()) {
        tree.directories.push(child);
        await walk(child);
      } else if (
        stat.isFile() &&
        stat.nlink === 1 &&
        stat.size <= skillLimits.fileBytes
      ) {
        total += stat.size;
        if (
          total > skillLimits.totalBytes ||
          tree.files.length >= skillLimits.files
        )
          throw new SkillError(
            'unsafe',
            'Local skill exceeds the file count or size limit.',
          );
        const bytes = hashes
          ? await readRegularFile(join(directory, child))
          : undefined;
        if (bytes) contents?.set(child, bytes);
        tree.files.push({
          path: child,
          size: stat.size,
          sha: bytes ? gitBlobHash(bytes) : '',
          executable: (stat.mode & 0o111) !== 0,
        });
      } else
        throw new SkillError(
          'unsafe',
          `Unsafe or unsupported local entry: ${child}.`,
        );
    }
    const after = await fs.lstat(path);
    if (
      !sameIdentity(before, after) ||
      before.mtimeMs !== after.mtimeMs ||
      before.ctimeMs !== after.ctimeMs
    )
      throw new SkillError(
        'concurrent',
        `Directory changed during inspection: ${path}.`,
      );
  }
  await walk('');
  assertUniquePaths([
    ...tree.directories,
    ...tree.files.map((file) => file.path),
  ]);
  return tree;
}

export function assertMatchingTree(
  actual: SkillTree,
  expected: SkillTree,
): void {
  const directories = [...actual.directories].sort();
  if (
    JSON.stringify(directories) !==
      JSON.stringify([...expected.directories].sort()) ||
    actual.files.length !== expected.files.length
  )
    throw new SkillError(
      'modified',
      'Local skill contains additional or missing files/directories. Preserve your changes before retrying.',
    );
  for (const file of expected.files) {
    const local = actual.files.find((entry) => entry.path === file.path);
    if (
      !local ||
      local.size !== file.size ||
      local.sha !== file.sha ||
      (process.platform !== 'win32' && local.executable !== file.executable)
    )
      throw new SkillError(
        'modified',
        `Local skill differs from its declared release: ${file.path}. Preserve your changes before retrying.`,
      );
  }
}

export async function verifyLocalSkill(
  directory: string,
  expected: SkillTree,
): Promise<void> {
  assertMatchingTree(await inspectLocalTree(directory), expected);
}

const lockedModification =
  'Local skill differs from the integrity recorded in anvil.lock. Preserve your changes before retrying.';

/**
 * Git trees cannot contain empty directories, so a directory without file
 * descendants is always a local addition.
 */
function assertNoEmptyDirectories(tree: SkillTree): void {
  for (const directory of tree.directories)
    if (!tree.files.some((file) => file.path.startsWith(`${directory}/`)))
      throw new SkillError(
        'modified',
        'Local skill contains additional or missing files/directories. Preserve your changes before retrying.',
      );
}

/**
 * Verifies managed content offline against its locked digest. Returns the
 * inspected tree so transactions can detect later changes and back it up.
 */
export async function verifyLockedSkill(
  directory: string,
  integrity: string,
): Promise<SkillTree> {
  const contents = new Map<string, Uint8Array>();
  const tree = await inspectLocalTree(directory, true, contents);
  assertNoEmptyDirectories(tree);
  if (computeSkillIntegrity(contents) !== integrity)
    throw new SkillError('modified', lockedModification);
  return tree;
}

/**
 * Verifies local content against a published release tree and only then
 * derives its digest: a trusted digest never comes from local files alone.
 */
export async function verifiedLocalIntegrity(
  directory: string,
  expected: SkillTree,
): Promise<string> {
  const contents = new Map<string, Uint8Array>();
  assertMatchingTree(
    await inspectLocalTree(directory, true, contents),
    expected,
  );
  return computeSkillIntegrity(contents);
}

export async function localSkillStatus(
  directory: string,
): Promise<LocalSkillStatus> {
  if (!(await entryStat(directory))) return 'Missing';
  try {
    const tree = await inspectLocalTree(directory, false);
    return tree.files.some((file) => file.path === 'SKILL.md')
      ? 'Present'
      : 'Missing';
  } catch (error) {
    if (error instanceof SkillError) return 'Invalid';
    throw error;
  }
}

export async function stageSkill(
  directory: string,
  tree: SkillTree,
  content: Map<string, Uint8Array>,
): Promise<void> {
  await fs.mkdir(directory, { mode: 0o700 });
  for (const path of tree.directories)
    await fs.mkdir(join(directory, path), { mode: 0o755 });
  for (const file of tree.files) {
    const bytes = content.get(file.path);
    if (!bytes)
      throw new SkillError(
        'content',
        `Downloaded file is missing: ${file.path}.`,
      );
    assertSkillFile(file, bytes);
    await fs.writeFile(join(directory, file.path), bytes, {
      flag: 'wx',
      mode: file.executable ? 0o755 : 0o644,
    });
    if (process.platform !== 'win32')
      await fs.chmod(
        join(directory, file.path),
        file.executable ? 0o755 : 0o644,
      );
  }
}
