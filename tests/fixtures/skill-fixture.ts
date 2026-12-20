import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
import type { Registry, RegistryVersion } from '../../src/domain/registry.js';
import type { SkillTree } from '../../src/domain/skill.js';
import { parseSkillTree } from '../../src/schemas/skill-tree.js';

export const fixture = JSON.parse(
  readFileSync(new URL('./skills.json', import.meta.url), 'utf8'),
) as {
  registry: Registry;
  trees: Record<
    string,
    {
      truncated: boolean;
      tree: {
        path: string;
        mode: string;
        type: string;
        sha: string;
        size?: number;
      }[];
    }
  >;
  files: Record<string, string>;
};

export function fixtureSource() {
  return {
    getRegistry: vi.fn(async () => structuredClone(fixture.registry)),
    getTree: vi.fn(async (release: RegistryVersion) =>
      parseSkillTree(
        structuredClone(fixture.trees[release.commit]),
        release.path,
      ),
    ),
    download: vi.fn(
      async (_id: string, release: RegistryVersion, tree: SkillTree) =>
        new Map(
          tree.files.map((file) => [
            file.path,
            Buffer.from(
              fixture.files[`${release.commit}/${release.path}/${file.path}`]!,
              'base64',
            ),
          ]),
        ),
    ),
  };
}

export function fixtureFetch() {
  return vi.fn<typeof fetch>(async (url) => {
    const address = String(url);
    const tree = /\/git\/trees\/([a-f0-9]{40})\?recursive=1$/.exec(
      address,
    )?.[1];
    if (tree && fixture.trees[tree]) return Response.json(fixture.trees[tree]);
    const key = address.split('/hazforge-skills/')[1];
    if (key && fixture.files[key])
      return new Response(Buffer.from(fixture.files[key], 'base64'));
    throw new Error(`Unexpected fixture request: ${address}`);
  });
}
