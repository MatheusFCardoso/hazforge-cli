import { colorLevel } from './theme.js';

export async function chooseAction() {
  const previousForceColor = process.env.FORCE_COLOR;
  const disableColor = colorLevel(process.stdout) === 0;
  // Native prompt styling otherwise lets FORCE_COLOR override NO_COLOR.
  if (disableColor) process.env.FORCE_COLOR = '0';
  try {
    // Some prompt styles are initialized at import time.
    const { isCancel, select } = await import('@clack/prompts');
    const result = await select<'help' | 'about' | 'exit'>({
      message: 'Choose an action',
      input: process.stdin,
      output: process.stdout,
      options: [
        { value: 'help', label: 'Help' },
        { value: 'about', label: 'About' },
        { value: 'exit', label: 'Exit' },
      ],
    });
    return isCancel(result) ? 'cancel' : result;
  } finally {
    if (disableColor) {
      if (previousForceColor === undefined) delete process.env.FORCE_COLOR;
      else process.env.FORCE_COLOR = previousForceColor;
    }
  }
}
