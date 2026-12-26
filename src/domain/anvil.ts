import { agentIds, supportedAgents } from './agent.js';
import type { AgentId } from './agent.js';

export const anvilFilename = 'anvil.json';
export const anvilSchemaVersion = 2;
export const legacyAnvilSchemaVersion = 1;
export const initialProjectVersion = '0.0.1';

export interface SkillDeclaration {
  version: string;
  agents: AgentId[];
}

/** Version-independent representation; `schemaVersion` records the file form. */
export interface AnvilManifest {
  schemaVersion: typeof legacyAnvilSchemaVersion | typeof anvilSchemaVersion;
  name: string;
  version: string;
  description: string;
  agents: string[];
  skills: Record<string, SkillDeclaration>;
}

export type AnvilProject = Pick<
  AnvilManifest,
  'name' | 'version' | 'description'
>;

export function normalizeProjectName(directoryName: string): string {
  return (
    directoryName
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'my-project'
  );
}

export function createAnvil(
  project: AnvilProject,
  agents: readonly AgentId[] = [],
): AnvilManifest {
  return {
    schemaVersion: anvilSchemaVersion,
    name: project.name,
    version: project.version,
    description: project.description,
    agents: supportedAgents(agents),
    skills: {},
  };
}

export function declaredSkill(
  manifest: AnvilManifest,
  id: string,
): SkillDeclaration | undefined {
  return Object.hasOwn(manifest.skills, id) ? manifest.skills[id] : undefined;
}

export function declaredSkillVersion(
  manifest: AnvilManifest,
  id: string,
): string | undefined {
  return declaredSkill(manifest, id)?.version;
}

/** Legacy `agents` values that are kept but never used as targets. */
export function unsupportedAgents(manifest: AnvilManifest): string[] {
  return manifest.agents.filter(
    (agent) => !(agentIds as readonly string[]).includes(agent),
  );
}

/**
 * Purely supported lists use the canonical order. Lists holding other values
 * keep their existing order, with new agents appended.
 */
function orderAgents(values: readonly string[]): string[] {
  const supported = supportedAgents(values);
  return supported.length === values.length ? supported : [...values];
}

/**
 * Declares a skill for the given targets. Returns the manifest unchanged when
 * nothing differs, so a legacy file is only migrated by a real change.
 */
export function withSkill(
  manifest: AnvilManifest,
  id: string,
  version: string,
  agents: readonly AgentId[],
): AnvilManifest {
  const current = declaredSkill(manifest, id);
  const targets = supportedAgents(agents);
  const missing = targets.filter((agent) => !manifest.agents.includes(agent));
  if (
    current?.version === version &&
    current.agents.join() === targets.join() &&
    !missing.length
  )
    return manifest;
  return {
    ...manifest,
    schemaVersion: anvilSchemaVersion,
    agents: missing.length
      ? orderAgents([...manifest.agents, ...missing])
      : [...manifest.agents],
    skills: { ...manifest.skills, [id]: { version, agents: targets } },
  };
}

export function withoutSkill(
  manifest: AnvilManifest,
  id: string,
): AnvilManifest {
  const skills = { ...manifest.skills };
  delete skills[id];
  return { ...manifest, schemaVersion: anvilSchemaVersion, skills };
}
