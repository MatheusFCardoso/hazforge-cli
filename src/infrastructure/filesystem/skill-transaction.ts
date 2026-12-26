import { reportProgress } from '../../domain/operation-progress.js';
import type { ProgressObserver } from '../../domain/operation-progress.js';
import { promises as fs } from 'node:fs';
import type { Stats } from 'node:fs';
import { join } from 'node:path';
import type { AgentId } from '../../domain/agent.js';
import type { AnvilManifest } from '../../domain/anvil.js';
import type { AnvilLock } from '../../domain/lockfile.js';
import { RegistryError } from '../../domain/registry.js';
import { SkillError } from '../../domain/skill.js';
import type { SkillFile, SkillTree } from '../../domain/skill.js';
import { parseAnvil } from '../../schemas/anvil-schema.js';
import { parseLock, serializeLock } from '../../schemas/lockfile-schema.js';
import {
  readAnvilContent,
  replaceAnvilContent,
  serializeAnvil,
} from './anvil-repository.js';
import { agentAdapter } from '../agents/agent-registry.js';
import { lockFile, readLockContent } from './lock-repository.js';
import { transitionMetadataFile } from './metadata-file.js';
import {
  assertMatchingTree,
  assertNoCaseConflict,
  assertSkillParents,
  entryStat,
  inspectLocalTree,
  sameIdentity,
  skillDirectory,
  stageSkill,
  verifyLocalSkill,
  verifyLockedSkill,
} from './skill-filesystem.js';

export function checkCancellation(signal?: AbortSignal): void {
  if (signal?.aborted) throw new RegistryError('cancelled', 'Cancelled.');
}

/** Desired metadata after a change; an omitted lockfile stays unchanged. */
export interface ProjectMetadata {
  manifest: AnvilManifest;
  lockfile?: AnvilLock;
}

export interface SkillChange {
  /** Destination agent; Codex when omitted. */
  agent?: AgentId;
  oldTree?: SkillTree;
  newTree?: SkillTree;
  content?: Map<string, Uint8Array>;
  /** Locked digest the staged content must match before publication. */
  integrity?: string;
}

/** One skill directory replaced by a change. */
interface Destination extends SkillChange {
  agent: AgentId;
  path: string;
  staged: string;
  backupPath: string;
  backup?: Stats;
  publishedRoot?: Stats;
  publishedFiles: SkillFile[];
  publishedDirectories: string[];
}

interface Change {
  id?: string;
  directory: string;
  destinations: Destination[];
  previous: string;
  manifestAttempted: boolean;
  next: string;
  previousLock: string | undefined;
  nextLock: string | undefined;
  lockAttempted: boolean;
}

/**
 * Serialized metadata, or the current bytes when nothing semantically differs,
 * so no-op operations never reformat existing files.
 */
function nextContent(
  previous: string | undefined,
  next: string,
  canonical: (content: string) => string,
): string {
  return previous !== undefined && canonical(previous) === next
    ? previous
    : next;
}

export class SkillTransaction {
  readonly lock: string;
  private lockIdentity?: Stats;
  private changes: Change[] = [];
  private parents: { path: string; stat: Stats }[] = [];
  private agents = new Set<AgentId>();
  private content = '';
  private lockfileContent: string | undefined;
  manifest!: AnvilManifest;
  lockfile: AnvilLock | undefined;
  committed = false;

  constructor(
    readonly root: string,
    readonly signal?: AbortSignal,
    readonly progress?: ProgressObserver,
  ) {
    this.lock = join(root, '.anvil-operation');
  }

  /** `scope` names the agent roots the operation is expected to touch. */
  async begin(
    scope: (manifest: AnvilManifest) => AgentId[] = () => ['codex'],
  ): Promise<void> {
    checkCancellation(this.signal);
    reportProgress(this.progress, { stage: 'manifest-read' });
    // Validate before creating the mutex, then read again under the mutex.
    const current = parseAnvil(await readAnvilContent(this.root));
    await readLockContent(this.root);
    for (const agent of scope(current))
      await assertSkillParents(this.root, agent);
    try {
      await fs.mkdir(this.lock, { mode: 0o700 });
    } catch (cause) {
      throw new SkillError(
        'concurrent',
        `Cannot acquire the project operation mutex at ${this.lock}. Another operation or interrupted-operation residue may exist. Inspect it before retrying; do not delete unknown recovery files.`,
        { cause },
      );
    }
    this.lockIdentity = await fs.lstat(this.lock);
    try {
      this.content = await readAnvilContent(this.root);
      this.manifest = parseAnvil(this.content);
      await fs.writeFile(join(this.lock, 'original-anvil.json'), this.content, {
        flag: 'wx',
        mode: 0o600,
      });
      this.lockfileContent = await readLockContent(this.root);
      if (this.lockfileContent !== undefined) {
        reportProgress(this.progress, { stage: 'lock-read' });
        this.lockfile = parseLock(this.lockfileContent);
        await fs.writeFile(
          join(this.lock, 'original-anvil.lock'),
          this.lockfileContent,
          { flag: 'wx', mode: 0o600 },
        );
      }
      checkCancellation(this.signal);
    } catch (error) {
      await this.cleanup();
      throw error;
    }
  }

  private async assertOwned(): Promise<void> {
    if (
      !this.lockIdentity ||
      !sameIdentity(this.lockIdentity, await fs.lstat(this.lock))
    )
      throw new SkillError(
        'concurrent',
        'Project operation directory was replaced. Preserve recovery files.',
      );
    for (const agent of this.agents) await assertSkillParents(this.root, agent);
  }

  private async ensureParents(agent: AgentId): Promise<void> {
    let path = this.root;
    for (const part of agentAdapter(agent).skillsPath) {
      path = join(path, part);
      if (!(await entryStat(path))) {
        await fs.mkdir(path, { mode: 0o755 });
        this.parents.push({ path, stat: await fs.lstat(path) });
      }
      await assertSkillParents(this.root, agent);
    }
  }

  /**
   * Applies one skill change across its destinations and its metadata, or
   * reverts all of them.
   */
  async apply(
    id: string,
    metadata: ProjectMetadata,
    changes: SkillChange | SkillChange[] = [],
  ): Promise<void> {
    await this.change(
      id,
      metadata,
      (Array.isArray(changes) ? changes : [changes]).filter(
        (change) => change.oldTree || change.newTree,
      ),
    );
  }

  /**
   * Applies a metadata-only change, such as a completed lockfile. The
   * optional skill ID only attributes progress events.
   */
  async writeMetadata(metadata: ProjectMetadata, id?: string): Promise<void> {
    await this.change(id, metadata);
  }

  private async assertMetadataUnchanged(): Promise<void> {
    if ((await readAnvilContent(this.root)) !== this.content)
      throw new SkillError(
        'concurrent',
        'anvil.json changed during the operation.',
      );
    if ((await readLockContent(this.root)) !== this.lockfileContent)
      throw new SkillError(
        'concurrent',
        'anvil.lock changed during the operation.',
      );
  }

  private async change(
    id: string | undefined,
    metadata: ProjectMetadata,
    skills: SkillChange[] = [],
  ): Promise<void> {
    checkCancellation(this.signal);
    const agents = skills.map((skill) => skill.agent ?? 'codex');
    for (const agent of agents) this.agents.add(agent);
    await this.assertOwned();
    if (id !== undefined)
      for (const agent of agents)
        await assertNoCaseConflict(this.root, id, agent);
    const directory = await fs.mkdtemp(join(this.lock, 'change-'));
    const destinations =
      id === undefined
        ? []
        : skills.map((skill): Destination => {
            const agent = skill.agent ?? 'codex';
            // Codex keeps the original recovery names.
            const suffix = agent === 'codex' ? '' : `-${agent}`;
            return {
              ...skill,
              agent,
              path: skillDirectory(this.root, id, agent),
              staged: join(directory, `stage${suffix}`),
              backupPath: join(directory, `backup${suffix}`),
              publishedFiles: [],
              publishedDirectories: [],
            };
          });
    const change: Change = {
      ...(id === undefined ? {} : { id }),
      destinations,
      directory,
      previous: this.content,
      next: nextContent(
        this.content,
        serializeAnvil(metadata.manifest),
        (content) => serializeAnvil(parseAnvil(content)),
      ),
      manifestAttempted: false,
      previousLock: this.lockfileContent,
      nextLock: metadata.lockfile
        ? nextContent(
            this.lockfileContent,
            serializeLock(metadata.lockfile),
            (content) => serializeLock(parseLock(content)),
          )
        : this.lockfileContent,
      lockAttempted: false,
    };
    this.changes.push(change);
    try {
      await fs.writeFile(
        join(directory, 'previous-anvil.json'),
        change.previous,
        { flag: 'wx', mode: 0o600 },
      );
      if (change.previousLock !== undefined)
        await fs.writeFile(
          join(directory, 'previous-anvil.lock'),
          change.previousLock,
          { flag: 'wx', mode: 0o600 },
        );
      if (destinations.length) await this.replaceSkill(change);
      else await this.assertMetadataUnchanged();
      checkCancellation(this.signal);
      // The lockfile is written first and the manifest last. Separate renames
      // are not one atomic transaction: an interruption between them leaves a
      // detectable unsynchronized pair plus recovery files.
      if (change.nextLock !== change.previousLock) {
        change.lockAttempted = true;
        reportProgress(this.progress, {
          stage: 'lock-write',
          ...(id ? { id } : {}),
        });
        await transitionMetadataFile(
          lockFile(this.root),
          change.previousLock,
          change.nextLock,
        );
        reportProgress(this.progress, {
          stage: 'lock-written',
          ...(id ? { id } : {}),
        });
      }
      if (change.next !== change.previous) {
        change.manifestAttempted = true;
        reportProgress(this.progress, {
          stage: 'manifest-write',
          ...(id ? { id } : {}),
        });
        await replaceAnvilContent(this.root, change.previous, change.next);
        reportProgress(this.progress, {
          stage: 'manifest-written',
          ...(id ? { id } : {}),
        });
      }
      this.content = change.next;
      this.manifest = parseAnvil(change.next);
      this.lockfileContent = change.nextLock;
      this.lockfile =
        change.nextLock === undefined ? undefined : parseLock(change.nextLock);
      checkCancellation(this.signal);
    } catch (cause) {
      try {
        await this.revert(change);
        this.changes.pop();
        await this.pruneParents();
        await fs.rm(directory, { recursive: true });
      } catch (rollback) {
        throw this.recoveryError(cause, rollback);
      }
      throw cause;
    }
  }

  /**
   * Stages and verifies every destination before the first directory moves,
   * then replaces them one by one; a failure reverts all of them.
   */
  private async replaceSkill(change: Change): Promise<void> {
    const id = change.id!;
    for (const target of change.destinations) {
      const { newTree, content, integrity, staged } = target;
      if (!newTree || !content) continue;
      reportProgress(this.progress, { stage: 'stage', id });
      await stageSkill(staged, newTree, content);
      await verifyLocalSkill(staged, newTree);
      if (integrity) {
        reportProgress(this.progress, { stage: 'integrity', id });
        await verifyLockedSkill(staged, integrity);
      }
      await this.ensureParents(target.agent);
    }
    await this.assertOwned();
    await this.assertMetadataUnchanged();
    for (const { path, oldTree } of change.destinations) {
      const existing = await entryStat(path);
      if (oldTree) {
        if (!existing)
          throw new SkillError(
            'concurrent',
            'The installed skill disappeared during the operation.',
          );
        await verifyLocalSkill(path, oldTree);
      } else if (existing)
        throw new SkillError(
          'conflict',
          `Skill directory already exists: ${path}. Existing content was preserved.`,
        );
    }
    for (const target of change.destinations) {
      const { path, oldTree, newTree, backupPath } = target;
      if (oldTree) {
        checkCancellation(this.signal);
        const existing = await fs.lstat(path);
        reportProgress(this.progress, {
          stage: newTree ? 'publish' : 'remove',
          id,
        });
        await fs.rename(path, backupPath);
        target.backup = existing;
        await verifyLocalSkill(backupPath, oldTree);
      }
      checkCancellation(this.signal);
      if (newTree) {
        reportProgress(this.progress, { stage: 'publish', id });
        await this.publish(target);
      }
    }
  }

  private async publish(target: Destination): Promise<void> {
    const { path: destination, staged } = target;
    const tree = target.newTree!;
    await fs.mkdir(destination, { mode: 0o755 });
    target.publishedRoot = await fs.lstat(destination);
    for (const path of tree.directories) {
      checkCancellation(this.signal);
      await fs.mkdir(join(destination, path), { mode: 0o755 });
      target.publishedDirectories.push(path);
    }
    // Every visible file has complete bytes. SKILL.md makes the skill valid last.
    const files = [
      ...tree.files.filter((file) => file.path !== 'SKILL.md'),
      ...tree.files.filter((file) => file.path === 'SKILL.md'),
    ];
    for (const file of files) {
      checkCancellation(this.signal);
      await this.assertOwned();
      if (!sameIdentity(target.publishedRoot, await fs.lstat(destination)))
        throw new SkillError(
          'concurrent',
          'Skill destination was replaced during publication.',
        );
      await fs.link(join(staged, file.path), join(destination, file.path));
      target.publishedFiles.push(file);
      await fs.unlink(join(staged, file.path));
    }
    await verifyLocalSkill(destination, tree);
  }

  private async revertDestination(target: Destination): Promise<void> {
    const destination = target.path;
    if (target.publishedRoot) {
      const stat = await entryStat(destination);
      if (!stat || !sameIdentity(target.publishedRoot, stat))
        throw new SkillError(
          'rollback',
          'Skill destination changed; automatic rollback would overwrite external changes.',
        );
      assertMatchingTree(await inspectLocalTree(destination), {
        files: target.publishedFiles,
        directories: target.publishedDirectories,
      });
      for (const file of target.publishedFiles)
        await fs.unlink(join(destination, file.path));
      for (const path of [...target.publishedDirectories].reverse())
        await fs.rmdir(join(destination, path));
      await fs.rmdir(destination);
      delete target.publishedRoot;
    }
    if (target.backup) {
      if (await entryStat(destination))
        throw new SkillError(
          'rollback',
          'An external skill directory prevents rollback.',
        );
      if (!sameIdentity(target.backup, await fs.lstat(target.backupPath)))
        throw new SkillError('rollback', 'Skill backup was replaced.');
      await fs.rename(target.backupPath, destination);
      delete target.backup;
    }
  }

  private async revert(change: Change): Promise<void> {
    const id = change.id === undefined ? {} : { id: change.id };
    reportProgress(this.progress, { stage: 'rollback', ...id });
    await this.assertOwned();
    for (const target of [...change.destinations].reverse())
      await this.revertDestination(target);
    const current = await readAnvilContent(this.root);
    if (change.manifestAttempted && current !== change.previous) {
      if (current !== change.next)
        throw new SkillError(
          'rollback',
          'anvil.json contains external changes; automatic rollback was stopped.',
        );
      await replaceAnvilContent(this.root, current, change.previous);
    }
    const currentLock = await readLockContent(this.root);
    if (change.lockAttempted && currentLock !== change.previousLock) {
      if (currentLock !== change.nextLock)
        throw new SkillError(
          'rollback',
          'anvil.lock contains external changes; automatic rollback was stopped.',
        );
      await transitionMetadataFile(
        lockFile(this.root),
        currentLock,
        change.previousLock,
      );
    }
    this.content = change.previous;
    this.manifest = parseAnvil(this.content);
    this.lockfileContent = change.previousLock;
    this.lockfile =
      change.previousLock === undefined
        ? undefined
        : parseLock(change.previousLock);
    reportProgress(this.progress, { stage: 'rolled-back', ...id });
  }

  private recoveryError(cause: unknown, rollback: unknown): SkillError {
    return new SkillError(
      'rollback',
      `Operation recovery failed. Preserve ${this.lock}. Inspect original-anvil.json, original-anvil.lock, change-*/previous-anvil.json, change-*/previous-anvil.lock and change-*/backup* before restoring the project manually. A missing original-anvil.lock means the project had no lockfile.`,
      {
        cause: new AggregateError(
          [cause, rollback],
          'Operation and rollback failed.',
        ),
      },
    );
  }

  async rollback(cause: unknown): Promise<void> {
    try {
      for (const change of [...this.changes].reverse())
        await this.revert(change);
      this.changes = [];
      await this.pruneParents();
      await this.cleanup();
    } catch (rollback) {
      throw this.recoveryError(cause, rollback);
    }
  }

  private async pruneParents(): Promise<void> {
    for (const parent of [...this.parents].reverse()) {
      const stat = await entryStat(parent.path);
      if (
        stat &&
        sameIdentity(stat, parent.stat) &&
        (await fs.readdir(parent.path)).length === 0
      )
        await fs.rmdir(parent.path);
    }
  }

  async finish(): Promise<void> {
    reportProgress(this.progress, { stage: 'finish' });
    checkCancellation(this.signal);
    await this.assertOwned();
    if ((await readAnvilContent(this.root)) !== this.content)
      throw new SkillError(
        'concurrent',
        'anvil.json changed before completion.',
      );
    if ((await readLockContent(this.root)) !== this.lockfileContent)
      throw new SkillError(
        'concurrent',
        'anvil.lock changed before completion.',
      );
    for (const change of this.changes)
      for (const { backup, backupPath, oldTree } of change.destinations)
        if (backup && oldTree) await verifyLocalSkill(backupPath, oldTree);
    checkCancellation(this.signal);
    // Cancellation after this commit boundary does not undo a completed batch.
    await this.pruneParents();
    checkCancellation(this.signal);
    this.committed = true;
    await this.cleanup();
  }

  private async cleanup(): Promise<void> {
    await this.assertOwned();
    try {
      await fs.rm(this.lock, { recursive: true });
    } catch (cause) {
      throw new SkillError(
        'filesystem',
        `Unable to clean ${this.lock}. Inspect recovery files before removing them.`,
        { cause },
      );
    }
  }
}
