import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
const entry = fileURLToPath(new URL('../../dist/index.js', import.meta.url));
// --import accepts a module URL; a Windows drive path is parsed as a scheme.
const preload = new URL('../fixtures/registry-preload.mjs', import.meta.url)
  .href;
let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'hazforge registry '));
});
afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function run(
  args: string[],
  mode = '',
  overrides: NodeJS.ProcessEnv = {},
) {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NO_COLOR: '1',
    HAZFORGE_FIXTURE_MODE: mode,
    ...overrides,
  };
  delete env.FORCE_COLOR;
  const child = spawn(process.execPath, ['--import', preload, entry, ...args], {
    cwd: directory,
    env,
    shell: false,
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (data: Buffer) => {
    stdout += data.toString();
  });
  child.stderr.on('data', (data: Buffer) => {
    stderr += data.toString();
  });
  const timer = setTimeout(() => child.kill(), 15_000);
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      child.on('error', reject);
      child.on('close', (code, signal) =>
        signal ? reject(new Error(`Unexpected ${signal}`)) : resolve(code),
      );
    });
    return { code, stdout, stderr };
  } finally {
    clearTimeout(timer);
  }
}

describe('compiled registry commands without external services', () => {
  it.each([
    ['search', '--help'],
    ['info', '--help'],
  ])('shows usage for %j without fetching', async (...args) => {
    const result = await run(args, 'network');
    expect(result.code).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('Usage: hazforge');
  });
  it('lists all skills in stable order outside a project without creating files', async () => {
    const result = await run(['search']);
    expect(result.code).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toContain('java-api-logging-standards    v0.10.0');
    expect(result.stdout.indexOf('another-skill')).toBeLessThan(
      result.stdout.indexOf('java-api'),
    );
    expect(result.stdout).toContain('2 skills found.');
    expect(result.stdout).not.toMatch(/runes|ᚠ|╔/u);
    expect(result.stdout).not.toContain(String.fromCharCode(27));
    expect(await readdir(directory)).toEqual([]);
  });
  it.each(['java', 'LOGGING'])('searches %s', async (term) => {
    const result = await run(['search', term]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('1 skill found.');
  });
  it('reports empty results and empty catalogs successfully, sanitizing the term', async () => {
    const result = await run(['search', 'python\u001b[31m\n']);
    expect(result.code).toBe(0);
    expect(result.stderr).toBe('');
    expect(result.stdout).toBe('No skills found matching "python".\n');
    expect((await run(['search'], 'empty')).stdout).toBe(
      'No skills are currently published.\n',
    );
  });
  it('resolves latest and exact historical entries without modifying an existing manifest', async () => {
    const manifest = '{"preserve":"exact bytes"}\n';
    await writeFile(join(directory, 'anvil.json'), manifest);
    const latest = await run(['info', 'java-api-logging-standards']);
    expect(latest.code).toBe(0);
    expect(latest.stdout).toContain('Selected version: 0.10.0');
    expect(latest.stdout.indexOf('- 0.10.0')).toBeLessThan(
      latest.stdout.indexOf('- 0.9.0'),
    );
    const old = await run(['info', 'java-api-logging-standards@0.1.0']);
    expect(old.code).toBe(0);
    expect(old.stderr).toBe('');
    expect(old.stdout).toContain('Commit: ' + 'a'.repeat(40));
    expect(old.stdout).toContain('Path: old-logging-skill');
    expect(await readFile(join(directory, 'anvil.json'), 'utf8')).toBe(
      manifest,
    );
    expect(await readdir(directory)).toEqual(['anvil.json']);
  });
  it.each([
    ['info'],
    ['info', 'bad@'],
    ['info', 'unknown'],
    ['info', 'java-api-logging-standards@99.0.0'],
    ['search', 'one', 'two'],
  ])('rejects invalid or unavailable references %j', async (...args) => {
    const result = await run(args);
    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('Error:');
    expect(result.stderr).not.toMatch(/\n\s+at /);
    expect(await readdir(directory)).toEqual([]);
  });
  it.each(['network', 'http', 'invalid', 'schema', 'duplicate'])(
    'reports %s through the error boundary',
    async (mode) => {
      const result = await run(['search'], mode);
      expect(result.code).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('Error:');
      expect(result.stderr).not.toMatch(/\n\s+at /);
    },
  );
  it('retains diagnostics only with --debug', async () => {
    const result = await run(['--debug', 'search'], 'network');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Fixture DNS failure');
    expect(result.stderr).toContain('ENOTFOUND');
    expect(result.stdout).toBe('');
  });
  it('exits with 130 on cancellation while requesting', async () => {
    const result = await run(['search'], 'cancel');
    expect(result).toEqual({
      code: 130,
      stdout: '',
      stderr: 'Warning: Cancelled.\n',
    });
    expect(await readdir(directory)).toEqual([]);
  });
  it('times out the compiled request', async () => {
    const result = await run(['search'], 'timeout');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('timed out');
    expect(result.stdout).toBe('');
  }, 20_000);
  it.each([{ CI: 'true' }, { TERM: 'dumb' }, { NO_COLOR: '' }])(
    'keeps %j technical and deterministic',
    async (env) => {
      const result = await run(['search'], '', env);
      expect(result.code).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).not.toMatch(/runes|╔|Choose/u);
      expect(result.stdout).not.toContain(String.fromCharCode(27));
    },
  );
});

describe('compiled versioned skill descriptions', () => {
  it('uses current and historical metadata without creating files', async () => {
    const latest = await run(['info', 'java-api-logging-standards']);
    expect(latest.code).toBe(0);
    expect(latest.stderr).toBe('');
    expect(latest.stdout).toContain(
      'Current logging guidance from version 0.10.0.',
    );
    const old = await run(['info', 'java-api-logging-standards@0.1.0']);
    expect(old.code).toBe(0);
    expect(old.stderr).toBe('');
    expect(old.stdout).toContain(
      'Historical logging guidance from version 0.1.0.',
    );
    expect(old.stdout).not.toContain('Current logging');
    expect(await readdir(directory)).toEqual([]);
  });
  it.each([
    'metadata-http',
    'metadata-missing',
    'metadata-invalid',
    'metadata-size',
  ])('warns and preserves registry output for %s', async (mode) => {
    const manifest = 'untouched manifest bytes';
    await writeFile(join(directory, 'anvil.json'), manifest);
    const result = await run(
      ['info', 'java-api-logging-standards@0.1.0'],
      mode,
    );
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Description: Unavailable');
    expect(result.stdout).toContain('Path: old-logging-skill');
    expect(result.stderr).toContain('Warning: Skill description unavailable.');
    expect(result.stderr).not.toMatch(/\n\s+at /);
    expect(await readFile(join(directory, 'anvil.json'), 'utf8')).toBe(
      manifest,
    );
    expect(await readdir(directory)).toEqual(['anvil.json']);
  });
  it('aborts metadata retrieval with 130 instead of reporting partial success', async () => {
    const result = await run(
      ['info', 'java-api-logging-standards'],
      'metadata-cancel',
    );
    expect(result).toEqual({
      code: 130,
      stdout: '',
      stderr: 'Warning: Cancelled.\n',
    });
    expect(await readdir(directory)).toEqual([]);
  });
  it('keeps metadata timeout nonfatal', async () => {
    const result = await run(
      ['info', 'java-api-logging-standards'],
      'metadata-timeout',
    );
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Description: Unavailable');
    expect(result.stderr).toContain('Skill metadata request timed out');
  }, 20_000);
});
