import {
  defaultAnvilProject,
  initializeAnvil,
} from '../application/initialize-anvil.js';
import { assertAnvilAbsent } from '../infrastructure/filesystem/anvil-repository.js';
import { createLogger } from '../ui/logger.js';
import { promptAnvilProject } from '../ui/prompts.js';
import { isInteractive } from '../ui/theme.js';

export async function runInit(
  yes: boolean,
  logger: ReturnType<typeof createLogger>,
): Promise<number> {
  if (!yes && !isInteractive(process.stdin.isTTY, process.stdout.isTTY)) {
    throw new Error(
      'Interactive initialization requires a terminal. Run hazforge init --yes to use defaults.',
    );
  }
  const directory = process.cwd();
  await assertAnvilAbsent(directory);
  const defaults = defaultAnvilProject(directory);
  const project = yes ? defaults : await promptAnvilProject(defaults);
  if (project === 'cancel') {
    logger.warning('Cancelled.');
    return 130;
  }
  logger.debug('Creating anvil.json in the current directory.');
  await initializeAnvil(directory, project);
  logger.success('anvil.json created successfully.');
  logger.info('Your anvil is ready.');
  return 0;
}
