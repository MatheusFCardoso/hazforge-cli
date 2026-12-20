import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import type { AnvilManifest } from '../domain/anvil.js';
import { RegistryError } from '../domain/registry.js';
import { SkillError } from '../domain/skill.js';
import type { SkillResult } from '../domain/skill.js';
import {
  SkillTransaction,
  checkCancellation,
} from '../infrastructure/filesystem/skill-transaction.js';
import {
  assertNoCaseConflict,
  assertSkillParents,
  hasCode,
  projectRoot,
  skillDirectory,
} from '../infrastructure/filesystem/skill-filesystem.js';

export function installedManifest(
  manifest: AnvilManifest,
  id: string,
  version: string,
): AnvilManifest {
  return {
    ...manifest,
    agents: manifest.agents.includes('codex')
      ? [...manifest.agents]
      : [...manifest.agents, 'codex'],
    skills: { ...manifest.skills, [id]: version },
  };
}

export function filesystemFailure(cause: unknown): Error {
  if (cause instanceof SkillError || cause instanceof RegistryError)
    return cause;
  const advice = hasCode(cause, 'ENOSPC')
    ? 'Insufficient disk space. Free space and retry.'
    : hasCode(cause, 'EACCES') || hasCode(cause, 'EPERM')
      ? 'Insufficient permissions. Check project access and open files.'
      : 'Check filesystem access, available space and local file conflicts.';
  return new SkillError(
    'filesystem',
    `${cause instanceof Error ? cause.message : 'Skill operation failed.'} ${advice}`,
    { cause },
  );
}

export async function withSkillTransaction(
  directory: string,
  signal: AbortSignal | undefined,
  operation: (transaction: SkillTransaction) => Promise<SkillResult[]>,
  progress?: ProgressObserver,
): Promise<SkillResult[]> {
  const transaction = new SkillTransaction(
    await projectRoot(directory),
    signal,
    progress,
  );
  await transaction.begin();
  try {
    const results = await operation(transaction);
    await transaction.finish();
    return results;
  } catch (cause) {
    if (
      !transaction.committed &&
      !(cause instanceof SkillError && cause.code === 'rollback')
    )
      await transaction.rollback(cause);
    if (
      signal?.aborted &&
      !(cause instanceof SkillError && cause.code === 'rollback')
    )
      throw new RegistryError('cancelled', 'Cancelled.', { cause });
    throw filesystemFailure(cause);
  }
}

export async function targetDirectory(
  transaction: SkillTransaction,
  id: string,
): Promise<string> {
  await assertSkillParents(transaction.root);
  const path = skillDirectory(transaction.root, id);
  await assertNoCaseConflict(transaction.root, id);
  return path;
}

export async function processSkillBatch(
  ids: string[],
  signal: AbortSignal | undefined,
  operation: (id: string) => Promise<SkillResult>,
  progress?: ProgressObserver,
): Promise<SkillResult[]> {
  const results: SkillResult[] = [];
  for (const [index, id] of ids.sort().entries()) {
    reportProgress(progress, {
      stage: 'resolve',
      id,
      index: index + 1,
      total: ids.length,
    });
    checkCancellation(signal);
    try {
      results.push(await operation(id));
    } catch (cause) {
      checkCancellation(signal);
      if (
        cause instanceof SkillError &&
        ['rollback', 'concurrent'].includes(cause.code)
      )
        throw cause;
      results.push({ id, status: 'failed', error: filesystemFailure(cause) });
    }
    reportProgress(progress, {
      stage: 'processed',
      id,
      index: results.length,
      total: ids.length,
    });
  }
  return results;
}
