import { updateSkills } from '../application/update-skills.js';
import type { SkillContentSource } from '../domain/skill.js';
import type { createLogger } from '../ui/logger.js';
import { runSkillOperation } from '../ui/skill-operation.js';

export function runUpdate(
  id: string | undefined,
  source: SkillContentSource,
  logger: ReturnType<typeof createLogger>,
  directory = process.cwd(),
): Promise<number> {
  return runSkillOperation('update', logger, (signal, progress) =>
    updateSkills(directory, source, id, signal, progress),
  );
}
