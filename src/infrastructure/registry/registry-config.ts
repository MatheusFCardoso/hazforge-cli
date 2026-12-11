const rawRepositoryUrl =
  'https://raw.githubusercontent.com/MatheusFCardoso/hazforge-skills';

export const registryConfig = {
  rawRepositoryUrl,
  url: `${rawRepositoryUrl}/main/registry.json`,
  timeoutMs: 10_000,
  maxBytes: 1024 * 1024,
} as const;
