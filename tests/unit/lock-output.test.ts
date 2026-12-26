import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLogger } from '../../src/ui/logger.js';
import { runSkillOperation } from '../../src/ui/skill-operation.js';
import { progressMessage } from '../../src/ui/operation-progress.js';
import { renderSkillResults } from '../../src/ui/skills-output.js';
import * as theme from '../../src/ui/theme.js';
import * as spinner from '../../src/ui/forge-spinner.js';

let stdout: string;
let stderr: string;
beforeEach(() => {
  stdout = '';
  stderr = '';
  vi.spyOn(process.stdout, 'write').mockImplementation((text) => {
    stdout += String(text);
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    stderr += String(text);
    return true;
  });
  vi.spyOn(theme, 'isInteractive').mockReturnValue(true);
  vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
  vi.spyOn(spinner, 'createForgeSpinner').mockReturnValue({
    start: vi.fn(),
    message: vi.fn(),
    clear: vi.fn(),
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('lockfile presentation', () => {
  it('describes lockfile and integrity stages', () => {
    expect(progressMessage('install', { stage: 'lock-read' })).toBe(
      'Validating the Anvil Lock...',
    );
    expect(
      progressMessage('install', { stage: 'integrity', id: 'rune-one' }),
    ).toBe('rune-one: Verifying skill integrity...');
    expect(progressMessage('add', { stage: 'lock-write', id: 'a' })).toBe(
      'a: Sealing the Anvil Lock...',
    );
  });
  it('confirms a retained lockfile write after the manifest confirmation', () => {
    expect(
      renderSkillResults(
        [{ id: 'a', status: 'installed', version: '0.1.0' }],
        { manifest: true, lock: true },
        80,
      ),
    ).toBe(
      '  ✓ a  0.1.0  Codex  installed\n\n  1 installed · Anvil Manifest updated. · Anvil Lock updated.\n',
    );
  });
  it('seals a frozen installation that only verified skills', async () => {
    expect(
      await runSkillOperation(
        'install',
        createLogger(),
        async () => [{ id: 'a', status: 'present', version: '0.1.0' }],
        { frozen: true },
      ),
    ).toBe(0);
    expect(stdout).toContain('  1 unchanged\n');
    expect(stdout).not.toContain('Anvil Lock updated.');
    expect(stdout).toContain('ᛃ The knowledge of the forge is sealed.');
    expect(stderr).toBe('');
  });
  it('seals a lockfile-only installation and keeps the restoration phrase otherwise', async () => {
    await runSkillOperation('install', createLogger(), async (_s, progress) => {
      progress({ stage: 'lock-written' });
      return [{ id: 'a', status: 'present', version: '0.1.0' }];
    });
    expect(stdout).toContain('1 unchanged · Anvil Lock updated.');
    expect(stdout).toContain('The knowledge of the forge is sealed.');
    stdout = '';
    await runSkillOperation('install', createLogger(), async (_s, progress) => {
      progress({ stage: 'lock-written', id: 'a' });
      return [{ id: 'a', status: 'installed', version: '0.1.0' }];
    });
    expect(stdout).toContain('The ancient runes have been restored.');
    expect(stdout).not.toContain('sealed');
  });
  it('uses the ASCII install rune for the sealed message', async () => {
    vi.stubEnv('HAZFORGE_ASCII', '1');
    await runSkillOperation(
      'install',
      createLogger(),
      async () => [{ id: 'a', status: 'present', version: '0.1.0' }],
      { frozen: true },
    );
    expect(stdout).toContain('[install] The knowledge of the forge is sealed.');
  });
  it('withdraws a rolled-back lockfile confirmation', async () => {
    vi.mocked(theme.isInteractive).mockReturnValue(false);
    await runSkillOperation('add', createLogger(), async (_s, progress) => {
      progress({ stage: 'lock-written', id: 'a' });
      progress({ stage: 'rolled-back', id: 'a' });
      progress({ stage: 'lock-written', id: 'b' });
      progress({ stage: 'manifest-written', id: 'b' });
      return [{ id: 'b', status: 'installed', version: '0.1.0' }];
    });
    expect(stdout).toBe(
      'Success: b@0.1.0 installed.\nSuccess: Anvil Manifest updated.\nSuccess: Anvil Lock updated.\n',
    );
    stdout = '';
    await runSkillOperation('add', createLogger(), async (_s, progress) => {
      progress({ stage: 'lock-written', id: 'a' });
      progress({ stage: 'rolled-back', id: 'a' });
      return [];
    });
    expect(stdout).not.toContain('Anvil Lock updated.');
  });
});
