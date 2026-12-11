import figlet from 'figlet';
import shadow from 'figlet/fonts/ANSI Shadow';
import edge from 'figlet/fonts/The Edge';
import gradient from 'gradient-string';
import type { ColorSupportLevel } from 'chalk';
import { createTheme, identity } from './theme.js';
import { renderBorder, visibleWidth } from './border.js';
import { forgeOrnament } from './runes.js';

figlet.parseFont(identity.font, edge);
figlet.parseFont(identity.legacyFont, shadow);

interface BannerOptions {
  version: string;
  ascii?: boolean;
  font?: typeof identity.font | typeof identity.legacyFont;
}

function styleLettering(banner: string, level: ColorSupportLevel): string {
  if (level === 0) return banner;
  if (level < 3) return createTheme(level).title(banner);
  return gradient([
    identity.palette.primary,
    identity.palette.secondary,
    identity.palette.gold,
  ]).multiline(banner);
}

export function renderBanner(
  columns: number,
  level: ColorSupportLevel,
  { version, ascii = false, font = identity.font }: BannerOptions,
): string {
  const available =
    Number.isFinite(columns) && columns >= 1 ? Math.floor(columns) : 80;
  const theme = createTheme(level);
  const footer = [theme.metal(identity.tagline), theme.gold(`v${version}`)];
  const compactTitle = theme.title('H A Z F O R G E');
  let lettering = [compactTitle];
  if (!ascii) {
    const banner = figlet.textSync(identity.name.toUpperCase(), { font });
    const lines = banner.split('\n');
    const width = Math.max(...lines.map(visibleWidth));
    if (width + 4 <= available) {
      // Pad as a single block before centering to preserve glyph alignment.
      lettering = styleLettering(
        lines.map((line) => line.padEnd(width)).join('\n'),
        level,
      ).split('\n');
    }
  }
  const content = [
    theme.border(forgeOrnament(ascii)),
    '',
    ...lettering,
    '',
    ...footer,
  ];
  if (Math.max(...content.map(visibleWidth)) + 4 <= available) {
    return renderBorder(content, level, ascii);
  }
  // Only UI-owned single-cell text is wrapped; no ANSI sequence is sliced.
  return [identity.name, identity.tagline, `v${version}`]
    .flatMap((line) => {
      const wrapped: string[] = [];
      let remaining = line;
      while (remaining.length > available) {
        const space = remaining.lastIndexOf(' ', available);
        const end = space > 0 ? space : available;
        wrapped.push(remaining.slice(0, end));
        remaining = remaining.slice(end).trimStart();
      }
      wrapped.push(remaining);
      return wrapped;
    })
    .join('\n');
}
