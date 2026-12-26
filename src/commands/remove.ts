import { removeSkill } from '../application/remove-skill.js';
import type { AgentId } from '../domain/agent.js';
import type { SkillContentSource } from '../domain/skill.js';
import type { createLogger } from '../ui/logger.js';
import { runSkillOperation } from '../ui/skill-operation.js';
import {
  cancelSelection,
  chooseRemoveAgents,
  warnLegacyAgents,
} from './agent-selection.js';

export async function runRemove(
  id: string,
  source: SkillContentSource,
  logger: ReturnType<typeof createLogger>,
  directory = process.cwd(),
  agents?: readonly AgentId[],
): Promise<number> {
  await warnLegacyAgents(directory, logger);
  const targets = agents ?? (await chooseRemoveAgents(directory, id));
  if (targets === 'cancel') return cancelSelection(logger);
  return runSkillOperation('remove', logger, (signal, progress) =>
    removeSkill(
      directory,
      id,
      source,
      signal,
      progress,
      targets ? { agents: targets } : {},
    ),
  );
}
