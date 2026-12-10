import { z } from 'zod';
import { anvilSchemaVersion } from '../domain/anvil.js';
import type { AnvilManifest } from '../domain/anvil.js';

// The final negative lookahead requires the absolute end, including newlines.
export const projectNameSchema = z
  .string()
  .regex(
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?![\s\S])/,
    'Use lowercase letters, numbers and hyphens, starting and ending with a letter or number.',
  );

// SemVer 2.0.0: numeric identifiers cannot have leading zeroes.
export const semanticVersionSchema = z
  .string()
  .regex(
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?(?![\s\S])/,
    'Use an exact Semantic Version, for example 0.0.1 or 1.0.0-beta.1.',
  );

export const anvilSchema = z.strictObject({
  schemaVersion: z.literal(anvilSchemaVersion, {
    error:
      'Unsupported or missing schemaVersion. This CLI supports schemaVersion 1; use a compatible CLI or manifest.',
  }),
  name: projectNameSchema,
  version: semanticVersionSchema,
  description: z.string(),
  agents: z.array(z.string()),
  skills: z.record(projectNameSchema, semanticVersionSchema),
});

export function validateAnvil(value: unknown): AnvilManifest {
  const result = anvilSchema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'manifest'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid anvil.json. ${details}`, { cause: result.error });
  }
  return result.data;
}

export function parseAnvil(content: string): AnvilManifest {
  let value: unknown;
  try {
    value = JSON.parse(content);
  } catch (cause) {
    throw new Error(
      'Invalid JSON in anvil.json. Correct the JSON syntax and try again.',
      { cause },
    );
  }
  return validateAnvil(value);
}
