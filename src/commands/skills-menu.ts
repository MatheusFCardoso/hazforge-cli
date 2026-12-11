import type { SkillInfoSource } from '../domain/registry.js';
import { RegistryError } from '../domain/registry.js';
import type { createLogger } from '../ui/logger.js';
import { registryMessages } from '../ui/forge-messages.js';
import { chooseSkillsAction, promptSkillInput } from '../ui/skills-menu.js';
import { runInfo } from './info.js';
import { runSearch } from './search.js';

export async function runSkillsMenu(
  source: SkillInfoSource,
  logger: ReturnType<typeof createLogger>,
): Promise<number> {
  logger.info(registryMessages.enter);
  while (true) {
    const choice = await chooseSkillsAction();
    if (choice === 'back') return 0;
    if (choice === 'cancel') {
      logger.warning('Cancelled.');
      return 130;
    }
    const input =
      choice === 'browse' ? { value: '' } : await promptSkillInput(choice);
    if (input === 'cancel') {
      logger.warning('Cancelled.');
      return 130;
    }
    try {
      const code = await (choice === 'info'
        ? runInfo(input.value, source, logger)
        : runSearch(input.value, source, logger));
      if (code !== 0) return code;
    } catch (error) {
      if (!(error instanceof RegistryError)) throw error;
      logger.error(error.message);
      logger.debug('Registry operation failed.', error);
    }
  }
}
