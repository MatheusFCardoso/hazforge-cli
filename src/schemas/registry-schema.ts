import { z } from 'zod';
import { compareRegistryVersions, RegistryError } from '../domain/registry.js';
import type { Registry } from '../domain/registry.js';

export const registrySlugSchema = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*(?![\s\S])/,
    'Use a lowercase root-directory slug with single hyphen separators.',
  );
export const registryVersionSchema = z
  .string()
  .regex(
    /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?![\s\S])/,
    'Registry v1 requires a stable exact version, for example 0.1.0.',
  );

export const registryReleaseSchema = z.strictObject({
  commit: z
    .string()
    .regex(
      /^[a-f0-9]{40}(?![\s\S])/,
      'Expected a full lowercase Git commit SHA.',
    ),
  path: registrySlugSchema,
});

const skillSchema = z
  .strictObject({
    id: registrySlugSchema,
    path: registrySlugSchema,
    latest: registryVersionSchema,
    versions: z.record(registryVersionSchema, registryReleaseSchema),
  })
  .superRefine((skill, ctx) => {
    if (skill.id !== skill.path)
      ctx.addIssue({
        code: 'custom',
        path: ['path'],
        message: 'The current path must equal the skill ID.',
      });
    const versions = Object.keys(skill.versions);
    if (!versions.length)
      ctx.addIssue({
        code: 'custom',
        path: ['versions'],
        message: 'At least one published version is required.',
      });
    const highest = versions.sort(compareRegistryVersions).at(-1);
    if (skill.latest !== highest)
      ctx.addIssue({
        code: 'custom',
        path: ['latest'],
        message: 'Latest must be the highest published version.',
      });
  });

export const registrySchema = z
  .strictObject({
    schemaVersion: z.literal(1, {
      error:
        'Unsupported or missing registry schemaVersion. This CLI supports registry schemaVersion 1; use a compatible CLI or registry.',
    }),
    skills: z.array(skillSchema),
  })
  .superRefine((registry, ctx) => {
    const ids = new Set<string>();
    registry.skills.forEach((skill, index) => {
      if (ids.has(skill.id))
        ctx.addIssue({
          code: 'custom',
          path: ['skills', index, 'id'],
          message: 'Duplicate skill ID.',
        });
      ids.add(skill.id);
    });
  });

export function validateRegistry(value: unknown): Registry {
  const result = registrySchema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 8)
      .map((issue) => `${issue.path.join('.') || 'registry'}: ${issue.message}`)
      .join('; ');
    throw new RegistryError('schema', `Invalid registry. ${details}`, {
      cause: result.error,
    });
  }
  return result.data;
}
