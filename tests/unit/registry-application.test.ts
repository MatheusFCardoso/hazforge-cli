import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parseRegistry } from '../../src/schemas/registry-json.js';
import { searchSkills } from '../../src/application/search-skills.js';
import { getSkillInfo } from '../../src/application/get-skill-info.js';
const registry = parseRegistry(
  readFileSync(new URL('../fixtures/registry.json', import.meta.url), 'utf8'),
);
const source = () => ({
  getRegistry: vi.fn().mockResolvedValue(registry),
  getSkillDescription: vi.fn().mockResolvedValue('Fixture skill description.'),
});

describe('registry discovery use cases', () => {
  it('lists deterministically without mutating registry order', async () => {
    const provider = source();
    expect((await searchSkills(provider)).map((skill) => skill.id)).toEqual([
      'another-skill',
      'java-api-logging-standards',
    ]);
    expect(registry.skills[0]!.id).toBe('java-api-logging-standards');
    expect(provider.getRegistry).toHaveBeenCalledTimes(1);
  });
  it.each(['JAVA', 'logging', 'java-api-logging-standards'])(
    'matches %s',
    async (term) => {
      expect(await searchSkills(source(), term)).toHaveLength(1);
    },
  );
  it('returns no matches without failure', async () => {
    expect(await searchSkills(source(), 'python')).toEqual([]);
  });
  it('resolves latest and orders available versions', async () => {
    const info = await getSkillInfo(source(), 'java-api-logging-standards');
    expect(info.selectedVersion).toBe('0.10.0');
    expect(info.availableVersions).toEqual(['0.10.0', '0.9.0', '0.1.0']);
    expect(info.release.commit).toBe('c'.repeat(40));
  });
  it('resolves exact historical commit and path', async () => {
    const info = await getSkillInfo(
      source(),
      'java-api-logging-standards@0.1.0',
    );
    expect(info.release).toEqual({
      commit: 'a'.repeat(40),
      path: 'old-logging-skill',
    });
  });
  it.each([
    '',
    'Bad',
    'skill@',
    'skill@1.0.0@2.0.0',
    'skill@^1.0.0',
    'skill@1.0.0-rc.1',
  ])('rejects malformed reference %j before HTTP', async (reference) => {
    const provider = source();
    await expect(getSkillInfo(provider, reference)).rejects.toThrow(
      'Use a skill ID',
    );
    expect(provider.getRegistry).not.toHaveBeenCalled();
  });
  it('reports unknown skills and exact versions', async () => {
    await expect(getSkillInfo(source(), 'unknown')).rejects.toThrow(
      'Unknown skill',
    );
    await expect(
      getSkillInfo(source(), 'java-api-logging-standards@99.0.0'),
    ).rejects.toThrow('Unknown version');
  });
});
