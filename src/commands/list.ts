import { listSkills } from '../application/list-skills.js';
import { skillManagementMessages } from '../ui/forge-messages.js';
import { terminalText } from '../ui/terminal-text.js';
import { isInteractive } from '../ui/theme.js';

export async function runList(directory = process.cwd()): Promise<number> {
  const skills = await listSkills(directory);
  const lines = [
    'Skills',
    '',
    ...(isInteractive(process.stdin.isTTY, process.stdout.isTTY)
      ? [skillManagementMessages.list, '']
      : []),
  ];
  for (const skill of skills)
    lines.push(
      `${skill.id}  ${skill.version ?? '-'}  ${skill.status}`,
      `  ${skill.path}`,
    );
  lines.push(
    '',
    `${skills.filter((skill) => skill.version !== undefined).length} declared skills.`,
  );
  for (const status of ['Present', 'Missing', 'Unmanaged', 'Invalid'] as const)
    lines.push(
      `${skills.filter((skill) => skill.status === status).length} ${status.toLowerCase()}.`,
    );
  process.stdout.write(lines.map(terminalText).join('\n') + '\n');
  return 0;
}
