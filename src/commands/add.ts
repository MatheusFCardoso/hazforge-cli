import { addSkill } from '../application/add-skill.js';
import type { SkillContentSource } from '../domain/skill.js';
import type { createLogger } from '../ui/logger.js';
import { runSkillOperation } from '../ui/skill-operation.js';

export function runAdd(
  reference: string,
  source: SkillContentSource,
  logger: ReturnType<typeof createLogger>,
  directory = process.cwd(),
): Promise<number> {
  return runSkillOperation('add', logger, (signal, progress) =>
    addSkill(directory, reference, source, signal, progress),
  );
}
