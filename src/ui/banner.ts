import figlet from 'figlet';
import shadow from 'figlet/fonts/ANSI Shadow';
import gradient from 'gradient-string';
import type { ColorSupportLevel } from 'chalk';
import { createTheme, identity } from './theme.js';

figlet.parseFont(identity.font, shadow);

export function renderBanner(
  columns: number,
  level: ColorSupportLevel,
): string {
  const banner = figlet.textSync(identity.name, { font: identity.font });
  const width = Math.max(...banner.split('\n').map((line) => [...line].length));
  if (columns < width) return createTheme(level).title(identity.name);
  // gradient-string uses its own color detection; use a plain banner when disabled.
  if (level === 0) return banner;
  if (level < 3) return createTheme(level).title(banner);
  return gradient([
    identity.palette.primary,
    identity.palette.secondary,
    identity.palette.accent,
  ]).multiline(banner);
}
