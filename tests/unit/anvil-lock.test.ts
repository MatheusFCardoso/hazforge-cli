import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSkill } from '../../src/application/add-skill.js';
import { removeSkill } from '../../src/application/remove-skill.js';
import { installSkills } from '../../src/application/install-skills.js';
import { updateSkills } from '../../src/application/update-skills.js';
import { listSkills } from '../../src/application/list-skills.js';
import {
  defaultAnvilProject,
  initializeAnvil,
} from '../../src/application/initialize-anvil.js';
import { createAnvil } from '../../src/domain/anvil.js';
import type { AnvilLock } from '../../src/domain/lockfile.js';
import { computeSkillIntegrity } from '../../src/infrastructure/skills/skill-integrity.js';
import { fixture, fixtureSource } from '../fixtures/skill-fixture.js';

let directory: string;
let source: ReturnType<typeof fixtureSource>;
const skillPath = (id = 'rune-one') => join(directory, '.agents', 'skills', id);
const lockPath = () => join(directory, 'anvil.lock');
const manifestPath = () => join(directory, 'anvil.json');
const readLockFile = async () =>
  JSON.parse(await fs.readFile(lockPath(), 'utf8')) as AnvilLock;
const readManifest = async () =>
  JSON.parse(await fs.readFile(manifestPath(), 'utf8')) as ReturnType<
    typeof createAnvil
  >;
async function declare(skills: Record<string, string>, agents = ['codex']) {
  await fs.writeFile(
    manifestPath(),
    JSON.stringify(
      {
        ...createAnvil({ name: 'forge', version: '1.0.0', description: '' }),
        schemaVersion: 1,
        agents,
        skills,
      },
      null,
      2,
    ) + '\n',
  );
}
async function writeLockFile(lock: AnvilLock) {
  await fs.writeFile(lockPath(), JSON.stringify(lock, null, 2) + '\n');
}
/** Digest of a published fixture release, computed from its source bytes. */
function releaseIntegrity(commit: string, path: string): string {
  const prefix = `${commit}/${path}/`;
  return computeSkillIntegrity(
    new Map(
      Object.entries(fixture.files)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => [
          key.slice(prefix.length),
          Buffer.from(value, 'base64'),
        ]),
    ),
  );
}
const entries = {
  oneOld: () => ({
    version: '0.1.0',
    commit: 'a'.repeat(40),
    path: 'historical-rune',
    integrity: releaseIntegrity('a'.repeat(40), 'historical-rune'),
  }),
  oneNew: () => ({
    version: '0.2.0',
    commit: 'b'.repeat(40),
    path: 'rune-one',
    integrity: releaseIntegrity('b'.repeat(40), 'rune-one'),
  }),
  twoOld: () => ({
    version: '0.1.0',
    commit: 'c'.repeat(40),
    path: 'rune-two',
    integrity: releaseIntegrity('c'.repeat(40), 'rune-two'),
  }),
};
async function snapshot() {
  const stat = async (path: string) => {
    const value = await fs.stat(path);
    return { mtimeMs: value.mtimeMs, ino: value.ino };
  };
  return {
    manifest: await fs.readFile(manifestPath()),
    lock: await fs.readFile(lockPath()),
    manifestStat: await stat(manifestPath()),
    lockStat: await stat(lockPath()),
  };
}
async function clean() {
  expect(await fs.readdir(directory)).not.toContain('.anvil-operation');
}

beforeEach(async () => {
  directory = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), 'hazforge lock ')),
  );
  source = fixtureSource();
  await declare({});
});
afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(directory, { recursive: true, force: true });
});

describe('initialization', () => {
  it('creates both metadata files and never overwrites an existing lockfile', async () => {
    await fs.unlink(manifestPath());
    await initializeAnvil(directory, defaultAnvilProject(directory));
    expect(await readLockFile()).toEqual({ lockfileVersion: 1, skills: {} });
    await fs.unlink(manifestPath());
    await fs.writeFile(lockPath(), 'original');
    await expect(
      initializeAnvil(directory, defaultAnvilProject(directory)),
    ).rejects.toThrow('anvil.lock file already exists');
    expect(await fs.readFile(lockPath(), 'utf8')).toBe('original');
    expect(await fs.readdir(directory)).toEqual(['anvil.lock']);
  });
  it('withdraws its lockfile when the manifest cannot be created', async () => {
    await fs.unlink(manifestPath());
    const link = fs.link.bind(fs);
    vi.spyOn(fs, 'link').mockImplementation(async (from, to) => {
      if (String(to).endsWith('anvil.json'))
        throw Object.assign(new Error('denied'), { code: 'EACCES' });
      return link(from, to);
    });
    await expect(
      initializeAnvil(directory, defaultAnvilProject(directory)),
    ).rejects.toThrow('Unable to create anvil.json');
    expect(await fs.readdir(directory)).toEqual([]);
  });
});

describe('lockfile synchronization of skill operations', () => {
  it('records the immutable source and digest on add, replaces it on update and removes it offline', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    expect(await readLockFile()).toEqual({
      lockfileVersion: 1,
      skills: { 'rune-one': entries.oneOld() },
    });
    await updateSkills(directory, source);
    expect((await readLockFile()).skills).toEqual({
      'rune-one': entries.oneNew(),
    });
    source.getRegistry.mockClear().mockRejectedValue(new Error('Offline'));
    source.getTree.mockClear();
    await removeSkill(directory, 'rune-one', source);
    expect(source.getRegistry).not.toHaveBeenCalled();
    expect(source.getTree).not.toHaveBeenCalled();
    expect(await readLockFile()).toEqual({ lockfileVersion: 1, skills: {} });
    await expect(fs.lstat(skillPath())).rejects.toMatchObject({
      code: 'ENOENT',
    });
    await clean();
  });
  it('writes deterministic lockfile bytes', async () => {
    await addSkill(directory, 'rune-two@0.1.0', source);
    await addSkill(directory, 'rune-one@0.1.0', source);
    const text = await fs.readFile(lockPath(), 'utf8');
    expect(text.indexOf('"rune-one"')).toBeLessThan(text.indexOf('"rune-two"'));
    expect(text.endsWith('}\n')).toBe(true);
    expect(text).not.toMatch(/\r|time|\/Users|\\\\/);
  });
  it('restores a declared pinned version on add without the registry', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await fs.rm(skillPath(), { recursive: true });
    source.getRegistry.mockClear().mockRejectedValue(new Error('Offline'));
    expect(await addSkill(directory, 'rune-one', source)).toMatchObject([
      { status: 'installed', version: '0.1.0' },
    ]);
    expect(source.getRegistry).not.toHaveBeenCalled();
  });
  it('keeps the previous lock entry when an update fails', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    const before = await fs.readFile(lockPath());
    source.download.mockRejectedValueOnce(new Error('Network failure'));
    expect((await updateSkills(directory, source))[0]!.status).toBe('failed');
    expect(await fs.readFile(lockPath())).toEqual(before);
  });
  it('rejects malformed and unsupported lockfiles before any change', async () => {
    for (const content of ['{', '{"lockfileVersion":2,"skills":{}}']) {
      await fs.writeFile(lockPath(), content);
      await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
        /anvil\.lock/,
      );
      await expect(installSkills(directory, source)).rejects.toThrow(
        /anvil\.lock/,
      );
      expect(await fs.readFile(lockPath(), 'utf8')).toBe(content);
      await clean();
    }
    expect(source.getRegistry).not.toHaveBeenCalled();
  });
  it('keeps list read-only and offline when a lockfile exists', async () => {
    await addSkill(directory, 'rune-one', source);
    const before = await snapshot();
    source.getRegistry.mockClear();
    expect((await listSkills(directory))[0]!.status).toBe('Present');
    expect(source.getRegistry).not.toHaveBeenCalled();
    expect(await snapshot()).toEqual(before);
  });
});

describe('standard installation', () => {
  it('restores synchronized entries from pinned sources without resolving versions', async () => {
    await declare({ 'rune-one': '0.1.0', 'rune-two': '0.1.0' });
    await writeLockFile({
      lockfileVersion: 1,
      skills: { 'rune-one': entries.oneOld(), 'rune-two': entries.twoOld() },
    });
    // The registry would now map 0.1.0 elsewhere; pinned sources win.
    source.getRegistry.mockRejectedValue(new Error('Registry unavailable'));
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['installed', 'installed']);
    expect(source.getRegistry).not.toHaveBeenCalled();
    expect(source.getTree).toHaveBeenCalledWith(
      { commit: 'a'.repeat(40), path: 'historical-rune' },
      undefined,
    );
    expect(await fs.readFile(join(skillPath(), 'SKILL.md'), 'utf8')).toContain(
      '0.1.0',
    );
    source.getTree.mockClear();
    source.download.mockClear();
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['present', 'present']);
    expect(source.getTree).not.toHaveBeenCalled();
    expect(source.download).not.toHaveBeenCalled();
    await clean();
  });
  it('migrates a legacy project, verifying present skills against their release before recording digests', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await fs.unlink(lockPath());
    await declare({ 'rune-one': '0.1.0', 'rune-two': '0.1.0' });
    source.download.mockClear();
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['present', 'installed']);
    expect(source.download).toHaveBeenCalledTimes(1);
    expect(await readLockFile()).toEqual({
      lockfileVersion: 1,
      skills: { 'rune-one': entries.oneOld(), 'rune-two': entries.twoOld() },
    });
    await clean();
  });
  it('never derives a digest from modified legacy content', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await fs.unlink(lockPath());
    await fs.writeFile(join(skillPath(), 'SKILL.md'), 'local edit');
    expect((await installSkills(directory, source))[0]!.status).toBe('failed');
    await expect(fs.lstat(lockPath())).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect(await fs.readFile(join(skillPath(), 'SKILL.md'), 'utf8')).toBe(
      'local edit',
    );
  });
  it('does not publish an incomplete legacy lockfile after a partial failure', async () => {
    await fs.rm(lockPath(), { force: true });
    await declare({ 'rune-one': '0.1.0', 'rune-two': '99.0.0' });
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['installed', 'failed']);
    await expect(fs.lstat(lockPath())).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect(await fs.readFile(join(skillPath(), 'SKILL.md'), 'utf8')).toContain(
      '0.1.0',
    );
  });
  it('reconciles a stale lockfile: keeps matches, resolves changes and removes obsolete entries', async () => {
    await declare({ 'rune-one': '0.2.0', 'rune-two': '0.1.0' });
    const obsolete = { ...entries.oneOld(), path: 'obsolete-skill' };
    await writeLockFile({
      lockfileVersion: 1,
      skills: {
        'rune-one': entries.oneOld(),
        'rune-two': entries.twoOld(),
        obsolete,
      },
    });
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['installed', 'installed']);
    expect((await readLockFile()).skills).toEqual({
      'rune-one': entries.oneNew(),
      'rune-two': entries.twoOld(),
    });
    expect(source.getRegistry).toHaveBeenCalledTimes(1);
    await clean();
  });
  it('retains obsolete entries when reconciliation is incomplete', async () => {
    await declare({ 'rune-one': '0.1.0', ghost: '0.1.0' });
    await writeLockFile({
      lockfileVersion: 1,
      skills: { obsolete: { ...entries.oneOld(), path: 'obsolete-skill' } },
    });
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['failed', 'installed']);
    expect(Object.keys((await readLockFile()).skills).sort()).toEqual([
      'obsolete',
      'rune-one',
    ]);
  });
  it('records an entry for a verified present skill missing from an existing lockfile', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await writeLockFile({ lockfileVersion: 1, skills: {} });
    expect((await installSkills(directory, source))[0]!.status).toBe('present');
    expect((await readLockFile()).skills).toEqual({
      'rune-one': entries.oneOld(),
    });
  });
  it('rejects downloaded content that differs from the locked digest without replacing the entry', async () => {
    await declare({ 'rune-one': '0.1.0' });
    const tampered = {
      ...entries.oneOld(),
      integrity: entries.oneNew().integrity,
    };
    await writeLockFile({
      lockfileVersion: 1,
      skills: { 'rune-one': tampered },
    });
    const before = await fs.readFile(lockPath());
    const [result] = await installSkills(directory, source);
    expect(result).toMatchObject({ status: 'failed' });
    expect(result!.error).toMatchObject({ code: 'integrity' });
    expect(await fs.readFile(lockPath())).toEqual(before);
    await expect(fs.lstat(skillPath())).rejects.toMatchObject({
      code: 'ENOENT',
    });
    await clean();
  });
  it('fails on modified installed content without regenerating its digest', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    const before = await fs.readFile(lockPath());
    await fs.writeFile(join(skillPath(), 'references/guide.md'), 'edited');
    const [result] = await installSkills(directory, source);
    expect(result!.error?.message).toContain(
      'integrity recorded in anvil.lock',
    );
    expect(await fs.readFile(lockPath())).toEqual(before);
    expect(
      await fs.readFile(join(skillPath(), 'references/guide.md'), 'utf8'),
    ).toBe('edited');
  });
  it('preserves unmanaged directories', async () => {
    await fs.mkdir(skillPath('local'), { recursive: true });
    await fs.writeFile(join(skillPath('local'), 'SKILL.md'), 'mine');
    await installSkills(directory, source);
    expect(
      await fs.readFile(join(skillPath('local'), 'SKILL.md'), 'utf8'),
    ).toBe('mine');
  });
});

describe('frozen installation', () => {
  const frozen = (signal?: AbortSignal) =>
    installSkills(directory, source, signal, undefined, {
      frozenLockfile: true,
    });
  it('requires an existing lockfile and creates nothing', async () => {
    await expect(frozen()).rejects.toThrow('Frozen installation requires');
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it('rejects malformed and stale lockfiles before any mutation', async () => {
    await declare({ 'rune-one': '0.2.0', 'rune-two': '0.1.0' });
    await fs.writeFile(lockPath(), '{"lockfileVersion":1}');
    await expect(frozen()).rejects.toThrow('Invalid anvil.lock');
    await writeLockFile({
      lockfileVersion: 1,
      skills: {
        'rune-one': entries.oneOld(),
        obsolete: { ...entries.oneOld(), path: 'obsolete-skill' },
      },
    });
    const before = await snapshot();
    await expect(frozen()).rejects.toThrow(
      'not synchronized with anvil.json (missing: rune-two; version changed: rune-one; obsolete: obsolete)',
    );
    expect(await snapshot()).toEqual(before);
    expect((await fs.readdir(directory)).sort()).toEqual([
      'anvil.json',
      'anvil.lock',
    ]);
    expect(source.getRegistry).not.toHaveBeenCalled();
  });
  it('restores missing skills from verified pinned content without modifying either metadata file', async () => {
    // Without codex in agents, a standard install would add it.
    await declare({ 'rune-one': '0.1.0' }, []);
    await writeLockFile({
      lockfileVersion: 1,
      skills: { 'rune-one': entries.oneOld() },
    });
    const before = await snapshot();
    expect(await frozen()).toMatchObject([{ status: 'installed' }]);
    expect(await frozen()).toMatchObject([{ status: 'present' }]);
    expect(source.getRegistry).not.toHaveBeenCalled();
    expect(await snapshot()).toEqual(before);
    await clean();
  });
  it('fails on integrity mismatches and unavailable pinned sources', async () => {
    await declare({ 'rune-one': '0.1.0', 'rune-two': '0.1.0' });
    await writeLockFile({
      lockfileVersion: 1,
      skills: {
        'rune-one': {
          ...entries.oneOld(),
          integrity: entries.twoOld().integrity,
        },
        'rune-two': entries.twoOld(),
      },
    });
    source.download.mockImplementation(async (id, release, tree) => {
      if (id === 'rune-two') throw new Error('Pinned source unavailable');
      return new Map(
        tree.files.map((file) => [
          file.path,
          Buffer.from(
            fixture.files[`${release.commit}/${release.path}/${file.path}`]!,
            'base64',
          ),
        ]),
      );
    });
    const before = await snapshot();
    const results = await frozen();
    expect(results.map((result) => result.status)).toEqual([
      'failed',
      'failed',
    ]);
    expect(results[0]!.error).toMatchObject({ code: 'integrity' });
    expect(await snapshot()).toEqual(before);
    expect(await fs.readdir(directory)).not.toContain('.agents');
  });
  it('preserves locally modified skills', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await fs.writeFile(join(skillPath(), 'extra.txt'), 'mine');
    expect((await frozen())[0]!.status).toBe('failed');
    expect(await fs.readFile(join(skillPath(), 'extra.txt'), 'utf8')).toBe(
      'mine',
    );
  });
  it('rolls back restored skills on cancellation', async () => {
    await declare({ 'rune-one': '0.1.0', 'rune-two': '0.1.0' });
    await writeLockFile({
      lockfileVersion: 1,
      skills: { 'rune-one': entries.oneOld(), 'rune-two': entries.twoOld() },
    });
    const controller = new AbortController();
    const getTree = source.getTree.getMockImplementation()!;
    source.getTree.mockImplementation(async (release) => {
      if (release.commit === 'c'.repeat(40)) controller.abort();
      return getTree(release);
    });
    await expect(frozen(controller.signal)).rejects.toMatchObject({
      code: 'cancelled',
    });
    expect((await fs.readdir(directory)).sort()).toEqual([
      'anvil.json',
      'anvil.lock',
    ]);
  });
});

describe('lockfile persistence failures and concurrency', () => {
  it.each(['add', 'update', 'remove'] as const)(
    'restores metadata and skill directories when the %s lockfile write fails',
    async (operation) => {
      if (operation !== 'add')
        await addSkill(directory, 'rune-one@0.1.0', source);
      else await writeLockFile({ lockfileVersion: 1, skills: {} });
      const manifest = await fs.readFile(manifestPath());
      const lock = await fs.readFile(lockPath());
      const rename = fs.rename.bind(fs);
      vi.spyOn(fs, 'rename').mockImplementation(async (from, to) => {
        if (String(to) === lockPath())
          throw Object.assign(new Error('Lock write denied'), {
            code: 'EACCES',
          });
        return rename(from, to);
      });
      if (operation === 'add')
        await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
          'permissions',
        );
      if (operation === 'update')
        expect((await updateSkills(directory, source))[0]!.status).toBe(
          'failed',
        );
      if (operation === 'remove')
        await expect(
          removeSkill(directory, 'rune-one', source),
        ).rejects.toThrow('permissions');
      expect(await fs.readFile(manifestPath())).toEqual(manifest);
      expect(await fs.readFile(lockPath())).toEqual(lock);
      if (operation === 'add')
        await expect(fs.lstat(skillPath())).rejects.toMatchObject({
          code: 'ENOENT',
        });
      else
        expect(
          await fs.readFile(join(skillPath(), 'SKILL.md'), 'utf8'),
        ).toContain('0.1.0');
      await clean();
    },
  );
  it('removes a lockfile it created when the following manifest write fails', async () => {
    await fs.rm(lockPath(), { force: true });
    const rename = fs.rename.bind(fs);
    vi.spyOn(fs, 'rename').mockImplementation(async (from, to) => {
      if (String(to) === manifestPath())
        throw Object.assign(new Error('Manifest write denied'), {
          code: 'EACCES',
        });
      return rename(from, to);
    });
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'permissions',
    );
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it('rolls back the whole legacy migration when the final lockfile cannot be created', async () => {
    await declare({ 'rune-one': '0.1.0' });
    const link = fs.link.bind(fs);
    vi.spyOn(fs, 'link').mockImplementation(async (from, to) => {
      if (String(to) === lockPath())
        throw Object.assign(new Error('No space'), { code: 'ENOSPC' });
      return link(from, to);
    });
    await expect(installSkills(directory, source)).rejects.toThrow(
      'disk space',
    );
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it('refuses a lockfile edited by another process and preserves its bytes', async () => {
    await writeLockFile({ lockfileVersion: 1, skills: {} });
    const download = source.download.getMockImplementation()!;
    const external = JSON.stringify({ lockfileVersion: 1, skills: {} });
    source.download.mockImplementation(async (...args) => {
      await fs.writeFile(lockPath(), external);
      return download(...args);
    });
    await expect(addSkill(directory, 'rune-one', source)).rejects.toMatchObject(
      {
        code: 'concurrent',
      },
    );
    expect(await fs.readFile(lockPath(), 'utf8')).toBe(external);
    expect((await readManifest()).skills).toEqual({});
    await expect(fs.lstat(skillPath())).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
  it('stops rollback instead of overwriting an externally changed lockfile', async () => {
    await writeLockFile({ lockfileVersion: 1, skills: {} });
    const external = JSON.stringify({ lockfileVersion: 1, skills: {} });
    const rename = fs.rename.bind(fs);
    vi.spyOn(fs, 'rename').mockImplementation(async (from, to) => {
      if (String(to) === manifestPath()) {
        await fs.writeFile(lockPath(), external);
        throw new Error('Manifest failure');
      }
      return rename(from, to);
    });
    await expect(addSkill(directory, 'rune-one', source)).rejects.toMatchObject(
      {
        code: 'rollback',
      },
    );
    expect(await fs.readFile(lockPath(), 'utf8')).toBe(external);
    const recovery = join(directory, '.anvil-operation');
    expect(await fs.readdir(recovery)).toContain('original-anvil.lock');
  });
  it('blocks concurrent operations through the existing project mutex', async () => {
    await writeLockFile({ lockfileVersion: 1, skills: {} });
    await fs.mkdir(join(directory, '.anvil-operation'));
    await expect(
      installSkills(directory, source, undefined, undefined, {
        frozenLockfile: true,
      }),
    ).rejects.toThrow('mutex');
    await fs.rmdir(join(directory, '.anvil-operation'));
  });
});
