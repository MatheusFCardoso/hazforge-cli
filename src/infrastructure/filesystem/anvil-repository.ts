import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { anvilFilename } from '../../domain/anvil.js';
import type { AnvilManifest } from '../../domain/anvil.js';
import { parseAnvil, validateAnvil } from '../../schemas/anvil-schema.js';

function hasCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}

function existingManifest(cause?: unknown): Error {
  return new Error(
    'An anvil.json file already exists in this directory. Use another directory or review the existing file.',
    { cause },
  );
}

export async function assertAnvilAbsent(directory: string): Promise<void> {
  try {
    await fs.lstat(join(directory, anvilFilename));
  } catch (cause) {
    if (hasCode(cause, 'ENOENT')) return;
    throw new Error(
      'Unable to check anvil.json. Check directory access and permissions.',
      { cause },
    );
  }
  throw existingManifest();
}

export async function readAnvil(directory: string): Promise<AnvilManifest> {
  let content: string;
  try {
    content = await fs.readFile(join(directory, anvilFilename), 'utf8');
  } catch (cause) {
    throw new Error(
      'Unable to read anvil.json. Check that the file exists and is readable.',
      { cause },
    );
  }
  return parseAnvil(content);
}

export async function writeAnvil(
  directory: string,
  manifest: AnvilManifest,
): Promise<void> {
  const content = `${JSON.stringify(validateAnvil(manifest), null, 2)}\n`;
  const temporary = join(directory, `.anvil-${randomUUID()}.tmp`);
  let owned = false;
  let published = false;
  let publishing = false;
  let failure: unknown;
  try {
    const handle = await fs.open(temporary, 'wx', 0o600);
    owned = true;
    let writeFailure: unknown;
    try {
      await handle.writeFile(content, 'utf8');
      await handle.sync();
    } catch (cause) {
      writeFailure = cause;
    }
    try {
      await handle.close();
    } catch (cause) {
      if (writeFailure) {
        throw new AggregateError(
          [writeFailure, cause],
          'Unable to write and close the temporary manifest.',
          { cause },
        );
      }
      throw cause;
    }
    if (writeFailure) throw writeFailure;
    // link() publishes complete bytes without replacing any existing entry.
    // Unlike rename(), it fails if another initializer won the race.
    publishing = true;
    await fs.link(temporary, join(directory, anvilFilename));
    published = true;
  } catch (cause) {
    failure =
      publishing && hasCode(cause, 'EEXIST')
        ? existingManifest(cause)
        : new Error(
            'Unable to create anvil.json. Check permissions, free space and filesystem support for hard links.',
            { cause },
          );
  } finally {
    if (owned) {
      try {
        await fs.unlink(temporary);
      } catch (cause) {
        const cleanup = new Error(
          `${published ? 'anvil.json was created, but' : 'Initialization failed and'} its temporary file could not be removed. Check directory permissions and remove ${temporary}.`,
          { cause },
        );
        failure = failure
          ? new Error(cleanup.message, {
              cause: new AggregateError(
                [failure, cleanup],
                'Manifest creation and temporary cleanup failed.',
                { cause: failure },
              ),
            })
          : cleanup;
      }
    }
  }
  if (failure) throw failure;
}
