import { basename } from 'node:path';
import type { AgentId } from '../domain/agent.js';
import {
  createAnvil,
  initialProjectVersion,
  normalizeProjectName,
} from '../domain/anvil.js';
import type { AnvilManifest, AnvilProject } from '../domain/anvil.js';
import { createLock } from '../domain/lockfile.js';
import { serializeLock } from '../schemas/lockfile-schema.js';
import {
  assertAnvilAbsent,
  writeAnvil,
} from '../infrastructure/filesystem/anvil-repository.js';
import {
  assertLockAbsent,
  lockFile,
  writeLock,
} from '../infrastructure/filesystem/lock-repository.js';
import { removeMetadataFile } from '../infrastructure/filesystem/metadata-file.js';
import { validateAnvil } from '../schemas/anvil-schema.js';

export function defaultAnvilProject(directory: string): AnvilProject {
  return {
    name: normalizeProjectName(basename(directory)),
    version: initialProjectVersion,
    description: '',
  };
}

export async function initializeAnvil(
  directory: string,
  project: AnvilProject,
  signal?: AbortSignal,
  agents: readonly AgentId[] = ['codex'],
): Promise<AnvilManifest> {
  const manifest = validateAnvil(createAnvil(project, agents));
  await assertAnvilAbsent(directory);
  await assertLockAbsent(directory);
  const lock = createLock();
  // The lockfile is published first and withdrawn if the manifest cannot be
  // created, so a failed or cancelled initialization leaves no metadata.
  await writeLock(directory, lock, signal);
  try {
    await writeAnvil(directory, manifest, signal);
  } catch (cause) {
    try {
      await removeMetadataFile(lockFile(directory), serializeLock(lock));
    } catch (cleanup) {
      throw new AggregateError(
        [cause, cleanup],
        'Initialization failed and anvil.lock could not be removed. Review and remove anvil.lock before retrying.',
        { cause: cleanup },
      );
    }
    throw cause;
  }
  return manifest;
}
