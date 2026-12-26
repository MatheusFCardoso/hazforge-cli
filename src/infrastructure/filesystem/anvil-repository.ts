import { RegistryError } from '../../domain/registry.js';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { anvilFilename } from '../../domain/anvil.js';
import type { AnvilManifest } from '../../domain/anvil.js';
import {
  manifestDocument,
  parseAnvil,
  validateAnvil,
} from '../../schemas/anvil-schema.js';
import { SkillError } from '../../domain/skill.js';
import { entryStat, hasCode, readRegularFile } from './skill-filesystem.js';
import { createMetadataFile, replaceMetadataFile } from './metadata-file.js';
import type { MetadataFile } from './metadata-file.js';

function existingManifest(cause?: unknown): Error {
  return new Error(
    'An anvil.json file already exists in this directory. Use another directory or review the existing file.',
    { cause },
  );
}

export async function assertAnvilAbsent(directory: string): Promise<void> {
  try {
    await fs.lstat(join(directory, anvilFilename));
  } catch (cause) {
    if (hasCode(cause, 'ENOENT')) return;
    throw new Error(
      'Unable to check anvil.json. Check directory access and permissions.',
      { cause },
    );
  }
  throw existingManifest();
}

export async function readAnvil(directory: string): Promise<AnvilManifest> {
  let content: string;
  try {
    content = await fs.readFile(join(directory, anvilFilename), 'utf8');
  } catch (cause) {
    throw new Error(
      'Unable to read anvil.json. Check that the file exists and is readable.',
      { cause },
    );
  }
  return parseAnvil(content);
}

export async function readAnvilContent(directory: string): Promise<string> {
  const path = join(directory, anvilFilename);
  if (!(await entryStat(path)))
    throw new SkillError(
      'filesystem',
      "Anvil Manifest not found.\n\nRun 'hazforge init' to initialize your project.",
    );
  const bytes = await readRegularFile(path, 1024 * 1024);
  let content: string;
  try {
    content = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (cause) {
    throw new SkillError(
      'content',
      'anvil.json must contain valid UTF-8 JSON.',
      { cause },
    );
  }
  parseAnvil(content);
  return content;
}

export function serializeAnvil(manifest: AnvilManifest): string {
  const document = manifestDocument(manifest);
  validateAnvil(document);
  return `${JSON.stringify(document, null, 2)}\n`;
}

export function anvilFile(directory: string): MetadataFile {
  return {
    directory,
    filename: anvilFilename,
    temporaryPrefix: '.anvil-',
    read: () => readAnvilContent(directory),
    validate: (content) => {
      parseAnvil(content);
    },
  };
}

export async function replaceAnvilContent(
  directory: string,
  expected: string,
  content: string,
): Promise<void> {
  await replaceMetadataFile(anvilFile(directory), expected, content);
}

export async function writeAnvil(
  directory: string,
  manifest: AnvilManifest,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) throw new RegistryError('cancelled', 'Cancelled.');
  await createMetadataFile(
    anvilFile(directory),
    serializeAnvil(manifest),
    ({ publishing, cause }) =>
      publishing && hasCode(cause, 'EEXIST')
        ? existingManifest(cause)
        : new Error(
            'Unable to create anvil.json. Check permissions, free space and filesystem support for hard links.',
            { cause },
          ),
    signal,
  );
}
