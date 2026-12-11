import type { Registry, RegistrySource } from '../../domain/registry.js';
import { parseRegistry } from '../../schemas/registry-json.js';
import { registryConfig } from './registry-config.js';
import { fetchText } from './http-text-client.js';
import type { HttpTextOptions } from './http-text-client.js';

export async function fetchRegistry(
  options: HttpTextOptions = {},
): Promise<Registry> {
  return parseRegistry(await fetchText(registryConfig.url, options));
}

export function createRegistrySession(
  load: (signal?: AbortSignal) => Promise<Registry>,
): RegistrySource {
  let pending: Promise<Registry> | undefined;
  return {
    getRegistry(signal) {
      pending ??= load(signal).catch((error: unknown) => {
        pending = undefined;
        throw error;
      });
      return pending;
    },
  };
}
