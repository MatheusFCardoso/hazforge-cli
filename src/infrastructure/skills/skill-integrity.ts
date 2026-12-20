import { createHash } from 'node:crypto';
import { SkillError } from '../../domain/skill.js';
import type { SkillFile } from '../../domain/skill.js';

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
