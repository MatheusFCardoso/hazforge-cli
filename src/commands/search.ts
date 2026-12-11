import { searchSkills } from '../application/search-skills.js';
import { RegistryError } from '../domain/registry.js';
import type { RegistrySource } from '../domain/registry.js';
import type { createLogger } from '../ui/logger.js';
import { renderSkills } from '../ui/skills-output.js';

export async function runSearch(
  term: string,
  source: RegistrySource,
  logger: ReturnType<typeof createLogger>,
): Promise<number> {
  try {
    const skills = await searchSkills(source, term);
    process.stdout.write(renderSkills(skills, term));
    return 0;
  } catch (error) {
    if (!(error instanceof RegistryError) || error.code !== 'cancelled')
      throw error;
    logger.warning('Cancelled.');
    return 130;
  }
}
