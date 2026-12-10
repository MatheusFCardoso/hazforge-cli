import { Command, CommanderError } from 'commander';
import { runInit } from './init.js';
import { readMetadata } from '../metadata.js';
import { renderBanner } from '../ui/banner.js';
import { chooseAction } from '../ui/prompts.js';
import { createLogger, isDebugEnabled } from '../ui/logger.js';
import { colorLevel, identity, isInteractive, useAscii } from '../ui/theme.js';

export async function runCli(
  argv: string[] = process.argv.slice(2),
): Promise<number> {
  const metadata = readMetadata();
  const logger = createLogger(isDebugEnabled(argv));
  let exitCode = 0;
  const program = new Command()
    .name('hazforge')
    .description(metadata.description)
    .version(metadata.version)
    .option('--debug', 'Show diagnostic details on stderr')
    .allowExcessArguments(false)
    .showHelpAfterError('(Use hazforge --help for usage.)')
    .exitOverride()
    .configureOutput({
      writeOut: (text) => {
        process.stdout.write(text);
      },
      writeErr: (text) => {
        process.stderr.write(text);
      },
      outputError: (text) =>
        logger.error(text.replace(/^error: /, '').trimEnd()),
    })
    .action(async () => {
      logger.debug(`Hazforge ${metadata.version}; Node.js ${process.version}.`);
      if (!isInteractive(process.stdin.isTTY, process.stdout.isTTY)) {
        program.outputHelp();
        return;
      }
      let renderedColumns: number | undefined;
      while (true) {
        const columns = process.stdout.columns || 80;
        if (columns !== renderedColumns) {
          process.stdout.write(
            `${renderBanner(columns, colorLevel(process.stdout), {
              version: metadata.version,
              ascii: useAscii(),
            })}\n\n`,
          );
          renderedColumns = columns;
        }
        const choice = await chooseAction();
        if (choice === 'cancel') {
          logger.warning('Cancelled.');
          exitCode = 130;
          return;
        }
        if (choice === 'exit') {
          logger.success('Goodbye.');
          return;
        }
        if (choice === 'help') program.outputHelp();
        if (choice === 'init') {
          exitCode = await runInit(false, logger);
          if (exitCode !== 0) return;
        }
        if (choice === 'about') {
          process.stdout.write(
            `${identity.name} v${metadata.version}\n${identity.tagline}\nFoundation: skill management is not available yet.\n`,
          );
        }
      }
    });

  program
    .command('init')
    .description('Create an anvil.json manifest in the current directory')
    .option('-y, --yes', 'Use default project values without prompts')
    .allowExcessArguments(false)
    .action(async (options: { yes?: boolean }) => {
      exitCode = await runInit(options.yes === true, logger);
    });

  try {
    await program.parseAsync(argv, { from: 'user' });
    return exitCode;
  } catch (error) {
    if (error instanceof CommanderError) {
      if (error.exitCode !== 0)
        logger.debug(`Argument parsing failed (${error.code}).`);
      return error.exitCode;
    }
    throw error;
  }
}
