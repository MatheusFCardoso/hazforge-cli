import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readMetadata } from '../../src/metadata.js';
import { runInit } from '../../src/commands/init.js';
import { runCli } from '../../src/commands/cli.js';
import { chooseAction } from '../../src/ui/prompts.js';
import * as theme from '../../src/ui/theme.js';

vi.mock('../../src/ui/prompts.js', () => ({ chooseAction: vi.fn() }));
vi.mock('../../src/commands/init.js', () => ({ runInit: vi.fn() }));

let stdout: string;
let stderr: string;
beforeEach(() => {
  stdout = '';
  stderr = '';
  vi.mocked(chooseAction).mockReset();
  vi.mocked(runInit).mockReset();
  vi.spyOn(process.stdout, 'write').mockImplementation((text) => {
    stdout += String(text);
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    stderr += String(text);
    return true;
  });
  vi.spyOn(theme, 'isInteractive').mockReturnValue(true);
  vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
});

describe('CLI orchestration', () => {
  it('shows Help and About, returns to the menu and exits', async () => {
    vi.mocked(chooseAction)
      .mockResolvedValueOnce('help')
      .mockResolvedValueOnce('about')
      .mockResolvedValueOnce('exit');
    expect(await runCli([])).toBe(0);
    expect(stdout).toContain('Forge your development workflow.');
    expect(stdout).toContain('Usage: hazforge');
    expect(stdout).toContain(
      'Project-local skill management for Codex and Claude Code',
    );
    expect(stdout).toContain('The forge rests. Your next legend awaits.');
    expect(chooseAction).toHaveBeenCalledTimes(3);
    expect(stderr).toBe('');
  });

  it('handles prompt cancellation with exit code 130', async () => {
    vi.mocked(chooseAction).mockResolvedValueOnce('cancel');
    expect(await runCli([])).toBe(130);
    expect(stderr).toContain('Warning: Cancelled.\n');
    expect(stderr).toContain('ᛁ The flames have been silenced.');
  });

  it('never opens a menu in non-interactive mode', async () => {
    vi.spyOn(theme, 'isInteractive').mockReturnValue(false);
    expect(await runCli([])).toBe(0);
    expect(stdout).toContain('Usage: hazforge');
    expect(chooseAction).not.toHaveBeenCalled();
    expect(stdout).not.toMatch(/[╔ᚠ▄]|Forge your development workflow/);
  });

  it('redraws only when width changes between menu prompts', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      process.stdout,
      'columns',
    );
    Object.defineProperty(process.stdout, 'columns', {
      configurable: true,
      writable: true,
      value: 80,
    });
    try {
      vi.mocked(chooseAction)
        .mockImplementationOnce(async () => {
          process.stdout.columns = 30;
          return 'help';
        })
        .mockResolvedValueOnce('help')
        .mockResolvedValueOnce('exit');
      expect(await runCli([])).toBe(0);
      expect(stdout.split(`v${readMetadata().version}`)).toHaveLength(3);
      expect(stdout).toContain('╔');
      expect(stdout).toContain('Hazforge\nForge your development\nworkflow.');
    } finally {
      if (descriptor)
        Object.defineProperty(process.stdout, 'columns', descriptor);
      else Reflect.deleteProperty(process.stdout, 'columns');
    }
  });

  it('propagates unexpected failures to the entrypoint', async () => {
    vi.mocked(chooseAction).mockRejectedValueOnce(
      new Error('Prompt unavailable.'),
    );
    await expect(runCli([])).rejects.toThrow('Prompt unavailable.');
  });

  it.each(['--help', '--version'])(
    'handles %s without a prompt',
    async (flag) => {
      expect(await runCli([flag])).toBe(0);
      expect(chooseAction).not.toHaveBeenCalled();
    },
  );

  it('reports argument errors only to stderr', async () => {
    expect(await runCli(['unknown'])).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('Error:');
    expect(chooseAction).not.toHaveBeenCalled();
  });
});

describe('init routing', () => {
  it.each([
    ['init', '-y'],
    ['init', '--yes'],
    ['--debug', 'init', '--yes'],
  ])('routes %j to shared initialization', async (...args) => {
    vi.mocked(runInit).mockResolvedValueOnce(0);
    expect(await runCli(args)).toBe(0);
    expect(runInit).toHaveBeenCalledWith(true, expect.any(Object), undefined);
    expect(chooseAction).not.toHaveBeenCalled();
  });
  it('returns to the menu after initialization', async () => {
    vi.mocked(chooseAction)
      .mockResolvedValueOnce('init')
      .mockResolvedValueOnce('exit');
    vi.mocked(runInit).mockResolvedValueOnce(0);
    expect(await runCli([])).toBe(0);
    expect(runInit).toHaveBeenCalledWith(false, expect.any(Object));
    expect(chooseAction).toHaveBeenCalledTimes(2);
  });
  it('exits the menu when initialization is cancelled', async () => {
    vi.mocked(chooseAction).mockResolvedValueOnce('init');
    vi.mocked(runInit).mockResolvedValueOnce(130);
    expect(await runCli([])).toBe(130);
    expect(chooseAction).toHaveBeenCalledTimes(1);
  });
});
