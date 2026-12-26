import { z } from 'zod';
import { agentIds, supportedAgents } from '../domain/agent.js';
import {
  anvilSchemaVersion,
  legacyAnvilSchemaVersion,
} from '../domain/anvil.js';
import { checkJsonKeys } from './json-keys.js';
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

const manifestFields = {
  name: projectNameSchema,
  version: semanticVersionSchema,
  description: z.string(),
  agents: z.array(z.string()),
};

const schemaVersionError = {
  error:
    'Unsupported or missing schemaVersion. This CLI supports schemaVersion 1 and 2; use a compatible CLI or manifest.',
};

const legacyAnvilSchema = z.strictObject({
  schemaVersion: z.literal(legacyAnvilSchemaVersion, schemaVersionError),
  ...manifestFields,
  skills: z.record(projectNameSchema, semanticVersionSchema),
});

const skillDeclarationSchema = z.strictObject({
  version: semanticVersionSchema,
  agents: z
    .array(
      z.enum(agentIds, {
        error: `Unsupported agent. Use ${agentIds.join(' or ')}.`,
      }),
    )
    .min(1, 'Declare at least one agent.')
    .refine(
      (values) => new Set(values).size === values.length,
      'Agents must not repeat.',
    ),
});

export const anvilSchema = z
  .strictObject({
    schemaVersion: z.literal(anvilSchemaVersion, schemaVersionError),
    ...manifestFields,
    skills: z.record(projectNameSchema, skillDeclarationSchema),
  })
  .superRefine((manifest, context) => {
    for (const [id, skill] of Object.entries(manifest.skills))
      for (const agent of skill.agents)
        if (!manifest.agents.includes(agent))
          context.addIssue({
            code: 'custom',
            path: ['skills', id, 'agents'],
            message: `Agent "${agent}" must also be listed in the top-level agents.`,
          });
  });

function isLegacy(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'schemaVersion' in value &&
    value.schemaVersion === legacyAnvilSchemaVersion
  );
}

function invalidAnvil(error: z.ZodError): Error {
  const details = error.issues
    .map((issue) => `${issue.path.join('.') || 'manifest'}: ${issue.message}`)
    .join('; ');
  return new Error(`Invalid anvil.json. ${details}`, { cause: error });
}

/** Validates either file form into the version-independent representation. */
export function validateAnvil(value: unknown): AnvilManifest {
  if (isLegacy(value)) {
    const result = legacyAnvilSchema.safeParse(value);
    if (!result.success) throw invalidAnvil(result.error);
    return {
      ...result.data,
      skills: Object.fromEntries(
        Object.entries(result.data.skills).map(([id, version]) => [
          id,
          { version, agents: ['codex'] },
        ]),
      ),
    };
  }
  const result = anvilSchema.safeParse(value);
  if (!result.success) throw invalidAnvil(result.error);
  return {
    ...result.data,
    skills: Object.fromEntries(
      Object.entries(result.data.skills).map(([id, skill]) => [
        id,
        { version: skill.version, agents: supportedAgents(skill.agents) },
      ]),
    ),
  };
}

/** The file form of a manifest, matching its recorded schema version. */
export function manifestDocument(manifest: AnvilManifest): unknown {
  const { schemaVersion, name, version, description, agents, skills } =
    manifest;
  return {
    schemaVersion,
    name,
    version,
    description,
    agents,
    skills: Object.fromEntries(
      Object.entries(skills).map(([id, skill]) => [
        id,
        schemaVersion === legacyAnvilSchemaVersion
          ? skill.version
          : { version: skill.version, agents: skill.agents },
      ]),
    ),
  };
}

export function parseAnvil(content: string): AnvilManifest {
  let value: unknown;
  try {
    value = JSON.parse(content);
    // Legacy manifests keep their previous, more lenient duplicate-key rule.
    if (!isLegacy(value)) checkJsonKeys(content);
  } catch (cause) {
    throw new Error(
      'Invalid JSON in anvil.json. Correct the JSON syntax and try again.',
      { cause },
    );
  }
  return validateAnvil(value);
}
