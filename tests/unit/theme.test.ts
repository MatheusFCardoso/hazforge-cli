import { describe, expect, it } from 'vitest';
import { stripVTControlCharacters } from 'node:util';
import { colorLevel, createTheme, isInteractive } from '../../src/ui/theme.js';
import { renderBanner } from '../../src/ui/banner.js';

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
  it('uses ANSI Shadow in wide terminals and adapts to the current width', () => {
    const wide = renderBanner(120, 0);
    expect(wide.split('\n').length).toBeGreaterThan(1);
    expect(wide).toContain('██');
    expect(renderBanner(30, 0)).toBe('Hazforge');
    expect(renderBanner(120, 0)).toBe(wide);
    expect(stripVTControlCharacters(wide)).toBe(wide);
  });

  it('applies supported colors and disables them at level zero', () => {
    expect(createTheme(0).title('Hazforge')).toBe('Hazforge');
    expect(createTheme(1).title('Hazforge')).not.toBe('Hazforge');
    expect(stripVTControlCharacters(renderBanner(30, 1))).toBe('Hazforge');
    expect(stripVTControlCharacters(renderBanner(120, 2))).toBe(
      renderBanner(120, 0),
    );
    expect(stripVTControlCharacters(renderBanner(120, 3))).toBe(
      renderBanner(120, 0),
    );
  });
});
