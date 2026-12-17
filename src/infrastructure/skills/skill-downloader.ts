import { reportProgress } from '../../domain/operation-progress.js';
import type { ProgressObserver } from '../../domain/operation-progress.js';
import type { RegistrySource, RegistryVersion } from '../../domain/registry.js';
import { RegistryError } from '../../domain/registry.js';
import { skillLimits, SkillError } from '../../domain/skill.js';
import type { SkillContentSource, SkillTree } from '../../domain/skill.js';
import { registryReleaseSchema } from '../../schemas/registry-schema.js';
import { parseSkillTree } from '../../schemas/skill-tree.js';
import { validateSkillMetadata } from '../../schemas/skill-description.js';
import { registryConfig } from '../registry/registry-config.js';
import { fetchBytes, fetchText } from '../registry/http-text-client.js';
import type { HttpTextOptions } from '../registry/http-text-client.js';
import { assertSkillFile } from './skill-integrity.js';

export function createSkillContentSource(
  registry: RegistrySource,
  options: Omit<HttpTextOptions, 'signal'> = {},
): SkillContentSource {
  const trees = new Map<string, Promise<unknown>>();
  return {
    getRegistry: (signal) => registry.getRegistry(signal),
    async getTree(release, signal) {
      const { commit, path } = registryReleaseSchema.parse(release);
      let pending = trees.get(commit);
      if (!pending) {
        pending = fetchText(
          `https://api.github.com/repos/MatheusFCardoso/hazforge-skills/git/trees/${commit}?recursive=1`,
          {
            ...options,
            ...(signal ? { signal } : {}),
            maxBytes: skillLimits.treeBytes,
          },
          'Skill tree',
        )
          .then((text): unknown => {
            try {
              return JSON.parse(text) as unknown;
            } catch (cause) {
              throw new SkillError('content', 'Invalid Git tree JSON.', {
                cause,
              });
            }
          })
          .catch((error: unknown) => {
            trees.delete(commit);
            throw error;
          });
        trees.set(commit, pending);
      }
      const value = await pending;
      if (signal?.aborted) throw new RegistryError('cancelled', 'Cancelled.');
      try {
        return parseSkillTree(value, path);
      } catch (error) {
        trees.delete(commit);
        throw error;
      }
    },
    download: (id, release, tree, signal, progress) =>
      downloadSkill(id, release, tree, options, signal, progress),
  };
}

async function downloadSkill(
  id: string,
  release: RegistryVersion,
  tree: SkillTree,
  options: Omit<HttpTextOptions, 'signal'>,
  externalSignal?: AbortSignal,
  progress?: ProgressObserver,
): Promise<Map<string, Uint8Array>> {
  registryReleaseSchema.parse(release);
  const timeout = new AbortController();
  const stop = new AbortController();
  const timer = setTimeout(() => timeout.abort(), skillLimits.durationMs);
  const signal = AbortSignal.any([
    timeout.signal,
    stop.signal,
    ...(externalSignal ? [externalSignal] : []),
  ]);
  const files = new Map<string, Uint8Array>();
  let next = 0;
  let failure: unknown;
  async function worker(): Promise<void> {
    try {
      while (next < tree.files.length) {
        signal.throwIfAborted();
        const file = tree.files[next++]!;
        const path = file.path.split('/').map(encodeURIComponent).join('/');
        const bytes = await fetchBytes(
          `${registryConfig.rawRepositoryUrl}/${release.commit}/${release.path}/${path}`,
          {
            ...options,
            signal,
            maxBytes: Math.min(file.size, skillLimits.fileBytes),
          },
          'Skill file',
        );
        assertSkillFile(file, bytes);
        files.set(file.path, bytes);
        reportProgress(progress, {
          stage: 'download',
          id,
          completedFiles: files.size,
          totalFiles: tree.files.length,
        });
      }
    } catch (cause) {
      failure ??= cause;
      stop.abort();
    }
  }
  try {
    await Promise.all(Array.from({ length: skillLimits.concurrency }, worker));
    if (externalSignal?.aborted)
      throw new RegistryError('cancelled', 'Cancelled.', { cause: failure });
    if (timeout.signal.aborted)
      throw new RegistryError('timeout', 'Skill download timed out.', {
        cause: failure,
      });
    if (failure) throw failure;
    reportProgress(progress, { stage: 'validate', id });
    const metadata = files.get('SKILL.md');
    if (!metadata)
      throw new SkillError('content', 'Published skill is missing SKILL.md.');
    let content: string;
    try {
      content = new TextDecoder('utf-8', { fatal: true }).decode(metadata);
    } catch (cause) {
      throw new SkillError(
        'content',
        'SKILL.md must contain valid UTF-8 text.',
        { cause },
      );
    }
    validateSkillMetadata(content, id);
    return files;
  } finally {
    clearTimeout(timer);
  }
}
