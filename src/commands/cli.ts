import { parseAgentIds } from '../domain/agent.js';
import { runAdd } from './add.js';
import { runRemove } from './remove.js';
import { runUpdate } from './update.js';
import { runInstall } from './install.js';
import { runList } from './list.js';
import { createSkillContentSource } from '../infrastructure/skills/skill-downloader.js';
import { Command, CommanderError } from 'commander';
import { runInit } from './init.js';
import { runSearch } from './search.js';
import { runInfo } from './info.js';
import { runSkillsMenu } from './skills-menu.js';
import {
  createRegistrySession,
  fetchRegistry,
} from '../infrastructure/registry/registry-client.js';
import { forgeFarewell } from '../ui/forge-messages.js';
import {
  createSkillDescriptionSession,
  fetchSkillDescription,
} from '../infrastructure/registry/skill-description-client.js';
import { readMetadata } from '../metadata.js';
import { renderBanner } from '../ui/banner.js';
import { chooseAction } from '../ui/prompts.js';
import { createLogger, isDebugEnabled } from '../ui/logger.js';
import { forgeMessage, forgeState } from '../ui/forge-message.js';
import { colorLevel, identity, isInteractive, useAscii } from '../ui/theme.js';

const collect = (value: string, previous: string[] = []) => [
  ...previous,
  value,
];

export async function runCli(
  argv: string[] = process.argv.slice(2),
): Promise<number> {
  const metadata = readMetadata();
  const logger = createLogger(isDebugEnabled(argv));
  const registry = createRegistrySession((signal) => {
    logger.debug('Retrieving the official registry.');
    return fetchRegistry(signal ? { signal } : {});
  });
  const skillInfoSource = {
    ...registry,
    ...createSkillDescriptionSession((release, signal) => {
      logger.debug(
        'Retrieving metadata from the selected immutable skill release.',
      );
      return fetchSkillDescription(release, signal ? { signal } : {});
    }),
  };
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
      outputError: (text) => {
        logger.error(text.replace(/^error: /, '').trimEnd());
        forgeState('error');
      },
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
          forgeState('cancelled');
          exitCode = 130;
          return;
        }
        if (choice === 'exit') {
          forgeMessage(forgeFarewell, undefined, 'success');
          return;
        }
        if (choice === 'help') program.outputHelp();
        if (choice === 'skills') {
          exitCode = await runSkillsMenu(skillInfoSource, logger);
          if (exitCode !== 0) return;
        }
        if (choice === 'init') {
          exitCode = await runInit(false, logger);
          if (exitCode !== 0) return;
        }
        if (choice === 'about') {
          process.stdout.write(
            `${identity.name} v${metadata.version}\n${identity.tagline}\nProject-local skill management for Codex and Claude Code.\n`,
          );
        }
      }
    });

  program
    .command('search [term]')
    .description('List or search skills in the official registry')
    .allowExcessArguments(false)
    .action(async (term: string | undefined) => {
      exitCode = await runSearch(term ?? '', registry, logger);
    });

  program
    .command('info <skill[@version]>')
    .description('Inspect a skill and its exact published versions')
    .allowExcessArguments(false)
    .action(async (reference: string) => {
      exitCode = await runInfo(reference, skillInfoSource, logger);
    });

  program
    .command('init')
    .description('Create anvil.json and anvil.lock in the current directory')
    .option('-y, --yes', 'Use default project values without prompts')
    .option(
      '--agent <id>',
      'Project agent: codex or claude (repeatable; default codex)',
      collect,
    )
    .allowExcessArguments(false)
    .action(async (options: { yes?: boolean; agent?: string[] }) => {
      exitCode = await runInit(
        options.yes === true,
        logger,
        options.agent && parseAgentIds(options.agent),
      );
    });

  const managementSource = () =>
    createSkillContentSource(
      createRegistrySession((signal) =>
        fetchRegistry(signal ? { signal } : {}),
      ),
    );
  program
    .command('add <skill[@version]>')
    .description('Install a project-local skill at an exact published version')
    .option(
      '--agent <id>',
      'Target agent: codex or claude (repeatable; keeps existing targets)',
      collect,
    )
    .allowExcessArguments(false)
    .action(async (reference: string, options: { agent?: string[] }) => {
      const agents = options.agent && parseAgentIds(options.agent);
      exitCode = await runAdd(
        reference,
        managementSource(),
        logger,
        process.cwd(),
        agents,
      );
    });
  program
    .command('remove <skill>')
    .description(
      'Safely remove a declared skill after checking local modifications',
    )
    .option(
      '--agent <id>',
      'Agent to remove from: codex or claude (repeatable; default all declared)',
      collect,
    )
    .allowExcessArguments(false)
    .action(async (id: string, options: { agent?: string[] }) => {
      const agents = options.agent && parseAgentIds(options.agent);
      exitCode = await runRemove(
        id,
        managementSource(),
        logger,
        process.cwd(),
        agents,
      );
    });
  program
    .command('update [skill]')
    .description('Update one or all declared skills without downgrading')
    .allowExcessArguments(false)
    .action(async (id: string | undefined) => {
      exitCode = await runUpdate(id, managementSource(), logger);
    });
  program
    .command('install')
    .description('Restore exact declared skill versions in this project')
    .option(
      '--frozen-lockfile',
      'Install exactly from anvil.lock; fail if it is missing or out of sync, and never modify anvil.json or anvil.lock',
    )
    .allowExcessArguments(false)
    .action(async (options: { frozenLockfile?: boolean }) => {
      exitCode = await runInstall(managementSource(), logger, process.cwd(), {
        frozenLockfile: options.frozenLockfile === true,
      });
    });
  program
    .command('list')
    .description('List project skills and local installation status offline')
    .allowExcessArguments(false)
    .action(async () => {
      exitCode = await runList();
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
