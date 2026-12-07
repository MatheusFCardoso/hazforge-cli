import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CANCEL_SYMBOL, select } from '@clack/prompts';
import { chooseAction } from '../../src/ui/prompts.js';
import * as theme from '../../src/ui/theme.js';

vi.mock('@clack/prompts', async (importOriginal) => {
  const original = await importOriginal<typeof import('@clack/prompts')>();
  return { ...original, select: vi.fn() };
});

beforeEach(() => vi.mocked(select).mockReset());
afterEach(() => vi.unstubAllEnvs());

describe('initial menu', () => {
  it.each(['help', 'about', 'exit'] as const)(
    'returns the %s selection',
    async (action) => {
      vi.mocked(select).mockResolvedValueOnce(action);
      expect(await chooseAction()).toBe(action);
      expect(select).toHaveBeenCalledWith(
        expect.objectContaining({
          output: process.stdout,
          options: [
            { value: 'help', label: 'Help' },
            { value: 'about', label: 'About' },
            { value: 'exit', label: 'Exit' },
          ],
        }),
      );
    },
  );

  it('recognizes cancellation', async () => {
    vi.mocked(select).mockResolvedValueOnce(CANCEL_SYMBOL);
    expect(await chooseAction()).toBe('cancel');
  });
  it('disables native prompt colors when NO_COLOR conflicts with FORCE_COLOR and restores the environment', async () => {
    vi.stubEnv('NO_COLOR', '');
    vi.stubEnv('FORCE_COLOR', '3');
    vi.mocked(select).mockImplementationOnce(async () => {
      expect(process.env.FORCE_COLOR).toBe('0');
      return 'exit';
    });
    expect(await chooseAction()).toBe('exit');
    expect(process.env.FORCE_COLOR).toBe('3');
  });

  it('restores an absent FORCE_COLOR after a failed prompt', async () => {
    vi.stubEnv('FORCE_COLOR', undefined);
    vi.stubEnv('NO_COLOR', '1');
    vi.mocked(select).mockRejectedValueOnce(new Error('Prompt failed.'));
    await expect(chooseAction()).rejects.toThrow('Prompt failed.');
    expect(process.env.FORCE_COLOR).toBeUndefined();
  });
  it('preserves the environment when the terminal supports colors', async () => {
    vi.spyOn(theme, 'colorLevel').mockReturnValue(3);
    vi.stubEnv('FORCE_COLOR', '3');
    vi.mocked(select).mockImplementationOnce(async () => {
      expect(process.env.FORCE_COLOR).toBe('3');
      return 'exit';
    });
    expect(await chooseAction()).toBe('exit');
    expect(process.env.FORCE_COLOR).toBe('3');
  });
});
