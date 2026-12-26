import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSkill } from '../../src/application/add-skill.js';
import { initializeAnvil } from '../../src/application/initialize-anvil.js';
import { installSkills } from '../../src/application/install-skills.js';
import { listSkills } from '../../src/application/list-skills.js';
import { removeSkill } from '../../src/application/remove-skill.js';
import { updateSkills } from '../../src/application/update-skills.js';
import { legacyAgentValues } from '../../src/application/agent-selection.js';
import { parseAgentIds } from '../../src/domain/agent.js';
import type { AgentId } from '../../src/domain/agent.js';
import { serializeAnvil } from '../../src/infrastructure/filesystem/anvil-repository.js';
import { parseAnvil } from '../../src/schemas/anvil-schema.js';
import { renderLocalSkills } from '../../src/ui/skills-output.js';
import * as theme from '../../src/ui/theme.js';
import { fixtureSource } from '../fixtures/skill-fixture.js';

let directory: string;
let source: ReturnType<typeof fixtureSource>;

const root = (agent: AgentId) =>
  join(directory, agent === 'codex' ? '.agents' : '.claude', 'skills');
const skill = (agent: AgentId, id = 'rune-one') => join(root(agent), id);
const file = (name: string) => join(directory, name);
const text = (name: string) => fs.readFile(file(name), 'utf8');
const json = async (name: string) => JSON.parse(await text(name));
const exists = (path: string) =>
  fs.lstat(path).then(
    () => true,
    () => false,
  );
const both: AgentId[] = ['codex', 'claude'];
const add = (reference: string, agents?: AgentId[]) =>
  addSkill(
    directory,
    reference,
    source,
    undefined,
    undefined,
    agents ? { agents } : {},
  );
const remove = (agents?: AgentId[]) =>
  removeSkill(
    directory,
    'rune-one',
    source,
    undefined,
    undefined,
    agents ? { agents } : {},
  );
const frozen = () =>
  installSkills(directory, source, undefined, undefined, {
    frozenLockfile: true,
  });
async function write(manifest: unknown) {
  await fs.writeFile(file('anvil.json'), JSON.stringify(manifest, null, 2));
}
const legacy = (skills: Record<string, string>, agents = ['codex']) => ({
  schemaVersion: 1,
  name: 'forge',
  version: '1.0.0',
  description: '',
  agents,
  skills,
});
async function snapshot() {
  return Promise.all(
    ['anvil.json', 'anvil.lock'].map(async (name) => ({
      bytes: await text(name),
      mtime: (await fs.stat(file(name))).mtimeMs,
    })),
  );
}
/** Fails publication into the Claude root, after Codex was already published. */
function failClaudePublication() {
  const link = fs.link.bind(fs);
  vi.spyOn(fs, 'link').mockImplementation(async (from, to) => {
    if (String(to).startsWith(root('claude'))) throw new Error('Disk failure.');
    return link(from, to);
  });
}

beforeEach(async () => {
  directory = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), 'hazforge agents ')),
  );
  source = fixtureSource();
  await initializeAnvil(directory, {
    name: 'forge',
    version: '1.0.0',
    description: '',
  });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(directory, { recursive: true, force: true });
});

describe('manifest schema version 2', () => {
  const valid = {
    schemaVersion: 2,
    name: 'forge',
    version: '1.0.0',
    description: '',
    agents: both,
    skills: { a: { version: '1.0.0', agents: ['claude', 'codex'] } },
  };

  it('initializes version 2 with Codex by default', async () => {
    expect(await json('anvil.json')).toMatchObject({
      schemaVersion: 2,
      agents: ['codex'],
      skills: {},
    });
  });
  it('serializes targets in canonical order', () => {
    const manifest = parseAnvil(JSON.stringify(valid));
    expect(JSON.parse(serializeAnvil(manifest)).skills.a.agents).toEqual(both);
  });
  it.each([
    ['empty targets', { a: { version: '1.0.0', agents: [] } }],
    ['unknown target', { a: { version: '1.0.0', agents: ['cursor'] } }],
    [
      'repeated target',
      { a: { version: '1.0.0', agents: ['codex', 'codex'] } },
    ],
    [
      'unknown field',
      { a: { version: '1.0.0', agents: ['codex'], path: '/' } },
    ],
    ['range', { a: { version: '^1.0.0', agents: ['codex'] } }],
    ['unsafe id', { '../a': { version: '1.0.0', agents: ['codex'] } }],
  ])('rejects %s', (_name, skills) => {
    expect(() => parseAnvil(JSON.stringify({ ...valid, skills }))).toThrow(
      'Invalid anvil.json',
    );
  });
  it('requires skill targets to be configured project agents', () => {
    expect(() =>
      parseAnvil(JSON.stringify({ ...valid, agents: ['codex'] })),
    ).toThrow('must also be listed');
  });
  it('rejects duplicate keys and future schemas', () => {
    const content = JSON.stringify(valid);
    expect(() =>
      parseAnvil(content.replace('"name":"forge"', '"name":"a","name":"b"')),
    ).toThrow('Invalid JSON');
    expect(() =>
      parseAnvil(JSON.stringify({ ...valid, schemaVersion: 3 })),
    ).toThrow('schemaVersion 1 and 2');
  });
  it('reads legacy declarations as Codex and keeps the legacy file form', () => {
    const manifest = parseAnvil(
      JSON.stringify(legacy({ a: '1.0.0' }, ['other'])),
    );
    expect(manifest.skills.a).toEqual({
      version: '1.0.0',
      agents: ['codex'],
    });
    expect(JSON.parse(serializeAnvil(manifest))).toEqual(
      legacy({ a: '1.0.0' }, ['other']),
    );
  });
});

describe('legacy migration', () => {
  it('preserves legacy bytes through no-op operations', async () => {
    await write(legacy({}));
    await add('rune-one');
    await write(legacy({ 'rune-one': '0.2.0' }));
    const before = await text('anvil.json');
    await add('rune-one');
    await installSkills(directory, source);
    await updateSkills(directory, source);
    await frozen();
    await listSkills(directory);
    expect(await text('anvil.json')).toBe(before);
  });
  it('restores a legacy project to Codex only, without migrating', async () => {
    await write(legacy({}));
    await add('rune-one');
    await write(legacy({ 'rune-one': '0.2.0' }));
    await fs.rm(join(directory, '.agents'), { recursive: true });
    await fs.mkdir(root('claude'), { recursive: true });
    const before = await snapshot();
    await frozen();
    expect(await snapshot()).toEqual(before);
    expect(await fs.readdir(root('claude'))).toEqual([]);
  });
  it('migrates with the first real change and keeps unsupported values', async () => {
    await write(legacy({}, ['other', 'codex']));
    expect(await legacyAgentValues(directory)).toEqual(['other']);
    await add('rune-one', ['claude']);
    expect(await json('anvil.json')).toMatchObject({
      schemaVersion: 2,
      agents: ['other', 'codex', 'claude'],
      skills: { 'rune-one': { agents: ['claude'] } },
    });
  });
  it('does not migrate when the installation fails', async () => {
    await write(legacy({}));
    const before = await text('anvil.json');
    failClaudePublication();
    await expect(add('rune-one', both)).rejects.toThrow('Disk failure.');
    expect(await text('anvil.json')).toBe(before);
  });
});

describe('multi-agent skill operations', () => {
  it('downloads once and writes identical independent copies', async () => {
    const results = await add('rune-one', both);
    expect(results.map(({ agent, status }) => [agent, status])).toEqual([
      ['codex', 'installed'],
      ['claude', 'installed'],
    ]);
    expect(source.download).toHaveBeenCalledTimes(1);
    for (const path of ['SKILL.md', 'assets/data.bin']) {
      expect(await fs.readFile(join(skill('claude'), path))).toEqual(
        await fs.readFile(join(skill('codex'), path)),
      );
      expect((await fs.stat(join(skill('claude'), path))).nlink).toBe(1);
    }
    expect(Object.keys((await json('anvil.lock')).skills)).toEqual([
      'rune-one',
    ]);
  });
  it('adds a target without changing the version or the lock bytes', async () => {
    await add('rune-one@0.1.0', ['codex']);
    const lock = (await snapshot())[1];
    source.getRegistry.mockClear();
    await add('rune-one', ['claude']);
    expect((await snapshot())[1]).toEqual(lock);
    expect(source.getRegistry).not.toHaveBeenCalled();
    expect(await json('anvil.json')).toMatchObject({
      agents: both,
      skills: { 'rune-one': { version: '0.1.0', agents: both } },
    });
  });
  it('rejects a conflicting version and never removes targets', async () => {
    await add('rune-one@0.1.0', both);
    await expect(add('rune-one@0.2.0', ['claude'])).rejects.toThrow(
      'hazforge update',
    );
    await add('rune-one', ['claude']);
    expect((await json('anvil.json')).skills['rune-one'].agents).toEqual(both);
  });
  it('never adopts an unmanaged directory of another agent', async () => {
    await fs.mkdir(skill('claude'), { recursive: true });
    await fs.writeFile(join(skill('claude'), 'SKILL.md'), 'mine');
    await expect(add('rune-one', both)).rejects.toThrow('Unmanaged');
    expect(await exists(skill('codex'))).toBe(false);
    expect(await fs.readFile(join(skill('claude'), 'SKILL.md'), 'utf8')).toBe(
      'mine',
    );
  });
  it('refuses to add a target beside a modified installation', async () => {
    await add('rune-one', ['codex']);
    await fs.writeFile(join(skill('codex'), 'mine.txt'), 'mine');
    await expect(add('rune-one', ['claude'])).rejects.toThrow('anvil.lock');
    expect(await exists(skill('claude'))).toBe(false);
  });
  it('requires explicit targets in multi-agent projects', async () => {
    await add('rune-one', ['claude']);
    await expect(add('rune-two')).rejects.toThrow('--agent');
  });
  it('uses the single configured agent', async () => {
    await initializeSingle(['claude']);
    await add('rune-one');
    expect(await exists(skill('claude'))).toBe(true);
    expect(await exists(skill('codex'))).toBe(false);
  });
  it('rolls back every target when the second publication fails', async () => {
    const before = await snapshot();
    failClaudePublication();
    await expect(add('rune-one', both)).rejects.toThrow('Disk failure.');
    expect(await snapshot()).toMatchObject(
      before.map(({ bytes }) => ({ bytes })),
    );
    expect((await fs.readdir(directory)).sort()).toEqual([
      'anvil.json',
      'anvil.lock',
    ]);
  });
  it('restores previous targets when an update fails midway', async () => {
    await add('rune-one@0.1.0', both);
    const before = await text('anvil.json');
    const original = await fs.readFile(join(skill('codex'), 'SKILL.md'));
    failClaudePublication();
    const [result] = await updateSkills(directory, source);
    expect(result?.status).toBe('failed');
    for (const agent of both)
      expect(await fs.readFile(join(skill(agent), 'SKILL.md'))).toEqual(
        original,
      );
    expect(await text('anvil.json')).toBe(before);
    expect(await exists(file('.anvil-operation'))).toBe(false);
  });
  it('updates every declared target together', async () => {
    await add('rune-one@0.1.0', both);
    source.download.mockClear();
    const results = await updateSkills(directory, source);
    expect(results.map(({ status }) => status)).toEqual(['updated', 'updated']);
    expect(source.download).toHaveBeenCalledTimes(1);
    for (const agent of both)
      expect(
        await fs.readFile(join(skill(agent), 'SKILL.md'), 'utf8'),
      ).toContain('0.2.0');
  });
  it('asks for install before updating a skill with a missing target', async () => {
    await add('rune-one@0.1.0', both);
    await fs.rm(skill('claude'), { recursive: true });
    const [result] = await updateSkills(directory, source);
    expect(result?.error?.message).toContain('missing or invalid for claude');
    expect(
      await fs.readFile(join(skill('codex'), 'SKILL.md'), 'utf8'),
    ).toContain('0.1.0');
  });
  it('restores only missing targets, frozen, without touching metadata', async () => {
    await add('rune-one', both);
    await fs.rm(skill('claude'), { recursive: true });
    const before = await snapshot();
    expect((await frozen()).map(({ status }) => status)).toEqual([
      'present',
      'installed',
    ]);
    expect(await snapshot()).toEqual(before);
  });
  it('fails frozen installation when one target is modified', async () => {
    await add('rune-one', both);
    await fs.writeFile(join(skill('claude'), 'mine.txt'), 'mine');
    await fs.rm(skill('codex'), { recursive: true });
    expect((await frozen())[0]?.status).toBe('failed');
    expect(await exists(skill('codex'))).toBe(false);
  });
  it('removes selected targets and drops the lock entry with the last one', async () => {
    await add('rune-one', both);
    const lock = (await snapshot())[1];
    await remove(['claude']);
    expect(await exists(skill('claude'))).toBe(false);
    expect(await exists(skill('codex'))).toBe(true);
    expect((await snapshot())[1]).toEqual(lock);
    expect(await json('anvil.json')).toMatchObject({
      agents: both,
      skills: { 'rune-one': { agents: ['codex'] } },
    });
    await expect(remove(['claude'])).rejects.toThrow('not declared for claude');
    await remove();
    expect((await json('anvil.json')).skills).toEqual({});
    expect((await json('anvil.lock')).skills).toEqual({});
  });
  it('removes all targets when none are chosen, or none if one is modified', async () => {
    await add('rune-one', both);
    await fs.writeFile(join(skill('claude'), 'mine.txt'), 'mine');
    await expect(remove()).rejects.toThrow('anvil.lock');
    expect(await exists(skill('codex'))).toBe(true);
    await fs.unlink(join(skill('claude'), 'mine.txt'));
    expect(await remove()).toHaveLength(2);
    for (const agent of both) expect(await exists(skill(agent))).toBe(false);
  });
  it('does not follow a symbolic link between skill roots', async () => {
    await add('rune-one', ['codex']);
    await fs.mkdir(join(directory, '.claude'));
    await fs.symlink(root('codex'), root('claude'), 'junction');
    await expect(add('rune-one', ['claude'])).rejects.toThrow('Unsafe');
    expect(await listSkills(directory)).toContainEqual(
      expect.objectContaining({ agent: 'claude', status: 'Invalid' }),
    );
    await add('rune-two', ['codex']);
    expect(await exists(skill('codex', 'rune-two'))).toBe(true);
  });
});

async function initializeSingle(agents: AgentId[]) {
  await fs.rm(file('anvil.json'));
  await fs.rm(file('anvil.lock'));
  await initializeAnvil(
    directory,
    { name: 'forge', version: '1.0.0', description: '' },
    undefined,
    agents,
  );
}

describe('multi-agent listing', () => {
  it('reports each agent independently', async () => {
    await add('rune-one', both);
    await add('rune-two', ['codex']);
    await fs.rm(skill('claude'), { recursive: true });
    await fs.mkdir(skill('claude', 'local'), { recursive: true });
    await fs.writeFile(join(skill('claude', 'local'), 'SKILL.md'), 'mine');
    const skills = await listSkills(directory);
    expect(
      skills.map(({ id, agent, status }) => `${id} ${agent} ${status}`),
    ).toEqual([
      'local claude Unmanaged',
      'rune-one codex Present',
      'rune-one claude Missing',
      'rune-two codex Present',
    ]);
    vi.spyOn(theme, 'isInteractive').mockReturnValue(false);
    const plain = renderLocalSkills(skills, 80);
    expect(plain).toContain('rune-one  0.2.0  Missing  [claude]');
    expect(plain).toContain('2 declared skills.');
    vi.spyOn(theme, 'isInteractive').mockReturnValue(true);
    vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
    const table = renderLocalSkills(skills, 100);
    expect(table).toMatch(/SKILL\s+VERSION\s+CODEX\s+CLAUDE/u);
    expect(table).toMatch(/rune-two\s+[\d.]+\s+● Present\s+—/u);
    expect(table).toContain(
      '2 declared · 2 present installations · 1 missing installation · 1 unmanaged installation',
    );
    expect(table).toContain('Claude: .claude/skills');
    vi.stubEnv('HAZFORGE_ASCII', '1');
    expect(renderLocalSkills(skills, 100)).toMatch(/\[\+\] Present\s+-\n/u);
    vi.unstubAllEnvs();
  });
});

describe('--agent values', () => {
  it('accepts supported IDs in canonical order', () => {
    expect(parseAgentIds(['claude', 'codex'])).toEqual(both);
  });
  it.each([
    [['cursor'], 'Unsupported agent'],
    [['codex', 'codex'], 'Duplicate'],
  ])('rejects %j', (values, message) => {
    expect(() => parseAgentIds(values)).toThrow(message);
  });
});
