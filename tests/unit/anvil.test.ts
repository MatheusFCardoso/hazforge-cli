import { describe, expect, it } from 'vitest';
import { createAnvil, normalizeProjectName } from '../../src/domain/anvil.js';
import { defaultAnvilProject } from '../../src/application/initialize-anvil.js';
import {
  anvilSchema,
  parseAnvil,
  validateAnvil,
} from '../../src/schemas/anvil-schema.js';

const valid = () =>
  createAnvil({ name: 'my-project', version: '0.0.1', description: '' });

describe('Anvil contract', () => {
  it('generates independent defaults and preserves field order', () => {
    const defaults = defaultAnvilProject('/work/My Project');
    expect(defaults).toEqual({
      name: 'my-project',
      version: '0.0.1',
      description: '',
    });
    expect(valid()).toEqual({
      schemaVersion: 2,
      ...defaults,
      agents: [],
      skills: {},
    });
    expect(Object.keys(valid())).toEqual([
      'schemaVersion',
      'name',
      'version',
      'description',
      'agents',
      'skills',
    ]);
    const first = valid();
    first.agents.push('example');
    expect(valid().agents).toEqual([]);
  });

  it.each([
    ['Payment API', 'payment-api'],
    ['Árvore Déjà Vu', 'arvore-deja-vu'],
    ['--foo__bar!!', 'foo-bar'],
    ['123', '123'],
    ['a--b', 'a--b'],
    ['中文', 'my-project'],
    ['', 'my-project'],
    ['---', 'my-project'],
  ])('normalizes %j to %j', (input, expected) => {
    expect(normalizeProjectName(input)).toBe(expected);
  });

  it.each(['a', 'payment-api', '1', 'a--b', '123'])(
    'accepts project name %s',
    (name) => {
      expect(anvilSchema.safeParse({ ...valid(), name }).success).toBe(true);
    },
  );
  it.each(['', 'Upper', '-a', 'a-', 'a_b', '@a/b', '../a', 'a\n', 'á', 'a b'])(
    'rejects project name %j',
    (name) => {
      expect(() => validateAnvil({ ...valid(), name })).toThrow(
        'Invalid anvil.json',
      );
    },
  );

  it.each([
    '0.0.1',
    '1.2.3',
    '1.0.0-beta.1',
    '1.0.0+build.01',
    '1.0.0-0',
    '1.0.0-01a+linux',
  ])('accepts exact SemVer %s', (version) => {
    expect(validateAnvil({ ...valid(), version }).version).toBe(version);
  });
  it.each([
    '1',
    '1.0',
    'v1.0.0',
    '^1.0.0',
    '~1.0.0',
    '*',
    '01.0.0',
    '1.02.3',
    '1.0.0-01',
    '1.0.0-',
    '1.0.0+',
    '1.0.0\n',
    ' 1.0.0',
    '1.0.0-a..b',
  ])('rejects version %j', (version) => {
    expect(() => validateAnvil({ ...valid(), version })).toThrow(
      'Semantic Version',
    );
  });

  it('accepts future collections without implementing integrations', () => {
    expect(
      validateAnvil({
        ...valid(),
        schemaVersion: 1,
        agents: ['future-agent'],
        skills: { 'java-api': '0.1.0' },
      }).skills,
    ).toEqual({ 'java-api': { version: '0.1.0', agents: ['codex'] } });
  });
  it.each([
    { agents: {} },
    { agents: [1] },
    { skills: [] },
    { skills: null },
    { skills: { '../bad': '1.0.0' } },
    { skills: { skill: '^1.0.0' } },
    { skills: { skill: 1 } },
    { skills: { '': '1.0.0' } },
    { description: null },
    { name: 1 },
    { version: 1 },
  ])('rejects invalid field types and collections %j', (fields) => {
    expect(() =>
      validateAnvil({ ...valid(), schemaVersion: 1, ...fields }),
    ).toThrow('Invalid anvil.json');
  });

  it.each([
    'schemaVersion',
    'name',
    'version',
    'description',
    'agents',
    'skills',
  ])('requires %s', (field) => {
    const manifest: Record<string, unknown> = { ...valid() };
    delete manifest[field];
    expect(() => validateAnvil(manifest)).toThrow('Invalid anvil.json');
  });
  it.each([3, 0, 1.5, '1', null])(
    'rejects schema version %j with guidance',
    (schemaVersion) => {
      expect(() => validateAnvil({ ...valid(), schemaVersion })).toThrow(
        'supports schemaVersion 1 and 2',
      );
    },
  );
  it('rejects unknown fields and malformed JSON without leaking its contents', () => {
    expect(() => validateAnvil({ ...valid(), extra: true })).toThrow(
      'Unrecognized key',
    );
    expect(() => parseAnvil('{secret')).toThrow('Invalid JSON in anvil.json');
    expect(parseAnvil(JSON.stringify(valid()))).toEqual(valid());
    for (const value of [null, [], 1, 'text']) {
      expect(() => validateAnvil(value)).toThrow('Invalid anvil.json');
    }
  });
});
