import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAnvil } from '../../src/domain/anvil.js';

const entry = fileURLToPath(new URL('../../dist/index.js', import.meta.url));
const preload = new URL('../fixtures/skills-preload.mjs', import.meta.url).href;
let directory: string;
beforeEach(async () => {
  directory = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), 'hazforge compiled skills ')),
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
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NO_COLOR: '1',
    HAZFORGE_SKILL_FIXTURE: mode,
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
  child.stdout.on('data', (value: Buffer) => {
    stdout += value.toString();
  });
  child.stderr.on('data', (value: Buffer) => {
    stderr += value.toString();
  });
  const timer = setTimeout(() => child.kill(), 15_000);
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      child.on('error', reject);
      child.on('close', (code, signal) =>
        signal
          ? reject(new Error(`Unexpected signal: ${signal}`))
          : resolve(code),
      );
    });
    return { code, stdout, stderr };
  } finally {
    clearTimeout(timer);
  }
}
const skillPath = (id = 'rune-one') => join(directory, '.agents/skills', id);
async function declare(skills: Record<string, string>) {
  await fs.writeFile(
    join(directory, 'anvil.json'),
    JSON.stringify(
      {
        ...createAnvil({ name: 'forge', version: '1.0.0', description: '' }),
        schemaVersion: 1,
        skills,
      },
      null,
      2,
    ) + '\n',
  );
}
async function manifest() {
  return JSON.parse(
    await fs.readFile(join(directory, 'anvil.json'), 'utf8'),
  ) as ReturnType<typeof createAnvil>;
}

describe('compiled skill management with controlled HTTP fixtures', () => {
  it('cancels manifest creation before publication without files or success output', async () => {
    const result = await run(['init', '--yes'], 'cancel-init');
    expect(result.code).toBe(130);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('Cancelled.');
    expect(await fs.readdir(directory)).toEqual([]);
  });
  it.each(['add', 'remove', 'update', 'install', 'list'])(
    'documents %s without network or a project',
    async (command) => {
      const result = await run([command, '--help'], 'network');
      expect(result.code).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain(`Usage: hazforge ${command}`);
      expect(await fs.readdir(directory)).toEqual([]);
    },
  );
  it('runs the complete lifecycle including historical installation, updates, restore and offline listing', async () => {
    expect((await run(['init', '--yes'])).code).toBe(0);
    expect((await run(['search', 'rune'])).stdout).toContain('2 skills found.');
    expect((await run(['add', 'rune-one'])).stdout).toContain(
      'rune-one@0.2.0 installed',
    );
    expect((await run(['list'], 'network')).stdout).toContain('Present');
    expect((await run(['remove', 'rune-one'])).stdout).toContain('removed');
    expect((await run(['add', 'rune-one@0.1.0'])).code).toBe(0);
    expect((await run(['update', 'rune-one'])).stdout).toContain(
      'previously 0.1.0',
    );
    expect((await run(['update'])).stdout).toContain('up to date');
    expect((await run(['install'])).stdout).toContain('already installed');
    expect((await run(['list'])).stdout).toContain('1 declared skills.');
    expect((await manifest()).skills).toEqual({
      'rune-one': { version: '0.2.0', agents: ['codex'] },
    });
    expect(await fs.readFile(join(skillPath(), 'assets/data.bin'))).toEqual(
      Buffer.from([0, 255, 128, 1, 13, 10]),
    );
    expect(await fs.readdir(directory)).not.toContain('.anvil-operation');
  }, 20_000);
  it('manages several agents through repeatable --agent flags', async () => {
    expect((await run(['init', '--yes'])).code).toBe(0);
    const added = await run([
      'add',
      'rune-one',
      '--agent',
      'claude',
      '--agent',
      'codex',
    ]);
    expect(added).toMatchObject({ code: 0, stderr: '' });
    expect(added.stdout).toContain('rune-one@0.2.0 installed [codex].');
    expect(added.stdout).toContain('rune-one@0.2.0 installed [claude].');
    const removed = await run(['remove', 'rune-one', '--agent', 'claude']);
    expect(removed.stdout).toContain('rune-one@0.2.0 removed [claude].');
    expect((await manifest()).skills).toEqual({
      'rune-one': { version: '0.2.0', agents: ['codex'] },
    });
  }, 20_000);
  it.each([
    [['add', 'rune-one', '--agent', 'cursor'], 'Unsupported agent'],
    [
      ['remove', 'rune-one', '--agent', 'codex', '--agent', 'codex'],
      'Duplicate',
    ],
    [['init', '--yes', '--agent', 'cursor'], 'Unsupported agent'],
  ])('rejects %j before any change', async (args, message) => {
    const result = await run(args, 'network');
    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(message);
    expect(await fs.readdir(directory)).toEqual([]);
  });
  it.each([
    ['add', 'rune-one'],
    ['remove', 'rune-one'],
    ['update'],
    ['install'],
    ['list'],
  ])('fails before network without a manifest: %j', async (...args) => {
    const result = await run(args, 'network');
    expect(result.code).toBe(1);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('Anvil Manifest not found');
    expect(result.stderr).toContain("Run 'hazforge init'");
    expect(await fs.readdir(directory)).toEqual([]);
  });
  it.each([
    'network',
    'truncated',
    'tree-http',
    'download-http',
    'corrupt',
    'manifest-write',
  ])(
    'preserves manifest and cleans failed installation on %s',
    async (mode) => {
      await declare({});
      const before = await fs.readFile(join(directory, 'anvil.json'));
      const result = await run(['add', 'rune-one'], mode);
      expect(result.code).toBe(1);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('Error:');
      expect(result.stderr).not.toMatch(/\n\s+at /);
      expect(await fs.readFile(join(directory, 'anvil.json'))).toEqual(before);
      expect(await fs.readdir(directory)).toEqual(['anvil.json']);
    },
  );
  it.each(['cancel-registry', 'cancel-download', 'cancel-commit'])(
    'returns 130 and restores pre-operation state on %s',
    async (mode) => {
      await declare({});
      const before = await fs.readFile(join(directory, 'anvil.json'));
      const result = await run(['add', 'rune-one'], mode);
      expect(result.code).toBe(130);
      expect(result.stdout).toBe('');
      expect(result.stderr).toContain('Cancelled');
      expect(await fs.readFile(join(directory, 'anvil.json'))).toEqual(before);
      expect(await fs.readdir(directory)).toEqual(['anvil.json']);
    },
  );
  it('restores the entire install batch on cancellation after the first completed skill', async () => {
    await declare({ 'rune-one': '0.1.0', 'rune-two': '0.1.0' });
    const before = await fs.readFile(join(directory, 'anvil.json'));
    const result = await run(['install'], 'cancel-second');
    expect(result.code).toBe(130);
    expect(result.stdout).toBe('');
    expect(await fs.readFile(join(directory, 'anvil.json'))).toEqual(before);
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it('keeps successful skills while reporting a partial restore failure', async () => {
    await declare({ 'rune-one': '0.1.0', 'rune-two': '99.0.0' });
    const result = await run(['install']);
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('1 installed');
    expect(result.stderr).toContain('Unknown version');
    expect(await fs.readFile(join(skillPath(), 'SKILL.md'), 'utf8')).toContain(
      '0.1.0',
    );
    await expect(fs.lstat(skillPath('rune-two'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
    // Recording Codex as a project agent migrates this legacy manifest.
    expect((await manifest()).skills['rune-two']).toEqual({
      version: '99.0.0',
      agents: ['codex'],
    });
  });
  it('protects local edits from update/remove and preserves the old release on write failure', async () => {
    await declare({});
    expect((await run(['add', 'rune-one@0.1.0'])).code).toBe(0);
    const before = await fs.readFile(join(directory, 'anvil.json'));
    expect((await run(['update'], 'manifest-write')).code).toBe(1);
    expect(await fs.readFile(join(directory, 'anvil.json'))).toEqual(before);
    expect(await fs.readFile(join(skillPath(), 'SKILL.md'), 'utf8')).toContain(
      '0.1.0',
    );
    await fs.writeFile(join(skillPath(), 'mine.txt'), 'developer change');
    expect((await run(['update'])).code).toBe(1);
    expect((await run(['remove', 'rune-one'])).code).toBe(1);
    expect(await fs.readFile(join(skillPath(), 'mine.txt'), 'utf8')).toBe(
      'developer change',
    );
    expect(await fs.readFile(join(directory, 'anvil.json'))).toEqual(before);
  });
  it('protects unmanaged content and reports all offline statuses', async () => {
    await declare({ missing: '0.1.0' });
    await fs.mkdir(skillPath(), { recursive: true });
    await fs.writeFile(join(skillPath(), 'SKILL.md'), 'local');
    const result = await run(['add', 'rune-one']);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Unmanaged');
    const listing = await run(['list'], 'network');
    expect(listing.code).toBe(0);
    expect(listing.stdout).toContain('Unmanaged');
    expect(listing.stdout).toContain('Missing');
    expect(await fs.readFile(join(skillPath(), 'SKILL.md'), 'utf8')).toBe(
      'local',
    );
    expect((await run(['remove', 'missing'], 'network')).code).toBe(0);
  });
  it.each([{ CI: 'true' }, { TERM: 'dumb' }, { NO_COLOR: '' }])(
    'keeps technical output deterministic with %j',
    async (env) => {
      await declare({});
      const result = await run(['add', 'rune-one'], '', env);
      expect(result.code).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).not.toMatch(/rune has|Forging|ᚠ|╔/u);
      expect(result.stdout).not.toContain(String.fromCharCode(27));
    },
  );
  it('rejects invalid manifests, unsupported arguments and unavailable versions without changes', async () => {
    await fs.writeFile(join(directory, 'anvil.json'), '{');
    expect((await run(['install'])).stderr).toContain('Invalid JSON');
    await declare({});
    for (const args of [
      ['add', 'rune-one@99.0.0'],
      ['add', 'rune-one', '--global'],
      ['remove', 'rune-one', '--force'],
      ['install', 'extra'],
    ])
      expect((await run(args)).code).toBe(1);
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it('times out a pending download without leaving temporary or installed content', async () => {
    await declare({});
    const result = await run(['add', 'rune-one'], 'timeout');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('timed out');
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  }, 20_000);
});
