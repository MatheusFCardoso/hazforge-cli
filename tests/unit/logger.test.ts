import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLogger, isDebugEnabled } from '../../src/ui/logger.js';
import * as theme from '../../src/ui/theme.js';

let stdout: string;
let stderr: string;
beforeEach(() => {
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
  vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
});

describe('application logging', () => {
  it('retains both operation and rollback diagnostics from aggregate failures', () => {
    const operation = new Error('Manifest write failed.');
    const rollback = new Error('Backup restoration failed.');
    const aggregate = new AggregateError(
      [operation, rollback],
      'Recovery failed.',
    );
    operation.cause = aggregate;
    createLogger(true).debug(
      'Recovery details.',
      new Error('Inspect recovery files.', { cause: aggregate }),
    );
    expect(stderr).toContain('Manifest write failed.');
    expect(stderr).toContain('Backup restoration failed.');
    expect(stderr.split('Error: Manifest write failed.')).toHaveLength(2);
    expect(stdout).toBe('');
  });
  it('routes normal output and diagnostics to their respective streams', () => {
    const logger = createLogger();
    logger.info('Ready.');
    logger.success('Done.');
    logger.warning('Cancelled.');
    logger.error('Reinstall Hazforge.');
    logger.debug('Hidden.', new Error('Private details'));
    expect(stdout).toBe('Info: Ready.\nSuccess: Done.\n');
    expect(stderr).toBe('Warning: Cancelled.\nError: Reinstall Hazforge.\n');
    expect(theme.colorLevel).toHaveBeenCalledWith(process.stdout);
    expect(theme.colorLevel).toHaveBeenCalledWith(process.stderr);
  });

  it('prints nested causes only in debug mode and terminates cyclic causes', () => {
    const cause = new Error('Original failure.');
    const error = new Error('Actionable message.', { cause });
    cause.cause = error;
    createLogger(true).debug('Failure details.', error);
    expect(stdout).toBe('');
    expect(stderr).toContain('Debug: Failure details.');
    expect(stderr).toContain('Original failure.');
    expect(stderr).toContain('Actionable message.');
    expect(stderr).toContain('at ');
    expect(stderr.split('Error: Actionable message.')).toHaveLength(2);
  });

  it('handles errors without stacks and non-Error thrown values', () => {
    const error = new Error('No stack.');
    delete error.stack;
    const logger = createLogger(true);
    logger.debug('Details.', error);
    logger.debug('Unknown failure.', {
      secret: 'never dump arbitrary objects',
    });
    expect(stderr).toBe(
      'Debug: Details.\nNo stack.\nDebug: Unknown failure.\n',
    );
  });

  it.each([
    [[], false],
    [['--debug'], true],
    [['--debug', '--'], true],
    [['--', '--debug'], false],
    [['--debug=false'], false],
  ] as const)(
    'detects debug only before the argument terminator: %j',
    (argv, enabled) => {
      expect(isDebugEnabled([...argv])).toBe(enabled);
    },
  );
});
