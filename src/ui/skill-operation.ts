import { RegistryError } from '../domain/registry.js';
import type { SkillResult } from '../domain/skill.js';
import type { createLogger } from './logger.js';
import { skillManagementMessages } from './forge-messages.js';
import { isInteractive } from './theme.js';
import { withPromptColors } from './prompts.js';

export type SkillAction = 'add' | 'remove' | 'update' | 'install';

export async function runSkillOperation(
  action: SkillAction,
  logger: ReturnType<typeof createLogger>,
  operation: (signal: AbortSignal) => Promise<SkillResult[]>,
): Promise<number> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.on('SIGINT', cancel);
  try {
    return await withPromptColors(async () => {
      const interactive = isInteractive(
        process.stdin.isTTY,
        process.stdout.isTTY,
      );
      const { spinner } = interactive
        ? await import('@clack/prompts')
        : { spinner: undefined };
      const indicator = spinner?.({
        accessible: true,
        output: process.stdout,
        onCancel: cancel,
        cancelMessage: '',
        errorMessage: '',
      });
      let results: SkillResult[];
      try {
        indicator?.start(skillManagementMessages[action]);
        results = await operation(controller.signal);
      } finally {
        indicator?.clear();
      }
      for (const result of results) {
        if (result.status === 'failed') {
          logger.error(
            `${result.id}: ${result.error?.message ?? 'Skill operation failed.'}`,
          );
          logger.debug(`Skill ${action} failed.`, result.error);
        } else {
          const version = result.version ? `@${result.version}` : '';
          const previous = result.previousVersion
            ? ` (previously ${result.previousVersion})`
            : '';
          const status =
            result.status === 'present'
              ? 'already installed'
              : result.status === 'up-to-date'
                ? 'up to date; no downgrade performed'
                : result.status;
          logger.success(`${result.id}${version} ${status}${previous}.`);
        }
      }
      if (action === 'install' || action === 'update') {
        const changed = results.filter((result) =>
          ['installed', 'updated'].includes(result.status),
        ).length;
        const unchanged = results.filter((result) =>
          ['present', 'up-to-date'].includes(result.status),
        ).length;
        const notFound = results.filter(
          (result) =>
            result.error instanceof RegistryError &&
            result.error.message.startsWith('Unknown skill'),
        ).length;
        const failed = results.filter(
          (result) => result.status === 'failed',
        ).length;
        logger.info(
          results.length
            ? `${changed} ${action === 'install' ? 'installed' : 'updated'}, ${unchanged} unchanged, ${notFound} not found, ${failed - notFound} failed.`
            : `No declared skills to ${action}.`,
        );
      }
      const failed = results.some((result) => result.status === 'failed');
      if (interactive && !failed && results.length) {
        const changed = results.some((result) =>
          ['installed', 'updated', 'removed'].includes(result.status),
        );
        const phrase =
          action === 'install' && changed
            ? skillManagementMessages.restored
            : action === 'add'
              ? changed
                ? skillManagementMessages.installed
                : skillManagementMessages.present
              : action === 'remove'
                ? skillManagementMessages.removed
                : action === 'update' && changed
                  ? skillManagementMessages.updated
                  : skillManagementMessages.current;
        logger.info(phrase);
      }
      return failed ? 1 : 0;
    });
  } catch (error) {
    if (!(error instanceof RegistryError) || error.code !== 'cancelled')
      throw error;
    logger.warning('Cancelled. Changes from this operation were rolled back.');
    return 130;
  } finally {
    process.removeListener('SIGINT', cancel);
  }
}
