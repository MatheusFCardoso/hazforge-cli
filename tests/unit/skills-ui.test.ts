import { createForgeSpinner } from '../../src/ui/forge-spinner.js';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CANCEL_SYMBOL, confirm, multiselect, select } from '@clack/prompts';
import { runManagementMenuAction } from '../../src/commands/manage-skills-menu.js';
import { runSkillsMenu } from '../../src/commands/skills-menu.js';
import { runSkillOperation } from '../../src/ui/skill-operation.js';
import { createLogger } from '../../src/ui/logger.js';
import { RegistryError } from '../../src/domain/registry.js';
import { createAnvil } from '../../src/domain/anvil.js';
import { addSkill } from '../../src/application/add-skill.js';
import { fixtureSource } from '../fixtures/skill-fixture.js';
import * as theme from '../../src/ui/theme.js';

vi.mock('@clack/prompts', async (original) => ({
  ...(await original<typeof import('@clack/prompts')>()),
  select: vi.fn(),
  confirm: vi.fn(),
  multiselect: vi.fn(),
}));
vi.mock('../../src/ui/forge-spinner.js', () => ({
  createForgeSpinner: vi.fn(),
  suspendIndicator: (write: () => unknown) => write(),
}));
let directory: string;
let stdout: string;
let stderr: string;
let source: ReturnType<typeof fixtureSource>;
const indicator = {
  start: vi.fn(),
  stop: vi.fn(),
  clear: vi.fn(),
  cancel: vi.fn(),
  error: vi.fn(),
  message: vi.fn(),
  isCancelled: false,
};
beforeEach(async () => {
  vi.clearAllMocks();
  vi.mocked(select).mockReset();
  vi.mocked(confirm).mockReset();
  vi.mocked(multiselect).mockReset().mockResolvedValue(['codex']);
  directory = await fs.mkdtemp(join(tmpdir(), 'hazforge skill menu '));
  await fs.writeFile(
    join(directory, 'anvil.json'),
    JSON.stringify(
      createAnvil({ name: 'forge', version: '1.0.0', description: '' }),
    ),
  );
  source = fixtureSource();
  stdout = '';
  stderr = '';
  vi.spyOn(process, 'cwd').mockReturnValue(directory);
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
afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(directory, { recursive: true, force: true });
});

describe('interactive skill management', () => {
  it.each(['latest', '0.1.0'])(
    'selects and confirms %s installation using the public use case',
    async (version) => {
      vi.mocked(select)
        .mockResolvedValueOnce('rune-one')
        .mockResolvedValueOnce(version);
      vi.mocked(confirm).mockResolvedValueOnce(true);
      expect(await runManagementMenuAction('add', createLogger(), source)).toBe(
        0,
      );
      expect(stdout).toContain(
        `  ✓ rune-one  ${version === 'latest' ? '0.2.0' : version}  Codex  installed\n\n  1 installed · Anvil Manifest updated. · Anvil Lock updated.\n`,
      );
      expect(stdout.indexOf('Anvil Manifest updated.')).toBeLessThan(
        stdout.indexOf('A new rune has been engraved'),
      );
      expect(confirm).toHaveBeenCalledWith(
        expect.objectContaining({ initialValue: false }),
      );
      expect(indicator.clear).toHaveBeenCalled();
      expect(stderr).toBe('');
    },
  );
  it.each(['skill', 'version', 'confirmation', 'decline'])(
    'leaves no changes on %s cancellation/decline',
    async (stage) => {
      vi.mocked(select)
        .mockResolvedValueOnce(stage === 'skill' ? CANCEL_SYMBOL : 'rune-one')
        .mockResolvedValueOnce(stage === 'version' ? CANCEL_SYMBOL : 'latest');
      vi.mocked(confirm).mockResolvedValueOnce(
        stage === 'decline' ? false : CANCEL_SYMBOL,
      );
      expect(await runManagementMenuAction('add', createLogger(), source)).toBe(
        stage === 'decline' ? 0 : 130,
      );
      expect(await fs.readdir(directory)).toEqual(['anvil.json']);
      expect(source.download).not.toHaveBeenCalled();
      expect(stdout).not.toContain('engraved');
    },
  );
  it('selects only declared skills for removal and preserves unmanaged options', async () => {
    await addSkill(directory, 'rune-one', source);
    await fs.mkdir(join(directory, '.agents/skills/local'));
    vi.mocked(select).mockImplementationOnce(async (options) => {
      expect(options.options).toEqual([
        { value: 'rune-one', label: 'rune-one@0.2.0' },
      ]);
      return 'rune-one';
    });
    vi.mocked(confirm).mockResolvedValueOnce(true);
    expect(
      await runManagementMenuAction('remove', createLogger(), source),
    ).toBe(0);
    expect(stdout).toContain('The rune fades into ashes.');
    expect(await fs.readdir(join(directory, '.agents/skills'))).toEqual([
      'local',
    ]);
  });
  it('installs into every selected agent and removes only the chosen ones', async () => {
    vi.mocked(select)
      .mockResolvedValueOnce('rune-one')
      .mockResolvedValueOnce('latest');
    vi.mocked(multiselect).mockResolvedValueOnce(['codex', 'claude']);
    vi.mocked(confirm).mockResolvedValue(true);
    expect(await runManagementMenuAction('add', createLogger(), source)).toBe(
      0,
    );
    expect(stdout).toContain('into .claude/skills/rune-one.');
    expect(await fs.readdir(join(directory, '.claude/skills'))).toEqual([
      'rune-one',
    ]);
    vi.mocked(select).mockResolvedValueOnce('rune-one');
    vi.mocked(multiselect).mockResolvedValueOnce(['claude']);
    expect(
      await runManagementMenuAction('remove', createLogger(), source),
    ).toBe(0);
    expect(multiselect).toHaveBeenLastCalledWith(
      expect.objectContaining({ initialValues: ['codex', 'claude'] }),
    );
    expect(await fs.readdir(join(directory, '.claude/skills'))).toEqual([]);
    expect(await fs.readdir(join(directory, '.agents/skills'))).toEqual([
      'rune-one',
    ]);
  });
  it('keeps a deselected target on add and explains how to remove it', async () => {
    await addSkill(directory, 'rune-one', source);
    vi.mocked(select)
      .mockResolvedValueOnce('rune-one')
      .mockResolvedValueOnce('latest');
    vi.mocked(multiselect).mockResolvedValueOnce(['claude']);
    vi.mocked(confirm).mockResolvedValueOnce(true);
    expect(await runManagementMenuAction('add', createLogger(), source)).toBe(
      0,
    );
    expect(stdout).toContain('hazforge remove rune-one --agent codex');
    expect(await fs.readdir(join(directory, '.agents/skills'))).toEqual([
      'rune-one',
    ]);
  });
  it('leaves no changes when the agent selection is cancelled', async () => {
    vi.mocked(select)
      .mockResolvedValueOnce('rune-one')
      .mockResolvedValueOnce('latest');
    vi.mocked(multiselect).mockResolvedValueOnce(CANCEL_SYMBOL);
    expect(await runManagementMenuAction('add', createLogger(), source)).toBe(
      130,
    );
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
    expect(source.download).not.toHaveBeenCalled();
  });
  it('reviews and confirms all updates with the same registry snapshot', async () => {
    await addSkill(directory, 'rune-one@0.1.0', source);
    await addSkill(directory, 'rune-two@0.1.0', source);
    vi.mocked(select).mockResolvedValueOnce('*');
    vi.mocked(confirm).mockResolvedValueOnce(true);
    expect(
      await runManagementMenuAction('update', createLogger(), source),
    ).toBe(0);
    expect(stdout).toContain('current 0.1.0; published latest 0.2.0');
    expect(stdout).toContain('2 updated');
    expect(stdout).toContain('The rune has been reforged.');
  });
  it('restores declarations after confirmation and lists offline with a contextual message', async () => {
    await fs.writeFile(
      join(directory, 'anvil.json'),
      JSON.stringify({
        ...createAnvil({ name: 'forge', version: '1.0.0', description: '' }),
        schemaVersion: 1,
        skills: { 'rune-one': '0.1.0' },
      }),
    );
    vi.mocked(confirm).mockResolvedValueOnce(true);
    expect(
      await runManagementMenuAction('install', createLogger(), source),
    ).toBe(0);
    expect(stdout).toContain('The ancient runes have been restored.');
    source.getRegistry.mockClear();
    expect(await runManagementMenuAction('list', createLogger(), source)).toBe(
      0,
    );
    expect(stdout).toContain('Behold the runes of your forge.');
    expect(source.getRegistry).not.toHaveBeenCalled();
  });
  it('keeps the Skills menu available after a management prerequisite failure', async () => {
    await fs.unlink(join(directory, 'anvil.json'));
    vi.mocked(select)
      .mockResolvedValueOnce('list')
      .mockResolvedValueOnce('back');
    expect(
      await runSkillsMenu(
        { ...source, getSkillDescription: vi.fn() },
        createLogger(),
      ),
    ).toBe(0);
    expect(stderr).toContain('Anvil Manifest not found');
  });
  it('returns 130 from menu confirmation cancellation', async () => {
    await addSkill(directory, 'rune-one', source);
    vi.mocked(select)
      .mockResolvedValueOnce('remove')
      .mockResolvedValueOnce('rune-one');
    vi.mocked(confirm).mockResolvedValueOnce(CANCEL_SYMBOL);
    expect(
      await runSkillsMenu(
        { ...source, getSkillDescription: vi.fn() },
        createLogger(),
      ),
    ).toBe(130);
    expect(stderr).toContain('Cancelled');
  });
});

describe('operation indicators and result channels', () => {
  it('clears indicators, removes SIGINT listeners and suppresses success messages on cancellation', async () => {
    const listeners = process.listenerCount('SIGINT');
    expect(
      await runSkillOperation('add', createLogger(), async () => {
        throw new RegistryError('cancelled', 'Cancelled.');
      }),
    ).toBe(130);
    expect(indicator.clear).toHaveBeenCalled();
    expect(process.listenerCount('SIGINT')).toBe(listeners);
    expect(stdout).toBe('');
    expect(stderr).toContain('rolled back');
  });
  it('emits no premature success while persistence is pending', async () => {
    let complete!: () => void;
    const pending = runSkillOperation('add', createLogger(), async () => {
      await new Promise<void>((resolve) => {
        complete = resolve;
      });
      return [{ id: 'rune-one', version: '0.1.0', status: 'installed' }];
    });
    await vi.waitFor(() => expect(complete).toBeTypeOf('function'));
    expect(stdout).toBe('');
    complete();
    await pending;
    expect(stdout).toContain('installed');
  });
  it('reports failures on stderr without thematic success and keeps stdout technical when noninteractive', async () => {
    vi.mocked(theme.isInteractive).mockReturnValue(false);
    expect(
      await runSkillOperation('update', createLogger(), async () => [
        {
          id: 'absent',
          status: 'failed',
          error: new RegistryError('reference', 'Unknown skill "absent".'),
        },
      ]),
    ).toBe(1);
    expect(stdout).toContain('1 not found');
    expect(stderr).toContain('Unknown skill');
    expect(stdout).not.toMatch(/rune|reforged/);
    expect(stdout).not.toContain(String.fromCharCode(27));
  });
});

it('reports confirmed per-skill recovery and retained writes without an overall success on partial failure', async () => {
  expect(
    await runSkillOperation(
      'install',
      createLogger(),
      async (_signal, progress) => {
        progress({ stage: 'manifest-written', id: 'rune-one' });
        progress({ stage: 'rolled-back', id: 'rune-one' });
        progress({ stage: 'resolve', id: 'rune-two', index: 2, total: 2 });
        progress({ stage: 'manifest-written', id: 'rune-two' });
        return [
          {
            id: 'rune-one',
            status: 'failed',
            error: new Error('Write failed'),
          },
          { id: 'rune-two', status: 'installed', version: '0.1.0' },
        ];
      },
    ),
  ).toBe(1);
  expect(stderr).toContain('rune-one: previous state restored.');
  expect(stdout).toContain('Anvil Manifest updated.');
  expect(stdout).toContain('1 installed');
  expect(stdout).not.toContain('The ancient runes have been restored.');
  expect(indicator.message).toHaveBeenCalledWith(
    expect.stringContaining('[2/2]'),
  );
});

it('does not confirm a manifest write that was reverted before an operation failure', async () => {
  await expect(
    runSkillOperation('add', createLogger(), async (_signal, progress) => {
      progress({ stage: 'manifest-written', id: 'rune-one' });
      progress({ stage: 'rolled-back', id: 'rune-one' });
      throw new Error('Installation failed');
    }),
  ).rejects.toThrow('Installation failed');
  expect(stderr).toContain('previous state restored.');
  expect(stdout).toBe('');
  expect(indicator.clear).toHaveBeenCalled();
});
