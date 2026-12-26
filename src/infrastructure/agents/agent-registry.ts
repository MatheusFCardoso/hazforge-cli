import { agentDefinitions } from '../../domain/agent.js';
import type { AgentId } from '../../domain/agent.js';
import { createAgentAdapter } from './agent-adapter.js';
import type { AgentAdapter } from './agent-adapter.js';

const adapters: Record<AgentId, AgentAdapter> = {
  codex: createAgentAdapter(agentDefinitions.codex),
  claude: createAgentAdapter(agentDefinitions.claude),
};

export function agentAdapter(id: AgentId): AgentAdapter {
  return adapters[id];
}
