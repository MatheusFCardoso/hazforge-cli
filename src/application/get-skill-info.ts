import { compareRegistryVersions, RegistryError } from '../domain/registry.js';
import type {
  RegistrySkill,
  SkillInfoSource,
  RegistryVersion,
} from '../domain/registry.js';
import {
  registrySlugSchema,
  registryVersionSchema,
} from '../schemas/registry-schema.js';

export interface SkillInfo {
  skill: RegistrySkill;
  selectedVersion: string;
  availableVersions: string[];
  release: RegistryVersion;
  description?: string;
  descriptionError?: RegistryError;
}

export function parseSkillReference(reference: string): {
  id: string;
  version?: string;
} {
  const [id, version, extra] = reference.split('@');
  if (
    !registrySlugSchema.safeParse(id).success ||
    extra !== undefined ||
    (version !== undefined && !registryVersionSchema.safeParse(version).success)
  ) {
    throw new RegistryError(
      'reference',
      'Use a skill ID or skill@X.Y.Z with an exact stable version.',
    );
  }
  return version === undefined ? { id: id! } : { id: id!, version };
}

export async function getSkillInfo(
  source: SkillInfoSource,
  reference: string,
  signal?: AbortSignal,
): Promise<SkillInfo> {
  const { id, version } = parseSkillReference(reference);
  const registry = await source.getRegistry(signal);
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
  const info: SkillInfo = {
    skill,
    selectedVersion,
    release,
    availableVersions: Object.keys(skill.versions).sort((a, b) =>
      compareRegistryVersions(b, a),
    ),
  };
  try {
    info.description = await source.getSkillDescription(release, signal);
  } catch (error) {
    if (!(error instanceof RegistryError) || error.code === 'cancelled')
      throw error;
    info.descriptionError = error;
  }
  return info;
}
