import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseSkillDescription } from '../../src/schemas/skill-description.js';
import {
  fetchSkillDescription,
  createSkillDescriptionSession,
} from '../../src/infrastructure/registry/skill-description-client.js';
import { parseRegistry } from '../../src/schemas/registry-json.js';
import { getSkillInfo } from '../../src/application/get-skill-info.js';
import { RegistryError } from '../../src/domain/registry.js';
import { runInfo } from '../../src/commands/info.js';
import { createLogger } from '../../src/ui/logger.js';
import { renderSkillInfo } from '../../src/ui/skills-output.js';
import { runCli } from '../../src/commands/cli.js';
import { chooseAction } from '../../src/ui/prompts.js';
import {
  chooseSkillsAction,
  promptSkillInput,
} from '../../src/ui/skills-menu.js';

vi.mock('../../src/ui/prompts.js', async (original) => ({
  ...(await original<typeof import('../../src/ui/prompts.js')>()),
  chooseAction: vi.fn(),
}));
vi.mock('../../src/ui/skills-menu.js', () => ({
  chooseSkillsAction: vi.fn(),
  promptSkillInput: vi.fn(),
}));
const registry = parseRegistry(
  readFileSync(new URL('../fixtures/registry.json', import.meta.url), 'utf8'),
);
const release = registry.skills[0]!.versions['0.1.0']!;
const markdown = (header: string) =>
  `---\n${header}\n---\n# Body is not metadata`;
const source = () => ({
  getRegistry: vi.fn().mockResolvedValue(registry),
  getSkillDescription: vi.fn().mockResolvedValue('Versioned description.'),
});
afterEach(() => vi.unstubAllGlobals());

describe('skill frontmatter', () => {
  it.each([
    ['description: Simple description.', 'Simple description.'],
    ['description: "Quoted: description."', 'Quoted: description.'],
    ["description: 'Single quoted description.'", 'Single quoted description.'],
    [
      'description: >-\n  Folded paragraph\n  across lines.',
      'Folded paragraph across lines.',
    ],
    ['description: |\n  First line\n  Second line', 'First line\nSecond line'],
    ['name: example\nmetadata:\n  extra: yes\ndescription: Text.', 'Text.'],
  ])('parses YAML strings and multiline values: %s', (header, expected) => {
    expect(parseSkillDescription(markdown(header))).toBe(expected);
    expect(
      parseSkillDescription(markdown(header).replaceAll('\n', '\r\n')),
    ).toBe(expected);
  });
  it.each([
    '# No frontmatter',
    '---\ndescription: Unclosed',
    markdown('name: example'),
    markdown('description: ""'),
    markdown('description: 42'),
    markdown('description: true'),
    markdown('description: null'),
    markdown('description: [one, two]'),
    markdown('description: {one: two}'),
    markdown('description: First\ndescription: Second'),
    markdown('description: [bad'),
    markdown('description: !custom Text'),
    markdown('base: &base Text\ndescription: *base'),
    markdown('description: Text\nextra:\n  a: First\n  a: Second'),
    markdown('description: Text\n...\nextra: Document'),
    markdown(`description: ${'x'.repeat(8193)}`),
    markdown(`description: Text\n# ${'x'.repeat(16384)}`),
  ])('rejects invalid or unsafe frontmatter', (value) => {
    expect(() => parseSkillDescription(value)).toThrow(
      'valid YAML frontmatter',
    );
  });
  it('ignores YAML-like content in the Markdown body', () => {
    expect(
      parseSkillDescription(
        markdown('description: Real.') + '\n---\ndescription: Fake.\n---',
      ),
    ).toBe('Real.');
  });
});

describe('versioned metadata client and session', () => {
  it('uses the historical commit and historical path', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(
        new Response(markdown('description: Historical description.')),
      );
    expect(await fetchSkillDescription(release, { fetch })).toBe(
      'Historical description.',
    );
    expect(fetch).toHaveBeenCalledWith(
      `https://raw.githubusercontent.com/MatheusFCardoso/hazforge-skills/${'a'.repeat(40)}/old-logging-skill/SKILL.md`,
      expect.objectContaining({
        redirect: 'error',
        signal: expect.any(AbortSignal),
      }),
    );
  });
  it('rejects unsafe references before HTTP and honors cancellation', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    await expect(
      fetchSkillDescription({ ...release, path: '../escape' }, { fetch }),
    ).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
    const controller = new AbortController();
    controller.abort();
    await expect(
      fetchSkillDescription(release, { fetch, signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
  it('shares successful values per commit/path, retries failures and separates sessions', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new RegistryError('http', '404'))
      .mockResolvedValue('Description.');
    const cache = createSkillDescriptionSession(load);
    await expect(cache.getSkillDescription(release)).rejects.toThrow('404');
    expect(
      await Promise.all([
        cache.getSkillDescription(release),
        cache.getSkillDescription(release),
      ]),
    ).toEqual(['Description.', 'Description.']);
    await cache.getSkillDescription(release);
    expect(load).toHaveBeenCalledTimes(2);
    await cache.getSkillDescription({ ...release, commit: 'b'.repeat(40) });
    await cache.getSkillDescription({ ...release, path: 'another-path' });
    await createSkillDescriptionSession(load).getSkillDescription(release);
    expect(load).toHaveBeenCalledTimes(5);
  });
});

let stdout: string;
let stderr: string;
beforeEach(() => {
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
});

describe('skill information enrichment', () => {
  it('resolves selected metadata once and never looks it up for unknown references', async () => {
    const provider = source();
    const info = await getSkillInfo(
      provider,
      'java-api-logging-standards@0.1.0',
    );
    expect(info.description).toBe('Versioned description.');
    expect(provider.getSkillDescription).toHaveBeenCalledWith(
      release,
      undefined,
    );
    await expect(getSkillInfo(provider, 'unknown')).rejects.toThrow(
      'Unknown skill',
    );
    await expect(
      getSkillInfo(provider, 'java-api-logging-standards@99.0.0'),
    ).rejects.toThrow('Unknown version');
    expect(provider.getSkillDescription).toHaveBeenCalledTimes(1);
  });
  it.each(['http', 'network', 'timeout', 'size', 'json', 'schema'] as const)(
    'preserves registry info and warns for %s metadata errors',
    async (code) => {
      const provider = source();
      provider.getSkillDescription.mockRejectedValue(
        new RegistryError(code, 'Metadata problem.'),
      );
      expect(
        await runInfo('java-api-logging-standards', provider, createLogger()),
      ).toBe(0);
      expect(stdout).toContain('Description: Unavailable');
      expect(stdout).toContain('Commit:');
      expect(stderr).toContain('Warning: Skill description unavailable.');
      expect(stderr).not.toContain('at ');
    },
  );
  it('keeps causes in debug and propagates cancellation/unexpected failures', async () => {
    const provider = source();
    provider.getSkillDescription.mockRejectedValueOnce(
      new RegistryError('schema', 'Metadata problem.', {
        cause: new Error('Parser details'),
      }),
    );
    expect(
      await runInfo('java-api-logging-standards', provider, createLogger(true)),
    ).toBe(0);
    expect(stderr).toContain('Parser details');
    stdout = '';
    stderr = '';
    provider.getSkillDescription.mockRejectedValueOnce(
      new RegistryError('cancelled', 'Cancelled.'),
    );
    expect(
      await runInfo('java-api-logging-standards', provider, createLogger()),
    ).toBe(130);
    expect(stdout).toBe('');
    expect(stderr).toBe('Warning: Cancelled.\n');
    provider.getSkillDescription.mockRejectedValueOnce(new Error('Unexpected'));
    await expect(
      getSkillInfo(provider, 'java-api-logging-standards'),
    ).rejects.toThrow('Unexpected');
  });
  it('wraps description text for narrow terminals and removes remote controls', async () => {
    const info = await getSkillInfo(source(), 'java-api-logging-standards');
    info.description =
      'Line one\nline two ' + 'longtoken'.repeat(5) + '\u001b[31m red\u001b[0m';
    const rendered = renderSkillInfo(info, 24);
    const lines = rendered
      .split('  Description:\n')[1]!
      .split('  Latest version:')[0]!
      .trimEnd()
      .split('\n');
    expect(lines.every((line) => [...line].length <= 24)).toBe(true);
    expect(rendered).not.toContain(String.fromCharCode(27));
    expect(rendered).toContain('Line one line two');
    expect(renderSkillInfo(info, 5)).toContain('    L');
  });
  it('reuses descriptions across submenu visits', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(
        async (url) =>
          new Response(
            String(url).endsWith('registry.json')
              ? JSON.stringify(registry)
              : markdown('description: Cached description.'),
          ),
      );
    vi.stubGlobal('fetch', fetch);
    // Explicit routing bypasses only prompt input; runtime sources and HTTP paths remain real.
    const theme = await import('../../src/ui/theme.js');
    vi.spyOn(theme, 'isInteractive').mockReturnValue(true);
    vi.mocked(chooseAction)
      .mockResolvedValueOnce('skills')
      .mockResolvedValueOnce('skills')
      .mockResolvedValueOnce('exit');
    vi.mocked(chooseSkillsAction)
      .mockResolvedValueOnce('info')
      .mockResolvedValueOnce('back')
      .mockResolvedValueOnce('info')
      .mockResolvedValueOnce('back');
    vi.mocked(promptSkillInput).mockResolvedValue({
      value: 'java-api-logging-standards@0.1.0',
    });
    expect(await runCli([])).toBe(0);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(stderr).toBe('');
    expect(stdout.match(/Cached description\./g)).toHaveLength(2);
  });
});
