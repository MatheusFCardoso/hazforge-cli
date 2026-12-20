import { wrapTerminalLine } from './skill-table.js';
import type { ForgeOperation, ForgeState } from './runes.js';
import { operationRune, stateRune } from './runes.js';
import { colorLevel, createTheme, isInteractive, useAscii } from './theme.js';
import { terminalText } from './terminal-text.js';
import { stateMessages } from './forge-messages.js';
import { suspendIndicator } from './forge-spinner.js';

export function forgeMessage(
  message: string,
  operation?: ForgeOperation,
  state?: ForgeState,
  output: NodeJS.WriteStream = state && state !== 'success'
    ? process.stderr
    : process.stdout,
): void {
  if (
    !isInteractive(process.stdin.isTTY, process.stdout.isTTY) ||
    !isInteractive(process.stdin.isTTY, output.isTTY)
  )
    return;
  const theme = createTheme(colorLevel(output));
  const rune =
    (state && state !== 'success') || !operation
      ? stateRune(state ?? 'success', useAscii())
      : operationRune(operation, useAscii());
  const style = state ? theme[state] : theme.operation;
  suspendIndicator(() =>
    output.write(
      `\n${style(wrapTerminalLine(`${rune} ${terminalText(message)}`, output.columns || 80))}\n\n`,
    ),
  );
}
export function forgeState(state: ForgeState): void {
  forgeMessage(stateMessages[state], undefined, state);
}
