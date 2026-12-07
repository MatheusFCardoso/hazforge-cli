#!/usr/bin/env node
import { runCli } from './commands/cli.js';

try {
  process.exitCode = await runCli();
} catch (error) {
  process.stderr.write(
    `Error: ${error instanceof Error ? error.message : 'Unable to run Hazforge.'}\n`,
  );
  process.exitCode = 1;
}
