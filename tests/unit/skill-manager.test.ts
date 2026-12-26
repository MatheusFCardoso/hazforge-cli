import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSkill } from '../../src/application/add-skill.js';
import { removeSkill } from '../../src/application/remove-skill.js';
import { installSkills } from '../../src/application/install-skills.js';
import { updateSkills } from '../../src/application/update-skills.js';
import { listSkills } from '../../src/application/list-skills.js';
import { fixtureSource } from '../fixtures/skill-fixture.js';
import { createAnvil } from '../../src/domain/anvil.js';
import { SkillError } from '../../src/domain/skill.js';
import { SkillTransaction } from '../../src/infrastructure/filesystem/skill-transaction.js';
import { readAnvilContent } from '../../src/infrastructure/filesystem/anvil-repository.js';

let directory: string;
let source: ReturnType<typeof fixtureSource>;
const path = (id = 'rune-one') => join(directory, '.agents', 'skills', id);
/** Declarations reduced to versions, for both manifest forms. */
async function manifest() {
  const data = JSON.parse(
    await fs.readFile(join(directory, 'anvil.json'), 'utf8'),
  ) as Omit<ReturnType<typeof createAnvil>, 'skills'> & {
    skills: Record<string, string | { version: string }>;
  };
  return {
    ...data,
    skills: Object.fromEntries(
      Object.entries(data.skills).map(([id, skill]) => [
        id,
        typeof skill === 'string' ? skill : skill.version,
      ]),
    ),
  };
}
async function declare(skills: Record<string, string>) {
  const data = { ...(await manifest()), schemaVersion: 1, skills };
  await fs.writeFile(
    join(directory, 'anvil.json'),
    JSON.stringify(data, null, 2) + '\n',
  );
}
async function clean() {
  expect(await fs.readdir(directory)).not.toContain('.anvil-operation');
}
beforeEach(async () => {
  directory = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), 'hazforge skills ')),
  );
  source = fixtureSource();
  await fs.writeFile(
    join(directory, 'anvil.json'),
    JSON.stringify(
      {
        ...createAnvil({
          name: 'forge',
          version: '1.2.3-beta.1',
          description: 'Keep me',
        }),
        schemaVersion: 1,
        agents: ['other'],
      },
      null,
      2,
    ) + '\n',
  );
});
afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(directory, { recursive: true, force: true });
});

describe('project-local skill use cases', () => {
  it('installs latest, preserves binary resources and registers Codex without changing unrelated fields', async () => {
    expect(await addSkill(directory, 'rune-one', source)).toMatchObject([
      { version: '0.2.0', status: 'installed' },
    ]);
    expect(await manifest()).toMatchObject({
      version: '1.2.3-beta.1',
      description: 'Keep me',
      agents: ['other', 'codex'],
      skills: { 'rune-one': '0.2.0' },
    });
    expect(await fs.readFile(join(path(), 'assets/data.bin'))).toEqual(
      Buffer.from([0, 255, 128, 1, 13, 10]),
    );
    expect((await fs.readdir(path())).sort()).toEqual([
      'SKILL.md',
      'agents',
      'assets',
      'references',
      'scripts',
    ]);
    if (process.platform !== 'win32')
      expect(
        (await fs.stat(join(path(), 'scripts/tool.sh'))).mode & 0o111,
      ).not.toBe(0);
    await clean();
  });
  it('installs an exact historical path and refuses unknown skills/versions', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    expect(source.getTree).toHaveBeenCalledWith(
      { commit: 'a'.repeat(40), path: 'historical-rune' },
      undefined,
    );
    expect(await fs.readFile(join(path(), 'SKILL.md'), 'utf8')).toContain(
      '0.1.0',
    );
    await expect(addSkill(directory, 'absent', source)).rejects.toThrow(
      'Unknown skill',
    );
    await expect(addSkill(directory, 'rune-two@9.0.0', source)).rejects.toThrow(
      'Unknown version',
    );
    await clean();
  });
  it('pins bare add to a declared version and avoids network for already present installations', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    source.getRegistry.mockRejectedValue(new Error('Offline'));
    source.download.mockClear();
    expect(await addSkill(directory, 'rune-one', source)).toMatchObject([
      { status: 'present', version: '0.1.0' },
    ]);
    expect(source.download).not.toHaveBeenCalled();
    await expect(addSkill(directory, 'rune-one@0.2.0', source)).rejects.toThrow(
      'hazforge update',
    );
    expect((await manifest()).agents).toEqual(['other', 'codex']);
    await clean();
  });
  it('restores a declared missing version with bare add', async () => {
    await declare({ 'rune-one': '0.1.0' });
    await addSkill(directory, 'rune-one', source);
    expect((await manifest()).skills).toEqual({ 'rune-one': '0.1.0' });
  });
  it('never adopts an unmanaged directory or overwrites an incomplete declared installation', async () => {
    await fs.mkdir(path(), { recursive: true });
    await fs.writeFile(join(path(), 'mine.txt'), 'mine');
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'Unmanaged',
    );
    await declare({ 'rune-one': '0.1.0' });
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'incomplete',
    );
    expect(await fs.readFile(join(path(), 'mine.txt'), 'utf8')).toBe('mine');
    expect(source.getRegistry).not.toHaveBeenCalled();
  });
  it('updates individually, preserves unrelated skills and skips repeat updates', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await addSkill(directory, 'rune-two@0.1.0', source);
    expect(await updateSkills(directory, source, 'rune-one')).toMatchObject([
      { status: 'updated', previousVersion: '0.1.0', version: '0.2.0' },
    ]);
    expect((await manifest()).skills).toEqual({
      'rune-one': '0.2.0',
      'rune-two': '0.1.0',
    });
    source.download.mockClear();
    expect(await updateSkills(directory, source, 'rune-one')).toMatchObject([
      { status: 'up-to-date' },
    ]);
    expect(source.download).not.toHaveBeenCalled();
    await clean();
  });
  it('does not downgrade when latest is lower than the declared version', async () => {
    await addSkill(directory, 'rune-one', source);
    const registry = await source.getRegistry();
    registry.skills[0]!.latest = '0.1.0';
    delete registry.skills[0]!.versions['0.2.0'];
    source.getRegistry.mockResolvedValue(registry);
    expect(await updateSkills(directory, source)).toMatchObject([
      { status: 'up-to-date', version: '0.2.0' },
    ]);
    expect((await manifest()).skills['rune-one']).toBe('0.2.0');
  });
  it('preserves successful updates on an ordinary per-skill failure and fetches registry once', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await addSkill(directory, 'rune-two@0.1.0', source);
    await fs.writeFile(join(path('rune-two'), 'extra.txt'), 'mine');
    source.getRegistry.mockClear();
    const results = await updateSkills(directory, source);
    expect(results.map((result) => result.status)).toEqual([
      'updated',
      'failed',
    ]);
    expect((await manifest()).skills).toEqual({
      'rune-one': '0.2.0',
      'rune-two': '0.1.0',
    });
    expect(source.getRegistry).toHaveBeenCalledTimes(1);
    expect(await fs.readFile(join(path('rune-two'), 'extra.txt'), 'utf8')).toBe(
      'mine',
    );
    await clean();
  });
  it.each(['modified', 'additional', 'missing', 'directory'])(
    'protects %s content from updates and removal',
    async (kind) => {
      await addSkill(directory, 'rune-one@0.1.0', source);
      if (kind === 'modified')
        await fs.writeFile(join(path(), 'references/guide.md'), 'edited');
      if (kind === 'additional')
        await fs.writeFile(join(path(), 'extra'), 'mine');
      if (kind === 'missing')
        await fs.unlink(join(path(), 'references/guide.md'));
      if (kind === 'directory') await fs.mkdir(join(path(), 'unexpected'));
      expect((await updateSkills(directory, source))[0]!.status).toBe('failed');
      await expect(removeSkill(directory, 'rune-one', source)).rejects.toThrow(
        /differs|additional|missing/,
      );
      expect((await manifest()).skills['rune-one']).toBe('0.1.0');
      await clean();
    },
  );
  it('removes verified managed content, retaining parents, agents and unmanaged skills', async () => {
    await addSkill(directory, 'rune-one', source);
    await fs.mkdir(path('local'));
    await fs.writeFile(join(path('local'), 'SKILL.md'), 'local');
    await removeSkill(directory, 'rune-one', source);
    expect(await fs.readdir(join(directory, '.agents/skills'))).toEqual([
      'local',
    ]);
    expect((await manifest()).skills).toEqual({});
    expect((await manifest()).agents).toEqual(['other', 'codex']);
    await expect(removeSkill(directory, 'local', source)).rejects.toThrow(
      'not declared',
    );
  });
  it('removes a missing installation declaration offline', async () => {
    await declare({ 'rune-one': '0.1.0' });
    source.getRegistry.mockRejectedValue(new Error('Offline'));
    await removeSkill(directory, 'rune-one', source);
    expect(source.getRegistry).not.toHaveBeenCalled();
    expect((await manifest()).skills).toEqual({});
  });
  it('requires verification online before destructive removal without a lock entry', async () => {
    await addSkill(directory, 'rune-one', source);
    await fs.unlink(join(directory, 'anvil.lock'));
    source.getRegistry.mockRejectedValue(new Error('Offline'));
    await expect(removeSkill(directory, 'rune-one', source)).rejects.toThrow(
      'Offline',
    );
    expect(await fs.readFile(join(path(), 'SKILL.md'), 'utf8')).toContain(
      'rune-one',
    );
    await clean();
  });
  it('restores multiple exact versions, verifies present content and skips downloads on repeat install', async () => {
    await declare({ 'rune-one': '0.1.0', 'rune-two': '0.2.0' });
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['installed', 'installed']);
    source.download.mockClear();
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['present', 'present']);
    expect(source.download).not.toHaveBeenCalled();
    await fs.writeFile(join(path(), 'SKILL.md'), 'modified');
    expect((await installSkills(directory, source))[0]!.status).toBe('failed');
    expect(await fs.readFile(join(path(), 'SKILL.md'), 'utf8')).toBe(
      'modified',
    );
    await clean();
  });
  it('supports empty dependencies offline and reports missing/unknown batch entries without inventing replacements', async () => {
    expect(await installSkills(directory, source)).toEqual([]);
    expect(await updateSkills(directory, source)).toEqual([]);
    expect(source.getRegistry).not.toHaveBeenCalled();
    await declare({
      absent: '0.1.0',
      'rune-one': '0.1.0',
      'rune-two': '9.0.0',
    });
    expect(
      (await installSkills(directory, source)).map((result) => result.status),
    ).toEqual(['failed', 'installed', 'failed']);
    const result = await updateSkills(directory, source, 'absent');
    expect(result[0]!.error?.message).toContain('hazforge install');
    await expect(updateSkills(directory, source, 'undeclared')).rejects.toThrow(
      'not declared',
    );
  });
  it('lists statuses offline without modifying manifest bytes or inspecting outside the project', async () => {
    await addSkill(directory, 'rune-one', source);
    await declare({
      'rune-one': '0.2.0',
      missing: '0.1.0',
      incomplete: '0.1.0',
      invalid: '0.1.0',
    });
    await fs.mkdir(path('local'));
    await fs.writeFile(join(path('local'), 'SKILL.md'), 'local');
    await fs.mkdir(path('incomplete'));
    await fs.writeFile(path('invalid'), 'file');
    const before = await fs.readFile(join(directory, 'anvil.json'));
    expect(
      (await listSkills(directory)).map(({ id, status }) => [id, status]),
    ).toEqual([
      ['incomplete', 'Missing'],
      ['invalid', 'Invalid'],
      ['local', 'Unmanaged'],
      ['missing', 'Missing'],
      ['rune-one', 'Present'],
    ]);
    expect(await fs.readFile(join(directory, 'anvil.json'))).toEqual(before);
  });
  it('rejects malformed manifests, missing manifests and concurrent operations before downloading', async () => {
    await fs.writeFile(join(directory, 'anvil.json'), '{');
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'Invalid JSON',
    );
    await fs.unlink(join(directory, 'anvil.json'));
    await expect(listSkills(directory)).rejects.toThrow("Run 'hazforge init'");
    await fs.writeFile(
      join(directory, 'anvil.json'),
      JSON.stringify(
        createAnvil({ name: 'forge', version: '1.0.0', description: '' }),
      ),
    );
    const transaction = new SkillTransaction(directory);
    await transaction.begin();
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'mutex',
    );
    await expect(listSkills(directory)).rejects.toThrow('recovery residue');
    await transaction.finish();
    expect(source.getRegistry).not.toHaveBeenCalled();
  });
});

describe('transaction failures and cancellation', () => {
  it('reports an unsafe skills parent even without declarations', async () => {
    await fs.writeFile(join(directory, '.agents'), 'foreign file');
    expect(await listSkills(directory)).toMatchObject([
      { status: 'Invalid', path: join(directory, '.agents/skills') },
    ]);
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'Unsafe',
    );
    expect(await fs.readFile(join(directory, '.agents'), 'utf8')).toBe(
      'foreign file',
    );
  });
  it('preserves developer changes to a published destination when rollback cannot safely delete it', async () => {
    const rename = fs.rename.bind(fs);
    vi.spyOn(fs, 'rename').mockImplementation(async (from, to) => {
      if (String(to) === join(directory, 'anvil.json')) {
        await fs.writeFile(join(path(), 'developer.txt'), 'external edit');
        throw new Error('Manifest failure');
      }
      return rename(from, to);
    });
    await expect(addSkill(directory, 'rune-one', source)).rejects.toMatchObject(
      { code: 'rollback' },
    );
    expect(await fs.readFile(join(path(), 'developer.txt'), 'utf8')).toBe(
      'external edit',
    );
    expect((await manifest()).skills).toEqual({});
    expect(await fs.readdir(directory)).toContain('.anvil-operation');
  });
  it('reports final cleanup failure without undoing an already committed installation', async () => {
    const rm = fs.rm.bind(fs);
    vi.spyOn(fs, 'rm').mockImplementation(async (...args) => {
      if (String(args[0]) === join(directory, '.anvil-operation'))
        throw new Error('Cleanup failure');
      return rm(...args);
    });
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'Unable to clean',
    );
    expect((await manifest()).skills['rune-one']).toBe('0.2.0');
    expect(await fs.readFile(join(path(), 'SKILL.md'), 'utf8')).toContain(
      '0.2.0',
    );
    expect(await fs.readdir(directory)).toContain('.anvil-operation');
  });
  it('treats inherited object names as undeclared and never adopts them', async () => {
    await expect(removeSkill(directory, 'constructor', source)).rejects.toThrow(
      'not declared',
    );
    await expect(
      updateSkills(directory, source, 'constructor'),
    ).rejects.toThrow('not declared');
    await fs.mkdir(path('constructor'), { recursive: true });
    await fs.writeFile(join(path('constructor'), 'SKILL.md'), 'local');
    await expect(addSkill(directory, 'constructor', source)).rejects.toThrow(
      'Unmanaged',
    );
    expect((await listSkills(directory))[0]).toMatchObject({
      id: 'constructor',
      status: 'Unmanaged',
    });
    await clean();
  });
  it.each(['parent', 'skill', 'manifest'] as const)(
    'rejects %s symlinks without touching their targets',
    async (kind) => {
      const outside = await fs.mkdtemp(join(tmpdir(), 'hazforge outside '));
      try {
        await fs.writeFile(join(outside, 'sentinel'), 'untouched');
        if (kind === 'parent')
          await fs.symlink(outside, join(directory, '.agents'), 'junction');
        if (kind === 'skill') {
          await fs.mkdir(join(directory, '.agents/skills'), {
            recursive: true,
          });
          await fs.symlink(outside, path(), 'junction');
        }
        if (kind === 'manifest') {
          await fs.unlink(join(directory, 'anvil.json'));
          // A directory junction exercises rejection without requiring Windows symlink privileges.
          await fs.symlink(outside, join(directory, 'anvil.json'), 'junction');
        }
        await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
          /Unsafe|Unmanaged/,
        );
        expect(await fs.readFile(join(outside, 'sentinel'), 'utf8')).toBe(
          'untouched',
        );
        if (kind !== 'manifest')
          expect(
            (await listSkills(directory)).every(
              (skill) => skill.status === 'Invalid',
            ),
          ).toBe(true);
      } finally {
        await fs.rm(outside, { recursive: true, force: true });
      }
    },
  );
  it('protects local hard links and extra directories from removal', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    const external = join(directory, 'linked.txt');
    await fs.link(join(path(), 'references/guide.md'), external);
    await expect(removeSkill(directory, 'rune-one', source)).rejects.toThrow(
      'Unsafe',
    );
    expect(await fs.readFile(external, 'utf8')).toContain('Guide');
    expect((await listSkills(directory))[0]!.status).toBe('Invalid');
  });
  it('rejects case collisions on every platform and leaves foreign files untouched', async () => {
    await fs.mkdir(path('RUNE-ONE'), { recursive: true });
    await fs.writeFile(join(path('RUNE-ONE'), 'SKILL.md'), 'foreign');
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'collides',
    );
    expect(await fs.readFile(join(path('RUNE-ONE'), 'SKILL.md'), 'utf8')).toBe(
      'foreign',
    );
  });
  it('does not overwrite a directory concurrently created during publication', async () => {
    const mkdir = fs.mkdir.bind(fs);
    let injected = false;
    vi.spyOn(fs, 'mkdir').mockImplementation(async (...args) => {
      if (!injected && String(args[0]) === path()) {
        injected = true;
        await mkdir(path());
        await fs.writeFile(join(path(), 'foreign'), 'keep');
      }
      return mkdir(...args);
    });
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow();
    expect(await fs.readFile(join(path(), 'foreign'), 'utf8')).toBe('keep');
    expect((await manifest()).skills).toEqual({});
  });
  it('rejects a pre-cancelled operation without creating files', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      addSkill(directory, 'rune-one', source, controller.signal),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it.each(['add', 'update', 'remove'] as const)(
    'rolls back %s when the atomic manifest write fails',
    async (operation) => {
      if (operation !== 'add')
        await addSkill(directory, 'rune-one@0.1.0', source);
      const before = await readAnvilContent(directory);
      const rename = fs.rename.bind(fs);
      let failed = false;
      vi.spyOn(fs, 'rename').mockImplementation(async (from, to) => {
        if (!failed && String(to) === join(directory, 'anvil.json')) {
          failed = true;
          throw Object.assign(new Error('Manifest write denied'), {
            code: 'EACCES',
          });
        }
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
      expect(await readAnvilContent(directory)).toBe(before);
      if (operation !== 'add')
        expect(await fs.readFile(join(path(), 'SKILL.md'), 'utf8')).toContain(
          '0.1.0',
        );
      else
        await expect(fs.lstat(path())).rejects.toMatchObject({
          code: 'ENOENT',
        });
      await clean();
    },
  );
  it.each(['install', 'update'] as const)(
    'reverts the entire %s batch on cancellation after the first skill was committed',
    async (operation) => {
      const controller = new AbortController();
      if (operation === 'install')
        await declare({ 'rune-one': '0.1.0', 'rune-two': '0.1.0' });
      else {
        await addSkill(directory, 'rune-one@0.1.0', source);
        await addSkill(directory, 'rune-two@0.1.0', source);
      }
      const before = await readAnvilContent(directory);
      const getTree = source.getTree.getMockImplementation()!;
      // Update verifies the locked old version offline, so it aborts while
      // reading the second target tree instead of the second old tree.
      const trigger = operation === 'install' ? 'c' : 'd';
      source.getTree.mockImplementation(async (release) => {
        if (release.commit === trigger.repeat(40)) controller.abort();
        return getTree(release);
      });
      await expect(
        operation === 'install'
          ? installSkills(directory, source, controller.signal)
          : updateSkills(directory, source, undefined, controller.signal),
      ).rejects.toMatchObject({ code: 'cancelled' });
      expect(await readAnvilContent(directory)).toBe(before);
      if (operation === 'install')
        expect(await fs.readdir(directory)).toEqual(['anvil.json']);
      else
        expect(await fs.readFile(join(path(), 'SKILL.md'), 'utf8')).toContain(
          '0.1.0',
        );
      await clean();
    },
  );
  it('rolls back partial publication on disk exhaustion', async () => {
    const link = fs.link.bind(fs);
    let calls = 0;
    vi.spyOn(fs, 'link').mockImplementation(async (from, to) => {
      if (++calls === 2)
        throw Object.assign(new Error('Disk full'), { code: 'ENOSPC' });
      return link(from, to);
    });
    await expect(addSkill(directory, 'rune-one', source)).rejects.toThrow(
      'disk space',
    );
    await expect(fs.lstat(path())).rejects.toMatchObject({ code: 'ENOENT' });
    expect((await manifest()).skills).toEqual({});
    await clean();
  });
  it('preserves recovery backups and reports rollback failure', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    const rename = fs.rename.bind(fs);
    vi.spyOn(fs, 'rename').mockImplementation(async (from, to) => {
      if (
        String(to) === join(directory, 'anvil.json') ||
        String(from).endsWith('/backup') ||
        String(from).endsWith('\\backup')
      )
        throw new Error('Injected failure');
      return rename(from, to);
    });
    await expect(updateSkills(directory, source)).rejects.toMatchObject({
      code: 'rollback',
    });
    const lock = join(directory, '.anvil-operation');
    const changes = (await fs.readdir(lock)).filter((name) =>
      name.startsWith('change-'),
    );
    expect(
      await fs.readFile(join(lock, changes[0]!, 'backup/SKILL.md'), 'utf8'),
    ).toContain('0.1.0');
    expect((await manifest()).skills['rune-one']).toBe('0.1.0');
  });
  it('refuses an externally edited manifest and preserves its exact bytes', async () => {
    const download = source.download.getMockImplementation()!;
    source.download.mockImplementation(async (...args) => {
      const current = await manifest();
      current.description = 'External edit';
      await fs.writeFile(
        join(directory, 'anvil.json'),
        JSON.stringify(current),
      );
      return download(...args);
    });
    await expect(
      addSkill(directory, 'rune-one', source),
    ).rejects.toBeInstanceOf(SkillError);
    expect((await manifest()).description).toBe('External edit');
    await expect(fs.lstat(path())).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
