import { join, relative, isAbsolute, sep } from 'node:path';
import { operationRune, presentationSymbol, statusSymbol } from './runes.js';
import type { ForgeOperation, PresentationSymbol } from './runes.js';
import { agentDefinitions, agentIds } from '../domain/agent.js';
import type {
  LocalSkill,
  LocalSkillStatus,
  SkillResult,
} from '../domain/skill.js';
import { RegistryError } from '../domain/registry.js';
import {
  skillManagementMessages,
  operationMessages,
} from './forge-messages.js';
import { useAscii } from './theme.js';
import {
  interactiveIndent,
  renderSkillTable,
  styleLines,
  wrapTerminalLine,
} from './skill-table.js';
import type { TextStyle } from './skill-table.js';
import { visibleWidth } from './border.js';
import type { RegistrySkill } from '../domain/registry.js';
import type { SkillInfo } from '../application/get-skill-info.js';
import { registryMessages } from './forge-messages.js';
import { colorLevel, createTheme, isInteractive } from './theme.js';
import { terminalText } from './terminal-text.js';

/** Commit references are abbreviated for display only, never for lookups. */
export const displayedCommitLength = 12;
const minimumValueWidth = displayedCommitLength + 4;

function interactiveOutput(): boolean {
  return isInteractive(process.stdin.isTTY, process.stdout.isTTY);
}

function stdoutTheme() {
  return createTheme(colorLevel(process.stdout));
}

function symbol(kind: PresentationSymbol): string {
  return presentationSymbol(kind, useAscii());
}

/** `<rune> <Title> · <thematic message>`, wrapped below the title text. */
export function renderHeader(
  title: string,
  message: string,
  operation: ForgeOperation,
  columns = process.stdout.columns || 80,
): string {
  const rune = operationRune(operation, useAscii());
  return styleLines(
    wrapTerminalLine(
      `${rune} ${title} ${symbol('separator')} ${message}`,
      columns,
      { hangingIndent: visibleWidth(rune) + 1 },
    ),
    stdoutTheme().operation,
  );
}

function indented(text: string, columns: number, hangingIndent = 0): string {
  return wrapTerminalLine(`${interactiveIndent}${text}`, columns, {
    hangingIndent,
  });
}

function recommendation(command: string, columns: number): string {
  const action = symbol('action');
  return styleLines(
    indented(`${action} ${command}`, columns, visibleWidth(action) + 1),
    stdoutTheme().accent,
  );
}

function summary(parts: readonly string[], columns: number): string {
  return styleLines(
    indented(parts.join(` ${symbol('separator')} `), columns),
    stdoutTheme().metal,
  );
}

function legacyHeading(title: string): string {
  return `${title}\n\n`;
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
  const found = `${skills.length} ${skills.length === 1 ? 'skill' : 'skills'} found.`;
  if (interactiveOutput())
    return [
      renderHeader('Skill Search', operationMessages.search, 'search', columns),
      '',
      renderSkillTable(
        ['SKILL', 'VERSION'],
        skills.map((skill) => [skill.id, skill.latest]),
        columns,
      ),
      '',
      summary([found], columns),
      '',
    ].join('\n');
  return (
    legacyHeading('Skills') +
    skills
      .map((skill) => {
        const row = `  ${skill.id}    v${skill.latest}`;
        return row.length <= columns
          ? row
          : `  ${skill.id}\n    v${skill.latest}`;
      })
      .join('\n') +
    `\n\n${found}\n`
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

function renderInteractiveSkillInfo(info: SkillInfo, columns: number): string {
  const theme = stdoutTheme();
  const { id, latest } = info.skill;
  const selected = info.selectedVersion;
  const isLatest = selected === latest;
  const version = `v${selected} (${isLatest ? 'latest' : `latest is v${latest}`})`;
  const title = indented(`${id} ${symbol('separator')} ${version}`, columns, 2);
  const titleLines = title.split('\n');
  const idEnd = interactiveIndent.length + terminalText(id).length;
  const styledTitle = titleLines
    .map((line, index) =>
      index === 0 && line.length >= idEnd
        ? theme.gold(line.slice(0, idEnd)) + theme.accent(line.slice(idEnd))
        : theme.accent(line),
    )
    .join('\n');
  const paragraphs = info.description
    ? info.description
        .split(/\r?\n\s*\r?\n/u)
        .map((paragraph) => paragraph.replace(/\s+/gu, ' ').trim())
        .filter(Boolean)
        .map((paragraph) =>
          styleLines(indented(paragraph, columns), theme.metal),
        )
    : [];
  const description = paragraphs.length
    ? paragraphs.join('\n\n')
    : styleLines(indented('Description unavailable.', columns), theme.muted);
  const metadata: readonly (readonly [string, string])[] = [
    ['Versions', info.availableVersions.join(', ')],
    ['Commit', info.release.commit.slice(0, displayedCommitLength)],
    ['Path', info.release.path],
  ];
  const labelWidth = Math.max(...metadata.map(([label]) => label.length));
  const valueColumn = interactiveIndent.length + labelWidth + 2;
  // Narrow terminals stack each value below its label instead of leaving a
  // value column too small to read.
  const stacked = columns - valueColumn < minimumValueWidth;
  const metadataLines = metadata
    .map(([label, value]) =>
      stacked
        ? `${theme.metal(indented(label, columns))}\n${styleLines(indented(`  ${value}`, columns), theme.gold)}`
        : indented(
            `${label.padEnd(labelWidth)}  ${value}`,
            columns,
            labelWidth + 2,
          )
            .split('\n')
            .map(
              (line) =>
                theme.metal(line.slice(0, valueColumn)) +
                theme.gold(line.slice(valueColumn)),
            )
            .join('\n'),
    )
    .join('\n');
  return [
    renderHeader('Skill Information', operationMessages.info, 'info', columns),
    '',
    styledTitle,
    '',
    description,
    '',
    metadataLines,
    '',
    recommendation(
      `hazforge add ${isLatest ? id : `${id}@${selected}`}`,
      columns,
    ),
    '',
  ].join('\n');
}

export function renderSkillInfo(
  info: SkillInfo,
  columns = process.stdout.columns || 80,
): string {
  if (interactiveOutput()) return renderInteractiveSkillInfo(info, columns);
  return (
    legacyHeading('Skill Information') +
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

const localStatuses: readonly LocalSkillStatus[] = [
  'Present',
  'Missing',
  'Unmanaged',
  'Invalid',
];

function statusStyle(status: LocalSkillStatus): TextStyle {
  const theme = stdoutTheme();
  return status === 'Present'
    ? theme.success
    : status === 'Invalid'
      ? theme.error
      : status === 'Missing'
        ? theme.warning
        : theme.metal;
}

/** Project root of a skill path in its agent's standard location, if any. */
function standardRoot(skill: LocalSkill): string | undefined {
  const base = join(...agentDefinitions[skill.agent ?? 'codex'].skillsPath);
  for (const suffix of [join(base, skill.id), base])
    if (skill.path.endsWith(`${sep}${suffix}`))
      return skill.path.slice(0, -suffix.length - 1);
  return undefined;
}

function locationLines(
  skills: readonly LocalSkill[],
  columns: number,
): string[] {
  const roots = skills.map(standardRoot);
  const root = roots.find((value) => value !== undefined);
  const standard = (index: number) =>
    roots[index] !== undefined && roots[index] === root;
  const lines: string[] = [];
  for (const agent of agentIds)
    if (
      skills.some(
        (skill, index) => (skill.agent ?? 'codex') === agent && standard(index),
      )
    ) {
      const { shortName, skillsPath } = agentDefinitions[agent];
      lines.push(indented(`${shortName}: ${skillsPath.join('/')}`, columns, 2));
    }
  for (const [index, skill] of skills.entries()) {
    if (standard(index)) continue;
    const path = root === undefined ? skill.path : relative(root, skill.path);
    const shown =
      root === undefined || path.startsWith('..') || isAbsolute(path)
        ? skill.path
        : path;
    lines.push(indented(`${skill.id}: ${shown}`, columns, 2));
  }
  return lines.map((line) => styleLines(line, stdoutTheme().metal));
}

function declaredCount(skills: readonly LocalSkill[]): number {
  return new Set(
    skills.filter((skill) => skill.version !== undefined).map(({ id }) => id),
  ).size;
}

function renderInteractiveLocalSkills(
  skills: readonly LocalSkill[],
  columns: number,
): string {
  const header = renderHeader(
    'Installed Skills',
    skillManagementMessages.list,
    'list',
    columns,
  );
  if (!skills.length)
    return [
      header,
      '',
      styleLines(
        indented('No skills found in this project.', columns),
        stdoutTheme().metal,
      ),
      '',
      recommendation(
        'Run hazforge search to discover available skills.',
        columns,
      ),
      '',
    ].join('\n');
  const ascii = useAscii();
  const rows = [...new Set(skills.map(({ id }) => id))].map((id) => {
    const entries = skills.filter((skill) => skill.id === id);
    return {
      id,
      version: entries.find((skill) => skill.version !== undefined)?.version,
      statuses: agentIds.map(
        (agent) =>
          entries.find((skill) => (skill.agent ?? 'codex') === agent)?.status,
      ),
    };
  });
  const absent = ascii ? '-' : '—';
  const counters = [
    ...(declaredCount(skills) ? [`${declaredCount(skills)} declared`] : []),
    ...localStatuses.flatMap((status) => {
      const count = skills.filter((skill) => skill.status === status).length;
      return count
        ? [
            `${count} ${status.toLowerCase()} ${count === 1 ? 'installation' : 'installations'}`,
          ]
        : [];
    }),
  ];
  const lines = [
    header,
    '',
    renderSkillTable(
      [
        'SKILL',
        'VERSION',
        ...agentIds.map((agent) =>
          agentDefinitions[agent].shortName.toUpperCase(),
        ),
      ],
      rows.map((row) => [
        row.id,
        row.version ?? '-',
        ...row.statuses.map((status) =>
          status ? `${statusSymbol(status, ascii)} ${status}` : absent,
        ),
      ]),
      columns,
      {
        cellStyle: (row, column) => {
          const status = rows[row]!.statuses[column - 2];
          return status ? statusStyle(status) : stdoutTheme().metal;
        },
      },
    ),
    '',
    summary(counters, columns),
    ...locationLines(skills, columns),
  ];
  if (skills.some((skill) => skill.status === 'Missing'))
    lines.push(
      '',
      recommendation(
        'Run hazforge install to restore missing skills.',
        columns,
      ),
    );
  return lines.join('\n') + '\n';
}

export function renderLocalSkills(
  skills: readonly LocalSkill[],
  columns = process.stdout.columns || 80,
): string {
  if (interactiveOutput()) return renderInteractiveLocalSkills(skills, columns);
  const lines = ['Skills', ''];
  for (const skill of skills)
    lines.push(
      terminalText(
        `${skill.id}  ${skill.version ?? '-'}  ${skill.status}${skill.agent ? `  [${skill.agent}]` : ''}`,
      ),
      `  ${terminalText(skill.path)}`,
    );
  lines.push('', `${declaredCount(skills)} declared skills.`);
  for (const status of localStatuses)
    lines.push(
      `${skills.filter((skill) => skill.status === status).length} ${status.toLowerCase()}.`,
    );
  return lines.join('\n') + '\n';
}

export interface SkillResultCounts {
  installed: number;
  updated: number;
  removed: number;
  unchanged: number;
  notFound: number;
  failed: number;
}

/** Counts of actual results; `failed` excludes skills reported as not found. */
export function countSkillResults(
  results: readonly SkillResult[],
): SkillResultCounts {
  const count = (statuses: readonly SkillResult['status'][]) =>
    results.filter((result) => statuses.includes(result.status)).length;
  const notFound = results.filter(
    (result) =>
      result.error instanceof RegistryError &&
      result.error.message.startsWith('Unknown skill'),
  ).length;
  return {
    installed: count(['installed']),
    updated: count(['updated']),
    removed: count(['removed']),
    unchanged: count(['present', 'up-to-date']),
    notFound,
    failed: count(['failed']) - notFound,
  };
}

/**
 * Compact interactive result rows and technical summary for skill operations.
 * Failures are not rendered here: their diagnostics remain on standard error.
 */
export interface MetadataWrites {
  manifest: boolean;
  lock: boolean;
}

export function renderSkillResults(
  results: readonly SkillResult[],
  written: boolean | MetadataWrites,
  columns = process.stdout.columns || 80,
): string {
  const { manifest: manifestWritten, lock: lockWritten } =
    typeof written === 'boolean' ? { manifest: written, lock: false } : written;
  const theme = stdoutTheme();
  const ascii = useAscii();
  const check = symbol('success');
  const arrow = presentationSymbol('action', ascii);
  const rows = results
    .filter((result) => result.status !== 'failed')
    .map((result) => {
      const changed = ['installed', 'updated', 'removed'].includes(
        result.status,
      );
      return {
        id: terminalText(result.id),
        version:
          result.status === 'updated' &&
          result.previousVersion &&
          result.version
            ? `${result.previousVersion} ${arrow} ${result.version}`
            : (result.version ?? '-'),
        agent: agentDefinitions[result.agent ?? 'codex'].shortName,
        label: changed ? result.status : 'unchanged',
        style: changed ? theme.success : theme.metal,
      };
    });
  const idWidth = Math.max(0, ...rows.map((row) => visibleWidth(row.id)));
  const versionWidth = Math.max(
    0,
    ...rows.map((row) => visibleWidth(row.version)),
  );
  const agentWidth = Math.max(0, ...rows.map((row) => visibleWidth(row.agent)));
  const prefix = `${interactiveIndent}${check} `;
  const fits =
    visibleWidth(prefix) + idWidth + versionWidth + agentWidth + 6 + 9 <=
    columns;
  const lines = rows.map((row) =>
    fits
      ? `${interactiveIndent}${theme.success(check)} ${theme.gold(row.id)}${' '.repeat(idWidth - visibleWidth(row.id) + 2)}${theme.accent(row.version)}${' '.repeat(versionWidth - visibleWidth(row.version) + 2)}${theme.metal(row.agent)}${' '.repeat(agentWidth - visibleWidth(row.agent) + 2)}${row.style(row.label)}`
      : styleLines(
          wrapTerminalLine(
            `${prefix}${row.id}  ${row.version}  ${row.agent}  ${row.label}`,
            columns,
            { hangingIndent: visibleWidth(check) + 1 },
          ),
          row.style,
        ),
  );
  const counts = countSkillResults(results);
  const parts = (
    [
      [counts.installed, 'installed'],
      [counts.updated, 'updated'],
      [counts.removed, 'removed'],
      [counts.unchanged, 'unchanged'],
      [counts.notFound, 'not found'],
      [counts.failed, 'failed'],
    ] as const
  )
    .filter(([count]) => count > 0)
    .map(([count, label]) => `${count} ${label}`);
  if (manifestWritten) parts.push('Anvil Manifest updated.');
  if (lockWritten) parts.push('Anvil Lock updated.');
  return [
    ...lines,
    ...(lines.length ? [''] : []),
    summary(parts, columns),
    '',
  ].join('\n');
}
