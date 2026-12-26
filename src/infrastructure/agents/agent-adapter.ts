import { join } from 'node:path';
import type { AgentDefinition } from '../../domain/agent.js';
import { SkillError } from '../../domain/skill.js';
import { validateSkillPath } from '../../schemas/skill-path.js';

/** Safe project-local destination resolution for one supported agent. */
export interface AgentAdapter extends AgentDefinition {
  skillsRoot(root: string): string;
  skillDirectory(root: string, skillId: string): string;
}

export function createAgentAdapter(definition: AgentDefinition): AgentAdapter {
  const skillsRoot = (root: string) => join(root, ...definition.skillsPath);
  return {
    ...definition,
    skillsRoot,
    skillDirectory(root, skillId) {
      validateSkillPath(skillId);
      if (skillId.includes('/'))
        throw new SkillError('unsafe', 'Expected a single skill identifier.');
      return join(skillsRoot(root), skillId);
    },
  };
}
