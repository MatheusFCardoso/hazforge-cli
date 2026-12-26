import { reportProgress } from '../../domain/operation-progress.js';
import type { ProgressObserver } from '../../domain/operation-progress.js';
import { promises as fs } from 'node:fs';
import type { Stats } from 'node:fs';
import { join } from 'node:path';
import type { AnvilManifest } from '../../domain/anvil.js';
import type { AnvilLock } from '../../domain/lockfile.js';
import { RegistryError } from '../../domain/registry.js';
import { codexSkillsPath, SkillError } from '../../domain/skill.js';
import type { SkillFile, SkillTree } from '../../domain/skill.js';
import { parseAnvil } from '../../schemas/anvil-schema.js';
import { parseLock, serializeLock } from '../../schemas/lockfile-schema.js';
import {
  readAnvilContent,
  replaceAnvilContent,
  serializeAnvil,
} from './anvil-repository.js';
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
  oldTree?: SkillTree;
  newTree?: SkillTree;
  content?: Map<string, Uint8Array>;
  /** Locked digest the staged content must match before publication. */
  integrity?: string;
}

interface Change {
  id?: string;
  directory: string;
  destination?: string;
  previous: string;
  manifestAttempted: boolean;
  next: string;
  previousLock: string | undefined;
  nextLock: string | undefined;
  lockAttempted: boolean;
  oldTree?: SkillTree;
  backup?: Stats;
  publishedRoot?: Stats;
  publishedFiles: SkillFile[];
  publishedDirectories: string[];
}

export class SkillTransaction {
  readonly lock: string;
  private lockIdentity?: Stats;
  private changes: Change[] = [];
  private parents: { path: string; stat: Stats }[] = [];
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

  async begin(): Promise<void> {
    checkCancellation(this.signal);
    reportProgress(this.progress, { stage: 'manifest-read' });
    // Validate before creating the mutex, then read again under the mutex.
    await readAnvilContent(this.root);
    await readLockContent(this.root);
    await assertSkillParents(this.root);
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
    await assertSkillParents(this.root);
  }

  private async ensureParents(): Promise<void> {
    let path = this.root;
    for (const part of codexSkillsPath) {
      path = join(path, part);
      if (!(await entryStat(path))) {
        await fs.mkdir(path, { mode: 0o755 });
        this.parents.push({ path, stat: await fs.lstat(path) });
      }
      await assertSkillParents(this.root);
    }
  }

  /** Applies one skill change and its metadata, or reverts both. */
  async apply(
    id: string,
    metadata: ProjectMetadata,
    change: SkillChange = {},
  ): Promise<void> {
    await this.change(id, metadata, change);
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
    skill?: SkillChange,
  ): Promise<void> {
    checkCancellation(this.signal);
    await this.assertOwned();
    if (skill && id !== undefined) await assertNoCaseConflict(this.root, id);
    const directory = await fs.mkdtemp(join(this.lock, 'change-'));
    const oldTree = skill?.oldTree;
    const change: Change = {
      ...(id === undefined ? {} : { id }),
      ...(skill && id !== undefined
        ? { destination: skillDirectory(this.root, id) }
        : {}),
      directory,
      previous: this.content,
      next: serializeAnvil(metadata.manifest),
      manifestAttempted: false,
      previousLock: this.lockfileContent,
      nextLock: metadata.lockfile
        ? serializeLock(metadata.lockfile)
        : this.lockfileContent,
      lockAttempted: false,
      publishedFiles: [],
      publishedDirectories: [],
      ...(oldTree ? { oldTree } : {}),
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
      if (skill) await this.replaceSkill(change, skill);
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
      this.manifest = metadata.manifest;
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

  private async replaceSkill(
    change: Change,
    { newTree, content, integrity }: SkillChange,
  ): Promise<void> {
    const id = change.id!;
    const destination = change.destination!;
    const { oldTree, directory } = change;
    if (newTree && content) {
      reportProgress(this.progress, { stage: 'stage', id });
      await stageSkill(join(directory, 'stage'), newTree, content);
      await verifyLocalSkill(join(directory, 'stage'), newTree);
      if (integrity) {
        reportProgress(this.progress, { stage: 'integrity', id });
        await verifyLockedSkill(join(directory, 'stage'), integrity);
      }
      await this.ensureParents();
    }
    await this.assertOwned();
    await this.assertMetadataUnchanged();
    const existing = await entryStat(destination);
    if (oldTree) {
      if (!existing)
        throw new SkillError(
          'concurrent',
          'The installed skill disappeared during the operation.',
        );
      await verifyLocalSkill(destination, oldTree);
      checkCancellation(this.signal);
      reportProgress(this.progress, {
        stage: newTree ? 'publish' : 'remove',
        id,
      });
      await fs.rename(destination, join(directory, 'backup'));
      change.backup = existing;
      await verifyLocalSkill(join(directory, 'backup'), oldTree);
    } else if (existing)
      throw new SkillError(
        'conflict',
        `Skill directory already exists: ${destination}. Existing content was preserved.`,
      );
    checkCancellation(this.signal);
    if (newTree) {
      reportProgress(this.progress, { stage: 'publish', id });
      await this.publish(change, newTree);
    }
  }

  private async publish(change: Change, tree: SkillTree): Promise<void> {
    const destination = change.destination!;
    await fs.mkdir(destination, { mode: 0o755 });
    change.publishedRoot = await fs.lstat(destination);
    for (const path of tree.directories) {
      checkCancellation(this.signal);
      await fs.mkdir(join(destination, path), { mode: 0o755 });
      change.publishedDirectories.push(path);
    }
    // Every visible file has complete bytes. SKILL.md makes the skill valid last.
    const files = [
      ...tree.files.filter((file) => file.path !== 'SKILL.md'),
      ...tree.files.filter((file) => file.path === 'SKILL.md'),
    ];
    for (const file of files) {
      checkCancellation(this.signal);
      await this.assertOwned();
      if (!sameIdentity(change.publishedRoot, await fs.lstat(destination)))
        throw new SkillError(
          'concurrent',
          'Skill destination was replaced during publication.',
        );
      await fs.link(
        join(change.directory, 'stage', file.path),
        join(destination, file.path),
      );
      change.publishedFiles.push(file);
      await fs.unlink(join(change.directory, 'stage', file.path));
    }
    await verifyLocalSkill(destination, tree);
  }

  private async revert(change: Change): Promise<void> {
    const id = change.id === undefined ? {} : { id: change.id };
    reportProgress(this.progress, { stage: 'rollback', ...id });
    await this.assertOwned();
    const destination = change.destination!;
    if (change.publishedRoot) {
      const stat = await entryStat(destination);
      if (!stat || !sameIdentity(change.publishedRoot, stat))
        throw new SkillError(
          'rollback',
          'Skill destination changed; automatic rollback would overwrite external changes.',
        );
      assertMatchingTree(await inspectLocalTree(destination), {
        files: change.publishedFiles,
        directories: change.publishedDirectories,
      });
      for (const file of change.publishedFiles)
        await fs.unlink(join(destination, file.path));
      for (const path of [...change.publishedDirectories].reverse())
        await fs.rmdir(join(destination, path));
      await fs.rmdir(destination);
      delete change.publishedRoot;
    }
    if (change.backup) {
      if (await entryStat(destination))
        throw new SkillError(
          'rollback',
          'An external skill directory prevents rollback.',
        );
      const backup = join(change.directory, 'backup');
      if (!sameIdentity(change.backup, await fs.lstat(backup)))
        throw new SkillError('rollback', 'Skill backup was replaced.');
      await fs.rename(backup, destination);
      delete change.backup;
    }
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
      `Operation recovery failed. Preserve ${this.lock}. Inspect original-anvil.json, original-anvil.lock, change-*/previous-anvil.json, change-*/previous-anvil.lock and change-*/backup before restoring the project manually. A missing original-anvil.lock means the project had no lockfile.`,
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
    for (const change of this.changes) {
      if (change.backup && change.oldTree)
        await verifyLocalSkill(
          join(change.directory, 'backup'),
          change.oldTree,
        );
    }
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
