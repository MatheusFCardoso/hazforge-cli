import { getSkillInfo } from '../application/get-skill-info.js';
import { RegistryError } from '../domain/registry.js';
import type { SkillInfoSource } from '../domain/registry.js';
import type { createLogger } from '../ui/logger.js';
import { renderSkillInfo } from '../ui/skills-output.js';

export async function runInfo(
  reference: string,
  source: SkillInfoSource,
  logger: ReturnType<typeof createLogger>,
): Promise<number> {
  try {
    const info = await getSkillInfo(source, reference);
    if (info.descriptionError) {
      logger.warning(
        `Skill description unavailable. ${info.descriptionError.message} Registry information is still available.`,
      );
      logger.debug(
        'Skill description retrieval failed.',
        info.descriptionError,
      );
    }
    process.stdout.write(renderSkillInfo(info));
    return 0;
  } catch (error) {
    if (!(error instanceof RegistryError) || error.code !== 'cancelled')
      throw error;
    logger.warning('Cancelled.');
    return 130;
  }
}
