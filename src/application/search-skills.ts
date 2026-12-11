import type { RegistrySkill, RegistrySource } from '../domain/registry.js';

export async function searchSkills(
  source: RegistrySource,
  term = '',
  signal?: AbortSignal,
): Promise<RegistrySkill[]> {
  const registry = await source.getRegistry(signal);
  const query = term.toLowerCase();
  return registry.skills
    .filter((skill) => skill.id.includes(query))
    .sort((left, right) =>
      left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
    );
}
