import { SkillError } from '../domain/skill.js';

export function pathKey(path: string): string {
  return path.normalize('NFC').toLowerCase();
}

export function validateSkillPath(path: string): string {
  const parts = path.split('/');
  if (
    !path ||
    Buffer.byteLength(path) > 1024 ||
    parts.length > 32 ||
    parts.some(
      (part) =>
        !part ||
        part === '.' ||
        part === '..' ||
        Buffer.byteLength(part) > 255 ||
        /[\\<>:"|?*\p{Cc}\p{Cf}]/u.test(part) ||
        /[.\s]$/u.test(part) ||
        /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/iu.test(part),
    )
  )
    throw new SkillError(
      'unsafe',
      `Unsafe or unsupported skill path: ${path}.`,
    );
  return path;
}

export function assertUniquePaths(paths: readonly string[]): void {
  const seen = new Set<string>();
  for (const path of paths) {
    validateSkillPath(path);
    const key = pathKey(path);
    if (seen.has(key))
      throw new SkillError('unsafe', `Colliding skill path: ${path}.`);
    seen.add(key);
  }
}
