import type { AnvilManifest } from './anvil.js';
import type { RegistryVersion } from './registry.js';

export const lockFilename = 'anvil.lock';
export const lockfileVersion = 1;

/** Resolved immutable source and content digest of one declared skill. */
export interface LockEntry {
  version: string;
  commit: string;
  path: string;
  integrity: string;
}

export interface AnvilLock {
  lockfileVersion: typeof lockfileVersion;
  skills: Record<string, LockEntry>;
}

export interface LockComparison {
  synchronized: boolean;
  missing: string[];
  changed: string[];
  obsolete: string[];
}

export function createLock(): AnvilLock {
  return { lockfileVersion, skills: {} };
}

export function lockedSkill(
  lock: AnvilLock | undefined,
  id: string,
): LockEntry | undefined {
  return lock && Object.hasOwn(lock.skills, id) ? lock.skills[id] : undefined;
}

/** The lock entry pinning exactly the declared version, if any. */
export function pinnedSkill(
  lock: AnvilLock | undefined,
  id: string,
  version: string,
): LockEntry | undefined {
  const entry = lockedSkill(lock, id);
  return entry?.version === version ? entry : undefined;
}

export function lockedRelease(entry: LockEntry): RegistryVersion {
  return { commit: entry.commit, path: entry.path };
}

export function lockEntry(
  version: string,
  release: RegistryVersion,
  integrity: string,
): LockEntry {
  return { version, commit: release.commit, path: release.path, integrity };
}

export function withLockEntry(
  lock: AnvilLock | undefined,
  id: string,
  entry: LockEntry,
): AnvilLock {
  return {
    lockfileVersion,
    skills: { ...(lock?.skills ?? {}), [id]: entry },
  };
}

export function withoutLockEntries(
  lock: AnvilLock,
  ids: readonly string[],
): AnvilLock {
  const skills = { ...lock.skills };
  for (const id of ids) delete skills[id];
  return { lockfileVersion, skills };
}

/** A synchronized lock pins exactly the declared skill IDs and versions. */
export function compareLock(
  manifest: AnvilManifest,
  lock: AnvilLock,
): LockComparison {
  const declared = Object.keys(manifest.skills).sort();
  const missing = declared.filter((id) => !lockedSkill(lock, id));
  const changed = declared.filter((id) => {
    const entry = lockedSkill(lock, id);
    return (
      entry !== undefined && entry.version !== manifest.skills[id]!.version
    );
  });
  const obsolete = Object.keys(lock.skills)
    .filter((id) => !Object.hasOwn(manifest.skills, id))
    .sort();
  return {
    synchronized: !missing.length && !changed.length && !obsolete.length,
    missing,
    changed,
    obsolete,
  };
}
