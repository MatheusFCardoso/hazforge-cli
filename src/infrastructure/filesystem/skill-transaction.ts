import { reportProgress } from '../../domain/operation-progress.js';
import type { ProgressObserver } from '../../domain/operation-progress.js';
import { promises as fs } from 'node:fs';
import type { Stats } from 'node:fs';
import { join } from 'node:path';
import type { AnvilManifest } from '../../domain/anvil.js';
import { RegistryError } from '../../domain/registry.js';
import { codexSkillsPath, SkillError } from '../../domain/skill.js';
import type { SkillFile, SkillTree } from '../../domain/skill.js';
import { parseAnvil } from '../../schemas/anvil-schema.js';
import {
  readAnvilContent,
  replaceAnvilContent,
  serializeAnvil,
} from './anvil-repository.js';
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
} from './skill-filesystem.js';

export function checkCancellation(signal?: AbortSignal): void {
  if (signal?.aborted) throw new RegistryError('cancelled', 'Cancelled.');
}

interface Change {
  id: string;
  directory: string;
  destination: string;
  previous: string;
  manifestAttempted: boolean;
  next: string;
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
  manifest!: AnvilManifest;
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

  async apply(
    id: string,
    manifest: AnvilManifest,
    oldTree?: SkillTree,
    newTree?: SkillTree,
    content?: Map<string, Uint8Array>,
  ): Promise<void> {
    checkCancellation(this.signal);
    await this.assertOwned();
    await assertNoCaseConflict(this.root, id);
    const directory = await fs.mkdtemp(join(this.lock, 'change-'));
    const change: Change = {
      id,
      directory,
      destination: skillDirectory(this.root, id),
      previous: this.content,
      next: serializeAnvil(manifest),
      manifestAttempted: false,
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
      if (newTree && content) {
        reportProgress(this.progress, { stage: 'stage', id });
        await stageSkill(join(directory, 'stage'), newTree, content);
        await verifyLocalSkill(join(directory, 'stage'), newTree);
        await this.ensureParents();
      }
      await this.assertOwned();
      if ((await readAnvilContent(this.root)) !== this.content)
        throw new SkillError(
          'concurrent',
          'anvil.json changed during the operation.',
        );
      const existing = await entryStat(change.destination);
      if (oldTree) {
        if (!existing)
          throw new SkillError(
            'concurrent',
            'The installed skill disappeared during the operation.',
          );
        await verifyLocalSkill(change.destination, oldTree);
        checkCancellation(this.signal);
        reportProgress(this.progress, {
          stage: newTree ? 'publish' : 'remove',
          id,
        });
        await fs.rename(change.destination, join(directory, 'backup'));
        change.backup = existing;
        await verifyLocalSkill(join(directory, 'backup'), oldTree);
      } else if (existing)
        throw new SkillError(
          'conflict',
          `Skill directory already exists: ${change.destination}. Existing content was preserved.`,
        );
      checkCancellation(this.signal);
      if (newTree) {
        reportProgress(this.progress, { stage: 'publish', id });
        await this.publish(change, newTree);
      }
      checkCancellation(this.signal);
      if (change.next !== change.previous) {
        change.manifestAttempted = true;
        reportProgress(this.progress, { stage: 'manifest-write', id });
        await replaceAnvilContent(this.root, change.previous, change.next);
        reportProgress(this.progress, { stage: 'manifest-written', id });
      }
      this.content = change.next;
      this.manifest = manifest;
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

  private async publish(change: Change, tree: SkillTree): Promise<void> {
    await fs.mkdir(change.destination, { mode: 0o755 });
    change.publishedRoot = await fs.lstat(change.destination);
    for (const path of tree.directories) {
      checkCancellation(this.signal);
      await fs.mkdir(join(change.destination, path), { mode: 0o755 });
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
      if (
        !sameIdentity(change.publishedRoot, await fs.lstat(change.destination))
      )
        throw new SkillError(
          'concurrent',
          'Skill destination was replaced during publication.',
        );
      await fs.link(
        join(change.directory, 'stage', file.path),
        join(change.destination, file.path),
      );
      change.publishedFiles.push(file);
      await fs.unlink(join(change.directory, 'stage', file.path));
    }
    await verifyLocalSkill(change.destination, tree);
  }

  private async revert(change: Change): Promise<void> {
    reportProgress(this.progress, { stage: 'rollback', id: change.id });
    await this.assertOwned();
    if (change.publishedRoot) {
      const stat = await entryStat(change.destination);
      if (!stat || !sameIdentity(change.publishedRoot, stat))
        throw new SkillError(
          'rollback',
          'Skill destination changed; automatic rollback would overwrite external changes.',
        );
      assertMatchingTree(await inspectLocalTree(change.destination), {
        files: change.publishedFiles,
        directories: change.publishedDirectories,
      });
      for (const file of change.publishedFiles)
        await fs.unlink(join(change.destination, file.path));
      for (const path of [...change.publishedDirectories].reverse())
        await fs.rmdir(join(change.destination, path));
      await fs.rmdir(change.destination);
      delete change.publishedRoot;
    }
    if (change.backup) {
      if (await entryStat(change.destination))
        throw new SkillError(
          'rollback',
          'An external skill directory prevents rollback.',
        );
      const backup = join(change.directory, 'backup');
      if (!sameIdentity(change.backup, await fs.lstat(backup)))
        throw new SkillError('rollback', 'Skill backup was replaced.');
      await fs.rename(backup, change.destination);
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
    this.content = change.previous;
    this.manifest = parseAnvil(this.content);
    reportProgress(this.progress, { stage: 'rolled-back', id: change.id });
  }

  private recoveryError(cause: unknown, rollback: unknown): SkillError {
    return new SkillError(
      'rollback',
      `Operation recovery failed. Preserve ${this.lock}. Inspect original-anvil.json, change-*/previous-anvil.json and change-*/backup before restoring the project manually.`,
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
