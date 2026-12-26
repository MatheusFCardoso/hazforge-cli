import { reportProgress } from '../domain/operation-progress.js';
import type { ProgressObserver } from '../domain/operation-progress.js';
import { declaredSkillVersion } from '../domain/anvil.js';
import {
  lockEntry,
  lockedRelease,
  pinnedSkill,
  withLockEntry,
} from '../domain/lockfile.js';
import type { RegistryVersion } from '../domain/registry.js';
import { SkillError } from '../domain/skill.js';
import type { SkillContentSource, SkillResult } from '../domain/skill.js';
import {
  entryStat,
  localSkillStatus,
} from '../infrastructure/filesystem/skill-filesystem.js';
import { parseSkillReference } from './get-skill-info.js';
import { resolveSkillRelease } from './resolve-skill-release.js';
import {
  downloadVerifiedSkill,
  installedManifest,
  targetDirectory,
  withSkillTransaction,
} from './skill-operation.js';

export async function addSkill(
  directory: string,
  reference: string,
  source: SkillContentSource,
  signal?: AbortSignal,
  progress?: ProgressObserver,
): Promise<SkillResult[]> {
  const { id, version } = parseSkillReference(reference);
  return withSkillTransaction(
    directory,
    signal,
    async (transaction) => {
      const declared = declaredSkillVersion(transaction.manifest, id);
      const path = await targetDirectory(transaction, id);
      if (declared && version && version !== declared)
        throw new SkillError(
          'conflict',
          `Skill "${id}" is declared at ${declared}. Use 'hazforge update ${id}' to change versions.`,
        );
      if (await entryStat(path)) {
        if (!declared)
          throw new SkillError(
            'conflict',
            `Unmanaged skill conflict: ${path}. Existing content was preserved; automatic adoption is unsupported.`,
          );
        if ((await localSkillStatus(path)) !== 'Present')
          throw new SkillError(
            'modified',
            `Existing skill "${id}" is incomplete or unsafe. Preserve its contents and resolve the inconsistency before restoring.`,
          );
        return [{ id, version: declared, status: 'present' }];
      }
      // A declared version already pinned in anvil.lock is restored from its
      // immutable source without resolving it through the registry.
      const pinned = declared
        ? pinnedSkill(transaction.lockfile, id, declared)
        : undefined;
      let selectedVersion: string;
      let release: RegistryVersion;
      if (pinned) {
        selectedVersion = pinned.version;
        release = lockedRelease(pinned);
      } else {
        reportProgress(progress, { stage: 'registry', id });
        const registry = await source.getRegistry(signal);
        reportProgress(progress, { stage: 'resolve', id });
        ({ selectedVersion, release } = resolveSkillRelease(
          registry,
          id,
          declared ?? version,
        ));
      }
      const { tree, content, integrity } = await downloadVerifiedSkill(
        source,
        id,
        release,
        signal,
        progress,
        pinned?.integrity,
      );
      await transaction.apply(
        id,
        {
          manifest: installedManifest(
            transaction.manifest,
            id,
            selectedVersion,
          ),
          lockfile: withLockEntry(
            transaction.lockfile,
            id,
            lockEntry(selectedVersion, release, integrity),
          ),
        },
        { newTree: tree, content, integrity },
      );
      return [{ id, version: selectedVersion, status: 'installed' }];
    },
    progress,
  );
}
