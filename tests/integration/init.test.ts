import { execFile, spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify, stripVTControlCharacters } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const executable = fileURLToPath(
  new URL('../../dist/index.js', import.meta.url),
);
const execute = promisify(execFile);
let temporary: string;
let directory: string;
beforeEach(async () => {
  temporary = await fs.mkdtemp(join(tmpdir(), 'hazforge init '));
  directory = join(temporary, 'My Ánvil Project');
  await fs.mkdir(directory);
});
afterEach(async () => {
  await fs.rm(temporary, { recursive: true, force: true });
});

function run(args: string[], env: NodeJS.ProcessEnv = {}) {
  const environment = { ...process.env, ...env };
  delete environment.FORCE_COLOR;
  const result = spawnSync(process.execPath, [executable, ...args], {
    cwd: directory,
    env: environment,
    encoding: 'utf8',
    timeout: 5000,
    shell: false,
  });
  expect(result.error).toBeUndefined();
  expect(result.signal).toBeNull();
  return result;
}

describe('compiled Anvil initialization', () => {
  it('shows init help without creating files', async () => {
    const result = run(['init', '--help']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Usage: hazforge init');
    expect(result.stdout).toContain('-y, --yes');
    expect(result.stderr).toBe('');
    expect(await fs.readdir(directory)).toEqual([]);
  });
  it.each(['-y', '--yes'])(
    'creates the exact default manifest with %s',
    async (flag) => {
      const result = run(['init', flag]);
      expect(result.status).toBe(0);
      expect(result.stdout).toBe(
        'Success: anvil.json and anvil.lock successfully forged.\n',
      );
      expect(result.stderr).toBe('');
      expect(await fs.readFile(join(directory, 'anvil.json'), 'utf8')).toBe(
        '{\n  "schemaVersion": 2,\n  "name": "my-anvil-project",\n  "version": "0.0.1",\n  "description": "",\n  "agents": [\n    "codex"\n  ],\n  "skills": {}\n}\n',
      );
      expect(await fs.readFile(join(directory, 'anvil.lock'), 'utf8')).toBe(
        '{\n  "lockfileVersion": 1,\n  "skills": {}\n}\n',
      );
      expect((await fs.readdir(directory)).sort()).toEqual([
        'anvil.json',
        'anvil.lock',
      ]);
      expect(await fs.readdir(temporary)).toEqual(['My Ánvil Project']);
    },
  );
  it('uses the fallback for an unusable directory name', async () => {
    directory = join(temporary, '---');
    await fs.mkdir(directory);
    expect(run(['init', '-y']).status).toBe(0);
    expect(
      JSON.parse(await fs.readFile(join(directory, 'anvil.json'), 'utf8')).name,
    ).toBe('my-project');
  });
  it.each([{}, { CI: 'true' }, { TERM: 'dumb' }])(
    'requires --yes without interaction in %j',
    async (env) => {
      const result = run(['init'], env);
      expect(result.status).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('Run hazforge init --yes');
      expect(result.stderr).not.toContain('\n    at ');
      expect(await fs.readdir(directory)).toEqual([]);
    },
  );
  it.each([
    { CI: 'true' },
    { CI: 'true', HAZFORGE_ASCII: '1' },
    { NO_COLOR: '' },
    { NO_COLOR: '1' },
    { TERM: 'dumb' },
  ])('creates plain output without prompts in %j', (env) => {
    const result = run(['init', '--yes'], env);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(stripVTControlCharacters(result.stdout));
    expect(result.stdout).not.toMatch(/██|Project name|Choose an action/);
    expect(result.stdout).toBe(
      'Success: anvil.json and anvil.lock successfully forged.\n',
    );
    expect(result.stderr).toBe('');
  });
  it.each([
    ['init', '--force'],
    ['init', '--unknown'],
    ['init', 'extra'],
    ['init', '--yes', 'extra'],
  ])('rejects invalid arguments %j without files', async (...args) => {
    const result = run(args);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('Error:');
    expect(await fs.readdir(directory)).toEqual([]);
  });
  it('preserves an existing invalid manifest byte for byte', async () => {
    await fs.writeFile(join(directory, 'anvil.json'), 'original invalid JSON');
    const result = run(['init', '-y']);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('already exists');
    expect(result.stderr).not.toMatch(/\n\s+at /);
    expect(await fs.readFile(join(directory, 'anvil.json'), 'utf8')).toBe(
      'original invalid JSON',
    );
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it.each([
    ['--debug', 'init', '-y'],
    ['init', '-y', '--debug'],
  ])('keeps diagnostics on stderr with %j', (...args) => {
    const result = run(args);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Success:');
    expect(result.stdout).not.toContain('Debug:');
    expect(result.stderr).toContain('Debug: Creating anvil.json');
  });
  it('preserves underlying causes only in debug mode', async () => {
    await fs.writeFile(join(directory, 'anvil.json'), '{}');
    const normal = run(['init', '-y']);
    const debug = run(['init', '-y', '--debug']);
    expect(normal.stderr).not.toMatch(/\n\s+at /);
    expect(debug.status).toBe(1);
    expect(debug.stdout).toBe('');
    expect(debug.stderr).toContain('Debug:');
    expect(debug.stderr).toMatch(/\n\s+at /);
  });
  it('allows only one concurrent compiled initializer to succeed', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () =>
        execute(process.execPath, [executable, 'init', '-y'], {
          cwd: directory,
          timeout: 5000,
        }),
      ),
    );
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    for (const result of results) {
      if (result.status === 'rejected')
        expect(result.reason).toMatchObject({
          code: 1,
          stdout: '',
          stderr: expect.stringContaining('already exists'),
        });
    }
    expect(
      JSON.parse(await fs.readFile(join(directory, 'anvil.json'), 'utf8'))
        .schemaVersion,
    ).toBe(2);
    expect((await fs.readdir(directory)).sort()).toEqual([
      'anvil.json',
      'anvil.lock',
    ]);
  });
});
