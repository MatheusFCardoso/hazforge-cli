import { promises as fs, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSkill } from '../../src/application/add-skill.js';
import { updateSkills } from '../../src/application/update-skills.js';
import { removeSkill } from '../../src/application/remove-skill.js';
import { installSkills } from '../../src/application/install-skills.js';
import { createAnvil } from '../../src/domain/anvil.js';
import type { OperationProgress } from '../../src/domain/operation-progress.js';
import { createSkillContentSource } from '../../src/infrastructure/skills/skill-downloader.js';
import { fixtureSource, fixtureFetch } from '../fixtures/skill-fixture.js';

let directory: string;
let events: OperationProgress[];
let source: ReturnType<typeof fixtureSource>;
const observe = (event: OperationProgress) => {
  events.push(event);
};
const stages = () => events.map((event) => event.stage);
async function declare(skills: Record<string, string>) {
  await fs.writeFile(
    join(directory, 'anvil.json'),
    JSON.stringify({
      ...createAnvil({ name: 'forge', version: '1.0.0', description: '' }),
      schemaVersion: 1,
      skills,
    }) + '\n',
  );
}
beforeEach(async () => {
  directory = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), 'hazforge progress ')),
  );
  events = [];
  source = fixtureSource();
  await declare({});
});
afterEach(async () => {
  await fs.rm(directory, { recursive: true, force: true });
});

describe('observed transaction progress', () => {
  it('reports actual publication and persistence, then completes without extra work on already installed skills', async () => {
    const persisted: string[] = [];
    await addSkill(directory, 'rune-one@0.1.0', source, undefined, (event) => {
      observe(event);
      if (event.stage === 'manifest-written')
        persisted.push(readFileSync(join(directory, 'anvil.json'), 'utf8'));
    });
    expect(stages()).toEqual([
      'manifest-read',
      'registry',
      'resolve',
      'tree',
      'download',
      'integrity',
      'stage',
      'integrity',
      'publish',
      'lock-write',
      'lock-written',
      'manifest-write',
      'manifest-written',
      'finish',
    ]);
    expect(persisted).toHaveLength(1);
    expect(JSON.parse(persisted[0]!).skills).toEqual({
      'rune-one': { version: '0.1.0', agents: ['codex'] },
    });
    events = [];
    source.download.mockClear();
    await addSkill(directory, 'rune-one', source, undefined, observe);
    expect(stages()).toEqual([
      'manifest-read',
      'lock-read',
      'integrity',
      'finish',
    ]);
    expect(source.download).not.toHaveBeenCalled();
  });
  it('checks locked local integrity before replacement/removal and emits no removal for a conflict', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await updateSkills(directory, source, 'rune-one', undefined, observe);
    expect(stages().indexOf('integrity')).toBeLessThan(
      stages().indexOf('publish'),
    );
    expect(events).toContainEqual({
      stage: 'resolve',
      id: 'rune-one',
      previousVersion: '0.1.0',
      version: '0.2.0',
    });
    events = [];
    await fs.writeFile(
      join(directory, '.agents/skills/rune-one/mine.txt'),
      'local work',
    );
    await expect(
      removeSkill(directory, 'rune-one', source, undefined, observe),
    ).rejects.toThrow();
    expect(stages()).toContain('integrity');
    expect(stages()).not.toContain('remove');
    await fs.unlink(join(directory, '.agents/skills/rune-one/mine.txt'));
    events = [];
    await removeSkill(directory, 'rune-one', source, undefined, observe);
    expect(stages().indexOf('integrity')).toBeLessThan(
      stages().indexOf('remove'),
    );
    expect(stages()).toContain('manifest-written');
  });
  it('counts processed batch items including failures and preserves partial success', async () => {
    await declare({ 'rune-one': '0.1.0', 'rune-two': '99.0.0' });
    const results = await installSkills(directory, source, undefined, observe);
    expect(results.map((result) => result.status)).toEqual([
      'installed',
      'failed',
    ]);
    expect(events.filter((event) => event.stage === 'processed')).toEqual([
      { stage: 'processed', id: 'rune-one', index: 1, total: 2 },
      { stage: 'processed', id: 'rune-two', index: 2, total: 2 },
    ]);
  });
  it('reports confirmed rollback on batch cancellation after a manifest was written', async () => {
    await declare({ 'rune-one': '0.1.0', 'rune-two': '0.1.0' });
    const before = await fs.readFile(join(directory, 'anvil.json'));
    const controller = new AbortController();
    await expect(
      installSkills(directory, source, controller.signal, (event) => {
        observe(event);
        if (event.stage === 'processed') controller.abort();
      }),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(stages()).toContain('manifest-written');
    expect(stages().slice(-2)).toEqual(['rollback', 'rolled-back']);
    expect(await fs.readFile(join(directory, 'anvil.json'))).toEqual(before);
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it('cannot fail a transaction through a broken presentation observer', async () => {
    expect(
      await addSkill(directory, 'rune-one', source, undefined, () => {
        throw Error('Renderer failed');
      }),
    ).toMatchObject([{ status: 'installed' }]);
  });
  it('counts only downloaded, hash-validated files and signals metadata validation afterwards', async () => {
    const realSource = createSkillContentSource(source, {
      fetch: fixtureFetch(),
    });
    await addSkill(directory, 'rune-one', realSource, undefined, observe);
    const downloads = events.filter(
      (event) => event.completedFiles !== undefined,
    );
    expect(downloads.length).toBeGreaterThan(1);
    expect(downloads.map((event) => event.completedFiles)).toEqual(
      downloads.map((_, index) => index + 1),
    );
    expect(downloads.at(-1)?.totalFiles).toBe(downloads.length);
    expect(stages().lastIndexOf('download')).toBeLessThan(
      stages().indexOf('validate'),
    );
  });
  it('does not report persistence when a filesystem failure prevents the manifest replacement', async () => {
    const rename = fs.rename.bind(fs);
    vi.spyOn(fs, 'rename').mockImplementation(async (from, to) => {
      if (String(to) === join(directory, 'anvil.json'))
        throw Error('Disk failure');
      return rename(from, to);
    });
    await expect(
      addSkill(directory, 'rune-one', source, undefined, observe),
    ).rejects.toThrow('Disk failure');
    expect(stages()).toContain('manifest-write');
    expect(stages()).not.toContain('manifest-written');
    expect(stages()).toContain('rolled-back');
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
});

it('cancels initialization before publication and removes its temporary file', async () => {
  const { writeAnvil } =
    await import('../../src/infrastructure/filesystem/anvil-repository.js');
  await fs.unlink(join(directory, 'anvil.json'));
  const controller = new AbortController();
  const open = fs.open.bind(fs);
  vi.spyOn(fs, 'open').mockImplementation(async (...args) => {
    const handle = await open(...args);
    controller.abort();
    return handle;
  });
  await expect(
    writeAnvil(
      directory,
      createAnvil({ name: 'forge', version: '1.0.0', description: '' }),
      controller.signal,
    ),
  ).rejects.toMatchObject({ code: 'cancelled' });
  expect(await fs.readdir(directory)).toEqual([]);
});
