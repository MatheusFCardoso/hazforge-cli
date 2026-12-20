import { withRegistryRequest } from '../ui/registry-request.js';
import {
  registryMessages,
  skillMetadataMessages,
} from '../ui/forge-messages.js';
import { forgeState } from '../ui/forge-message.js';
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
    const info = await getSkillInfo(
      {
        getRegistry: (signal) =>
          withRegistryRequest(
            (requestSignal) => source.getRegistry(requestSignal),
            signal,
            registryMessages,
            'info',
          ),
        getSkillDescription: (release, signal) =>
          withRegistryRequest(
            (requestSignal) =>
              source.getSkillDescription(release, requestSignal),
            signal,
            skillMetadataMessages,
            'info',
          ),
      },
      reference,
    );
    if (info.descriptionError) {
      logger.warning(
        `Skill description unavailable. ${info.descriptionError.message} Registry information is still available.`,
      );
      forgeState('warning');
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
    forgeState('cancelled');
    return 130;
  }
}
