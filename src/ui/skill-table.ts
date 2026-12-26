import { splitGraphemes, visibleWidth } from './border.js';
import { terminalText } from './terminal-text.js';
import { colorLevel, createTheme, useAscii } from './theme.js';

export type TextStyle = (text: string) => string;

/** Left margin shared by interactive tables, summaries and recommendations. */
export const interactiveIndent = '  ';

export interface WrapOptions {
  /** Extra columns added to the leading indentation of continuation lines. */
  hangingIndent?: number;
}

/**
 * Wraps one sanitized line to the terminal width. Leading indentation is kept
 * on every resulting line, inner spacing is preserved, breaks prefer spaces and
 * long words are split by grapheme. Each line receives at least one visible
 * cell, so extremely narrow terminals cannot cause an endless loop. Styles must
 * be applied after wrapping: control sequences are removed from the input.
 */
export function wrapTerminalLine(
  text: string,
  columns: number,
  options: WrapOptions = {},
): string {
  const clean = terminalText(text);
  const body = clean.trimStart();
  if (!body) return '';
  const indent = clean.slice(0, clean.length - body.length);
  const continuation = indent + ' '.repeat(options.hangingIndent ?? 0);
  const lines: string[] = [];
  let prefix = indent;
  let line = '';
  const available = () => {
    const width = visibleWidth(prefix);
    return width < columns ? columns - width : Math.max(1, columns);
  };
  const lineStart = () => (visibleWidth(prefix) < columns ? prefix : '');
  const push = () => {
    lines.push(lineStart() + line.trimEnd());
    prefix = continuation;
    line = '';
  };
  for (const token of body.split(/( +)/u)) {
    if (!token) continue;
    if (token.startsWith(' ')) {
      if (line) line += token;
      continue;
    }
    if (line && visibleWidth(line + token) > available()) push();
    if (!line && visibleWidth(token) > available()) {
      let chunk = '';
      for (const grapheme of splitGraphemes(token)) {
        if (chunk && visibleWidth(chunk + grapheme) > available()) {
          line = chunk;
          push();
          chunk = '';
        }
        chunk += grapheme;
      }
      line = chunk;
      continue;
    }
    line += token;
  }
  if (line.trim()) lines.push(lineStart() + line.trimEnd());
  return lines.join('\n');
}

/** Applies a style to each line separately, keeping line breaks unstyled. */
export function styleLines(text: string, style: TextStyle): string {
  return text
    .split('\n')
    .map((line) => (line ? style(line) : line))
    .join('\n');
}

export interface SkillTableOptions {
  /** Style for cells after the version column, chosen per cell. */
  cellStyle?: (row: number, column: number) => TextStyle;
}

/** Interactive skill table with a two-space margin and a narrow layout. */
export function renderSkillTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
  columns: number,
  options: SkillTableOptions = {},
): string {
  const theme = createTheme(colorLevel(process.stdout));
  const safeRows = rows.map((row) => row.map(terminalText));
  const cellStyle = (row: number, index: number): TextStyle =>
    index === 0
      ? theme.gold
      : index === 1
        ? theme.accent
        : (options.cellStyle?.(row, index) ?? theme.metal);
  const widths = headers.map((header, index) =>
    Math.max(
      visibleWidth(header),
      ...safeRows.map((row) => visibleWidth(row[index] ?? '')),
    ),
  );
  const size =
    widths.reduce((sum, width) => sum + width, 0) + (widths.length - 1) * 2;
  if (visibleWidth(interactiveIndent) + size > columns) {
    return safeRows
      .map((row, rowIndex) =>
        row
          .map((cell, index) =>
            styleLines(
              wrapTerminalLine(
                index === 0
                  ? `${interactiveIndent}${cell}`
                  : `${interactiveIndent}  ${headers[index]}: ${cell}`,
                columns,
                { hangingIndent: 2 },
              ),
              cellStyle(rowIndex, index),
            ),
          )
          .join('\n'),
      )
      .join('\n\n');
  }
  const pad = (text: string, index: number) =>
    index === widths.length - 1
      ? ''
      : ' '.repeat(widths[index]! - visibleWidth(text) + 2);
  const rowText = (cells: readonly string[], rowIndex: number) =>
    interactiveIndent +
    cells
      .map((cell, index) => cellStyle(rowIndex, index)(cell) + pad(cell, index))
      .join('');
  return [
    interactiveIndent +
      theme.metal(
        headers.map((header, index) => header + pad(header, index)).join(''),
      ),
    interactiveIndent + theme.border((useAscii() ? '-' : '─').repeat(size)),
    ...safeRows.map(rowText),
  ].join('\n');
}
