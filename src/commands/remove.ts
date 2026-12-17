import { removeSkill } from '../application/remove-skill.js';
import type { SkillContentSource } from '../domain/skill.js';
import type { createLogger } from '../ui/logger.js';
import { runSkillOperation } from '../ui/skill-operation.js';

export function runRemove(
  id: string,
  source: SkillContentSource,
  logger: ReturnType<typeof createLogger>,
  directory = process.cwd(),
): Promise<number> {
  return runSkillOperation('remove', logger, (signal, progress) =>
    removeSkill(directory, id, source, signal, progress),
  );
}
