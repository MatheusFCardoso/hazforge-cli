import { clearLine, cursorTo } from 'node:readline';
import { terminalText } from './terminal-text.js';
import { colorLevel, createTheme, isInteractive, useAscii } from './theme.js';
import { operationRune } from './runes.js';
import type { ForgeOperation } from './runes.js';

let active: { pause(): void; resume(): void; clear(): void } | undefined;
export function suspendIndicator(write: () => unknown): void {
  const current = active;
  current?.pause();
  try {
    write();
  } finally {
    current?.resume();
  }
}

/** No stdin blocker or raw mode: Ctrl+C stays with the operation's AbortSignal. */
export function createForgeSpinner(
  operation: ForgeOperation,
  output: NodeJS.WriteStream = process.stdout,
) {
  const enabled = isInteractive(process.stdin.isTTY, output.isTTY);
  const ascii = useAscii();
  const frames = ascii
    ? ['|', '/', '-', '\\']
    : ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let timer: ReturnType<typeof setInterval> | undefined;
  let text = '';
  let frame = 0;
  let running = false;
  let paused = false;
  function erase(): void {
    clearLine(output, 0);
    cursorTo(output, 0);
  }
  function draw(): void {
    if (!running || paused) return;
    const width = Math.max(1, (output.columns || 80) - 1);
    const line = `${operationRune(operation, ascii)} ${frames[frame++ % frames.length]} ${text}`;
    erase();
    output.write(
      createTheme(colorLevel(output)).operation(
        [...line].slice(0, width).join(''),
      ),
    );
  }
  const controls = {
    clear,
    pause() {
      if (running) {
        paused = true;
        erase();
        output.write('\u001b[?25h');
      }
    },
    resume() {
      if (running) {
        paused = false;
        output.write('\u001b[?25l');
        draw();
      }
    },
  };
  function clear(): void {
    if (timer) clearInterval(timer);
    timer = undefined;
    if (!running) return;
    running = false;
    if (active === controls) active = undefined;
    process.removeListener('exit', clear);
    output.removeListener('resize', draw);
    try {
      erase();
    } catch {
      /* Best effort on a closed output stream. */
    }
    try {
      output.write('\u001b[?25h');
    } catch {
      /* Cleanup must not mask an operation failure. */
    }
  }
  return {
    start(message: string) {
      if (!enabled || running) return;
      active?.clear();
      active = controls;
      text = terminalText(message);
      running = true;
      process.once('exit', clear);
      output.on('resize', draw);
      try {
        output.write('\u001b[?25l');
        draw();
        timer = setInterval(() => {
          try {
            draw();
          } catch {
            clear();
          }
        }, 100);
        timer.unref();
      } catch {
        clear();
      }
    },
    message(message: string) {
      text = terminalText(message);
    },
    clear,
  };
}
