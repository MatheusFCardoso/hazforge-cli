import { stripVTControlCharacters } from 'node:util';
import type { ColorSupportLevel } from 'chalk';
import { createTheme } from './theme.js';

// UI-owned ASCII, FIGlet blocks, box drawing and runes each occupy one cell.
// This helper is intentionally limited to that repertoire, not arbitrary text.
export function visibleWidth(text: string): number {
  return [...stripVTControlCharacters(text)].length;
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
