import { PassThrough } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentId } from '../../src/domain/agent.js';
import { selectAgents } from '../../src/ui/agent-selector.js';

const down = '\u001b[B';
const space = ' ';
const enter = '\r';
let input: PassThrough;
let output: string;

beforeEach(() => {
  input = Object.assign(new PassThrough(), {
    isTTY: true,
    setRawMode: () => input,
  });
  output = '';
  vi.spyOn(process, 'stdin', 'get').mockReturnValue(
    input as unknown as typeof process.stdin,
  );
  vi.spyOn(process.stdout, 'write').mockImplementation((value) => {
    output += String(value);
    return true;
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function choose(keys: string[], initial: AgentId[] = ['codex']) {
  const result = selectAgents({
    message: 'Select your agents',
    detail: 'Choose where your rune shall be engraved.',
    initial,
  });
  await vi.waitFor(() => expect(output).toContain('Claude Code'));
  for (const key of keys) {
    input.write(key);
    await new Promise((resolve) => setImmediate(resolve));
  }
  return result;
}

describe.each(['0', '1'])('agent selector (ASCII=%s)', (ascii) => {
  beforeEach(() => vi.stubEnv('HAZFORGE_ASCII', ascii));

  it.each([
    ['the preselection', [enter], ['codex']],
    ['both agents', [down, space, enter], ['codex', 'claude']],
    ['Claude only', [space, down, space, enter], ['claude']],
  ])('confirms %s', async (_name, keys, expected) => {
    expect(await choose(keys)).toEqual(expected);
  });
  it('requires at least one agent', async () => {
    expect(await choose([space, enter, space, enter])).toEqual(['codex']);
    expect(output).toMatch(/at least one/iu);
  });
  it('reports cancellation', async () => {
    expect(await choose(['\u0003'])).toBe('cancel');
  });
});

it('draws its own checkboxes and marker in ASCII mode', async () => {
  vi.stubEnv('HAZFORGE_ASCII', '1');
  await choose([enter]);
  expect(output).toContain('[add] Select your agents');
  expect(output).toContain('[x] OpenAI Codex');
  expect(output).toContain('[ ] Claude Code');
});
