import { stripVTControlCharacters } from 'node:util';
import figlet from 'figlet';
import { describe, expect, it } from 'vitest';
import { renderBanner } from '../../src/ui/banner.js';
import { renderBorder, visibleWidth } from '../../src/ui/border.js';
import { identity } from '../../src/ui/theme.js';

const options = { version: '9.8.7' };

describe('forge banner', () => {
  it('preserves The Edge glyph positions inside a 57-column frame', () => {
    const lines = renderBanner(80, 0, options).split('\n');
    expect(lines[0]).toBe(`╔${'═'.repeat(55)}╗`);
    expect(lines.map(visibleWidth)).toEqual(Array(lines.length).fill(57));
    const art = figlet.textSync('HAZFORGE', { font: 'The Edge' }).split('\n');
    expect(lines.slice(3, 10)).toEqual(art.map((line) => `║ ${line} ║`));
    expect(lines.join('\n')).toContain(identity.tagline);
    expect(lines.join('\n')).toContain('v9.8.7');
    expect(lines.join('\n')).toContain('ᚠ · ᚲ · ᚨ');
  });

  it.each([1, 2, 3] as const)('keeps geometry at color level %i', (level) => {
    const colored = renderBanner(80, level, options);
    expect(colored).not.toBe(stripVTControlCharacters(colored));
    expect(stripVTControlCharacters(colored)).toBe(
      renderBanner(80, 0, options),
    );
  });

  it('retains ANSI Shadow as an internal alternative', () => {
    const banner = renderBanner(120, 0, { ...options, font: 'ANSI Shadow' });
    expect(banner).toContain('██');
    expect(banner).not.toContain('▄████');
    expect(new Set(banner.split('\n').map(visibleWidth)).size).toBe(1);
  });

  it('uses only ASCII in the explicit fallback and preserves the footer', () => {
    const banner = renderBanner(80, 0, { ...options, ascii: true });
    expect(banner).toMatch(/^[\x20-\x7e\n]+$/);
    expect(banner).toContain('H A Z F O R G E');
    expect(banner).toContain('* - * - *');
    expect(banner).toContain(identity.tagline);
    expect(new Set(banner.split('\n').map(visibleWidth)).size).toBe(1);
  });

  it.each([1, 7, 30, 34, 35, 56, 57, 80])(
    'fits %i columns in Unicode and ASCII modes',
    (columns) => {
      for (const ascii of [false, true]) {
        const banner = renderBanner(columns, 3, { ...options, ascii });
        for (const line of banner.split('\n')) {
          expect(visibleWidth(line)).toBeLessThanOrEqual(columns);
        }
      }
    },
  );

  it('switches between full, compact frame and wrapped plain text on resize', () => {
    expect(renderBanner(57, 0, options)).toContain('▄████');
    expect(renderBanner(56, 0, options)).toContain('H A Z F O R G E');
    const narrow = renderBanner(30, 0, options);
    expect(narrow).toContain('Hazforge\n');
    expect(narrow).not.toMatch(/[╔║ᚠ]/);
    expect(renderBanner(57, 0, options)).toContain('▄████');
  });

  it.each([0, Number.NaN, Number.POSITIVE_INFINITY])(
    'uses the conventional 80-column fallback for %s',
    (columns) => {
      expect(renderBanner(columns, 0, options)).toBe(
        renderBanner(80, 0, options),
      );
    },
  );
});

describe('border alignment', () => {
  it('counts the UI rune, block and box repertoire without ANSI sequences', () => {
    const lines = ['ᚠ · ᚲ · ᚨ', '\u001b[31m▄█▀╔═╗\u001b[0m', 'v1.0.0'];
    expect(visibleWidth(lines[1]!)).toBe(6);
    const frame = renderBorder(lines, 3, false);
    expect(new Set(frame.split('\n').map(visibleWidth))).toEqual(new Set([13]));
  });

  it('supports empty content without negative padding', () => {
    expect(renderBorder([], 0, true)).toBe('+--+\n+--+');
  });
});
