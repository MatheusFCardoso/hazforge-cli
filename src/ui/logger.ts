import { suspendIndicator } from './forge-spinner.js';
import { colorLevel, createTheme, isInteractive } from './theme.js';
import { terminalText } from './terminal-text.js';

export function isDebugEnabled(argv: string[]): boolean {
  const end = argv.indexOf('--');
  return argv.slice(0, end < 0 ? argv.length : end).includes('--debug');
}

type LogLabel = 'Info' | 'Success' | 'Warning' | 'Error' | 'Debug';

// Semantic label colors apply only to interactive terminals. Redirected, CI
// and other non-interactive output keep the original label styles byte for
// byte, including when the destination stream itself is a TTY.
function labelStyle(stream: NodeJS.WriteStream, label: LogLabel) {
  const theme = createTheme(colorLevel(stream));
  if (
    !isInteractive(process.stdin.isTTY, process.stdout.isTTY) ||
    stream.isTTY !== true
  )
    return label === 'Error' ? theme.title : theme.accent;
  return {
    Info: theme.accent,
    Success: theme.success,
    Warning: theme.warning,
    Error: theme.error,
    Debug: theme.muted,
  }[label];
}

export function createLogger(debug = false) {
  function write(
    stream: NodeJS.WriteStream,
    label: LogLabel,
    message: string,
  ): void {
    const style = labelStyle(stream, label);
    suspendIndicator(() =>
      stream.write(`${style(`${label}:`)} ${terminalText(message)}\n`),
    );
  }

  return {
    info: (message: string) => write(process.stdout, 'Info', message),
    success: (message: string) => write(process.stdout, 'Success', message),
    warning: (message: string) => write(process.stderr, 'Warning', message),
    error: (message: string) => write(process.stderr, 'Error', message),
    debug(message: string, error?: unknown): void {
      if (!debug) return;
      write(process.stderr, 'Debug', message);
      const seen = new Set<Error>();
      const pending: unknown[] = [error];
      while (pending.length) {
        const current = pending.shift();
        if (!(current instanceof Error) || seen.has(current)) continue;
        seen.add(current);
        for (const line of (current.stack ?? current.message).split('\n'))
          suspendIndicator(() =>
            process.stderr.write(`${terminalText(line)}\n`),
          );
        pending.unshift(current.cause);
        if (current instanceof AggregateError)
          pending.push(...(current.errors as unknown[]));
      }
    },
  };
}
