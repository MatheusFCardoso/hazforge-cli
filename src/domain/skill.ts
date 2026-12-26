import type { ProgressObserver } from './operation-progress.js';
import type { RegistrySource, RegistryVersion } from './registry.js';

export const codexSkillsPath = ['.agents', 'skills'] as const;
export const skillLimits = {
  treeBytes: 8 * 1024 * 1024,
  files: 1_000,
  entries: 2_000,
  fileBytes: 8 * 1024 * 1024,
  totalBytes: 32 * 1024 * 1024,
  durationMs: 300_000,
  concurrency: 4,
} as const;

export interface SkillFile {
  path: string;
  sha: string;
  size: number;
  executable: boolean;
}

export interface SkillTree {
  directories: string[];
  files: SkillFile[];
}

export interface SkillContentSource extends RegistrySource {
  getTree(release: RegistryVersion, signal?: AbortSignal): Promise<SkillTree>;
  download(
    id: string,
    release: RegistryVersion,
    tree: SkillTree,
    signal?: AbortSignal,
    progress?: ProgressObserver,
  ): Promise<Map<string, Uint8Array>>;
}

export type LocalSkillStatus = 'Present' | 'Missing' | 'Unmanaged' | 'Invalid';
export interface LocalSkill {
  id: string;
  version?: string;
  path: string;
  status: LocalSkillStatus;
}

export interface SkillResult {
  id: string;
  version?: string;
  previousVersion?: string;
  status:
    'installed' | 'updated' | 'removed' | 'present' | 'up-to-date' | 'failed';
  error?: Error;
}

export class SkillError extends Error {
  constructor(
    public readonly code:
      | 'unsafe'
      | 'conflict'
      | 'modified'
      | 'filesystem'
      | 'concurrent'
      | 'rollback'
      | 'content'
      | 'integrity',
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'SkillError';
  }
}
