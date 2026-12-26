import { stripVTControlCharacters } from 'node:util';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { splitGraphemes, visibleWidth } from '../../src/ui/border.js';
import {
  renderSkillTable,
  styleLines,
  wrapTerminalLine,
} from '../../src/ui/skill-table.js';
import {
  countSkillResults,
  renderHeader,
  renderLocalSkills,
  renderSkillInfo,
  renderSkillResults,
  renderSkills,
} from '../../src/ui/skills-output.js';
import {
  presentationSymbol,
  presentationSymbols,
  statusSymbol,
  statusSymbols,
} from '../../src/ui/runes.js';
import { createLogger } from '../../src/ui/logger.js';
import { runSkillOperation } from '../../src/ui/skill-operation.js';
import * as theme from '../../src/ui/theme.js';
import * as spinner from '../../src/ui/forge-spinner.js';
import { RegistryError } from '../../src/domain/registry.js';
import type { SkillInfo } from '../../src/application/get-skill-info.js';
import type { LocalSkill, SkillResult } from '../../src/domain/skill.js';

let stdout: string;
let stderr: string;
let events: string[];
const root = join('/', 'work', 'forge');
const skillPath = (id: string) => join(root, '.agents', 'skills', id);
const widths = (text: string) =>
  stripVTControlCharacters(text).split('\n').map(visibleWidth);

beforeEach(() => {
  stdout = '';
  stderr = '';
  events = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((text) => {
    stdout += String(text);
    events.push('stdout');
    return true;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    stderr += String(text);
    events.push('stderr');
    return true;
  });
  vi.spyOn(theme, 'isInteractive').mockReturnValue(true);
  vi.spyOn(theme, 'colorLevel').mockReturnValue(0);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('terminal width and wrapping', () => {
  it('measures terminal cells instead of code points', () => {
    expect(visibleWidth('ᚷ ● ✓ → · ─ ╔')).toBe(13);
    expect(visibleWidth('日本語')).toBe(6);
    expect(visibleWidth('🔥a')).toBe(3);
    expect(visibleWidth('e\u0301')).toBe(1);
    expect(visibleWidth('\u001b[31mred\u001b[39m')).toBe(3);
    expect(splitGraphemes('e\u0301👍🏽')).toHaveLength(2);
  });
  it('preserves leading indentation on every wrapped line', () => {
    expect(
      wrapTerminalLine(
        '  This skill provides production-ready logging standards for Java applications.',
        48,
      ),
    ).toBe(
      '  This skill provides production-ready logging\n  standards for Java applications.',
    );
  });
  it('adds hanging indentation and keeps inner spacing', () => {
    expect(
      wrapTerminalLine('  Versions  0.1.0, 0.2.0, 0.3.0', 22, {
        hangingIndent: 10,
      }),
    ).toBe('  Versions  0.1.0,\n            0.2.0,\n            0.3.0');
  });
  it('splits long uninterrupted strings by grapheme without overflow', () => {
    const wrapped = wrapTerminalLine(`  ${'a'.repeat(25)} tail`, 12);
    expect(wrapped.split('\n')).toEqual([
      '  aaaaaaaaaa',
      '  aaaaaaaaaa',
      '  aaaaa tail',
    ]);
    const wide = wrapTerminalLine('  日本語日本語', 8);
    expect(widths(wide).every((width) => width <= 8)).toBe(true);
    expect(wide.replace(/\s/g, '')).toBe('日本語日本語');
  });
  it('ignores and removes control sequences before measuring', () => {
    expect(wrapTerminalLine('  \u001b[31mred words here\u001b[39m', 11)).toBe(
      '  red words\n  here',
    );
  });
  it('terminates at extremely limited widths', () => {
    for (const columns of [0, 1, 2, 3]) {
      const wrapped = wrapTerminalLine('    indented words', columns);
      expect(wrapped.replace(/\s/g, '')).toBe('indentedwords');
    }
    expect(wrapTerminalLine('   ', 10)).toBe('');
  });
  it('styles each line independently', () => {
    expect(styleLines('a\n\nb', (text) => `<${text}>`)).toBe('<a>\n\n<b>');
  });
});

describe('symbols', () => {
  it('maps installation states and presentation symbols with ASCII fallbacks', () => {
    expect(statusSymbols).toEqual({
      Present: { unicode: '●', ascii: '[+]' },
      Missing: { unicode: '○', ascii: '[ ]' },
      Unmanaged: { unicode: '◇', ascii: '[?]' },
      Invalid: { unicode: '✗', ascii: '[!]' },
    });
    expect(presentationSymbols).toEqual({
      success: { unicode: '✓', ascii: '[+]' },
      action: { unicode: '→', ascii: '->' },
      separator: { unicode: '·', ascii: '-' },
    });
    expect(statusSymbol('Invalid', false)).toBe('✗');
    expect(statusSymbol('Missing', true)).toBe('[ ]');
    expect(presentationSymbol('action', true)).toBe('->');
  });
});

describe('interactive headers and tables', () => {
  it('renders a single-line header with rune, title and message', () => {
    expect(
      renderHeader(
        'Skill Search',
        'Seeking the ancient runes...',
        'search',
        80,
      ),
    ).toBe('ᚱ Skill Search · Seeking the ancient runes...');
    vi.stubEnv('HAZFORGE_ASCII', '1');
    expect(renderHeader('Skill Search', 'Seeking...', 'search', 80)).toBe(
      '[search] Skill Search - Seeking...',
    );
  });
  it('wraps headers below the title in narrow terminals', () => {
    const header = renderHeader(
      'Installed Skills',
      'Behold the runes of your forge.',
      'list',
      24,
    );
    expect(header.split('\n')[0]).toBe('ᛗ Installed Skills ·');
    expect(
      header
        .split('\n')
        .slice(1)
        .every((line) => line.startsWith('  ')),
    ).toBe(true);
  });
  it('applies bold contextual color to headers', () => {
    vi.mocked(theme.colorLevel).mockReturnValue(3);
    const header = renderHeader('Skill Information', 'Unveiling.', 'info', 80);
    expect(header).toBe(
      theme.createTheme(3).operation('ᚨ Skill Information · Unveiling.'),
    );
    expect(header).toContain('\u001b[1m');
  });
  it('indents tables by two spaces and styles cells by row', () => {
    const table = renderSkillTable(
      ['SKILL', 'VERSION'],
      [['rune-one', '0.1.0']],
      80,
    );
    expect(table.split('\n')).toEqual([
      '  SKILL     VERSION',
      '  ─────────────────',
      '  rune-one  0.1.0',
    ]);
  });
});

const listed = (
  ...skills: [string, LocalSkill['status'], string?][]
): LocalSkill[] =>
  skills.map(([id, status, version]) => ({
    id,
    status,
    path: skillPath(id),
    ...(version === undefined ? {} : { version }),
  }));

describe('interactive list output', () => {
  it('renders the compact table, summary, relative location and recommendation', () => {
    expect(
      renderLocalSkills(
        listed(
          ['docker-best-practices', 'Present', '0.1.0'],
          ['java-api-logging-standards', 'Missing', '0.1.0'],
        ),
        80,
      ),
    ).toBe(
      [
        'ᛗ Installed Skills · Behold the runes of your forge.',
        '',
        '  SKILL                       VERSION  CODEX      CLAUDE',
        `  ${'─'.repeat(54)}`,
        '  docker-best-practices       0.1.0    ● Present  —',
        '  java-api-logging-standards  0.1.0    ○ Missing  —',
        '',
        '  2 declared · 1 present installation · 1 missing installation',
        '  Codex: .agents/skills',
        '',
        '  → Run hazforge install to restore missing skills.',
        '',
      ].join('\n'),
    );
  });
  it('shows every installation state with ASCII symbols and omits zero counters', () => {
    vi.stubEnv('HAZFORGE_ASCII', '1');
    const output = renderLocalSkills(
      listed(
        ['a', 'Present', '0.1.0'],
        ['b', 'Unmanaged'],
        ['c', 'Invalid', '0.1.0'],
      ),
      80,
    );
    expect(output).toContain('[+] Present');
    expect(output).toContain('[?] Unmanaged');
    expect(output).toContain('[!] Invalid');
    expect(output).toContain('[list] Installed Skills - Behold');
    expect(output).toContain(
      '  2 declared - 1 present installation - 1 unmanaged installation',
    );
    expect(output).not.toMatch(/0 (missing|declared)/u);
    expect(output).not.toContain('Run hazforge install');
  });
  it('colors states semantically without relying on color alone', () => {
    vi.mocked(theme.colorLevel).mockReturnValue(3);
    const colors = theme.createTheme(3);
    const output = renderLocalSkills(
      listed(['a', 'Present', '0.1.0'], ['b', 'Missing', '0.1.0']),
      80,
    );
    expect(output).toContain(colors.success('● Present'));
    expect(output).toContain(colors.warning('○ Missing'));
  });
  it('recommends discovery for an empty project without counters', () => {
    expect(renderLocalSkills([], 80)).toBe(
      [
        'ᛗ Installed Skills · Behold the runes of your forge.',
        '',
        '  No skills found in this project.',
        '',
        '  → Run hazforge search to discover available skills.',
        '',
      ].join('\n'),
    );
  });
  it('keeps the skills directory entry in the standard location', () => {
    const output = renderLocalSkills(
      [
        {
          id: '(skills directory)',
          path: join(root, '.agents', 'skills'),
          status: 'Invalid',
        },
      ],
      80,
    );
    expect(output).toContain(
      '  1 invalid installation\n  Codex: .agents/skills\n',
    );
    expect(output).not.toContain(root);
  });
  it('identifies non-standard locations relative to the project or absolutely', () => {
    const output = renderLocalSkills(
      [
        ...listed(['a', 'Present', '0.1.0']),
        {
          id: 'b',
          version: '0.1.0',
          path: join(root, 'other', 'b'),
          status: 'Present',
        },
        {
          id: 'c',
          version: '0.1.0',
          path: join('/', 'elsewhere', 'c'),
          status: 'Present',
        },
      ],
      120,
    );
    expect(output).toContain('  Codex: .agents/skills\n');
    expect(output).toContain(`  b: ${join('other', 'b')}\n`);
    expect(output).toContain(`  c: ${join('/', 'elsewhere', 'c')}\n`);
  });
  it('does not overflow narrow terminals', () => {
    const output = renderLocalSkills(
      listed(['java-api-logging-standards', 'Missing', '0.10.0']),
      40,
    );
    expect(widths(output).every((width) => width <= 40)).toBe(true);
    expect(output.replace(/\s/g, '')).toContain('java-api-logging-standards');
  });
});

const info = (selected: string, description?: string): SkillInfo => ({
  skill: {
    id: 'docker-best-practices',
    path: 'skills/docker-best-practices',
    latest: '0.2.0',
    versions: {},
  },
  selectedVersion: selected,
  availableVersions: ['0.2.0', '0.1.0'],
  release: {
    commit: 'a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0',
    path: 'skills/docker-best-practices',
  },
  ...(description === undefined ? {} : { description }),
});

describe('interactive info output', () => {
  it('renders the latest version, aligned metadata and an abbreviated commit', () => {
    const data = info(
      '0.2.0',
      'Best practices for creating secure, efficient, and maintainable Docker images.',
    );
    expect(renderSkillInfo(data, 50)).toBe(
      [
        'ᚨ Skill Information · Unveiling the knowledge',
        '  within.',
        '',
        '  docker-best-practices · v0.2.0 (latest)',
        '',
        '  Best practices for creating secure, efficient,',
        '  and maintainable Docker images.',
        '',
        '  Versions  0.2.0, 0.1.0',
        '  Commit    a1b2c3d4e5f6',
        '  Path      skills/docker-best-practices',
        '',
        '  → hazforge add docker-best-practices',
        '',
      ].join('\n'),
    );
    expect(data.release.commit).toHaveLength(40);
  });
  it('identifies historical versions and recommends the exact version', () => {
    const output = renderSkillInfo(info('0.1.0', 'Text.'), 80);
    expect(output).toContain(
      '  docker-best-practices · v0.1.0 (latest is v0.2.0)\n',
    );
    expect(output).toContain('  → hazforge add docker-best-practices@0.1.0\n');
  });
  it('preserves paragraph boundaries and reports unavailable descriptions', () => {
    expect(
      renderSkillInfo(info('0.2.0', 'First   part.\n\nSecond\npart.'), 80),
    ).toContain('  First part.\n\n  Second part.\n');
    expect(renderSkillInfo(info('0.2.0'), 80)).toContain(
      '\n  Description unavailable.\n',
    );
  });
  it('stacks metadata values in very narrow terminals', () => {
    const output = renderSkillInfo(info('0.2.0', 'Text.'), 24);
    expect(output).toContain('  Commit\n    a1b2c3d4e5f6\n');
    expect(widths(output).every((width) => width <= 24)).toBe(true);
  });
  it('keeps the complete commit outside interactive terminals', () => {
    vi.mocked(theme.isInteractive).mockReturnValue(false);
    const output = renderSkillInfo(info('0.2.0', 'Text.'), 80);
    expect(output).toContain(
      '  Commit: a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0\n',
    );
    expect(output.startsWith('Skill Information\n\n  ID: ')).toBe(true);
  });
});

describe('interactive search output', () => {
  const skills = [
    { id: 'zeta', path: 'zeta', latest: '0.1.0', versions: {} },
    { id: 'alpha', path: 'alpha', latest: '1.2.3', versions: {} },
  ];
  it('renders the standardized header, indented table and summary in source order', () => {
    expect(renderSkills(skills, '', 80)).toBe(
      [
        'ᚱ Skill Search · Seeking the ancient runes...',
        '',
        '  SKILL  VERSION',
        '  ──────────────',
        '  zeta   0.1.0',
        '  alpha  1.2.3',
        '',
        '  2 skills found.',
        '',
      ].join('\n'),
    );
  });
  it('uses a compact layout when narrow and keeps the empty-result behavior', () => {
    const output = renderSkills(skills, '', 12);
    expect(output).toContain('  zeta\n    VERSION:\n      0.1.0');
    expect(widths(output).every((width) => width <= 12)).toBe(true);
    expect(renderSkills([], 'x', 80)).toBe(
      'ᚱ No runes answer your call.\nNo skills found matching "x".\n',
    );
  });
});

describe('skill operation results', () => {
  const ok = (
    status: SkillResult['status'],
    id = 'docker-best-practices',
    version = '0.1.0',
    previousVersion?: string,
  ): SkillResult => ({
    id,
    status,
    version,
    ...(previousVersion ? { previousVersion } : {}),
  });
  it('renders aligned rows, a compact summary and manifest confirmation', () => {
    expect(
      renderSkillResults(
        [ok('installed'), ok('present', 'java-api-logging-standards')],
        true,
        80,
      ),
    ).toBe(
      [
        '  ✓ docker-best-practices       0.1.0  Codex  installed',
        '  ✓ java-api-logging-standards  0.1.0  Codex  unchanged',
        '',
        '  1 installed · 1 unchanged · Anvil Manifest updated.',
        '',
      ].join('\n'),
    );
  });
  it('shows version transitions, removals and omits manifest confirmation when unchanged', () => {
    expect(
      renderSkillResults(
        [ok('updated', 'a', '0.2.0', '0.1.0'), ok('up-to-date', 'b', '0.3.0')],
        false,
        80,
      ),
    ).toBe(
      '  ✓ a  0.1.0 → 0.2.0  Codex  updated\n  ✓ b  0.3.0          Codex  unchanged\n\n  1 updated · 1 unchanged\n',
    );
    expect(renderSkillResults([ok('removed')], true, 80)).toContain(
      '  1 removed · Anvil Manifest updated.\n',
    );
    vi.stubEnv('HAZFORGE_ASCII', '1');
    expect(
      renderSkillResults([ok('updated', 'a', '0.2.0', '0.1.0')], true, 80),
    ).toContain(
      '  [+] a  0.1.0 -> 0.2.0  Codex  updated\n\n  1 updated - Anvil',
    );
  });
  it('counts failures and not-found skills without rendering failed rows', () => {
    const results: SkillResult[] = [
      ok('installed'),
      {
        id: 'ghost',
        status: 'failed',
        error: new RegistryError('reference', 'Unknown skill "ghost".'),
      },
      { id: 'bad', status: 'failed', error: new Error('Broken.') },
    ];
    expect(countSkillResults(results)).toEqual({
      installed: 1,
      updated: 0,
      removed: 0,
      unchanged: 0,
      notFound: 1,
      failed: 1,
    });
    const output = renderSkillResults(results, false, 80);
    expect(output).toBe(
      '  ✓ docker-best-practices  0.1.0  Codex  installed\n\n  1 installed · 1 not found · 1 failed\n',
    );
  });
  it('wraps rows safely in narrow terminals', () => {
    const output = renderSkillResults(
      [ok('updated', 'java-api-logging-standards', '0.10.0', '0.9.0')],
      true,
      24,
    );
    expect(widths(output).every((width) => width <= 24)).toBe(true);
    expect(output.replace(/\s/g, '')).toContain(
      '✓java-api-logging-standards0.9.0→0.10.0Codexupdated',
    );
  });
});

describe('skill operation presentation flow', () => {
  function stubIndicator() {
    const indicator = {
      start: vi.fn(() => events.push('start')),
      message: vi.fn(),
      clear: vi.fn(() => events.push('clear')),
    };
    vi.spyOn(spinner, 'createForgeSpinner').mockReturnValue(indicator);
    return indicator;
  }
  it('clears the indicator before results, then summary and the thematic message', async () => {
    stubIndicator();
    const code = await runSkillOperation(
      'add',
      createLogger(),
      async (_signal, progress) => {
        progress({ stage: 'manifest-written', id: 'rune-one' });
        return [{ id: 'rune-one', status: 'installed', version: '0.2.0' }];
      },
    );
    expect(code).toBe(0);
    expect(events.indexOf('clear')).toBeLessThan(events.indexOf('stdout'));
    expect(stdout).toBe(
      '  ✓ rune-one  0.2.0  Codex  installed\n\n  1 installed · Anvil Manifest updated.\n\nᚷ A new rune has been engraved into your anvil.\n\n',
    );
    expect(stderr).toBe('');
  });
  it('does not confirm the manifest when restoration only reinstalls files', async () => {
    stubIndicator();
    await runSkillOperation('install', createLogger(), async () => [
      { id: 'rune-one', status: 'installed', version: '0.1.0' },
    ]);
    expect(stdout).toContain('  1 installed\n');
    expect(stdout).not.toContain('Anvil Manifest');
    expect(stdout).toContain('ᛃ The ancient runes have been restored.');
  });
  it('keeps technical failures on stderr and avoids thematic success on partial failure', async () => {
    stubIndicator();
    const code = await runSkillOperation(
      'install',
      createLogger(),
      async (_signal, progress) => {
        progress({ stage: 'manifest-written', id: 'rune-one' });
        return [
          { id: 'rune-one', status: 'installed', version: '0.1.0' },
          {
            id: 'rune-two',
            status: 'failed',
            error: new Error('Download failed.'),
          },
        ];
      },
    );
    expect(code).toBe(1);
    expect(stderr).toContain('Error: rune-two: Download failed.\n');
    expect(stderr).toContain('ᚾ The flames of the forge have faltered.');
    expect(stdout).toBe(
      '  ✓ rune-one  0.1.0  Codex  installed\n\n  1 installed · 1 failed · Anvil Manifest updated.\n',
    );
  });
  it('withdraws manifest confirmation for a rolled-back write and reports complete failure', async () => {
    stubIndicator();
    const code = await runSkillOperation(
      'update',
      createLogger(),
      async (_signal, progress) => {
        progress({ stage: 'manifest-written', id: 'a' });
        progress({ stage: 'rolled-back', id: 'a' });
        return [
          { id: 'a', status: 'failed', error: new Error('Write failed.') },
        ];
      },
    );
    expect(code).toBe(1);
    expect(stdout).toBe('  1 failed\n');
    expect(stderr).toContain('Warning: a: previous state restored.');
  });
  it('keeps the empty-batch message and the non-interactive technical lines', async () => {
    stubIndicator();
    await runSkillOperation('update', createLogger(), async () => []);
    expect(stdout).toBe('Info: No declared skills to update.\n');
    stdout = '';
    vi.mocked(theme.isInteractive).mockReturnValue(false);
    await runSkillOperation(
      'update',
      createLogger(),
      async (_signal, progress) => {
        progress({ stage: 'manifest-written', id: 'a' });
        return [
          {
            id: 'a',
            status: 'updated',
            version: '0.2.0',
            previousVersion: '0.1.0',
          },
        ];
      },
    );
    expect(stdout).toBe(
      'Success: a@0.2.0 updated (previously 0.1.0).\nSuccess: Anvil Manifest updated.\nInfo: 1 updated, 0 unchanged, 0 not found, 0 failed.\n',
    );
  });
});

describe('semantic logger colors', () => {
  function withTTY(run: () => void): void {
    const descriptors = [process.stdin, process.stdout, process.stderr].map(
      (stream) =>
        [stream, Object.getOwnPropertyDescriptor(stream, 'isTTY')] as const,
    );
    for (const [stream] of descriptors)
      Object.defineProperty(stream, 'isTTY', {
        value: true,
        configurable: true,
      });
    try {
      run();
    } finally {
      for (const [stream, descriptor] of descriptors)
        if (descriptor) Object.defineProperty(stream, 'isTTY', descriptor);
        else Reflect.deleteProperty(stream, 'isTTY');
    }
  }
  it('colors each level semantically in interactive terminals', () => {
    vi.mocked(theme.colorLevel).mockReturnValue(3);
    const colors = theme.createTheme(3);
    withTTY(() => {
      const logger = createLogger(true);
      logger.info('i');
      logger.success('s');
      logger.warning('w');
      logger.error('e');
      logger.debug('d');
    });
    expect(stdout).toBe(
      `${colors.accent('Info:')} i\n${colors.success('Success:')} s\n`,
    );
    expect(stderr).toBe(
      `${colors.warning('Warning:')} w\n${colors.error('Error:')} e\n${colors.muted('Debug:')} d\n`,
    );
  });
  it('keeps the original label styles in non-interactive execution', () => {
    vi.mocked(theme.colorLevel).mockReturnValue(3);
    vi.mocked(theme.isInteractive).mockReturnValue(false);
    const colors = theme.createTheme(3);
    withTTY(() => {
      const logger = createLogger(true);
      logger.success('s');
      logger.warning('w');
      logger.error('e');
      logger.debug('d');
    });
    expect(stdout).toBe(`${colors.accent('Success:')} s\n`);
    expect(stderr).toBe(
      `${colors.accent('Warning:')} w\n${colors.title('Error:')} e\n${colors.accent('Debug:')} d\n`,
    );
  });
  it('keeps prefixes and destinations without color', () => {
    withTTY(() => {
      const logger = createLogger();
      logger.info('i');
      logger.warning('w');
    });
    expect(stdout).toBe('Info: i\n');
    expect(stderr).toBe('Warning: w\n');
  });
});
