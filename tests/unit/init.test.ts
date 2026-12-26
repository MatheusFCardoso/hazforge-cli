import { createForgeSpinner } from '../../src/ui/forge-spinner.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInit } from '../../src/commands/init.js';
import { initializeAnvil } from '../../src/application/initialize-anvil.js';
import { assertAnvilAbsent } from '../../src/infrastructure/filesystem/anvil-repository.js';
import { promptAnvilProject } from '../../src/ui/prompts.js';
import { createLogger } from '../../src/ui/logger.js';
import * as theme from '../../src/ui/theme.js';
import * as forge from '../../src/ui/forge-messages.js';

vi.mock('../../src/application/initialize-anvil.js', async (original) => ({
  ...(await original<
    typeof import('../../src/application/initialize-anvil.js')
  >()),
  initializeAnvil: vi.fn(),
}));
vi.mock('../../src/infrastructure/filesystem/lock-repository.js', () => ({
  assertLockAbsent: vi.fn(),
}));
vi.mock('../../src/infrastructure/filesystem/anvil-repository.js', () => ({
  assertAnvilAbsent: vi.fn(),
}));
vi.mock('../../src/ui/prompts.js', () => ({ promptAnvilProject: vi.fn() }));
vi.mock('../../src/ui/agent-selector.js', () => ({
  selectAgents: vi.fn(async () => ['codex']),
}));

vi.mock('../../src/ui/forge-spinner.js', () => ({
  createForgeSpinner: vi.fn(),
  suspendIndicator: (write: () => unknown) => write(),
}));
const indicator = { start: vi.fn(), message: vi.fn(), clear: vi.fn() };
let stdout: string;
let stderr: string;
beforeEach(() => {
  vi.mocked(createForgeSpinner).mockReturnValue(indicator);
  vi.mocked(initializeAnvil).mockReset();
  vi.mocked(assertAnvilAbsent).mockReset();
  vi.mocked(promptAnvilProject).mockReset();
  vi.spyOn(theme, 'isInteractive').mockReturnValue(true);
  vi.spyOn(forge, 'selectForgeMessage').mockReturnValue(forge.forgeMessages[1]);
  stdout = '';
  stderr = '';
  vi.spyOn(process.stdout, 'write').mockImplementation((text) => {
    stdout += String(text);
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    stderr += String(text);
    return true;
  });
});
afterEach(() => vi.unstubAllEnvs());

describe('init coordination', () => {
  it('initializes automatically without prompts and logs through the existing logger', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(join(tmpdir(), 'hazforge-cli'));
    vi.spyOn(theme, 'isInteractive').mockReturnValue(false);
    expect(await runInit(true, createLogger())).toBe(0);
    expect(promptAnvilProject).not.toHaveBeenCalled();
    expect(initializeAnvil).toHaveBeenCalledWith(
      process.cwd(),
      {
        name: 'hazforge-cli',
        version: '0.0.1',
        description: '',
      },
      expect.any(AbortSignal),
      undefined,
    );
    expect(stdout).toBe(
      'Success: anvil.json and anvil.lock successfully forged.\n',
    );
    expect(stderr).toBe('');
    expect(forge.selectForgeMessage).not.toHaveBeenCalled();
  });
  it('requires --yes outside an interactive terminal', async () => {
    vi.spyOn(theme, 'isInteractive').mockReturnValue(false);
    await expect(runInit(false, createLogger())).rejects.toThrow(
      'hazforge init --yes',
    );
    expect(assertAnvilAbsent).not.toHaveBeenCalled();
    expect(promptAnvilProject).not.toHaveBeenCalled();
    expect(initializeAnvil).not.toHaveBeenCalled();
  });
  it('refuses an existing manifest before asking questions', async () => {
    vi.mocked(assertAnvilAbsent).mockRejectedValueOnce(
      new Error('Already exists.'),
    );
    await expect(runInit(false, createLogger())).rejects.toThrow(
      'Already exists.',
    );
    expect(promptAnvilProject).not.toHaveBeenCalled();
    expect(initializeAnvil).not.toHaveBeenCalled();
  });
  it('writes the collected project', async () => {
    const project = { name: 'custom', version: '1.0.0', description: 'Custom' };
    vi.mocked(promptAnvilProject).mockResolvedValueOnce(project);
    expect(await runInit(false, createLogger())).toBe(0);
    expect(initializeAnvil).toHaveBeenCalledWith(
      process.cwd(),
      project,
      expect.any(AbortSignal),
      ['codex'],
    );
    expect(stdout).toBe(
      `\nᛞ Awaken your anvil\n\nSuccess: anvil.json and anvil.lock successfully forged.\n\nᛞ A new forge has awakened.\n\n\nᛞ ${forge.forgeMessages[1]}\n\n`,
    );
  });
  it('emits neither confirmation nor phrase while persistence is pending', async () => {
    let complete!: () => void;
    vi.mocked(initializeAnvil).mockReturnValueOnce(
      new Promise((resolve) => {
        complete = () =>
          resolve({
            schemaVersion: 1,
            name: 'project',
            version: '0.0.1',
            description: '',
            agents: [],
            skills: {},
          });
      }),
    );
    const operation = runInit(true, createLogger());
    await vi.waitFor(() => expect(initializeAnvil).toHaveBeenCalled());
    expect(stdout).toBe('');
    expect(forge.selectForgeMessage).not.toHaveBeenCalled();
    complete();
    expect(await operation).toBe(0);
    expect(stdout).toBe(
      `Success: anvil.json and anvil.lock successfully forged.\n\nᛞ A new forge has awakened.\n\n\nᛞ ${forge.forgeMessages[1]}\n\n`,
    );
  });
  it('cancels without invoking the writer and preserves exit code 130', async () => {
    vi.mocked(promptAnvilProject).mockResolvedValueOnce('cancel');
    expect(await runInit(false, createLogger())).toBe(130);
    expect(initializeAnvil).not.toHaveBeenCalled();
    expect(stdout).toBe('\nᛞ Awaken your anvil\n\n');
    expect(forge.selectForgeMessage).not.toHaveBeenCalled();
    expect(stderr).toContain('Warning: Cancelled.\n');
    expect(stderr).toContain('ᛁ The flames have been silenced.');
  });
  it('propagates write errors to the central boundary without success output', async () => {
    vi.mocked(initializeAnvil).mockRejectedValueOnce(
      new Error('Write failed.'),
    );
    await expect(runInit(true, createLogger(true))).rejects.toThrow(
      'Write failed.',
    );
    expect(stdout).toBe('');
    expect(stderr).toContain('Debug: Creating anvil.json');
    expect(forge.selectForgeMessage).not.toHaveBeenCalled();
  });
});

it('stops the write indicator and removes its SIGINT listener when creation is cancelled', async () => {
  const { RegistryError } = await import('../../src/domain/registry.js');
  const listeners = process.listenerCount('SIGINT');
  vi.mocked(initializeAnvil).mockImplementationOnce(
    async (_directory, _project, signal) => {
      process.emit('SIGINT');
      expect(signal?.aborted).toBe(true);
      throw new RegistryError('cancelled', 'Cancelled.');
    },
  );
  expect(await runInit(true, createLogger())).toBe(130);
  expect(stdout).not.toContain('Success:');
  expect(stdout).not.toContain('A new forge has awakened.');
  expect(stderr).toContain('The flames have been silenced.');
  expect(indicator.clear).toHaveBeenCalled();
  expect(process.listenerCount('SIGINT')).toBe(listeners);
});
