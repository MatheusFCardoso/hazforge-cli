import { RegistryError } from '../domain/registry.js';
import type {
  Registry,
  RegistrySkill,
  RegistryVersion,
} from '../domain/registry.js';

export function resolveSkillRelease(
  registry: Registry,
  id: string,
  version?: string,
): { skill: RegistrySkill; selectedVersion: string; release: RegistryVersion } {
  const skill = registry.skills.find((entry) => entry.id === id);
  if (!skill)
    throw new RegistryError(
      'reference',
      `Unknown skill "${id}". Run hazforge search to list available skills.`,
    );
  const selectedVersion = version ?? skill.latest;
  const release = skill.versions[selectedVersion];
  if (!release)
    throw new RegistryError(
      'reference',
      `Unknown version "${selectedVersion}" for skill "${id}". Run hazforge info ${id} to list published versions.`,
    );
  return { skill, selectedVersion, release };
}
