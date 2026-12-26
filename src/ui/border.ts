import { stripVTControlCharacters } from 'node:util';
import type { ColorSupportLevel } from 'chalk';
import { createTheme } from './theme.js';

const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});

// East Asian Wide/Fullwidth blocks commonly rendered in two terminal cells.
const wideRanges: readonly (readonly [number, number])[] = [
  [0x1100, 0x115f],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe30, 0xfe4f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x20000, 0x3fffd],
];

export function splitGraphemes(text: string): string[] {
  return Array.from(graphemeSegmenter.segment(text), ({ segment }) => segment);
}

function graphemeWidth(grapheme: string): number {
  if (/^[\p{Mn}\p{Me}\p{Cf}]+$/u.test(grapheme)) return 0;
  if (/\p{Emoji_Presentation}|\uFE0F/u.test(grapheme)) return 2;
  const code = grapheme.codePointAt(0)!;
  return wideRanges.some(([start, end]) => code >= start && code <= end)
    ? 2
    : 1;
}

// Terminal cells of visible text: ANSI sequences are ignored, graphemes are
// measured once and wide East Asian characters or emoji occupy two cells.
// The UI's own ASCII, FIGlet blocks, box drawing and runes occupy one cell.
// Actual rendering of arbitrary Unicode still depends on the terminal font.
export function visibleWidth(text: string): number {
  return splitGraphemes(stripVTControlCharacters(text)).reduce(
    (width, grapheme) => width + graphemeWidth(grapheme),
    0,
  );
}

export function renderBorder(
  lines: readonly string[],
  level: ColorSupportLevel,
  ascii: boolean,
): string {
  const width = Math.max(0, ...lines.map(visibleWidth));
  const theme = createTheme(level);
  const [topLeft, topRight, bottomLeft, bottomRight, horizontal, vertical] =
    ascii
      ? (['+', '+', '+', '+', '-', '|'] as const)
      : (['╔', '╗', '╚', '╝', '═', '║'] as const);
  const edge = (left: string, right: string) =>
    theme.border(`${left}${horizontal.repeat(width + 2)}${right}`);
  return [
    edge(topLeft, topRight),
    ...lines.map((line) => {
      const padding = width - visibleWidth(line);
      return `${theme.border(vertical)} ${' '.repeat(Math.floor(padding / 2))}${line}${' '.repeat(Math.ceil(padding / 2))} ${theme.border(vertical)}`;
    }),
    edge(bottomLeft, bottomRight),
  ].join('\n');
}
