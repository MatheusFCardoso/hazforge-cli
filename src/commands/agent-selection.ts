import {
  declaredAgents,
  legacyAgentValues,
  planAgentAddition,
} from '../application/agent-selection.js';
import type { AgentId } from '../domain/agent.js';
import { selectAgents } from '../ui/agent-selector.js';
import { forgeState } from '../ui/forge-message.js';
import type { createLogger } from '../ui/logger.js';
import { terminalText } from '../ui/terminal-text.js';
import { isInteractive } from '../ui/theme.js';

type Logger = ReturnType<typeof createLogger>;

export function cancelSelection(logger: Logger): number {
  logger.warning('Cancelled.');
  forgeState('cancelled');
  return 130;
}

export async function warnLegacyAgents(
  directory: string,
  logger: Logger,
): Promise<void> {
  const values = await legacyAgentValues(directory);
  if (!values.length) return;
  logger.warning(
    `anvil.json lists unsupported agents: ${values.map(terminalText).join(', ')}. They are preserved and never used as installation targets.`,
  );
  forgeState('warning');
}

/** Undefined keeps the non-interactive defaults of the use case. */
export async function chooseAddAgents(
  directory: string,
  reference: string,
  logger: Logger,
): Promise<AgentId[] | 'cancel' | undefined> {
  if (!isInteractive(process.stdin.isTTY, process.stdout.isTTY))
    return undefined;
  const { id, declared, initial } = await planAgentAddition(
    directory,
    reference,
  );
  const selected = await selectAgents({
    message: 'Select your agents',
    detail: 'Choose where your rune shall be engraved.',
    initial,
  });
  if (selected === 'cancel') return 'cancel';
  for (const agent of declared)
    if (!selected.includes(agent))
      logger.info(
        `${id} stays installed for ${agent}. Use 'hazforge remove ${id} --agent ${agent}' to remove it.`,
      );
  return selected;
}

export async function chooseRemoveAgents(
  directory: string,
  id: string,
): Promise<AgentId[] | 'cancel' | undefined> {
  if (!isInteractive(process.stdin.isTTY, process.stdout.isTTY))
    return undefined;
  const declared = await declaredAgents(directory, id);
  if (!declared.length) return undefined;
  return selectAgents({
    message: 'Select agents to remove from',
    detail: 'Choose where your rune shall be erased.',
    initial: declared,
    options: declared,
  });
}
