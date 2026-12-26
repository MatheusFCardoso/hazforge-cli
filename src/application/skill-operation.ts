import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import { isCodexOnly, supportedAgents } from '../domain/agent.js';
import type { AgentId } from '../domain/agent.js';
import { legacyAnvilSchemaVersion } from '../domain/anvil.js';
import type { AnvilManifest } from '../domain/anvil.js';
import { RegistryError } from '../domain/registry.js';
import type { RegistryVersion } from '../domain/registry.js';
import { SkillError } from '../domain/skill.js';
import type {
  SkillContentSource,
  SkillResult,
  SkillTree,
} from '../domain/skill.js';
import { computeSkillIntegrity } from '../infrastructure/skills/skill-integrity.js';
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

/** Targets assumed for a new skill when none were chosen explicitly. */
export function nonInteractiveAgents(
  manifest: AnvilManifest,
  id: string,
): AgentId[] {
  if (manifest.schemaVersion === legacyAnvilSchemaVersion) return ['codex'];
  const configured = supportedAgents(manifest.agents);
  if (configured.length > 1)
    throw new SkillError(
      'conflict',
      `This project uses several agents. Choose targets for "${id}" with ${configured.map((agent) => `--agent ${agent}`).join(' and/or ')}.`,
    );
  return configured.length ? configured : ['codex'];
}

/** The agent is named only when something other than Codex is involved. */
export function resultAgent(
  targets: readonly AgentId[],
  agent: AgentId,
): { agent?: AgentId } {
  return isCodexOnly(targets) ? {} : { agent };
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
  scope?: (manifest: AnvilManifest) => AgentId[],
): Promise<SkillResult[]> {
  const transaction = new SkillTransaction(
    await projectRoot(directory),
    signal,
    progress,
  );
  await transaction.begin(scope);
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
  agent: AgentId,
): Promise<string> {
  await assertSkillParents(transaction.root, agent);
  const path = skillDirectory(transaction.root, id, agent);
  await assertNoCaseConflict(transaction.root, id, agent);
  return path;
}

export async function processSkillBatch(
  ids: string[],
  signal: AbortSignal | undefined,
  operation: (id: string) => Promise<SkillResult | SkillResult[]>,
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
      results.push(...[await operation(id)].flat());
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
      index: index + 1,
      total: ids.length,
    });
  }
  return results;
}

export interface VerifiedSkillContent {
  tree: SkillTree;
  content: Map<string, Uint8Array>;
  integrity: string;
}

/**
 * Downloads a release from the trusted source and derives its canonical
 * digest. A pinned digest must match before anything is staged.
 */
export async function downloadVerifiedSkill(
  source: SkillContentSource,
  id: string,
  release: RegistryVersion,
  signal: AbortSignal | undefined,
  progress: ProgressObserver | undefined,
  expected?: string,
): Promise<VerifiedSkillContent> {
  reportProgress(progress, { stage: 'tree', id });
  const tree = await source.getTree(release, signal);
  reportProgress(progress, { stage: 'download', id });
  const content = await source.download(id, release, tree, signal, progress);
  reportProgress(progress, { stage: 'integrity', id });
  const integrity = computeSkillIntegrity(content);
  if (expected !== undefined && integrity !== expected)
    throw new SkillError(
      'integrity',
      `Downloaded content for "${id}" does not match the integrity recorded in anvil.lock. The lockfile and project were preserved; verify the pinned source before changing anvil.lock.`,
    );
  return { tree, content, integrity };
}
