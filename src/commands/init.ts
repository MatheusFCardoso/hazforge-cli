import {
  defaultAnvilProject,
  initializeAnvil,
} from '../application/initialize-anvil.js';
import { assertAnvilAbsent } from '../infrastructure/filesystem/anvil-repository.js';
import { createLogger } from '../ui/logger.js';
import { promptAnvilProject } from '../ui/prompts.js';
import { isInteractive } from '../ui/theme.js';
import { selectForgeMessage } from '../ui/forge-messages.js';

export async function runInit(
  yes: boolean,
  logger: ReturnType<typeof createLogger>,
): Promise<number> {
  const interactive = isInteractive(process.stdin.isTTY, process.stdout.isTTY);
  if (!yes && !interactive) {
    throw new Error(
      'Interactive initialization requires a terminal. Run hazforge init --yes to use defaults.',
    );
  }
  const directory = process.cwd();
  await assertAnvilAbsent(directory);
  const defaults = defaultAnvilProject(directory);
  if (!yes) logger.info('Awaken your anvil');
  const project = yes ? defaults : await promptAnvilProject(defaults);
  if (project === 'cancel') {
    logger.warning('Cancelled.');
    return 130;
  }
  logger.debug('Creating anvil.json in the current directory.');
  await initializeAnvil(directory, project);
  logger.success('anvil.json successfully forged.');
  if (interactive) logger.info(selectForgeMessage());
  return 0;
}
