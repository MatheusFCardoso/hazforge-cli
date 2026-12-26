import { z } from 'zod';
import { lockfileVersion } from '../domain/lockfile.js';
import type { AnvilLock, LockEntry } from '../domain/lockfile.js';
import { SkillError } from '../domain/skill.js';
import { checkJsonKeys } from './json-keys.js';
import {
  registryReleaseSchema,
  registrySlugSchema,
  registryVersionSchema,
} from './registry-schema.js';

export const integritySchema = z
  .string()
  .regex(
    /^sha256-[A-Za-z0-9+/]{43}=(?![\s\S])/,
    'Expected sha256- followed by a padded Base64 SHA-256 digest.',
  );

// Sources reuse the registry release contract, so the downloader accepts
// exactly what it accepts for registry-resolved releases.
const lockEntrySchema = z.strictObject({
  version: registryVersionSchema,
  commit: registryReleaseSchema.shape.commit,
  path: registryReleaseSchema.shape.path,
  integrity: integritySchema,
});

export const lockSchema = z.strictObject({
  lockfileVersion: z.literal(lockfileVersion, {
    error:
      'Unsupported or missing lockfileVersion. This CLI supports lockfileVersion 1; use a compatible CLI or restore anvil.lock from version control.',
  }),
  skills: z.record(registrySlugSchema, lockEntrySchema),
});

const restore =
  'Restore anvil.lock from version control; Hazforge never overwrites an invalid lockfile.';

export function validateLock(value: unknown): AnvilLock {
  const result = lockSchema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 8)
      .map((issue) => `${issue.path.join('.') || 'lockfile'}: ${issue.message}`)
      .join('; ');
    throw new SkillError(
      'content',
      `Invalid anvil.lock. ${details}. ${restore}`,
      {
        cause: result.error,
      },
    );
  }
  return result.data;
}

export function parseLock(content: string): AnvilLock {
  let value: unknown;
  try {
    value = JSON.parse(content);
    checkJsonKeys(content);
  } catch (cause) {
    throw new SkillError(
      'content',
      `Invalid JSON in anvil.lock. Use valid JSON without duplicate keys. ${restore}`,
      { cause },
    );
  }
  return validateLock(value);
}

function compareUtf8(left: string, right: string): number {
  return Buffer.compare(Buffer.from(left, 'utf8'), Buffer.from(right, 'utf8'));
}

/**
 * Deterministic lockfile v1 bytes: sorted skill IDs, fixed field order,
 * two-space indentation, LF line endings and a final newline.
 */
export function serializeLock(lock: AnvilLock): string {
  const valid = validateLock(lock);
  const skills = Object.fromEntries(
    Object.keys(valid.skills)
      .sort(compareUtf8)
      .map((id): [string, LockEntry] => {
        const { version, commit, path, integrity } = valid.skills[id]!;
        return [id, { version, commit, path, integrity }];
      }),
  );
  return `${JSON.stringify({ lockfileVersion: valid.lockfileVersion, skills }, null, 2)}\n`;
}
