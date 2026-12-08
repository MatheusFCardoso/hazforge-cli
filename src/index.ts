#!/usr/bin/env node
import { runCli } from './commands/cli.js';
import { createLogger, isDebugEnabled } from './ui/logger.js';

try {
  process.exitCode = await runCli();
} catch (error) {
  const logger = createLogger(isDebugEnabled(process.argv.slice(2)));
  logger.error(
    error instanceof Error ? error.message : 'Unable to run Hazforge.',
  );
  logger.debug(
    'Unexpected failure. Use the details below when reporting this issue.',
    error,
  );
  process.exitCode = 1;
}
