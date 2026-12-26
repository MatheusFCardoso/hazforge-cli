import { createHash } from 'node:crypto';
import { SkillError } from '../../domain/skill.js';
import type { SkillFile } from '../../domain/skill.js';
import { assertUniquePaths } from '../../schemas/skill-path.js';

export function gitBlobHash(bytes: Uint8Array): string {
  return createHash('sha1')
    .update(`blob ${bytes.byteLength}\0`)
    .update(bytes)
    .digest('hex');
}

export function assertSkillFile(file: SkillFile, bytes: Uint8Array): void {
  if (bytes.byteLength !== file.size || gitBlobHash(bytes) !== file.sha)
    throw new SkillError(
      'modified',
      `Skill content differs from the declared release: ${file.path}. Preserve your changes before retrying.`,
    );
}

/** Domain separator of the lockfile v1 canonical directory digest. */
export const integrityDomain = 'hazforge-skill-integrity-v1\0';

function length64(value: number): Buffer {
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64BE(BigInt(value));
  return bytes;
}

/**
 * Canonical lockfile v1 digest of a skill's regular files, keyed by their
 * relative `/`-separated paths. Paths are sorted by UTF-8 bytes; contents are
 * hashed verbatim. Timestamps, permissions and directories are not hashed.
 */
export function computeSkillIntegrity(
  files: ReadonlyMap<string, Uint8Array>,
): string {
  const paths = [...files.keys()];
  assertUniquePaths(paths);
  for (const path of paths)
    if (path !== path.normalize('NFC'))
      throw new SkillError(
        'unsafe',
        `Non-portable skill path: ${path}. Paths must use Unicode NFC normalization.`,
      );
  const encoded = paths
    .map((path) => ({ path, bytes: Buffer.from(path, 'utf8') }))
    .sort((left, right) => Buffer.compare(left.bytes, right.bytes));
  const hash = createHash('sha256').update(integrityDomain, 'utf8');
  for (const { path, bytes } of encoded) {
    const content = files.get(path)!;
    hash
      .update(length64(bytes.byteLength))
      .update(bytes)
      .update(length64(content.byteLength))
      .update(content);
  }
  return `sha256-${hash.digest('base64')}`;
}
