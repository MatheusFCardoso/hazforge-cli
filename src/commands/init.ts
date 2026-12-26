import { RegistryError } from '../domain/registry.js';
import { createForgeSpinner } from '../ui/forge-spinner.js';
import { forgeMessage, forgeState } from '../ui/forge-message.js';
import { operationMessages } from '../ui/forge-messages.js';
import {
  defaultAnvilProject,
  initializeAnvil,
} from '../application/initialize-anvil.js';
import { assertAnvilAbsent } from '../infrastructure/filesystem/anvil-repository.js';
import { assertLockAbsent } from '../infrastructure/filesystem/lock-repository.js';
import { createLogger } from '../ui/logger.js';
import { selectAgents } from '../ui/agent-selector.js';
import type { AgentId } from '../domain/agent.js';
import { cancelSelection } from './agent-selection.js';
import { promptAnvilProject } from '../ui/prompts.js';
import { isInteractive } from '../ui/theme.js';
import { selectForgeMessage } from '../ui/forge-messages.js';

export async function runInit(
  yes: boolean,
  logger: ReturnType<typeof createLogger>,
  agents?: readonly AgentId[],
): Promise<number> {
  const interactive = isInteractive(process.stdin.isTTY, process.stdout.isTTY);
  if (!yes && !interactive) {
    throw new Error(
      'Interactive initialization requires a terminal. Run hazforge init --yes to use defaults.',
    );
  }
  const directory = process.cwd();
  await assertAnvilAbsent(directory);
  await assertLockAbsent(directory);
  const defaults = defaultAnvilProject(directory);
  if (!yes) forgeMessage('Awaken your anvil', 'init');
  const project = yes ? defaults : await promptAnvilProject(defaults);
  if (project === 'cancel') return cancelSelection(logger);
  const targets =
    agents ??
    (yes
      ? undefined
      : await selectAgents({
          message: 'Select your agents',
          detail: 'Choose the agents this project uses.',
          initial: ['codex'],
        }));
  if (targets === 'cancel') return cancelSelection(logger);
  logger.debug('Creating anvil.json and anvil.lock in the current directory.');
  const indicator = createForgeSpinner('init');
  const controller = new AbortController();
  const cancel = () => {
    controller.abort();
    indicator.clear();
  };
  process.on('SIGINT', cancel);
  try {
    indicator.start('Forging the Anvil Manifest...');
    await initializeAnvil(directory, project, controller.signal, targets);
  } catch (error) {
    if (!(error instanceof RegistryError) || error.code !== 'cancelled')
      throw error;
    logger.warning('Cancelled.');
    forgeState('cancelled');
    return 130;
  } finally {
    process.removeListener('SIGINT', cancel);
    indicator.clear();
  }
  logger.success('anvil.json and anvil.lock successfully forged.');
  if (interactive) {
    forgeMessage(operationMessages.init, 'init', 'success');
    forgeMessage(selectForgeMessage(), 'init', 'success');
  }
  return 0;
}
