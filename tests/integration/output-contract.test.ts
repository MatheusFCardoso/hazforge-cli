import { spawn } from 'node:child_process';
import {
  mkdirSync,
  promises as fs,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Non-interactive output contract. The expected bytes were captured from the
 * compiled CLI before the interactive output refinement (Task 0006.01). Task
 * 0007 (Anvil Lock) changed only the documented lockfile lines: the init
 * success message, "Success: Anvil Lock updated." after retained lockfile
 * writes, and the locked-integrity modification error. Only
 * the expected side receives the temporary project root and path separator;
 * the actual stdout/stderr bytes are compared without any transformation.
 */
interface ContractCase {
  stdout: string;
  stderr: string;
  exit: number;
}
const contract = JSON.parse(
  readFileSync(
    new URL('../fixtures/output-contract.json', import.meta.url),
    'utf8',
  ),
) as Record<string, ContractCase>;

const entry = fileURLToPath(new URL('../../dist/index.js', import.meta.url));
const preloads = {
  skills: new URL('../fixtures/skills-preload.mjs', import.meta.url).href,
  registry: new URL('../fixtures/registry-preload.mjs', import.meta.url).href,
};
const variants: Record<string, NodeJS.ProcessEnv> = {
  plain: {},
  nocolor: { NO_COLOR: '1' },
  ascii: { HAZFORGE_ASCII: '1' },
  ci: { CI: 'true' },
  force: { FORCE_COLOR: '3' },
};

interface Options {
  preload?: keyof typeof preloads;
  mode?: string;
}
type Setup = (directory: string) => Promise<void>;

let directory: string;
beforeEach(async () => {
  directory = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), 'hazforge output contract ')),
  );
});
afterEach(async () => {
  await fs.rm(directory, { recursive: true, force: true });
});

function run(
  args: readonly string[],
  { preload = 'skills', mode = '' }: Options = {},
  overrides: NodeJS.ProcessEnv = {},
) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of ['CI', 'FORCE_COLOR', 'NO_COLOR', 'HAZFORGE_ASCII', 'TERM'])
    delete env[key];
  Object.assign(env, overrides, {
    HAZFORGE_SKILL_FIXTURE: mode,
    HAZFORGE_FIXTURE_MODE: mode,
  });
  const child = spawn(
    process.execPath,
    ['--import', preloads[preload], entry, ...args],
    { cwd: directory, env, shell: false },
  );
  const stdout: Buffer[] = [];
  const stderr: Buffer[] = [];
  child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
  child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk));
  const timer = setTimeout(() => child.kill(), 20_000);
  return new Promise<{ code: number | null; stdout: Buffer; stderr: Buffer }>(
    (resolve, reject) => {
      child.on('error', reject);
      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({
          code,
          stdout: Buffer.concat(stdout),
          stderr: Buffer.concat(stderr),
        });
      });
    },
  );
}

const manifest = (skills: Record<string, string>, agents: string[] = []) =>
  JSON.stringify(
    {
      schemaVersion: 1,
      name: 'forge',
      version: '1.0.0',
      description: '',
      agents,
      skills,
    },
    null,
    2,
  ) + '\n';
const declare =
  (skills: Record<string, string> = {}): Setup =>
  async (root) => {
    writeFileSync(join(root, 'anvil.json'), manifest(skills));
  };
const local = (root: string, id: string, file = 'SKILL.md') => {
  mkdirSync(join(root, '.agents', 'skills', id), { recursive: true });
  writeFileSync(join(root, '.agents', 'skills', id, file), 'local');
};
const added =
  (...references: string[]): Setup =>
  async (root) => {
    await declare()(root);
    for (const reference of references)
      expect((await run(['add', reference])).code).toBe(0);
  };
const none: Setup = async () => {};

const scenarios: Record<string, [Setup, string[], Options?]> = {
  init: [none, ['init', '--yes']],
  'init-noyes': [none, ['init']],
  'search-all': [none, ['search'], { preload: 'registry' }],
  'search-term': [none, ['search', 'logging'], { preload: 'registry' }],
  'search-none': [none, ['search', 'zzz'], { preload: 'registry' }],
  'search-empty': [none, ['search'], { preload: 'registry', mode: 'empty' }],
  'search-network': [
    none,
    ['search'],
    { preload: 'registry', mode: 'network' },
  ],
  'search-cancel': [none, ['search'], { preload: 'registry', mode: 'cancel' }],
  'info-latest': [
    none,
    ['info', 'java-api-logging-standards'],
    { preload: 'registry' },
  ],
  'info-historical': [
    none,
    ['info', 'java-api-logging-standards@0.9.0'],
    { preload: 'registry' },
  ],
  'info-meta-missing': [
    none,
    ['info', 'java-api-logging-standards'],
    { preload: 'registry', mode: 'metadata-http' },
  ],
  'info-unknown': [none, ['info', 'nope'], { preload: 'registry' }],
  'info-bad-ref': [none, ['info', 'Bad@x'], { preload: 'registry' }],
  'list-empty': [declare(), ['list']],
  'list-nomanifest': [none, ['list']],
  'list-states': [
    async (root) => {
      writeFileSync(
        join(root, 'anvil.json'),
        manifest({ 'rune-one': '0.2.0', missing: '0.1.0' }),
      );
      local(root, 'rune-one');
      local(root, 'local-only');
    },
    ['list'],
  ],
  add: [declare(), ['add', 'rune-one']],
  'add-historical': [declare(), ['add', 'rune-one@0.1.0']],
  'add-present': [added('rune-one'), ['add', 'rune-one']],
  'add-unmanaged': [
    async (root) => {
      await declare()(root);
      local(root, 'rune-one');
    },
    ['add', 'rune-one'],
  ],
  'add-badversion': [declare(), ['add', 'rune-one@99.0.0']],
  'add-corrupt': [declare(), ['add', 'rune-one'], { mode: 'corrupt' }],
  'add-manifest-write': [
    declare(),
    ['add', 'rune-one'],
    { mode: 'manifest-write' },
  ],
  'add-cancel-commit': [
    declare(),
    ['add', 'rune-one'],
    { mode: 'cancel-commit' },
  ],
  install: [declare({ 'rune-one': '0.1.0', 'rune-two': '0.2.0' }), ['install']],
  'install-none': [declare(), ['install']],
  'install-mixed': [
    async (root) => {
      await added('rune-one')(root);
      writeFileSync(
        join(root, 'anvil.json'),
        manifest({ 'rune-one': '0.2.0', 'rune-two': '0.1.0' }, ['codex']),
      );
    },
    ['install'],
  ],
  'install-partial': [
    declare({ 'rune-one': '0.1.0', 'rune-two': '99.0.0', ghost: '0.1.0' }),
    ['install'],
  ],
  'install-cancel-second': [
    declare({ 'rune-one': '0.1.0', 'rune-two': '0.1.0' }),
    ['install'],
    { mode: 'cancel-second' },
  ],
  'update-one': [added('rune-one@0.1.0'), ['update', 'rune-one']],
  'update-all': [added('rune-one@0.1.0', 'rune-two'), ['update']],
  'update-current': [added('rune-one'), ['update']],
  'update-none': [declare(), ['update']],
  'update-modified': [
    async (root) => {
      await added('rune-one@0.1.0')(root);
      local(root, 'rune-one', 'mine.txt');
    },
    ['update'],
  ],
  'update-write-fail': [
    added('rune-one@0.1.0'),
    ['update'],
    { mode: 'manifest-write' },
  ],
  remove: [added('rune-one'), ['remove', 'rune-one']],
  'remove-missing-dir': [
    declare({ missing: '0.1.0' }),
    ['remove', 'missing'],
    { mode: 'network' },
  ],
  'remove-undeclared': [declare(), ['remove', 'rune-one']],
  'remove-modified': [
    async (root) => {
      await added('rune-one')(root);
      local(root, 'rune-one', 'mine.txt');
    },
    ['remove', 'rune-one'],
  ],
};

function expected(text: string): Buffer {
  return Buffer.from(
    text.replaceAll('{{ROOT}}', directory).replaceAll('{{SEP}}', sep),
    'utf8',
  );
}

describe('non-interactive output contract of the compiled CLI', () => {
  it('covers every captured contract case', () => {
    for (const key of Object.keys(contract)) {
      const [variant, name] = key.split('--') as [string, string];
      expect(variants[variant], key).toBeDefined();
      expect(scenarios[name], key).toBeDefined();
    }
  });
  it.each(Object.keys(contract))(
    'preserves stdout, stderr and exit code byte for byte: %s',
    async (key) => {
      const [variant, name] = key.split('--') as [string, string];
      const [setup, args, options] = scenarios[name]!;
      const expectation = contract[key]!;
      await setup(directory);
      const result = await run(args, options, variants[variant]);
      expect(result.code).toBe(expectation.exit);
      expect(result.stdout.toString('utf8')).toBe(
        expected(expectation.stdout).toString('utf8'),
      );
      expect(result.stderr.toString('utf8')).toBe(
        expected(expectation.stderr).toString('utf8'),
      );
      expect(result.stdout.equals(expected(expectation.stdout))).toBe(true);
      expect(result.stderr.equals(expected(expectation.stderr))).toBe(true);
    },
    30_000,
  );
  it('keeps successful non-interactive output unchanged with --debug', async () => {
    await declare()(directory);
    const result = await run(['--debug', 'add', 'rune-one']);
    expect(result.code).toBe(0);
    expect(result.stdout.equals(expected(contract['plain--add']!.stdout))).toBe(
      true,
    );
    expect(result.stderr.length).toBe(0);
  }, 30_000);
});
