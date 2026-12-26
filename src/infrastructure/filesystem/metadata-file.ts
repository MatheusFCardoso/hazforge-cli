import { randomUUID } from 'node:crypto';
import type { FileHandle } from 'node:fs/promises';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { RegistryError } from '../../domain/registry.js';
import { SkillError } from '../../domain/skill.js';
import { hasCode, sameIdentity } from './skill-filesystem.js';

/** A project metadata file written only through complete temporary files. */
export interface MetadataFile {
  directory: string;
  filename: string;
  /** Temporary files are siblings, so publication stays on one filesystem. */
  temporaryPrefix: string;
  /** Current validated content, or undefined when the file is absent. */
  read(): Promise<string | undefined>;
  validate(content: string): void;
}

function changed(file: MetadataFile): SkillError {
  return new SkillError(
    'concurrent',
    `${file.filename} changed during the operation. Preserve the current file and retry.`,
  );
}

function temporaryPath(file: MetadataFile): string {
  return join(file.directory, `${file.temporaryPrefix}${randomUUID()}.tmp`);
}

export async function writeAndCloseFile(
  handle: FileHandle,
  content: string,
): Promise<void> {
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
}

export interface NewFileFailure {
  /** True when the failure came from the exclusive publication itself. */
  publishing: boolean;
  cause: unknown;
}

/**
 * Publishes complete bytes with link(), which never replaces an existing
 * entry: unlike rename(), it fails if another writer won the race.
 */
export async function createMetadataFile(
  file: MetadataFile,
  content: string,
  describe: (failure: NewFileFailure) => unknown,
  signal?: AbortSignal,
): Promise<void> {
  file.validate(content);
  const temporary = temporaryPath(file);
  let owned = false;
  let published = false;
  let publishing = false;
  let failure: unknown;
  try {
    if (signal?.aborted) throw new RegistryError('cancelled', 'Cancelled.');
    const handle = await fs.open(temporary, 'wx', 0o600);
    owned = true;
    await writeAndCloseFile(handle, content);
    if (signal?.aborted) throw new RegistryError('cancelled', 'Cancelled.');
    publishing = true;
    await fs.link(temporary, join(file.directory, file.filename));
    published = true;
  } catch (cause) {
    failure =
      cause instanceof RegistryError && cause.code === 'cancelled'
        ? cause
        : describe({ publishing, cause });
  } finally {
    if (owned) {
      try {
        await fs.unlink(temporary);
      } catch (cause) {
        const cleanup = new Error(
          `${published ? `${file.filename} was created, but` : 'Initialization failed and'} its temporary file could not be removed. Check directory permissions and remove ${temporary}.`,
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

/** Compare-and-swap replacement through a temporary file and rename(). */
export async function replaceMetadataFile(
  file: MetadataFile,
  expected: string,
  content: string,
): Promise<void> {
  file.validate(content);
  const destination = join(file.directory, file.filename);
  const before = await fs.lstat(destination);
  if ((await file.read()) !== expected) throw changed(file);
  const temporary = temporaryPath(file);
  let owned = false;
  let failure: unknown;
  try {
    const handle = await fs.open(temporary, 'wx', before.mode & 0o777);
    owned = true;
    await writeAndCloseFile(handle, content);
    if (
      !sameIdentity(before, await fs.lstat(destination)) ||
      (await file.read()) !== expected
    )
      throw changed(file);
    await fs.rename(temporary, destination);
  } catch (cause) {
    failure = cause;
  }
  if (owned) {
    try {
      await fs.unlink(temporary);
    } catch (cause) {
      if (!hasCode(cause, 'ENOENT'))
        failure = new SkillError(
          'filesystem',
          `Unable to clean temporary metadata file ${temporary}.`,
          { cause: failure ? new AggregateError([failure, cause]) : cause },
        );
    }
  }
  if (failure) throw failure;
}

/** Removes a file this operation created, only while it holds those bytes. */
export async function removeMetadataFile(
  file: MetadataFile,
  expected: string,
): Promise<void> {
  if ((await file.read()) !== expected) throw changed(file);
  await fs.unlink(join(file.directory, file.filename));
}

/**
 * Moves the metadata file from `expected` to `next`; undefined means absent.
 * Concurrent changes are refused instead of overwritten.
 */
export async function transitionMetadataFile(
  file: MetadataFile,
  expected: string | undefined,
  next: string | undefined,
): Promise<void> {
  if (expected === next) return;
  if (expected === undefined)
    return createMetadataFile(file, next!, ({ publishing, cause }) =>
      publishing && hasCode(cause, 'EEXIST') ? changed(file) : cause,
    );
  if (next === undefined) return removeMetadataFile(file, expected);
  return replaceMetadataFile(file, expected, next);
}
