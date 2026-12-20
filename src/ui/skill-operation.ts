import { RegistryError } from '../domain/registry.js';
import type { SkillResult } from '../domain/skill.js';
import type { createLogger } from './logger.js';
import { skillManagementMessages } from './forge-messages.js';
import { isInteractive } from './theme.js';
import { createForgeSpinner } from './forge-spinner.js';
import { forgeMessage, forgeState } from './forge-message.js';
import { progressMessage } from './operation-progress.js';
import type {
  OperationProgress,
  ProgressObserver,
} from '../domain/operation-progress.js';

export type SkillAction = 'add' | 'remove' | 'update' | 'install';

export async function runSkillOperation(
  action: SkillAction,
  logger: ReturnType<typeof createLogger>,
  operation: (
    signal: AbortSignal,
    progress: ProgressObserver,
  ) => Promise<SkillResult[]>,
): Promise<number> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.on('SIGINT', cancel);
  try {
    const interactive = isInteractive(
      process.stdin.isTTY,
      process.stdout.isTTY,
    );
    const indicator = createForgeSpinner(action);
    const written = new Set<string>();
    const recovered = new Set<string>();
    let position: Pick<OperationProgress, 'index' | 'total'> = {};
    const progress: ProgressObserver = (event) => {
      if (event.index !== undefined && event.total !== undefined)
        position = { index: event.index, total: event.total };
      if (event.stage === 'manifest-written' && event.id) written.add(event.id);
      if (event.stage === 'rolled-back' && event.id) {
        written.delete(event.id);
        recovered.add(event.id);
      }
      indicator.message(progressMessage(action, { ...position, ...event }));
    };
    const abortIndicator = () => indicator.clear();
    controller.signal.addEventListener('abort', abortIndicator, { once: true });
    let results: SkillResult[];
    try {
      indicator.start(skillManagementMessages[action]);
      results = await operation(controller.signal, progress);
    } catch (error) {
      indicator.clear();
      for (const id of recovered)
        logger.warning(`${id}: previous state restored.`);
      throw error;
    } finally {
      indicator.clear();
      controller.signal.removeEventListener('abort', abortIndicator);
    }
    for (const id of recovered)
      logger.warning(`${id}: previous state restored.`);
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
    if (written.size) logger.success('Anvil Manifest updated.');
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
      forgeMessage(
        phrase,
        phrase === skillManagementMessages.current ? undefined : action,
        'success',
      );
    }
    if (failed) forgeState('error');
    return failed ? 1 : 0;
  } catch (error) {
    if (!(error instanceof RegistryError) || error.code !== 'cancelled')
      throw error;
    logger.warning('Cancelled. Changes from this operation were rolled back.');
    forgeState('cancelled');
    return 130;
  } finally {
    process.removeListener('SIGINT', cancel);
  }
}
