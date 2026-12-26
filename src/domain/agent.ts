/** Supported installation targets, in their canonical order. */
export const agentIds = ['codex', 'claude'] as const;
export type AgentId = (typeof agentIds)[number];

export interface AgentDefinition {
  id: AgentId;
  displayName: string;
  shortName: string;
  /** Project-local skill root, relative to the project directory. */
  skillsPath: readonly string[];
}

export const agentDefinitions: Record<AgentId, AgentDefinition> = {
  codex: {
    id: 'codex',
    displayName: 'OpenAI Codex',
    shortName: 'Codex',
    skillsPath: ['.agents', 'skills'],
  },
  claude: {
    id: 'claude',
    displayName: 'Claude Code',
    shortName: 'Claude',
    skillsPath: ['.claude', 'skills'],
  },
};

export function isAgentId(value: string): value is AgentId {
  return (agentIds as readonly string[]).includes(value);
}

/** Unique supported IDs in canonical order; other values are ignored. */
export function supportedAgents(values: readonly string[]): AgentId[] {
  return agentIds.filter((id) => values.includes(id));
}

export function isCodexOnly(values: readonly AgentId[]): boolean {
  return values.length === 1 && values[0] === 'codex';
}

/** Command-line targets: supported IDs without repetition. */
export function parseAgentIds(values: readonly string[]): AgentId[] {
  for (const [index, value] of values.entries()) {
    if (!isAgentId(value))
      throw new Error(
        `Unsupported agent "${value}". Use ${agentIds.join(' or ')}.`,
      );
    if (values.indexOf(value) !== index)
      throw new Error(
        `Duplicate --agent "${value}". Pass each agent only once.`,
      );
  }
  return supportedAgents(values);
}
