import type {
  RegistryVersion,
  SkillDescriptionSource,
} from '../../domain/registry.js';
import { parseSkillDescription } from '../../schemas/skill-description.js';
import { registryReleaseSchema } from '../../schemas/registry-schema.js';
import { registryConfig } from './registry-config.js';
import { fetchText } from './http-text-client.js';
import type { HttpTextOptions } from './http-text-client.js';

export async function fetchSkillDescription(
  release: RegistryVersion,
  options: HttpTextOptions = {},
): Promise<string> {
  const { commit, path } = registryReleaseSchema.parse(release);
  const url = `${registryConfig.rawRepositoryUrl}/${commit}/${path}/SKILL.md`;
  return parseSkillDescription(await fetchText(url, options, 'Skill metadata'));
}

export function createSkillDescriptionSession(
  load: (release: RegistryVersion, signal?: AbortSignal) => Promise<string>,
): SkillDescriptionSource {
  const descriptions = new Map<string, Promise<string>>();
  return {
    getSkillDescription(release, signal) {
      const key = `${release.commit}/${release.path}`;
      let pending = descriptions.get(key);
      if (!pending) {
        pending = load(release, signal).catch((error: unknown) => {
          descriptions.delete(key);
          throw error;
        });
        descriptions.set(key, pending);
      }
      return pending;
    },
  };
}
