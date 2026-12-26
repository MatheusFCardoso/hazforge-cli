import { addSkill } from '../application/add-skill.js';
import type { AgentId } from '../domain/agent.js';
import type { SkillContentSource } from '../domain/skill.js';
import type { createLogger } from '../ui/logger.js';
import { runSkillOperation } from '../ui/skill-operation.js';
import {
  cancelSelection,
  chooseAddAgents,
  warnLegacyAgents,
} from './agent-selection.js';

export async function runAdd(
  reference: string,
  source: SkillContentSource,
  logger: ReturnType<typeof createLogger>,
  directory = process.cwd(),
  agents?: readonly AgentId[],
): Promise<number> {
  await warnLegacyAgents(directory, logger);
  const targets =
    agents ?? (await chooseAddAgents(directory, reference, logger));
  if (targets === 'cancel') return cancelSelection(logger);
  return runSkillOperation('add', logger, (signal, progress) =>
    addSkill(
      directory,
      reference,
      source,
      signal,
      progress,
      targets ? { agents: targets } : {},
    ),
  );
}
