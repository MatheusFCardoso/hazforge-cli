import { Chalk } from 'chalk';
import type { ColorSupportLevel } from 'chalk';

export const identity = {
  name: 'Hazforge',
  tagline: 'Forge your development workflow.',
  font: 'The Edge',
  legacyFont: 'ANSI Shadow',
  palette: {
    primary: '#FF4500',
    secondary: '#FF8C00',
    accent: '#FFB347',
    dark: '#141414',
    gold: '#FFCA79',
    bronze: '#BD783B',
    steel: '#A8A29E',
    ember: '#DF792E',
    darkEmber: '#8C3018',
    ash: '#78716C',
    success: '#86C99A',
    error: '#F87171',
    warning: '#EAB308',
    cancelled: '#93C5FD',
  },
} as const;

export function isInteractive(
  inputTTY: boolean | undefined,
  outputTTY: boolean | undefined,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    inputTTY === true && outputTTY === true && !env.CI && env.TERM !== 'dumb'
  );
}

export function colorLevel(
  output: Pick<NodeJS.WriteStream, 'isTTY' | 'getColorDepth'>,
  env: NodeJS.ProcessEnv = process.env,
): ColorSupportLevel {
  if ('NO_COLOR' in env || !output.isTTY || env.TERM === 'dumb') return 0;
  const depth = output.getColorDepth(env);
  return depth >= 24 ? 3 : depth >= 8 ? 2 : depth >= 4 ? 1 : 0;
}

export function createTheme(level: ColorSupportLevel) {
  const chalk = new Chalk({ level });
  return {
    title: chalk.hex(identity.palette.primary),
    accent: chalk.hex(identity.palette.accent),
    border: chalk.hex(identity.palette.bronze),
    metal: chalk.hex(identity.palette.steel),
    gold: chalk.hex(identity.palette.gold),
    operation: chalk.hex(identity.palette.secondary).bold,
    success: chalk.hex(identity.palette.success).bold,
    error: chalk.hex(identity.palette.error).bold,
    warning: chalk.hex(identity.palette.warning).bold,
    cancelled: chalk.hex(identity.palette.cancelled).bold,
    muted: chalk.hex(identity.palette.ash),
  };
}

export function useAscii(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.HAZFORGE_ASCII === '1';
}
