import { visibleWidth } from '../../src/ui/border.js';
import { createForgeSpinner } from '../../src/ui/forge-spinner.js';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { select, text, CANCEL_SYMBOL } from '@clack/prompts';
import { runCli } from '../../src/commands/cli.js';
import { runSearch } from '../../src/commands/search.js';
import { runInfo } from '../../src/commands/info.js';
import { runSkillsMenu } from '../../src/commands/skills-menu.js';
import {
  chooseSkillsAction,
  promptSkillInput,
} from '../../src/ui/skills-menu.js';
import { withRegistryRequest } from '../../src/ui/registry-request.js';
import { renderSkills, renderSkillInfo } from '../../src/ui/skills-output.js';
import { terminalText } from '../../src/ui/terminal-text.js';
import { createLogger } from '../../src/ui/logger.js';
import { parseRegistry } from '../../src/schemas/registry-json.js';
import { getSkillInfo } from '../../src/application/get-skill-info.js';
import { RegistryError } from '../../src/domain/registry.js';
import * as theme from '../../src/ui/theme.js';

vi.mock('@clack/prompts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clack/prompts')>()),
  select: vi.fn(),
  text: vi.fn(),
}));
const raw = readFileSync(
  new URL('../fixtures/registry.json', import.meta.url),
  'utf8',
);
const registry = parseRegistry(raw);
vi.mock('../../src/ui/forge-spinner.js', () => ({
  createForgeSpinner: vi.fn(),
  suspendIndicator: (write: () => unknown) => write(),
}));
let stdout: string;
let stderr: string;
const indicator = {
  start: vi.fn(),
  stop: vi.fn(),
  clear: vi.fn(),
  cancel: vi.fn(),
  error: vi.fn(),
  message: vi.fn(),
  isCancelled: false,
};
const source = () => ({
  getRegistry: vi.fn().mockResolvedValue(registry),
  getSkillDescription: vi.fn().mockResolvedValue('Fixture skill description.'),
});
beforeEach(() => {
  vi.clearAllMocks();
  stdout = '';
  stderr = '';
  vi.spyOn(process.stdout, 'write').mockImplementation((value) => {
    stdout += String(value);
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((value) => {
    stderr += String(value);
    return true;
  });
  vi.spyOn(theme, 'isInteractive').mockReturnValue(true);
  vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
  vi.mocked(createForgeSpinner).mockReturnValue(indicator);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Skills prompts and navigation', () => {
  it.each(['browse', 'search', 'info', 'back'] as const)(
    'returns %s with functional technical labels',
    async (choice) => {
      vi.mocked(select).mockResolvedValueOnce(choice);
      expect(await chooseSkillsAction()).toBe(choice);
      expect(select).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Skills',
          output: process.stdout,
          options: [
            { value: 'browse', label: 'ᚱ Browse available skills' },
            { value: 'search', label: 'ᚱ Search skills' },
            { value: 'info', label: 'ᚨ View skill information' },
            { value: 'add', label: 'ᚷ Install a new skill' },
            { value: 'install', label: 'ᛃ Install project skills' },
            { value: 'list', label: 'ᛗ List project skills' },
            { value: 'update', label: 'ᚲ Update skills' },
            { value: 'remove', label: 'ᚺ Remove a skill' },
            { value: 'back', label: 'Back' },
          ],
        }),
      );
    },
  );
  it('recognizes prompt cancellation', async () => {
    vi.mocked(select).mockResolvedValueOnce(CANCEL_SYMBOL);
    expect(await chooseSkillsAction()).toBe('cancel');
    vi.mocked(text).mockResolvedValueOnce(CANCEL_SYMBOL);
    expect(await promptSkillInput('search')).toBe('cancel');
  });
  it('allows empty search and validates exact references', async () => {
    vi.mocked(text).mockImplementation(async (options) => {
      const validate = options.validate;
      if (typeof validate !== 'function') throw new Error('Expected validator');
      if (options.message.includes('Search')) {
        expect(await validate('')).toBeUndefined();
        return '';
      }
      expect(await validate('bad@')).toContain('exact stable version');
      expect(
        await validate('java-api-logging-standards@0.1.0'),
      ).toBeUndefined();
      return 'java-api-logging-standards@0.1.0';
    });
    expect(await promptSkillInput('search')).toEqual({ value: '' });
    expect(await promptSkillInput('info')).toEqual({
      value: 'java-api-logging-standards@0.1.0',
    });
  });
  it('browses, searches, inspects and returns with shared data', async () => {
    vi.mocked(select)
      .mockResolvedValueOnce('browse')
      .mockResolvedValueOnce('search')
      .mockResolvedValueOnce('info')
      .mockResolvedValueOnce('back');
    vi.mocked(text)
      .mockResolvedValueOnce('java')
      .mockResolvedValueOnce('java-api-logging-standards@0.1.0');
    expect(await runSkillsMenu(source(), createLogger())).toBe(0);
    expect(stdout).toContain('2 skills found.');
    expect(stdout).toContain('1 skill found.');
    expect(stdout).toContain('old-logging-skill');
    expect(stderr).toBe('');
  });
  it('recovers from operational failure and accepts another choice', async () => {
    const provider = {
      getSkillDescription: vi
        .fn()
        .mockResolvedValue('Fixture skill description.'),
      getRegistry: vi
        .fn()
        .mockRejectedValueOnce(new RegistryError('network', 'Offline.'))
        .mockResolvedValueOnce(registry),
    };
    vi.mocked(select)
      .mockResolvedValueOnce('browse')
      .mockResolvedValueOnce('browse')
      .mockResolvedValueOnce('back');
    expect(await runSkillsMenu(provider, createLogger(true))).toBe(0);
    expect(stderr).toContain('Error: Offline.');
    expect(stderr).toContain('Debug: Registry operation failed.');
    expect(stdout).toContain('2 skills found.');
  });
  it.each(['menu', 'input', 'request'] as const)(
    'cancels during %s',
    async (stage) => {
      const provider = source();
      if (stage === 'menu')
        vi.mocked(select).mockResolvedValueOnce(CANCEL_SYMBOL);
      if (stage === 'input') {
        vi.mocked(select).mockResolvedValueOnce('search');
        vi.mocked(text).mockResolvedValueOnce(CANCEL_SYMBOL);
      }
      if (stage === 'request') {
        vi.mocked(select).mockResolvedValueOnce('browse');
        provider.getRegistry.mockRejectedValueOnce(
          new RegistryError('cancelled', 'Cancelled.'),
        );
      }
      expect(await runSkillsMenu(provider, createLogger())).toBe(130);
      expect(stderr).toContain('Warning: Cancelled.\n');
      expect(stderr).toContain('ᛁ The flames have been silenced.');
      expect(stdout).not.toContain('skills found');
    },
  );
  it('propagates unexpected errors to the executable boundary', async () => {
    vi.mocked(select).mockResolvedValueOnce('browse');
    await expect(
      runSkillsMenu(
        {
          getRegistry: vi.fn().mockRejectedValue(new Error('Unexpected')),
          getSkillDescription: vi.fn(),
        },
        createLogger(),
      ),
    ).rejects.toThrow('Unexpected');
  });
  it('returns from Skills to main menu and retains the snapshot', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async () => new Response(raw));
    vi.stubGlobal('fetch', fetch);
    vi.mocked(select)
      .mockResolvedValueOnce('skills')
      .mockResolvedValueOnce('browse')
      .mockResolvedValueOnce('back')
      .mockResolvedValueOnce('skills')
      .mockResolvedValueOnce('browse')
      .mockResolvedValueOnce('back')
      .mockResolvedValueOnce('exit');
    expect(await runCli([])).toBe(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(stdout).toContain('The forge rests. Your next legend awaits.');
    expect(stderr).toBe('');
  });
  it('propagates Skills cancellation from the main menu', async () => {
    vi.mocked(select)
      .mockResolvedValueOnce('skills')
      .mockResolvedValueOnce(CANCEL_SYMBOL);
    expect(await runCli([])).toBe(130);
  });
});

describe('request presentation lifecycle', () => {
  it('stops and clears on success and restores color state', async () => {
    vi.stubEnv('FORCE_COLOR', '3');
    vi.stubEnv('NO_COLOR', '1');
    const request = vi.fn().mockImplementation(async () => {
      expect(process.env.FORCE_COLOR).toBe('3');
      return registry;
    });
    const listeners = process.listenerCount('SIGINT');
    expect(await withRegistryRequest(request)).toBe(registry);
    expect(indicator.start).toHaveBeenCalled();
    expect(stdout).toContain('ᚱ The runes have answered your call.');
    expect(indicator.clear).toHaveBeenCalled();
    expect(process.env.FORCE_COLOR).toBe('3');
    expect(process.listenerCount('SIGINT')).toBe(listeners);
  });
  it('clears on failure without a success message', async () => {
    await expect(
      withRegistryRequest(async () => {
        throw new Error('Offline');
      }),
    ).rejects.toThrow('Offline');
    expect(indicator.clear).toHaveBeenCalled();
    expect(indicator.stop).not.toHaveBeenCalled();
  });
  it('does not create a spinner in non-interactive mode', async () => {
    vi.spyOn(theme, 'isInteractive').mockReturnValue(false);
    expect(await withRegistryRequest(async () => registry)).toBe(registry);
    expect(indicator.start).toHaveBeenCalled();
    expect(stdout).toBe('');
  });
  it('aborts through the spinner callback and removes signal listeners', async () => {
    const listeners = process.listenerCount('SIGINT');
    await expect(
      withRegistryRequest(async (signal) => {
        process.emit('SIGINT');
        expect(signal.aborted).toBe(true);
        return registry;
      }),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(indicator.stop).not.toHaveBeenCalled();
    expect(indicator.clear).toHaveBeenCalled();
    expect(process.listenerCount('SIGINT')).toBe(listeners);
  });
  it('handles external abort before and during a request', async () => {
    const controller = new AbortController();
    controller.abort();
    const request = vi.fn();
    await expect(
      withRegistryRequest(request, controller.signal),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(request).not.toHaveBeenCalled();
    const during = new AbortController();
    await expect(
      withRegistryRequest(async () => {
        during.abort();
        return registry;
      }, during.signal),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
  it('passes command context to the native indicator with ASCII fallback', async () => {
    vi.stubEnv('HAZFORGE_ASCII', '1');
    await withRegistryRequest(async () => registry);
    expect(createForgeSpinner).toHaveBeenCalledWith('search');
    expect(stdout).toContain('[search] The runes have answered your call.');
  });
});

describe('technical output and command errors', () => {
  it('uses a compact layout for narrow terminals without losing identifiers', () => {
    const narrow = renderSkills(registry.skills, '', 20);
    expect(narrow.replace(/\s/g, '')).toContain(
      'java-api-logging-standardsVERSION:0.10.0',
    );
    expect(narrow).toContain('    VERSION: 0.10.0');
    expect(narrow.split('\n').every((line) => visibleWidth(line) <= 20)).toBe(
      true,
    );
    expect(renderSkills([], 'none')).toContain('No runes answer your call.');
  });
  it('renders info context and suppresses it outside terminals', async () => {
    const info = await getSkillInfo(source(), 'java-api-logging-standards');
    expect(renderSkillInfo(info)).toContain(
      'ᚨ Skill Information · Unveiling the knowledge within.',
    );
    vi.spyOn(theme, 'isInteractive').mockReturnValue(false);
    expect(renderSkillInfo(info)).not.toContain('rune');
    expect(renderSkills([], '')).toBe('No skills are currently published.\n');
  });
  it('sanitizes ANSI, line breaks, OSC, C1 and bidi controls in user input and diagnostic causes', () => {
    const unsafe =
      '\u001b[31mred\u001b[0m\n\r\t\u009b31m\u202eevil\u001b]0;title\u0007';
    expect(terminalText(unsafe)).toBe('redevil');
    const logger = createLogger(true);
    logger.error(unsafe);
    logger.debug('Details', new Error(unsafe));
    expect(stderr).not.toContain(String.fromCharCode(27));
    expect(stderr).not.toContain(String.fromCharCode(155));
    expect(stderr).not.toContain('\u202e');
  });
  it('routes cancellation and propagates other failures for both commands', async () => {
    for (const run of [runSearch, runInfo]) {
      const provider = {
        getSkillDescription: vi
          .fn()
          .mockResolvedValue('Fixture skill description.'),
        getRegistry: vi
          .fn()
          .mockRejectedValue(new RegistryError('cancelled', 'Cancelled.')),
      };
      expect(
        await run('java-api-logging-standards', provider, createLogger()),
      ).toBe(130);
      provider.getRegistry.mockRejectedValue(new Error('Failed'));
      await expect(
        run('java-api-logging-standards', provider, createLogger()),
      ).rejects.toThrow('Failed');
    }
  });
});
