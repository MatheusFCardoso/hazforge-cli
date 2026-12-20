import { withRegistryRequest } from '../ui/registry-request.js';
import { forgeState } from '../ui/forge-message.js';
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
    const skills = await withRegistryRequest((signal) =>
      searchSkills(source, term, signal),
    );
    process.stdout.write(renderSkills(skills, term));
    return 0;
  } catch (error) {
    if (!(error instanceof RegistryError) || error.code !== 'cancelled')
      throw error;
    logger.warning('Cancelled.');
    forgeState('cancelled');
    return 130;
  }
}
