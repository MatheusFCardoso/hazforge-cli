import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const entry = fileURLToPath(new URL('../../dist/index.js', import.meta.url));
const preload = new URL('../fixtures/skills-preload.mjs', import.meta.url).href;
let directory: string;
beforeEach(async () => {
  directory = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), 'hazforge compiled lock ')),
  );
});
afterEach(async () => {
  await fs.rm(directory, { recursive: true, force: true });
});

async function run(
  args: string[],
  mode = '',
  overrides: NodeJS.ProcessEnv = {},
) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of ['CI', 'FORCE_COLOR', 'NO_COLOR', 'HAZFORGE_ASCII', 'TERM'])
    delete env[key];
  Object.assign(env, overrides, { HAZFORGE_SKILL_FIXTURE: mode });
  const child = spawn(process.execPath, ['--import', preload, entry, ...args], {
    cwd: directory,
    env,
    shell: false,
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (value: Buffer) => (stdout += value.toString()));
  child.stderr.on('data', (value: Buffer) => (stderr += value.toString()));
  const timer = setTimeout(() => child.kill(), 15_000);
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      child.on('error', reject);
      child.on('close', resolve);
    });
    return { code, stdout, stderr };
  } finally {
    clearTimeout(timer);
  }
}
async function metadata() {
  const read = async (name: string) => {
    const path = join(directory, name);
    const stat = await fs.stat(path);
    return { bytes: await fs.readFile(path), mtimeMs: stat.mtimeMs };
  };
  return { manifest: await read('anvil.json'), lock: await read('anvil.lock') };
}
const skillFile = () => join(directory, '.agents/skills/rune-one/SKILL.md');

describe('compiled anvil.lock workflow', () => {
  it('documents the frozen option in install help', async () => {
    const result = await run(['install', '--help']);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('--frozen-lockfile');
    expect(result.stdout).toContain('never modify anvil.json or anvil.lock');
  });
  it('initializes, adds and restores from pinned sources without the registry', async () => {
    expect((await run(['init', '--yes'])).code).toBe(0);
    expect((await run(['add', 'rune-one@0.1.0'])).code).toBe(0);
    await fs.rm(join(directory, '.agents'), { recursive: true });
    const before = await metadata();
    const frozen = await run(
      ['install', '--frozen-lockfile'],
      'registry-offline',
    );
    expect(frozen).toEqual({
      code: 0,
      stdout:
        'Success: rune-one@0.1.0 installed.\nInfo: 1 installed, 0 unchanged, 0 not found, 0 failed.\n',
      stderr: '',
    });
    expect(await fs.readFile(skillFile(), 'utf8')).toContain('0.1.0');
    expect(await metadata()).toEqual(before);
    const standard = await run(['install'], 'registry-offline');
    expect(standard).toMatchObject({
      code: 0,
      stdout:
        'Success: rune-one@0.1.0 already installed.\nInfo: 0 installed, 1 unchanged, 0 not found, 0 failed.\n',
    });
    expect(await metadata()).toEqual(before);
  });
  it('fails frozen installation without a lockfile and creates nothing', async () => {
    await run(['init', '--yes']);
    await fs.unlink(join(directory, 'anvil.lock'));
    const result = await run(['install', '--frozen-lockfile']);
    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe(
      "Error: Frozen installation requires anvil.lock. Run 'hazforge install' without --frozen-lockfile to generate it, then commit anvil.json and anvil.lock.\n",
    );
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it('fails frozen installation for stale or malformed lockfiles without changes', async () => {
    await run(['init', '--yes']);
    await run(['add', 'rune-one@0.1.0']);
    const manifest = JSON.parse(
      await fs.readFile(join(directory, 'anvil.json'), 'utf8'),
    );
    manifest.skills['rune-two'] = { version: '0.1.0', agents: ['codex'] };
    await fs.writeFile(
      join(directory, 'anvil.json'),
      JSON.stringify(manifest, null, 2) + '\n',
    );
    const before = await metadata();
    const stale = await run(['install', '--frozen-lockfile']);
    expect(stale.code).toBe(1);
    expect(stale.stderr).toContain(
      'anvil.lock is not synchronized with anvil.json (missing: rune-two)',
    );
    expect(await metadata()).toEqual(before);
    await fs.writeFile(
      join(directory, 'anvil.lock'),
      '{"lockfileVersion":1,"lockfileVersion":1,"skills":{}}',
    );
    const malformed = await run(['install', '--frozen-lockfile']);
    expect(malformed.code).toBe(1);
    expect(malformed.stderr).toContain('Invalid JSON in anvil.lock');
    expect(malformed.stderr).not.toMatch(/\n\s+at /);
  });
  it('reconciles a stale lockfile with a standard install', async () => {
    await run(['init', '--yes']);
    await run(['add', 'rune-one@0.1.0']);
    const manifest = JSON.parse(
      await fs.readFile(join(directory, 'anvil.json'), 'utf8'),
    );
    manifest.skills['rune-two'] = { version: '0.1.0', agents: ['codex'] };
    await fs.writeFile(
      join(directory, 'anvil.json'),
      JSON.stringify(manifest, null, 2) + '\n',
    );
    const result = await run(['install']);
    expect(result.stdout).toBe(
      'Success: rune-one@0.1.0 already installed.\nSuccess: rune-two@0.1.0 installed.\nSuccess: Anvil Lock updated.\nInfo: 1 installed, 1 unchanged, 0 not found, 0 failed.\n',
    );
    expect((await run(['install', '--frozen-lockfile'])).code).toBe(0);
  });
  it('reports integrity mismatches of installed skills on stderr', async () => {
    await run(['init', '--yes']);
    await run(['add', 'rune-one@0.1.0']);
    await fs.writeFile(skillFile(), 'edited');
    const before = await metadata();
    const result = await run(['install', '--frozen-lockfile']);
    expect(result.code).toBe(1);
    expect(result.stderr).toBe(
      'Error: rune-one: Local skill differs from the integrity recorded in anvil.lock. Preserve your changes before retrying.\n',
    );
    expect(await fs.readFile(skillFile(), 'utf8')).toBe('edited');
    expect(await metadata()).toEqual(before);
  });
  it.each([{ NO_COLOR: '1' }, { HAZFORGE_ASCII: '1' }, { CI: 'true' }])(
    'keeps frozen output plain in %j',
    async (env) => {
      await run(['init', '--yes']);
      const result = await run(['install', '--frozen-lockfile'], '', env);
      expect(result).toEqual({
        code: 0,
        stdout: 'Info: No declared skills to install.\n',
        stderr: '',
      });
      expect(stripVTControlCharacters(result.stdout)).toBe(result.stdout);
    },
  );
});
