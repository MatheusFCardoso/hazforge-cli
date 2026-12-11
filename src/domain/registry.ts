export interface RegistryVersion {
  commit: string;
  path: string;
}

export interface RegistrySkill {
  id: string;
  path: string;
  latest: string;
  versions: Record<string, RegistryVersion>;
}

export interface Registry {
  schemaVersion: 1;
  skills: RegistrySkill[];
}

export interface RegistrySource {
  getRegistry(signal?: AbortSignal): Promise<Registry>;
}

export interface SkillDescriptionSource {
  getSkillDescription(
    release: RegistryVersion,
    signal?: AbortSignal,
  ): Promise<string>;
}

export interface SkillInfoSource
  extends RegistrySource, SkillDescriptionSource {}

export type RegistryErrorCode =
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'http'
  | 'size'
  | 'json'
  | 'schema'
  | 'reference';

export class RegistryError extends Error {
  constructor(
    public readonly code: RegistryErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'RegistryError';
  }
}

// Registry v1 permits stable versions only. Compare strings to retain precision
// for components larger than Number.MAX_SAFE_INTEGER, as the publisher does.
export function compareRegistryVersions(left: string, right: string): number {
  const a = left.split('.');
  const b = right.split('.');
  for (let i = 0; i < 3; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.length !== y.length) return x.length < y.length ? -1 : 1;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}
