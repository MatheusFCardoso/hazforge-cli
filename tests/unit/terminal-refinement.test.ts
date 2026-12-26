import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { stripVTControlCharacters } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createForgeSpinner,
  suspendIndicator,
} from '../../src/ui/forge-spinner.js';
import { forgeMessage, forgeState } from '../../src/ui/forge-message.js';
import { operationRunes, stateRunes } from '../../src/ui/runes.js';
import { createTheme } from '../../src/ui/theme.js';
import { progressMessage } from '../../src/ui/operation-progress.js';
import { reportProgress } from '../../src/domain/operation-progress.js';
import { renderLocalSkills } from '../../src/ui/skills-output.js';
import * as theme from '../../src/ui/theme.js';

let output: NodeJS.WriteStream;
let content: string;
beforeEach(() => {
  vi.useFakeTimers();
  content = '';
  const stream = new PassThrough();
  Object.assign(stream, { isTTY: true, columns: 80, getColorDepth: () => 24 });
  stream.on('data', (chunk) => {
    content += String(chunk);
  });
  output = stream as unknown as NodeJS.WriteStream;
  vi.spyOn(theme, 'isInteractive').mockReturnValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('forge indicator lifecycle', () => {
  it('animates a stationary rune, updates stages and releases timers, cursor and listeners', () => {
    const exits = process.listenerCount('exit');
    const indicator = createForgeSpinner('add', output);
    indicator.start('Retrieving the registry...');
    expect(content).toContain('ᚷ ⠋ Retrieving the registry...');
    indicator.message('Engraving the Anvil Manifest...');
    vi.advanceTimersByTime(100);
    expect(content).toContain('ᚷ ⠙ Engraving the Anvil Manifest...');
    indicator.clear();
    indicator.clear();
    const ended = content;
    vi.advanceTimersByTime(1000);
    expect(content).toBe(ended);
    expect(content.endsWith('\u001b[?25h')).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(process.listenerCount('exit')).toBe(exits);
    expect(output.listenerCount('resize')).toBe(0);
  });
  it('suspends rendering around diagnostics and respects live resize', () => {
    const indicator = createForgeSpinner('update', output);
    indicator.start('Downloading a release...');
    suspendIndicator(() => output.write('Debug: technical details\n'));
    expect(content).toContain('Debug: technical details\n');
    output.columns = 12;
    content = '';
    output.emit('resize');
    expect([...stripVTControlCharacters(content)].length).toBeLessThanOrEqual(
      11,
    );
    indicator.clear();
  });
  it('uses ASCII and NO_COLOR independently without entering raw input mode', () => {
    vi.stubEnv('HAZFORGE_ASCII', '1');
    vi.stubEnv('NO_COLOR', '');
    const raw = process.stdin.setRawMode;
    const indicator = createForgeSpinner('remove', output);
    indicator.start('Checking local modifications...');
    vi.advanceTimersByTime(100);
    indicator.clear();
    expect(content).toContain('[remove] | Checking local modifications...');
    expect(content).toContain('[remove] / Checking local modifications...');
    expect(content).not.toContain(`${String.fromCharCode(27)}[38;`);
    expect(process.stdin.setRawMode).toBe(raw);
  });
  it('does nothing outside an interactive terminal, including timers and cursor control', () => {
    vi.mocked(theme.isInteractive).mockReturnValue(false);
    const indicator = createForgeSpinner('install', output);
    indicator.start('Restoring...');
    indicator.message('Changed');
    indicator.clear();
    expect(content).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('releases a preceding indicator before another starts and restores the cursor on exit', () => {
    const first = createForgeSpinner('search', output);
    const second = createForgeSpinner('info', output);
    first.start('Registry');
    second.start('Metadata');
    expect(vi.getTimerCount()).toBe(1);
    process.emit('exit', 0);
    expect(vi.getTimerCount()).toBe(0);
    expect(content.endsWith('\u001b[?25h')).toBe(true);
  });
});

describe('thematic presentation and real progress', () => {
  it('maps command and state runes explicitly and styles messages independently of logging', () => {
    expect(operationRunes).toEqual({
      init: 'ᛞ',
      search: 'ᚱ',
      info: 'ᚨ',
      add: 'ᚷ',
      update: 'ᚲ',
      remove: 'ᚺ',
      install: 'ᛃ',
      list: 'ᛗ',
    });
    expect(stateRunes).toEqual({
      success: 'ᚹ',
      error: 'ᚾ',
      warning: 'ᚦ',
      cancelled: 'ᛁ',
    });
    vi.spyOn(theme, 'colorLevel').mockReturnValue(3);
    forgeMessage('Installed.', 'add', 'success', output);
    expect(content).toContain('ᚷ Installed.');
    expect(content).toContain('\u001b[1m');
    expect(content).not.toMatch(/Info:|Success:/);
    expect(createTheme(3).error('Failure')).toContain('248;113;113');
    expect(createTheme(0).success('Ready')).toBe('Ready');
  });
  it('prioritizes a state rune on error and suppresses decoration in automation', () => {
    forgeMessage('Failed.', 'add', 'error', output);
    expect(content).toContain('ᚾ Failed.');
    vi.mocked(theme.isInteractive).mockReturnValue(false);
    content = '';
    forgeMessage('Silent', 'add', 'success', output);
    forgeState('error');
    expect(content).toBe('');
  });
  it('formats only observed counters and isolates observer failures from operations', () => {
    expect(
      progressMessage('install', {
        stage: 'download',
        id: 'rune',
        index: 2,
        total: 3,
        completedFiles: 4,
        totalFiles: 8,
      }),
    ).toBe('[2/3] rune: Downloading skill files... (4/8 files)');
    expect(progressMessage('update', { stage: 'manifest-write' })).toBe(
      'Reforging the Anvil Manifest...',
    );
    expect(progressMessage('remove', { stage: 'check-local' })).not.toContain(
      '%',
    );
    expect(() =>
      reportProgress(
        () => {
          throw Error('UI failed');
        },
        { stage: 'finish' },
      ),
    ).not.toThrow();
  });
  it('renders narrow listings without truncating IDs, paths or changing statuses', () => {
    vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
    const result = renderLocalSkills(
      [
        {
          id: 'rune-one',
          version: '0.1.0',
          status: 'Missing',
          // Built like real paths, so separators match on every platform.
          path: join(
            '/',
            'tmp',
            'a-long-project',
            '.agents',
            'skills',
            'rune-one',
          ),
        },
      ],
      18,
    );
    expect(result.replace(/\s/g, '')).toContain('CODEX:○Missing');
    expect(result.replace(/\s/g, '')).toContain(
      '1declared·1missinginstallation',
    );
    expect(result.replace(/\s/g, '')).toContain('Codex:.agents/skills');
    expect(result).not.toContain('a-long-project');
    expect(result.split('\n').every((line) => [...line].length <= 18)).toBe(
      true,
    );
  });
});

it.each([true, false])(
  'sanitizes unsafe local names and paths in interactive=%s listings',
  (interactive) => {
    vi.mocked(theme.isInteractive).mockReturnValue(interactive);
    vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
    const unsafe = `${String.fromCharCode(27)}[31mevil\nname`;
    const result = renderLocalSkills(
      [{ id: unsafe, path: `/tmp/${unsafe}`, status: 'Invalid' }],
      80,
    );
    expect(result).not.toContain(String.fromCharCode(27));
    expect(result).toContain('evilname');
    expect(result).toContain('Invalid');
  },
);

it('stops animation after an output failure without leaking timers or listeners', () => {
  const indicator = createForgeSpinner('add', output);
  indicator.start('Downloading...');
  vi.spyOn(output, 'write').mockImplementation(() => {
    throw Error('Terminal closed');
  });
  expect(() => vi.advanceTimersByTime(100)).not.toThrow();
  expect(vi.getTimerCount()).toBe(0);
  expect(output.listenerCount('resize')).toBe(0);
  indicator.clear();
});

it('renders ASCII state markers without relying on color', () => {
  vi.stubEnv('HAZFORGE_ASCII', '1');
  vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
  forgeMessage('Cancelled.', 'add', 'cancelled', output);
  expect(content).toBe('\n[-] Cancelled.\n\n');
});

it('suppresses thematic stderr messages when stdout is redirected even if the destination is a TTY', () => {
  vi.mocked(theme.isInteractive).mockImplementation(
    (input, destination) => input === true && destination === true,
  );
  const original = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');
  Object.defineProperty(process.stdin, 'isTTY', {
    value: true,
    configurable: true,
  });
  try {
    forgeMessage('Failure.', 'add', 'error', output);
    expect(content).toBe('');
  } finally {
    if (original) Object.defineProperty(process.stdin, 'isTTY', original);
    else Reflect.deleteProperty(process.stdin, 'isTTY');
  }
});
