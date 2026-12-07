import { Command, CommanderError } from 'commander';
import { readMetadata } from '../metadata.js';
import { renderBanner } from '../ui/banner.js';
import { chooseAction } from '../ui/prompts.js';
import {
  colorLevel,
  createTheme,
  identity,
  isInteractive,
} from '../ui/theme.js';

export async function runCli(
  argv: string[] = process.argv.slice(2),
): Promise<number> {
  const metadata = readMetadata();
  let exitCode = 0;
  const program = new Command()
    .name('hazforge')
    .description(metadata.description)
    .version(metadata.version)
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
    })
    .action(async () => {
      if (!isInteractive(process.stdin.isTTY, process.stdout.isTTY)) {
        program.outputHelp();
        return;
      }
      const level = colorLevel(process.stdout);
      const theme = createTheme(level);
      process.stdout.write(
        `${renderBanner(process.stdout.columns || 80, level)}\n`,
      );
      process.stdout.write(
        `${identity.tagline}\n${theme.accent(`v${metadata.version}`)}\n\n`,
      );
      while (true) {
        const choice = await chooseAction();
        if (choice === 'cancel') {
          process.stderr.write('Cancelled.\n');
          exitCode = 130;
          return;
        }
        if (choice === 'exit') {
          process.stdout.write('Goodbye.\n');
          return;
        }
        if (choice === 'help') program.outputHelp();
        if (choice === 'about') {
          process.stdout.write(
            `${identity.name} v${metadata.version}\n${identity.tagline}\nFoundation: skill management is not available yet.\n`,
          );
        }
      }
    });

  try {
    await program.parseAsync(argv, { from: 'user' });
    return exitCode;
  } catch (error) {
    if (error instanceof CommanderError) return error.exitCode;
    throw error;
  }
}
