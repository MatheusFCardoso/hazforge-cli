import { parseDocument } from 'yaml';
import { z } from 'zod';
import { RegistryError } from '../domain/registry.js';

const descriptionSchema = z.object({
  description: z.string().trim().min(1).max(8192),
});

export function parseSkillDescription(content: string): string {
  try {
    const value = parseSkillFrontmatter(content);
    return descriptionSchema.parse(value).description;
  } catch (cause) {
    throw new RegistryError(
      'schema',
      'The selected SKILL.md must provide valid YAML frontmatter with a nonempty description.',
      { cause },
    );
  }
}

export function parseSkillFrontmatter(content: string): unknown {
  // Only the bounded YAML header is metadata. Markdown body is never executed.
  const header = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(
    content,
  )?.[1];
  if (header === undefined || Buffer.byteLength(header) > 16 * 1024)
    throw new Error('Missing or oversized YAML frontmatter.');
  const document = parseDocument(header, {
    version: '1.2',
    schema: 'core',
    uniqueKeys: true,
    stringKeys: true,
    strict: true,
    prettyErrors: false,
  });
  if (document.errors.length || document.warnings.length)
    throw new Error('Invalid or unsupported YAML frontmatter.');
  return document.toJS({ maxAliasCount: 0 }) as unknown;
}

export function validateSkillMetadata(content: string, id: string): void {
  try {
    const metadata = descriptionSchema.extend({ name: z.literal(id) });
    metadata.parse(parseSkillFrontmatter(content));
  } catch (cause) {
    throw new RegistryError(
      'schema',
      `SKILL.md must have valid metadata with name "${id}" and a nonempty description.`,
      { cause },
    );
  }
}
