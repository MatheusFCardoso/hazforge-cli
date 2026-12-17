import { operationRune } from './runes.js';
import type { ForgeOperation } from './runes.js';
import type { LocalSkill } from '../domain/skill.js';
import {
  skillManagementMessages,
  operationMessages,
} from './forge-messages.js';
import { useAscii } from './theme.js';
import { renderSkillTable, wrapTerminalLine } from './skill-table.js';
import type { RegistrySkill } from '../domain/registry.js';
import type { SkillInfo } from '../application/get-skill-info.js';
import { registryMessages } from './forge-messages.js';
import { colorLevel, createTheme, isInteractive } from './theme.js';
import { terminalText } from './terminal-text.js';

function heading(
  title: string,
  message: string,
  operation: ForgeOperation,
  columns = process.stdout.columns || 80,
): string {
  if (!isInteractive(process.stdin.isTTY, process.stdout.isTTY))
    return `${title}\n\n`;
  const theme = createTheme(colorLevel(process.stdout));
  return `${theme.gold(wrapTerminalLine(title, columns))}\n\n${theme.operation(wrapTerminalLine(`${operationRune(operation, useAscii())} ${message}`, columns))}\n\n`;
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
    return `${isInteractive(process.stdin.isTTY, process.stdout.isTTY) ? `${createTheme(colorLevel(process.stdout)).operation(wrapTerminalLine(`${operationRune('search', useAscii())} ${registryMessages.empty}`, columns))}\n` : ''}${isInteractive(process.stdin.isTTY, process.stdout.isTTY) ? wrapTerminalLine(technical, columns) : technical}\n`;
  }
  return (
    heading(
      'Skills',
      `${operationMessages.search} ${registryMessages.enter}`,
      'search',
      columns,
    ) +
    (isInteractive(process.stdin.isTTY, process.stdout.isTTY)
      ? renderSkillTable(
          ['SKILL', 'VERSION'],
          skills.map((skill) => [skill.id, skill.latest]),
          columns,
        )
      : skills
          .map((skill) => {
            const row = `  ${skill.id}    v${skill.latest}`;
            return row.length <= columns
              ? row
              : `  ${skill.id}\n    v${skill.latest}`;
          })
          .join('\n')) +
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
    heading(
      'Skill Information',
      `${operationMessages.info} ${registryMessages.info}`,
      'info',
      columns,
    ) +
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
    ]
      .map((line) =>
        isInteractive(process.stdin.isTTY, process.stdout.isTTY)
          ? (/^ {2}(?:ID:|.*version:| {4}-)/u.test(line)
              ? createTheme(colorLevel(process.stdout)).gold
              : createTheme(colorLevel(process.stdout)).metal)(
              wrapTerminalLine(line, columns),
            )
          : line,
      )
      .join('\n')
  );
}

export function renderLocalSkills(
  skills: readonly LocalSkill[],
  columns = process.stdout.columns || 80,
): string {
  const interactive = isInteractive(process.stdin.isTTY, process.stdout.isTTY);
  const lines = [
    interactive
      ? heading(
          'Skills',
          skillManagementMessages.list,
          'list',
          columns,
        ).trimEnd()
      : 'Skills',
    '',
  ];
  if (interactive && skills.length) {
    lines.push(
      renderSkillTable(
        ['SKILL', 'VERSION', 'STATUS'],
        skills.map((skill) => [skill.id, skill.version ?? '-', skill.status]),
        columns,
      ),
      '',
    );
    for (const skill of skills)
      lines.push(wrapTerminalLine(`${skill.id}: ${skill.path}`, columns));
  } else {
    for (const skill of skills)
      lines.push(
        terminalText(`${skill.id}  ${skill.version ?? '-'}  ${skill.status}`),
        `  ${terminalText(skill.path)}`,
      );
  }
  lines.push(
    '',
    `${skills.filter((skill) => skill.version !== undefined).length} declared skills.`,
  );
  for (const status of ['Present', 'Missing', 'Unmanaged', 'Invalid'] as const)
    lines.push(
      `${skills.filter((skill) => skill.status === status).length} ${status.toLowerCase()}.`,
    );
  return (
    lines
      .map((line) =>
        interactive &&
        !line.includes(String.fromCharCode(27)) &&
        !line.includes('\n')
          ? wrapTerminalLine(line, columns)
          : line,
      )
      .join('\n') + '\n'
  );
}
