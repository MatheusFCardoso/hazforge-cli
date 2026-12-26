import { styleText } from 'node:util';
import { agentDefinitions, agentIds } from '../domain/agent.js';
import type { AgentId } from '../domain/agent.js';
import { withPromptColors } from './prompts.js';
import { menuLabel } from './runes.js';
import { colorLevel, createTheme, useAscii } from './theme.js';

const required = 'Select at least one agent.';
const instructions = 'Space to select, Enter to confirm';

export interface AgentSelectorOptions {
  message: string;
  detail: string;
  initial: readonly AgentId[];
  /** Offered agents; every supported one by default. */
  options?: readonly AgentId[];
}

/**
 * Checkbox selector requiring at least one agent. ASCII mode renders its own
 * checkboxes because Clack chooses glyphs from the terminal alone.
 */
export async function selectAgents({
  message,
  detail,
  initial,
  options: offered = agentIds,
}: AgentSelectorOptions): Promise<AgentId[] | 'cancel'> {
  return withPromptColors(async () => {
    const options = offered.map((id) => ({
      value: id,
      label: agentDefinitions[id].displayName,
    }));
    const title = `${menuLabel(message, 'add')}\n${detail}`;
    const shared = {
      options,
      initialValues: [...initial],
      required: true,
      input: process.stdin,
      output: process.stdout,
    };
    let result: AgentId[] | symbol | undefined;
    if (useAscii()) {
      const { MultiSelectPrompt } = await import('@clack/core');
      const theme = createTheme(colorLevel(process.stdout));
      result = await new MultiSelectPrompt<(typeof options)[number]>({
        ...shared,
        validate: (value) => (value?.length ? undefined : required),
        render() {
          const selected: readonly AgentId[] = this.value ?? [];
          const done = this.state === 'submit' || this.state === 'cancel';
          const rows = this.options.map((option, index) => {
            const box = selected.includes(option.value) ? '[x]' : '[ ]';
            const cursor = !done && index === this.cursor ? '>' : ' ';
            return `  ${cursor} ${theme.gold(box)} ${option.label}`;
          });
          return [
            theme.operation(title),
            '',
            ...rows,
            '',
            this.state === 'error'
              ? styleText('yellow', `  ${this.error}`)
              : `  ${theme.metal(instructions)}`,
            '',
          ].join('\n');
        },
      }).prompt();
    } else {
      const { multiselect } = await import('@clack/prompts');
      result = await multiselect<AgentId>({ ...shared, message: title });
    }
    const { isCancel } = await import('@clack/prompts');
    if (isCancel(result) || result === undefined) return 'cancel';
    return agentIds.filter((id) => (result as AgentId[]).includes(id));
  });
}
