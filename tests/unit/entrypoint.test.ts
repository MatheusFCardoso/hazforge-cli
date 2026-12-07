import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runCli } from '../../src/commands/cli.js';

vi.mock('../../src/commands/cli.js', () => ({ runCli: vi.fn() }));

const previousExitCode = process.exitCode;
let stderr: string;
beforeEach(() => {
  vi.resetModules();
  stderr = '';
  vi.mocked(runCli).mockReset();
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    stderr += String(text);
    return true;
  });
});
afterEach(() => {
  process.exitCode = previousExitCode;
});

describe('executable error boundary', () => {
  it('preserves the exit status returned by the CLI', async () => {
    vi.mocked(runCli).mockResolvedValueOnce(130);
    await import('../../src/index.js');
    expect(process.exitCode).toBe(130);
    expect(stderr).toBe('');
  });

  it('reports errors without a stack trace', async () => {
    vi.mocked(runCli).mockRejectedValueOnce(
      new Error('Unable to open the prompt.'),
    );
    await import('../../src/index.js');
    expect(process.exitCode).toBe(1);
    expect(stderr).toBe('Error: Unable to open the prompt.\n');
  });

  it('handles unexpected non-Error failures', async () => {
    vi.mocked(runCli).mockRejectedValueOnce(null);
    await import('../../src/index.js');
    expect(process.exitCode).toBe(1);
    expect(stderr).toBe('Error: Unable to run Hazforge.\n');
  });
});
