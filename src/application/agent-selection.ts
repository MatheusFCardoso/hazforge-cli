import { supportedAgents } from '../domain/agent.js';
import type { AgentId } from '../domain/agent.js';
import { declaredSkill, unsupportedAgents } from '../domain/anvil.js';
import type { AnvilManifest } from '../domain/anvil.js';
import { SkillError } from '../domain/skill.js';
import { parseAnvil } from '../schemas/anvil-schema.js';
import { readAnvilContent } from '../infrastructure/filesystem/anvil-repository.js';
import { projectRoot } from '../infrastructure/filesystem/skill-filesystem.js';
import { parseSkillReference } from './get-skill-info.js';

async function readManifest(directory: string): Promise<AnvilManifest> {
  return parseAnvil(await readAnvilContent(await projectRoot(directory)));
}

export interface AgentSelection {
  id: string;
  /** Targets already declared for the skill. */
  declared: AgentId[];
  /** Targets preselected for the user. */
  initial: AgentId[];
}

/** Selector defaults for `add`; fails early on a conflicting version. */
export async function planAgentAddition(
  directory: string,
  reference: string,
): Promise<AgentSelection> {
  const { id, version } = parseSkillReference(reference);
  const manifest = await readManifest(directory);
  const skill = declaredSkill(manifest, id);
  if (skill && version && version !== skill.version)
    throw new SkillError(
      'conflict',
      `Skill "${id}" is declared at ${skill.version}. Use 'hazforge update ${id}' to change versions.`,
    );
  const configured = supportedAgents(manifest.agents);
  return {
    id,
    declared: skill?.agents ?? [],
    initial: skill?.agents ?? (configured.length ? configured : ['codex']),
  };
}

export async function declaredAgents(
  directory: string,
  id: string,
): Promise<AgentId[]> {
  return declaredSkill(await readManifest(directory), id)?.agents ?? [];
}

/**
 * Legacy agent values to report before a change. Read problems are left to the
 * operation itself, which diagnoses them.
 */
export async function legacyAgentValues(directory: string): Promise<string[]> {
  try {
    return unsupportedAgents(await readManifest(directory));
  } catch {
    return [];
  }
}
