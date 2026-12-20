import { afterEach, describe, expect, it, vi } from 'vitest';
import { SkillError, skillLimits } from '../../src/domain/skill.js';
import { createSkillContentSource } from '../../src/infrastructure/skills/skill-downloader.js';
import { gitBlobHash } from '../../src/infrastructure/skills/skill-integrity.js';
import { parseSkillTree } from '../../src/schemas/skill-tree.js';
import { validateSkillPath } from '../../src/schemas/skill-path.js';
import { fixture, fixtureFetch } from '../fixtures/skill-fixture.js';

const release = fixture.registry.skills[0]!.versions['0.1.0']!;
function treeValue() {
  return structuredClone(fixture.trees[release.commit]!);
}
function source(fetch = fixtureFetch()) {
  return createSkillContentSource(
    { getRegistry: vi.fn().mockResolvedValue(fixture.registry) },
    { fetch },
  );
}
afterEach(() => vi.useRealTimers());

describe('immutable trees and portable paths', () => {
  it('resolves a historical tree, downloads complete binary data and shares tree requests', async () => {
    const fetch = fixtureFetch();
    const client = source(fetch);
    const tree = await client.getTree(release);
    expect(await client.getTree(release)).toEqual(tree);
    const data = await client.download('rune-one', release, tree);
    expect(data.size).toBe(5);
    expect(data.get('assets/data.bin')).toEqual(
      Buffer.from([0, 255, 128, 0, 13, 10]),
    );
    expect(fetch).toHaveBeenCalledTimes(6);
    const urls = fetch.mock.calls.map(([url]) => String(url));
    expect(urls.every((url) => url.includes(release.commit))).toBe(true);
    expect(urls.some((url) => url.includes('/main/'))).toBe(false);
    expect(
      tree.files.find((file) => file.path === 'scripts/tool.sh')?.executable,
    ).toBe(true);
  });
  it('retries failed tree requests without caching the failed promise', async () => {
    const fetch = fixtureFetch();
    fetch.mockRejectedValueOnce(new Error('Offline'));
    const client = source(fetch);
    await expect(client.getTree(release)).rejects.toMatchObject({
      code: 'network',
    });
    await expect(client.getTree(release)).resolves.toHaveProperty('files');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it.each([
    'truncated',
    'missing-root',
    'missing-skill',
    'invalid-json',
    'missing-parent',
  ])('rejects %s tree content', async (kind) => {
    const value = treeValue();
    if (kind === 'truncated') value.truncated = true;
    if (kind === 'missing-root')
      value.tree = value.tree.filter((entry) => entry.path !== release.path);
    if (kind === 'missing-skill')
      value.tree = value.tree.filter(
        (entry) => !entry.path.endsWith('/SKILL.md'),
      );
    if (kind === 'missing-parent')
      value.tree = value.tree.filter(
        (entry) => entry.path !== `${release.path}/assets`,
      );
    if (kind === 'invalid-json') {
      await expect(
        source(
          vi.fn<typeof fetch>().mockResolvedValue(new Response('{')),
        ).getTree(release),
      ).rejects.toThrow('Invalid Git tree JSON');
    } else
      expect(() => parseSkillTree(value, release.path)).toThrow(SkillError);
  });
  it.each(['120000', '160000', '100600'])(
    'rejects unsafe entry mode %s',
    (mode) => {
      const value = treeValue();
      value.tree.at(-1)!.mode = mode;
      expect(() => parseSkillTree(value, release.path)).toThrow(
        'Unsupported entry',
      );
    },
  );
  it.each([
    '../outside',
    '/absolute',
    'C:/windows',
    'a\\b',
    'a//b',
    './file',
    'a/../b',
    'CON',
    'nul.txt',
    'COM1.txt',
    'lpt¹.log',
    'file.',
    'file ',
    'a:b',
    'a\u001b[31m',
    'a\u202eb',
    'x'.repeat(256),
    Array(34).fill('a').join('/'),
  ])('rejects portable path %j', (path) => {
    expect(() => validateSkillPath(path)).toThrow('Unsafe');
  });
  it.each([
    'README.md',
    'references/guia-ação.md',
    'scripts/check.py',
    '.hidden',
  ])('accepts safe path %s', (path) => {
    expect(validateSkillPath(path)).toBe(path);
  });
  it.each(['case', 'unicode', 'duplicate', 'file-parent'])(
    'rejects %s filename collisions',
    (kind) => {
      const value = treeValue();
      const entry = structuredClone(value.tree.at(-1)!);
      if (kind === 'case') entry.path = `${release.path}/skill.MD`;
      if (kind === 'unicode') {
        value.tree.push({ ...entry, path: `${release.path}/é` });
        entry.path = `${release.path}/e\u0301`;
      }
      if (kind === 'file-parent') entry.path = `${release.path}/SKILL.md/child`;
      value.tree.push(entry);
      expect(() => parseSkillTree(value, release.path)).toThrow(
        /Colliding|parent/,
      );
    },
  );
  it.each(['file-size', 'file-count', 'entry-count', 'total-size'])(
    'bounds %s before downloading',
    (kind) => {
      const value = treeValue();
      const entry = value.tree.find((entry) => entry.type === 'blob')!;
      if (kind === 'file-size') entry.size = skillLimits.fileBytes + 1;
      if (kind === 'file-count')
        value.tree.push(
          ...Array.from({ length: 1001 }, (_, i) => ({
            ...entry,
            path: `${release.path}/file-${i}`,
            size: 0,
          })),
        );
      if (kind === 'entry-count')
        value.tree.push(
          ...Array.from({ length: 2001 }, (_, i) => ({
            path: `${release.path}/dir-${i}`,
            type: 'tree',
            mode: '040000',
            sha: 'e'.repeat(40),
          })),
        );
      if (kind === 'total-size')
        value.tree.push(
          ...Array.from({ length: 5 }, (_, i) => ({
            ...entry,
            path: `${release.path}/large-${i}`,
            size: skillLimits.fileBytes,
          })),
        );
      expect(() => parseSkillTree(value, release.path)).toThrow(/limit/);
    },
  );
});

describe('bounded binary download', () => {
  it.each([
    'hash',
    'size',
    'metadata-name',
    'metadata-missing',
    'metadata-yaml',
    'utf8',
  ])('rejects %s content', async (kind) => {
    const tree = parseSkillTree(treeValue(), release.path);
    const fetch = fixtureFetch();
    const transport = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (url, options) => {
      if (!String(url).endsWith('/SKILL.md')) return transport(url, options);
      let bytes = Buffer.from('---\nname: wrong\ndescription: valid\n---\n');
      if (kind === 'hash' || kind === 'size') return new Response('corrupted');
      if (kind === 'metadata-missing') bytes = Buffer.from('# No header');
      if (kind === 'metadata-yaml')
        bytes = Buffer.from('---\nname: [bad\n---\n');
      if (kind === 'utf8') bytes = Buffer.from([255]);
      const file = tree.files.find((file) => file.path === 'SKILL.md')!;
      file.size = bytes.length;
      file.sha = gitBlobHash(bytes);
      return new Response(bytes);
    });
    await expect(
      source(fetch).download('rune-one', release, tree),
    ).rejects.toThrow(/differs|metadata|UTF-8/);
  });
  it('cancels all workers and never makes requests for pre-cancelled work', async () => {
    const fetch = fixtureFetch();
    const controller = new AbortController();
    controller.abort();
    const tree = parseSkillTree(treeValue(), release.path);
    await expect(
      source(fetch).download('rune-one', release, tree, controller.signal),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each(['timeout', 'cancel', 'duration'] as const)(
    'terminates pending workers on %s',
    async (kind) => {
      vi.useFakeTimers();
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockImplementation(
          (_url, options) =>
            new Promise((_resolve, reject) =>
              options!.signal!.addEventListener(
                'abort',
                () => reject(options!.signal!.reason),
                { once: true },
              ),
            ),
        );
      const client = createSkillContentSource(
        { getRegistry: vi.fn() },
        { fetch, timeoutMs: kind === 'duration' ? 600_000 : 10 },
      );
      const tree = parseSkillTree(treeValue(), release.path);
      const controller = new AbortController();
      const pending = expect(
        client.download('rune-one', release, tree, controller.signal),
      ).rejects.toMatchObject({
        code: kind === 'cancel' ? 'cancelled' : 'timeout',
      });
      if (kind === 'cancel') controller.abort();
      else
        await vi.advanceTimersByTimeAsync(
          kind === 'duration' ? skillLimits.durationMs : 10,
        );
      await pending;
      expect(vi.getTimerCount()).toBe(0);
    },
  );
  it('enforces streamed size even when the server lies about content-length', async () => {
    const tree = parseSkillTree(treeValue(), release.path);
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(
      async () =>
        new Response(new Uint8Array(500), {
          headers: { 'content-length': '1' },
        }),
    );
    await expect(
      source(fetch).download('rune-one', release, tree),
    ).rejects.toMatchObject({ code: 'size' });
  });
});
