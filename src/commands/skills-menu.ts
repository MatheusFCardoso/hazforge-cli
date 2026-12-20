import { forgeMessage, forgeState } from '../ui/forge-message.js';
import type { SkillInfoSource } from '../domain/registry.js';
import { RegistryError } from '../domain/registry.js';
import { SkillError } from '../domain/skill.js';
import { runManagementMenuAction } from './manage-skills-menu.js';
import type { createLogger } from '../ui/logger.js';
import { registryMessages } from '../ui/forge-messages.js';
import { chooseSkillsAction, promptSkillInput } from '../ui/skills-menu.js';
import { runInfo } from './info.js';
import { runSearch } from './search.js';

export async function runSkillsMenu(
  source: SkillInfoSource,
  logger: ReturnType<typeof createLogger>,
): Promise<number> {
  forgeMessage(registryMessages.enter);
  while (true) {
    const choice = await chooseSkillsAction();
    if (choice === 'back') return 0;
    if (choice === 'cancel') {
      logger.warning('Cancelled.');
      forgeState('cancelled');
      return 130;
    }
    try {
      if (choice !== 'browse' && choice !== 'search' && choice !== 'info') {
        const code = await runManagementMenuAction(choice, logger);
        if (code === 130) return 130;
        continue;
      }
      const input =
        choice === 'browse' ? { value: '' } : await promptSkillInput(choice);
      if (input === 'cancel') {
        logger.warning('Cancelled.');
        forgeState('cancelled');
        return 130;
      }
      const code = await (choice === 'info'
        ? runInfo(input.value, source, logger)
        : runSearch(input.value, source, logger));
      if (code !== 0) return code;
    } catch (error) {
      if (!(error instanceof RegistryError) && !(error instanceof SkillError))
        throw error;
      if (error instanceof RegistryError && error.code === 'cancelled') {
        logger.warning('Cancelled.');
        forgeState('cancelled');
        return 130;
      }
      logger.error(error.message);
      forgeState('error');
      logger.debug('Registry operation failed.', error);
    }
  }
}
