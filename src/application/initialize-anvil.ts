import { basename } from 'node:path';
import {
  createAnvil,
  initialProjectVersion,
  normalizeProjectName,
} from '../domain/anvil.js';
import type { AnvilManifest, AnvilProject } from '../domain/anvil.js';
import { writeAnvil } from '../infrastructure/filesystem/anvil-repository.js';
import { validateAnvil } from '../schemas/anvil-schema.js';

export function defaultAnvilProject(directory: string): AnvilProject {
  return {
    name: normalizeProjectName(basename(directory)),
    version: initialProjectVersion,
    description: '',
  };
}

export async function initializeAnvil(
  directory: string,
  project: AnvilProject,
  signal?: AbortSignal,
): Promise<AnvilManifest> {
  const manifest = validateAnvil(createAnvil(project));
  await writeAnvil(directory, manifest, signal);
  return manifest;
}
