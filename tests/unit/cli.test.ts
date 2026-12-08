import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../../src/commands/cli.js';
import { chooseAction } from '../../src/ui/prompts.js';
import * as theme from '../../src/ui/theme.js';

vi.mock('../../src/ui/prompts.js', () => ({ chooseAction: vi.fn() }));

let stdout: string;
let stderr: string;
beforeEach(() => {
  stdout = '';
  stderr = '';
  vi.mocked(chooseAction).mockReset();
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
    expect(stdout).toContain('skill management is not available yet');
    expect(stdout).toContain('Goodbye.');
    expect(chooseAction).toHaveBeenCalledTimes(3);
    expect(stderr).toBe('');
  });

  it('handles prompt cancellation with exit code 130', async () => {
    vi.mocked(chooseAction).mockResolvedValueOnce('cancel');
    expect(await runCli([])).toBe(130);
    expect(stderr).toBe('Warning: Cancelled.\n');
  });

  it('never opens a menu in non-interactive mode', async () => {
    vi.spyOn(theme, 'isInteractive').mockReturnValue(false);
    expect(await runCli([])).toBe(0);
    expect(stdout).toContain('Usage: hazforge');
    expect(chooseAction).not.toHaveBeenCalled();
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
    expect(await runCli(['init'])).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('Error:');
    expect(chooseAction).not.toHaveBeenCalled();
  });
});
