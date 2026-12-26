import { declaredSkill } from '../domain/anvil.js';
import type { AnvilManifest } from '../domain/anvil.js';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { agentIds } from '../domain/agent.js';
import type { AgentId } from '../domain/agent.js';
import { SkillError } from '../domain/skill.js';
import type { LocalSkill } from '../domain/skill.js';
import { parseAnvil } from '../schemas/anvil-schema.js';
import { pathKey } from '../schemas/skill-path.js';
import { agentAdapter } from '../infrastructure/agents/agent-registry.js';
import { readAnvilContent } from '../infrastructure/filesystem/anvil-repository.js';
import {
  assertSkillParents,
  entryStat,
  hasCode,
  localSkillStatus,
  projectRoot,
  skillDirectory,
} from '../infrastructure/filesystem/skill-filesystem.js';

type AgentSkill = LocalSkill & { agent: AgentId };

async function exists(path: string): Promise<boolean> {
  try {
    return (await entryStat(path)) !== undefined;
  } catch (cause) {
    if (hasCode(cause, 'ENOTDIR')) return true;
    throw cause;
  }
}

/** Installation state of one agent root; nothing is modified. */
async function listAgentSkills(
  root: string,
  manifest: AnvilManifest,
  agent: AgentId,
): Promise<AgentSkill[]> {
  const base = agentAdapter(agent).skillsRoot(root);
  const declared = Object.keys(manifest.skills).filter((id) =>
    declaredSkill(manifest, id)!.agents.includes(agent),
  );
  const versionOf = (id: string) =>
    declared.includes(id) ? declaredSkill(manifest, id)!.version : undefined;
  try {
    await assertSkillParents(root, agent);
  } catch (cause) {
    if (!(cause instanceof SkillError)) throw cause;
    if (declared.length)
      return declared.sort().map((id) => ({
        id,
        version: versionOf(id)!,
        agent,
        path: join(base, id),
        status: 'Invalid',
      }));
    // An unused root is reported only when it could hide local skills.
    const relevant =
      agent === 'codex'
        ? !Object.keys(manifest.skills).length
        : await exists(base);
    return relevant
      ? [{ id: '(skills directory)', agent, path: base, status: 'Invalid' }]
      : [];
  }
  const names = (await entryStat(base)) ? await fs.readdir(base) : [];
  const results: AgentSkill[] = [];
  for (const id of [...new Set([...declared, ...names])].sort()) {
    const version = versionOf(id);
    let status: LocalSkill['status'];
    try {
      const path = skillDirectory(root, id, agent);
      status = names.some(
        (name) => name !== id && pathKey(name) === pathKey(id),
      )
        ? 'Invalid'
        : await localSkillStatus(path);
      if (version === undefined && status === 'Present') status = 'Unmanaged';
      else if (version === undefined && status === 'Missing')
        status = 'Invalid';
    } catch (cause) {
      if (!(cause instanceof SkillError)) throw cause;
      status = 'Invalid';
    }
    results.push({
      id,
      ...(version === undefined ? {} : { version }),
      agent,
      path: join(base, id),
      status,
    });
  }
  return results;
}

/**
 * One entry per skill and agent root. Projects that only involve Codex keep
 * entries without an agent.
 */
export async function listSkills(directory: string): Promise<LocalSkill[]> {
  const root = await projectRoot(directory);
  const original = await readAnvilContent(root);
  const manifest = parseAnvil(original);
  if (await entryStat(join(root, '.anvil-operation')))
    throw new SkillError(
      'concurrent',
      'A project operation or recovery residue exists. Inspect .anvil-operation before listing.',
    );
  const entries: AgentSkill[] = [];
  for (const agent of agentIds)
    entries.push(...(await listAgentSkills(root, manifest, agent)));
  if (
    (await entryStat(join(root, '.anvil-operation'))) ||
    (await readAnvilContent(root)) !== original
  )
    throw new SkillError(
      'concurrent',
      'Project changed while listing skills. Retry after the active operation finishes.',
    );
  if (entries.every((entry) => entry.agent === 'codex'))
    return entries.map(({ id, version, path, status }) => ({
      id,
      ...(version === undefined ? {} : { version }),
      path,
      status,
    }));
  // Stable: canonical agent order is preserved within each skill.
  return entries.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
