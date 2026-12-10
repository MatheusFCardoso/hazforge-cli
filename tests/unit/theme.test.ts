import { describe, expect, it } from 'vitest';
import { stripVTControlCharacters } from 'node:util';
import { colorLevel, createTheme, isInteractive } from '../../src/ui/theme.js';
import { useAscii } from '../../src/ui/theme.js';

describe('terminal capabilities', () => {
  it.each([
    [true, true, {}, true],
    [false, true, {}, false],
    [true, false, {}, false],
    [undefined, undefined, {}, false],
    [true, true, { CI: 'true' }, false],
    [true, true, { TERM: 'dumb' }, false],
  ])(
    'checks input, output and environment (%j, %j, %j)',
    (input, output, env, expected) => {
      expect(isInteractive(input, output, env)).toBe(expected);
    },
  );

  it.each([
    [1, 0],
    [4, 1],
    [8, 2],
    [24, 3],
  ] as const)('maps color depth %i', (depth, expected) => {
    expect(colorLevel({ isTTY: true, getColorDepth: () => depth }, {})).toBe(
      expected,
    );
  });

  it('honors NO_COLOR even when empty or FORCE_COLOR is set', () => {
    const stream = { isTTY: true, getColorDepth: () => 24 };
    expect(colorLevel(stream, { NO_COLOR: '', FORCE_COLOR: '3' })).toBe(0);
    expect(colorLevel({ ...stream, isTTY: false }, {})).toBe(0);
    expect(colorLevel(stream, { TERM: 'dumb' })).toBe(0);
  });
});

describe('visual identity', () => {
  it('keeps theme colors optional', () => {
    expect(createTheme(0).title('Hazforge')).toBe('Hazforge');
    expect(createTheme(1).title('Hazforge')).not.toBe('Hazforge');
    for (const style of Object.values(createTheme(3))) {
      expect(stripVTControlCharacters(style('Forge'))).toBe('Forge');
    }
  });
  it('requires an explicit ASCII override independent of color policy', () => {
    expect(useAscii({})).toBe(false);
    expect(useAscii({ NO_COLOR: '' })).toBe(false);
    expect(useAscii({ HAZFORGE_ASCII: '0' })).toBe(false);
    expect(useAscii({ HAZFORGE_ASCII: '1' })).toBe(true);
  });
});
