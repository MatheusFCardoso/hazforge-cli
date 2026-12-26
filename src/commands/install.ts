import { installSkills } from '../application/install-skills.js';
import type { InstallOptions } from '../application/install-skills.js';
import type { SkillContentSource } from '../domain/skill.js';
import type { createLogger } from '../ui/logger.js';
import { warnLegacyAgents } from './agent-selection.js';
import { runSkillOperation } from '../ui/skill-operation.js';

export async function runInstall(
  source: SkillContentSource,
  logger: ReturnType<typeof createLogger>,
  directory = process.cwd(),
  options: InstallOptions = {},
): Promise<number> {
  if (!options.frozenLockfile) await warnLegacyAgents(directory, logger);
  return runSkillOperation(
    'install',
    logger,
    (signal, progress) =>
      installSkills(directory, source, signal, progress, options),
    { frozen: options.frozenLockfile === true },
  );
}
