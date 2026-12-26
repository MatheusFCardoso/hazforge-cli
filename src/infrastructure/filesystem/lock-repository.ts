import { join } from 'node:path';
import { lockFilename } from '../../domain/lockfile.js';
import type { AnvilLock } from '../../domain/lockfile.js';
import { SkillError } from '../../domain/skill.js';
import { parseLock, serializeLock } from '../../schemas/lockfile-schema.js';
import { createMetadataFile } from './metadata-file.js';
import type { MetadataFile } from './metadata-file.js';
import { entryStat, hasCode, readRegularFile } from './skill-filesystem.js';

/** Validated anvil.lock content, or undefined when no lockfile exists. */
export async function readLockContent(
  directory: string,
): Promise<string | undefined> {
  const path = join(directory, lockFilename);
  if (!(await entryStat(path))) return undefined;
  const bytes = await readRegularFile(path, 1024 * 1024);
  let content: string;
  try {
    content = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (cause) {
    throw new SkillError(
      'content',
      'anvil.lock must contain valid UTF-8 JSON. Restore anvil.lock from version control; Hazforge never overwrites an invalid lockfile.',
      { cause },
    );
  }
  parseLock(content);
  return content;
}

export async function readLock(
  directory: string,
): Promise<AnvilLock | undefined> {
  const content = await readLockContent(directory);
  return content === undefined ? undefined : parseLock(content);
}

export function lockFile(directory: string): MetadataFile {
  return {
    directory,
    filename: lockFilename,
    temporaryPrefix: '.anvil-lock-',
    read: () => readLockContent(directory),
    validate: (content) => {
      parseLock(content);
    },
  };
}

function existingLock(cause?: unknown): Error {
  return new Error(
    'An anvil.lock file already exists in this directory. Use another directory or review the existing file.',
    { cause },
  );
}

/** Creates a new lockfile; never replaces an existing entry of that name. */
export async function writeLock(
  directory: string,
  lock: AnvilLock,
  signal?: AbortSignal,
): Promise<void> {
  await createMetadataFile(
    lockFile(directory),
    serializeLock(lock),
    ({ publishing, cause }) =>
      publishing && hasCode(cause, 'EEXIST')
        ? existingLock(cause)
        : new Error(
            'Unable to create anvil.lock. Check permissions, free space and filesystem support for hard links.',
            { cause },
          ),
    signal,
  );
}

export async function assertLockAbsent(directory: string): Promise<void> {
  let exists: boolean;
  try {
    exists = (await entryStat(join(directory, lockFilename))) !== undefined;
  } catch (cause) {
    throw new Error(
      'Unable to check anvil.lock. Check directory access and permissions.',
      { cause },
    );
  }
  if (exists) throw existingLock();
}
