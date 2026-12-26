import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAnvil } from '../../src/domain/anvil.js';
import {
  compareLock,
  createLock,
  withLockEntry,
  withoutLockEntries,
} from '../../src/domain/lockfile.js';
import type { AnvilLock, LockEntry } from '../../src/domain/lockfile.js';
import {
  parseLock,
  serializeLock,
  validateLock,
} from '../../src/schemas/lockfile-schema.js';
import { computeSkillIntegrity } from '../../src/infrastructure/skills/skill-integrity.js';
import {
  verifiedLocalIntegrity,
  verifyLockedSkill,
} from '../../src/infrastructure/filesystem/skill-filesystem.js';
import { parseSkillTree } from '../../src/schemas/skill-tree.js';
import { fixture } from '../fixtures/skill-fixture.js';

const entry = (version = '0.1.0'): LockEntry => ({
  version,
  commit: 'a'.repeat(40),
  path: 'rune-one',
  integrity: `sha256-${'A'.repeat(43)}=`,
});
const lock = (skills: Record<string, LockEntry> = {}) =>
  JSON.stringify({ lockfileVersion: 1, skills });
const files = (entries: Record<string, string | number[]>) =>
  new Map(
    Object.entries(entries).map(([path, content]) => [
      path,
      typeof content === 'string'
        ? Buffer.from(content, 'utf8')
        : Buffer.from(content),
    ]),
  );

describe('anvil.lock schema', () => {
  it('accepts a strict lockfile v1 entry', () => {
    expect(parseLock(lock({ 'rune-one': entry() }))).toEqual({
      lockfileVersion: 1,
      skills: { 'rune-one': entry() },
    });
  });
  it.each([
    ['unsupported version', JSON.stringify({ lockfileVersion: 2, skills: {} })],
    ['missing version', JSON.stringify({ skills: {} })],
    [
      'unknown root field',
      JSON.stringify({ lockfileVersion: 1, skills: {}, extra: true }),
    ],
    [
      'unknown entry field',
      lock({
        'rune-one': { ...entry(), url: 'https://example.test' } as never,
      }),
    ],
    ['range version', lock({ 'rune-one': entry('^0.1.0') })],
    ['prerelease version', lock({ 'rune-one': entry('0.1.0-beta.1') })],
    ['short commit', lock({ 'rune-one': { ...entry(), commit: 'abc1234' } })],
    [
      'uppercase commit',
      lock({ 'rune-one': { ...entry(), commit: 'A'.repeat(40) } }),
    ],
    [
      'nested path',
      lock({ 'rune-one': { ...entry(), path: 'skills/rune-one' } }),
    ],
    ['traversal path', lock({ 'rune-one': { ...entry(), path: '../x' } })],
    [
      'absolute path',
      lock({ 'rune-one': { ...entry(), path: '/etc/passwd' } }),
    ],
    ['invalid ID', lock({ 'Rune One': entry() })],
    [
      'unprefixed digest',
      lock({ 'rune-one': { ...entry(), integrity: 'A'.repeat(43) + '=' } }),
    ],
    [
      'unpadded digest',
      lock({
        'rune-one': { ...entry(), integrity: `sha256-${'A'.repeat(43)}` },
      }),
    ],
    [
      'URL-safe digest',
      lock({
        'rune-one': { ...entry(), integrity: `sha256-${'-'.repeat(43)}=` },
      }),
    ],
    [
      'other algorithm',
      lock({
        'rune-one': { ...entry(), integrity: `sha512-${'A'.repeat(43)}=` },
      }),
    ],
  ])('rejects %s', (_name, content) => {
    expect(() => parseLock(content)).toThrow(/Invalid anvil\.lock/);
  });
  it('rejects invalid JSON and duplicate keys at any depth', () => {
    expect(() => parseLock('{')).toThrow('Invalid JSON in anvil.lock');
    expect(() =>
      parseLock('{"lockfileVersion":1,"lockfileVersion":1,"skills":{}}'),
    ).toThrow('duplicate keys');
    const body = JSON.stringify(entry());
    expect(() =>
      parseLock(
        `{"lockfileVersion":1,"skills":{"rune-one":${body},"rune-one":${body}}}`,
      ),
    ).toThrow('duplicate keys');
    expect(() =>
      parseLock(
        `{"lockfileVersion":1,"skills":{"rune-one":${body.replace('}', ',"version":"0.1.0"}')}}}`,
      ),
    ).toThrow('duplicate keys');
  });
  it('explains how to recover from an invalid lockfile', () => {
    expect(() => validateLock({ lockfileVersion: 9, skills: {} })).toThrow(
      'Restore anvil.lock from version control',
    );
  });
});

describe('deterministic serialization', () => {
  it('sorts IDs, fixes field order and ends with one LF', () => {
    const scrambled = {
      skills: {
        zeta: {
          integrity: entry().integrity,
          path: 'zeta',
          commit: 'b'.repeat(40),
          version: '1.0.0',
        },
        alpha: entry(),
      },
      lockfileVersion: 1,
    } as unknown as AnvilLock;
    const text = serializeLock(scrambled);
    expect(text).toBe(
      `{\n  "lockfileVersion": 1,\n  "skills": {\n    "alpha": {\n      "version": "0.1.0",\n      "commit": "${'a'.repeat(40)}",\n      "path": "rune-one",\n      "integrity": "${entry().integrity}"\n    },\n    "zeta": {\n      "version": "1.0.0",\n      "commit": "${'b'.repeat(40)}",\n      "path": "zeta",\n      "integrity": "${entry().integrity}"\n    }\n  }\n}\n`,
    );
    expect(text).not.toContain('\r');
    expect(serializeLock(parseLock(text))).toBe(text);
  });
  it('serializes an empty lockfile and refuses invalid input', () => {
    expect(serializeLock(createLock())).toBe(
      '{\n  "lockfileVersion": 1,\n  "skills": {}\n}\n',
    );
    expect(() =>
      serializeLock({ lockfileVersion: 1, skills: { x: entry('latest') } }),
    ).toThrow('Invalid anvil.lock');
  });
});

describe('manifest and lockfile agreement', () => {
  const manifest = (skills: Record<string, string>) => ({
    ...createAnvil({ name: 'forge', version: '1.0.0', description: '' }),
    skills: Object.fromEntries(
      Object.entries(skills).map(([id, version]) => [
        id,
        { version, agents: ['codex' as const] },
      ]),
    ),
  });
  it('requires exact IDs and versions', () => {
    const current = withLockEntry(createLock(), 'rune-one', entry());
    expect(compareLock(manifest({ 'rune-one': '0.1.0' }), current)).toEqual({
      synchronized: true,
      missing: [],
      changed: [],
      obsolete: [],
    });
    expect(
      compareLock(
        manifest({ 'rune-one': '0.2.0', 'rune-two': '0.1.0' }),
        withLockEntry(current, 'old', entry()),
      ),
    ).toEqual({
      synchronized: false,
      missing: ['rune-two'],
      changed: ['rune-one'],
      obsolete: ['old'],
    });
  });
  it('ignores inherited object names and removes entries immutably', () => {
    expect(
      compareLock(manifest({ constructor: '0.1.0' }), createLock()),
    ).toMatchObject({ missing: ['constructor'] });
    const current = withLockEntry(createLock(), 'rune-one', entry());
    expect(withoutLockEntries(current, ['rune-one']).skills).toEqual({});
    expect(current.skills).toHaveProperty('rune-one');
  });
});

describe('canonical skill integrity v1', () => {
  it.each([
    ['no files', {}, 'sha256-bhpg8ceoHscHME8dK70Ilu4FlM+zh1O3qkan0jyxdgM='],
    [
      'one file',
      { 'SKILL.md': 'hello\n' },
      'sha256-fFgYkqy7uvrW9MRTZx9PtA4OMUkuV9M1aIxf5Cl794c=',
    ],
    [
      'nested binary files',
      { 'SKILL.md': '# x', 'b.txt': 'B', 'a/z.bin': [0, 255, 13, 10] },
      'sha256-t75KeNXBRu2TDk6Y/7EeS0uC95RIwAR+ZaEdy8moyj4=',
    ],
    [
      'UTF-8 byte order rather than UTF-16 order',
      { '\u{1F600}.md': '2', '\uFF21.md': '1' },
      'sha256-vj6DGxFg3H/FF/SVvOhCPxKtaQI2I36fUSL8YpQxqWY=',
    ],
  ])('matches the fixed vector for %s', (_name, input, expected) => {
    expect(computeSkillIntegrity(files(input))).toBe(expected);
  });
  it('is independent of enumeration order', () => {
    const forward = files({ 'SKILL.md': 'a', 'x/y.md': 'b', 'c.md': 'c' });
    const reverse = new Map([...forward].reverse());
    expect(computeSkillIntegrity(reverse)).toBe(computeSkillIntegrity(forward));
  });
  it('changes with paths, bytes and line endings but preserves case', () => {
    const base = computeSkillIntegrity(files({ 'SKILL.md': 'a\n' }));
    expect(computeSkillIntegrity(files({ 'skill.md': 'a\n' }))).not.toBe(base);
    expect(computeSkillIntegrity(files({ 'SKILL.md': 'a\r\n' }))).not.toBe(
      base,
    );
    expect(computeSkillIntegrity(files({ 'SKILL.md': 'b\n' }))).not.toBe(base);
    // Length prefixes keep path/content boundaries unambiguous.
    expect(computeSkillIntegrity(files({ ab: 'c' }))).not.toBe(
      computeSkillIntegrity(files({ a: 'bc' })),
    );
  });
  it.each([
    ['traversal', { '../x': 'a' }],
    ['backslash', { 'a\\b': 'a' }],
    ['case collision', { 'README.md': 'a', 'readme.md': 'b' }],
    ['normalization collision', { 'e\u0301.md': 'a', '\u00e9.md': 'b' }],
    ['non-NFC path', { 'e\u0301.md': 'a' }],
    ['reserved Windows name', { 'con.txt': 'a' }],
  ])('rejects %s paths', (_name, input) => {
    expect(() => computeSkillIntegrity(files(input))).toThrow(
      /Unsafe|Colliding|Non-portable/,
    );
  });
});

describe('local integrity verification', () => {
  let directory: string;
  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'hazforge integrity '));
    await fs.mkdir(join(directory, 'nested/deep'), { recursive: true });
    await fs.writeFile(join(directory, 'SKILL.md'), '# Skill\n');
    await fs.writeFile(
      join(directory, 'nested/deep/data.bin'),
      Buffer.from([0, 1, 2]),
    );
  });
  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });
  const expected = () =>
    computeSkillIntegrity(
      new Map([
        ['SKILL.md', Buffer.from('# Skill\n')],
        ['nested/deep/data.bin', Buffer.from([0, 1, 2])],
      ]),
    );
  it('accepts matching content and returns the inspected tree', async () => {
    const tree = await verifyLockedSkill(directory, expected());
    expect(tree.files.map((file) => file.path).sort()).toEqual([
      'SKILL.md',
      'nested/deep/data.bin',
    ]);
  });
  it.each(['bytes', 'additional file', 'missing file', 'empty directory'])(
    'detects a changed %s',
    async (kind) => {
      if (kind === 'bytes')
        await fs.writeFile(join(directory, 'SKILL.md'), '#');
      if (kind === 'additional file')
        await fs.writeFile(join(directory, 'extra'), '');
      if (kind === 'missing file')
        await fs.unlink(join(directory, 'nested/deep/data.bin'));
      if (kind === 'empty directory') await fs.mkdir(join(directory, 'empty'));
      await expect(
        verifyLockedSkill(directory, expected()),
      ).rejects.toMatchObject({ code: 'modified' });
    },
  );
  it('rejects symbolic links and hard links instead of following them', async () => {
    const outside = await fs.mkdtemp(join(tmpdir(), 'hazforge outside '));
    try {
      await fs.writeFile(join(outside, 'secret'), 'x');
      await fs.symlink(outside, join(directory, 'link'), 'junction');
      await expect(verifyLockedSkill(directory, expected())).rejects.toThrow(
        'Unsafe',
      );
      await fs.unlink(join(directory, 'link'));
      await fs.link(join(directory, 'SKILL.md'), join(outside, 'hard'));
      await expect(verifyLockedSkill(directory, expected())).rejects.toThrow(
        'Unsafe',
      );
    } finally {
      await fs.rm(outside, { recursive: true, force: true });
    }
  });
  it.runIf(process.platform !== 'win32')('rejects special files', async () => {
    const { execFileSync } = await import('node:child_process');
    execFileSync('mkfifo', [join(directory, 'pipe')]);
    await expect(verifyLockedSkill(directory, expected())).rejects.toThrow(
      'Unsafe',
    );
  });
  it('derives a digest only after matching the published tree', async () => {
    const root = await fs.mkdtemp(join(tmpdir(), 'hazforge release '));
    try {
      const commit = 'a'.repeat(40);
      const tree = parseSkillTree(fixture.trees[commit], 'historical-rune');
      for (const path of tree.directories)
        await fs.mkdir(join(root, path), { recursive: true });
      const content = new Map<string, Uint8Array>();
      for (const file of tree.files) {
        const bytes = Buffer.from(
          fixture.files[`${commit}/historical-rune/${file.path}`]!,
          'base64',
        );
        content.set(file.path, bytes);
        await fs.writeFile(join(root, file.path), bytes, {
          mode: file.executable ? 0o755 : 0o644,
        });
      }
      expect(await verifiedLocalIntegrity(root, tree)).toBe(
        computeSkillIntegrity(content),
      );
      await fs.writeFile(join(root, 'SKILL.md'), 'tampered');
      await expect(verifiedLocalIntegrity(root, tree)).rejects.toMatchObject({
        code: 'modified',
      });
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
