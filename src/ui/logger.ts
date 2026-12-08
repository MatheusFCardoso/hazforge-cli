import { colorLevel, createTheme } from './theme.js';

export function isDebugEnabled(argv: string[]): boolean {
  const end = argv.indexOf('--');
  return argv.slice(0, end < 0 ? argv.length : end).includes('--debug');
}

export function createLogger(debug = false) {
  function write(
    stream: NodeJS.WriteStream,
    label: string,
    message: string,
  ): void {
    const theme = createTheme(colorLevel(stream));
    const style = label === 'Error' ? theme.title : theme.accent;
    stream.write(`${style(`${label}:`)} ${message}\n`);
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
      let current = error;
      while (current instanceof Error && !seen.has(current)) {
        seen.add(current);
        process.stderr.write(`${current.stack ?? current.message}\n`);
        current = current.cause;
      }
    },
  };
}
