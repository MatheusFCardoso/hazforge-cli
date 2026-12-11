import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRegistry } from '../../src/schemas/registry-json.js';
import { validateRegistry } from '../../src/schemas/registry-schema.js';
import { compareRegistryVersions } from '../../src/domain/registry.js';

const content = readFileSync(
  new URL('../fixtures/registry.json', import.meta.url),
  'utf8',
);
const fixture = () => JSON.parse(content) as ReturnType<typeof parseRegistry>;

describe('official registry v1 contract', () => {
  it('accepts the catalog, historical paths and independently versioned skills', () => {
    expect(parseRegistry(content)).toEqual(fixture());
    expect(validateRegistry({ schemaVersion: 1, skills: [] }).skills).toEqual(
      [],
    );
  });
  it.each([
    null,
    [],
    {},
    { schemaVersion: 2, skills: [] },
    { schemaVersion: true, skills: [] },
    { schemaVersion: '1', skills: [] },
    { schemaVersion: 1, skills: {} },
    { schemaVersion: 1, skills: [], extra: 1 },
  ])('rejects invalid registry %j', (value) => {
    expect(() => validateRegistry(value)).toThrow('Invalid registry');
  });
  it.each(['id', 'path', 'latest', 'versions'] as const)(
    'requires %s',
    (field) => {
      const registry = fixture();
      Reflect.deleteProperty(registry.skills[0]!, field);
      expect(() => validateRegistry(registry)).toThrow();
    },
  );
  it.each([
    '../skill',
    '/skill',
    'nested/skill',
    'nested\\skill',
    'Bad',
    'bad--slug',
    '-bad',
    'bad-',
    'bad\n',
    'bad\u001b[31m',
  ])('rejects unsafe IDs and current/historical paths: %j', (value) => {
    for (const field of ['id', 'path', 'historical']) {
      const registry = fixture();
      const skill = registry.skills[0]!;
      if (field === 'historical') skill.versions['0.1.0']!.path = value;
      else if (field === 'id') skill.id = value;
      else skill.path = value;
      expect(() => validateRegistry(registry)).toThrow();
    }
  });
  it('requires unique IDs, matching current directories and strict entry fields', () => {
    const registry = fixture();
    registry.skills.push(registry.skills[0]!);
    expect(() => validateRegistry(registry)).toThrow('Duplicate skill');
    const mismatch = fixture();
    mismatch.skills[0]!.path = 'different';
    expect(() => validateRegistry(mismatch)).toThrow('must equal');
    expect(() => validateRegistry({ ...fixture(), extra: true })).toThrow();
    const extraSkill = fixture();
    Object.assign(extraSkill.skills[0]!, { description: 'Not in v1' });
    expect(() => validateRegistry(extraSkill)).toThrow();
    const extraRelease = fixture();
    Object.assign(extraRelease.skills[0]!.versions['0.1.0']!, { extra: true });
    expect(() => validateRegistry(extraRelease)).toThrow();
  });
  it.each([
    '00.1.0',
    '0.01.0',
    '0.1.00',
    'v1.0.0',
    '^1.0.0',
    '1.0.0-rc.1',
    '1.0.0+build',
    '1.0.0\n',
    '1.0',
  ])('rejects non-published version %j', (version) => {
    const registry = fixture();
    const skill = registry.skills[0]!;
    skill.versions = { [version]: skill.versions['0.1.0']! };
    skill.latest = version;
    expect(() => validateRegistry(registry)).toThrow();
  });
  it.each([
    'main',
    'a'.repeat(39),
    'a'.repeat(41),
    'A'.repeat(40),
    'g'.repeat(40),
    `${'a'.repeat(40)}\n`,
  ])('rejects invalid immutable references %j', (commit) => {
    const registry = fixture();
    registry.skills[0]!.versions['0.1.0']!.commit = commit;
    expect(() => validateRegistry(registry)).toThrow('commit SHA');
  });
  it('requires a nonempty versions object and highest latest', () => {
    for (const latest of ['0.1.0', '99.0.0']) {
      const registry = fixture();
      registry.skills[0]!.latest = latest;
      expect(() => validateRegistry(registry)).toThrow('highest');
    }
    const registry = fixture();
    registry.skills[0]!.versions = {};
    expect(() => validateRegistry(registry)).toThrow('At least one');
  });
  it('orders stable versions numerically without precision loss', () => {
    expect(
      ['1.0.0', '0.10.0', '0.9.0', '0.10.1'].sort(compareRegistryVersions),
    ).toEqual(['0.9.0', '0.10.0', '0.10.1', '1.0.0']);
    expect(
      compareRegistryVersions('9007199254740993.0.0', '9007199254740992.0.0'),
    ).toBe(1);
    expect(compareRegistryVersions('1.0.0', '1.0.0')).toBe(0);
    const registry = fixture();
    registry.skills[0]!.versions['9007199254740993.0.0'] =
      registry.skills[0]!.versions['0.1.0']!;
    registry.skills[0]!.latest = '9007199254740993.0.0';
    expect(validateRegistry(registry)).toEqual(registry);
  });
});

describe('untrusted JSON', () => {
  it.each([
    '{',
    'null trailing',
    '{"x":NaN}',
    '{"skills":[],}',
    '{"skills":[],"skills":[]}',
    '{"schemaVersion":1,"\\u0073chemaVersion":1,"skills":[]}',
    '{"a":{"b":1,"b":2}}',
    '{"a":[{"b":1,"b":2}]}',
  ])('rejects malformed/duplicate JSON %s', (raw) => {
    expect(() => parseRegistry(raw)).toThrow('Invalid registry JSON');
  });
  it('rejects excessive nesting and does not confuse repeated values or separate objects', () => {
    expect(() => parseRegistry('['.repeat(65) + '0' + ']'.repeat(65))).toThrow(
      'Invalid registry JSON',
    );
    expect(parseRegistry(content)).toEqual(fixture());
    expect(() => parseRegistry('{"a":"escaped \\" quoted", "b":"a"}')).toThrow(
      'Invalid registry.',
    );
  });
});
