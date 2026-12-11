import type { RegistrySkill } from '../domain/registry.js';
import type { SkillInfo } from '../application/get-skill-info.js';
import { registryMessages } from './forge-messages.js';
import { colorLevel, createTheme, isInteractive } from './theme.js';
import { terminalText } from './terminal-text.js';

function heading(title: string, message?: string): string {
  if (!isInteractive(process.stdin.isTTY, process.stdout.isTTY))
    return `${title}\n\n`;
  return `${createTheme(colorLevel(process.stdout)).gold(title)}\n\n${message ?? ''}\n\n`;
}

export function renderSkills(
  skills: readonly RegistrySkill[],
  term = '',
  columns = process.stdout.columns || 80,
): string {
  if (!skills.length) {
    const technical = term
      ? `No skills found matching "${terminalText(term)}".`
      : 'No skills are currently published.';
    return `${isInteractive(process.stdin.isTTY, process.stdout.isTTY) ? `${registryMessages.empty}\n` : ''}${technical}\n`;
  }
  return (
    heading('Skills', registryMessages.enter) +
    skills
      .map((skill) => {
        const row = `  ${skill.id}    v${skill.latest}`;
        return row.length <= columns
          ? row
          : `  ${skill.id}\n    v${skill.latest}`;
      })
      .join('\n') +
    `\n\n${skills.length} ${skills.length === 1 ? 'skill' : 'skills'} found.\n`
  );
}

function descriptionLines(description: string, columns: number): string[] {
  const width = Math.max(1, columns - 4);
  const text = terminalText(description.replace(/\s+/gu, ' ')).trim();
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && [...line, ' ', ...word].length > width) {
      lines.push(`    ${line}`);
      line = '';
    }
    let remaining = [...word];
    while (remaining.length > width) {
      lines.push(`    ${remaining.slice(0, width).join('')}`);
      remaining = remaining.slice(width);
    }
    line += (line ? ' ' : '') + remaining.join('');
  }
  if (line) lines.push(`    ${line}`);
  return lines;
}

export function renderSkillInfo(
  info: SkillInfo,
  columns = process.stdout.columns || 80,
): string {
  return (
    heading('Skill Information', registryMessages.info) +
    [
      `  ID: ${info.skill.id}`,
      ...(info.description
        ? ['  Description:', ...descriptionLines(info.description, columns)]
        : ['  Description: Unavailable']),
      `  Latest version: ${info.skill.latest}`,
      `  Selected version: ${info.selectedVersion}`,
      '  Available versions:',
      ...info.availableVersions.map((version) => `    - ${version}`),
      '',
      `  Commit: ${info.release.commit}`,
      `  Path: ${info.release.path}`,
      '',
    ].join('\n')
  );
}
