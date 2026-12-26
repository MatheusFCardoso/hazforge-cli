import { RegistryError } from '../domain/registry.js';
import type { Registry } from '../domain/registry.js';
import { checkJsonKeys } from './json-keys.js';
import { validateRegistry } from './registry-schema.js';

export function parseRegistry(content: string): Registry {
  let value: unknown;
  try {
    value = JSON.parse(content);
    checkJsonKeys(content);
  } catch (cause) {
    throw new RegistryError(
      'json',
      'Invalid registry JSON. The publisher must provide valid JSON without duplicate keys and with at most 64 nesting levels.',
      { cause },
    );
  }
  return validateRegistry(value);
}
