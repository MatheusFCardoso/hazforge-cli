import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { describe, expect, it } from 'vitest';

const executable = fileURLToPath(
  new URL('../../dist/index.js', import.meta.url),
);
const metadata: { version: string } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);

function run(args: string[] = [], overrides: NodeJS.ProcessEnv = {}) {
  const env = { ...process.env, ...overrides };
  delete env.FORCE_COLOR;
  const result = spawnSync(process.execPath, [executable, ...args], {
    encoding: 'utf8',
    env,
    timeout: 5000,
    shell: false,
  });
  expect(result.error).toBeUndefined();
  expect(result.signal).toBeNull();
  return result;
}

describe('compiled executable', () => {
  it('has a valid shebang', () => {
    expect(readFileSync(executable, 'utf8')).toMatch(
      /^#!\/usr\/bin\/env node\r?\n/,
    );
  });

  it('initializes in a pipe without blocking or decorative output', () => {
    const result = run();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Usage: hazforge [options]');
    expect(result.stdout).not.toContain('Choose an action');
    expect(result.stdout).not.toContain('██');
    expect(result.stderr).toBe('');
  });

  it('shows only available options in help', () => {
    const result = run(['--help']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('--help');
    expect(result.stdout).toContain('--version');
    expect(result.stdout).toMatch(/\binit\b/);
    for (const command of ['add', 'install', 'update', 'remove', 'list'])
      expect(result.stdout).toMatch(new RegExp(`\\b${command}\\b`));
    expect(result.stderr).toBe('');
  });

  it('prints the package version exactly', () => {
    const result = run(['--version']);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`${metadata.version}\n`);
    expect(result.stderr).toBe('');
  });

  it('enables diagnostics without changing normal output', () => {
    const normal = run();
    const debug = run(['--debug']);
    expect(debug.status).toBe(0);
    expect(debug.stdout).toBe(normal.stdout);
    expect(debug.stderr).toContain('Debug: Hazforge');
    expect(debug.stderr).toBe(stripVTControlCharacters(debug.stderr));
  });

  it('keeps version output exact with debug enabled', () => {
    const result = run(['--debug', '--version']);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`${metadata.version}\n`);
    expect(result.stderr).toBe('');
  });

  it('reports parsing diagnostics without duplicating the error', () => {
    const result = run(['--debug', '--unknown']);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr.match(/Error:/g)).toHaveLength(1);
    expect(result.stderr).toContain('Debug: Argument parsing failed');
  });

  it('does not treat debug after -- as an option', () => {
    const result = run(['--', '--debug']);
    expect(result.status).toBe(1);
    expect(result.stderr).not.toContain('Debug:');
  });

  it.each([['--unknown'], ['unknown'], ['unexpected', 'extra']])(
    'rejects invalid arguments %j',
    (...args) => {
      const result = run(args);
      expect(result.status).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('Error:');
      expect(result.stderr).toContain('--help');
      expect(result.stderr).not.toContain('at file:');
    },
  );

  it.each([
    { NO_COLOR: '1' },
    { NO_COLOR: '' },
    { TERM: 'dumb' },
    { CI: 'true' },
  ])('supports plain output in %j', (env) => {
    const result = run([], env);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe(stripVTControlCharacters(result.stdout));
    expect(result.stderr).toBe('');
  });
});
