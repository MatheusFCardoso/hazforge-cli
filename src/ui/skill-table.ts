import { visibleWidth } from './border.js';
import { terminalText } from './terminal-text.js';
import { colorLevel, createTheme, useAscii } from './theme.js';

export function wrapTerminalLine(text: string, columns: number): string {
  const width = Math.max(1, columns);
  const lines: string[] = [];
  let line = '';
  for (const word of terminalText(text).split(' ')) {
    if (line && [...line, ' ', ...word].length > width) {
      lines.push(line);
      line = '';
    }
    const chars = [...word];
    while (chars.length > width) {
      if (line) {
        lines.push(line);
        line = '';
      }
      lines.push(chars.splice(0, width).join(''));
    }
    line += (line ? ' ' : '') + chars.join('');
  }
  if (line) lines.push(line);
  return lines.join('\n');
}

export function renderSkillTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
  columns: number,
): string {
  const theme = createTheme(colorLevel(process.stdout));
  const safeRows = rows.map((row) => row.map(terminalText));
  const cellStyle = (cell: string, index: number) =>
    index === 0
      ? theme.gold
      : index === 1
        ? theme.accent
        : cell === 'Present'
          ? theme.success
          : cell === 'Invalid'
            ? theme.error
            : cell === 'Missing'
              ? theme.warning
              : theme.metal;
  const widths = headers.map((header, index) =>
    Math.max(
      header.length,
      ...safeRows.map((row) => visibleWidth(row[index] ?? '')),
    ),
  );
  if (
    widths.reduce((sum, width) => sum + width, 0) + (widths.length - 1) * 2 >
    columns
  ) {
    return safeRows
      .map((row) =>
        row
          .map((cell, index) => {
            const text = wrapTerminalLine(
              index === 0 ? cell : `${headers[index]}: ${cell}`,
              columns,
            );
            return cellStyle(cell, index)(text);
          })
          .join('\n'),
      )
      .join('\n\n');
  }
  const rowText = (cells: readonly string[]) =>
    cells
      .map((cell, index) => {
        const pad =
          index === cells.length - 1
            ? ''
            : ' '.repeat(widths[index]! - visibleWidth(cell) + 2);
        return cellStyle(cell, index)(cell) + pad;
      })
      .join('');
  const size =
    widths.reduce((sum, width) => sum + width, 0) + (widths.length - 1) * 2;
  return [
    theme.metal(
      headers
        .map((header, index) =>
          header.padEnd(
            widths[index]! + (index === headers.length - 1 ? 0 : 2),
          ),
        )
        .join(''),
    ),
    theme.border((useAscii() ? '-' : '─').repeat(size)),
    ...safeRows.map(rowText),
  ].join('\n');
}
