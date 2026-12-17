import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CANCEL_SYMBOL, select, text } from '@clack/prompts';
import { chooseAction, promptAnvilProject } from '../../src/ui/prompts.js';
import * as theme from '../../src/ui/theme.js';

vi.mock('@clack/prompts', async (importOriginal) => {
  const original = await importOriginal<typeof import('@clack/prompts')>();
  return { ...original, select: vi.fn(), text: vi.fn() };
});

beforeEach(() => {
  vi.mocked(select).mockReset();
  vi.mocked(text).mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('initial menu', () => {
  it.each(['init', 'help', 'about', 'exit'] as const)(
    'returns the %s selection',
    async (action) => {
      vi.mocked(select).mockResolvedValueOnce(action);
      expect(await chooseAction()).toBe(action);
      expect(select).toHaveBeenCalledWith(
        expect.objectContaining({
          output: process.stdout,
          options: [
            { value: 'init', label: 'ᛞ Initialize Anvil' },
            { value: 'skills', label: 'ᛗ Skills' },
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

const defaults = { name: 'my-project', version: '0.0.1', description: '' };
describe('Anvil prompts', () => {
  it('collects all fields using shared validators and defaults', async () => {
    vi.mocked(text).mockImplementation(async (options) => {
      const validate = options.validate;
      expect(typeof validate).toBe('function');
      if (typeof validate === 'function') {
        expect(await validate('')).toBeUndefined();
        if (options.message === 'Project name')
          expect(await validate('Bad Name')).toContain('lowercase');
        if (options.message === 'Initial project version')
          expect(await validate('^1.0.0')).toContain('Semantic Version');
      }
      return options.defaultValue ?? '';
    });
    expect(await promptAnvilProject(defaults)).toEqual(defaults);
    expect(text).toHaveBeenCalledTimes(3);
  });
  it('returns custom values', async () => {
    vi.mocked(text)
      .mockResolvedValueOnce('custom')
      .mockResolvedValueOnce('2.1.0-beta.1')
      .mockResolvedValueOnce('Description');
    expect(await promptAnvilProject(defaults)).toEqual({
      name: 'custom',
      version: '2.1.0-beta.1',
      description: 'Description',
    });
  });
  it.each([0, 1, 2])(
    'stops immediately when prompt %i is cancelled',
    async (index) => {
      for (let i = 0; i < index; i++)
        vi.mocked(text).mockResolvedValueOnce(Object.values(defaults)[i] ?? '');
      vi.mocked(text).mockResolvedValueOnce(CANCEL_SYMBOL);
      expect(await promptAnvilProject(defaults)).toBe('cancel');
      expect(text).toHaveBeenCalledTimes(index + 1);
    },
  );
  it('restores color policy when text prompts fail', async () => {
    vi.stubEnv('NO_COLOR', '');
    vi.stubEnv('FORCE_COLOR', '3');
    vi.mocked(text).mockImplementationOnce(async () => {
      expect(process.env.FORCE_COLOR).toBe('0');
      throw new Error('Prompt failed.');
    });
    await expect(promptAnvilProject(defaults)).rejects.toThrow(
      'Prompt failed.',
    );
    expect(process.env.FORCE_COLOR).toBe('3');
  });
});
