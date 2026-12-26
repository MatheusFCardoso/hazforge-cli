import type {
  OperationProgress,
  OperationStage,
} from '../domain/operation-progress.js';
import type { ForgeOperation } from './runes.js';

const stageMessages: Record<OperationStage, string> = {
  'manifest-read': 'Validating the Anvil Manifest...',
  'lock-read': 'Validating the Anvil Lock...',
  registry: 'Retrieving the registry...',
  resolve: 'Resolving skill version...',
  tree: 'Reading the published skill tree...',
  download: 'Downloading skill files...',
  validate: 'Validating skill content...',
  integrity: 'Verifying skill integrity...',
  'check-local': 'Checking local modifications...',
  stage: 'Staging and validating skill content...',
  publish: 'Installing skill files...',
  remove: 'Removing verified skill files...',
  'lock-write': 'Sealing the Anvil Lock...',
  'lock-written': 'Anvil Lock persisted; completing the operation...',
  'manifest-write': 'Updating the Anvil Manifest...',
  'manifest-written': 'Anvil Manifest persisted; completing the operation...',
  processed: 'Skill processed; completing the batch...',
  finish: 'Finalizing the operation...',
  rollback: 'Restoring the previous state...',
  'rolled-back': 'Previous skill state restored; completing recovery...',
};
export function progressMessage(
  action: ForgeOperation,
  event: OperationProgress,
): string {
  const message =
    event.stage === 'manifest-write'
      ? {
          init: 'Forging',
          add: 'Engraving',
          update: 'Reforging',
          install: 'Engraving',
          remove: 'Updating',
          search: 'Updating',
          info: 'Updating',
          list: 'Updating',
        }[action] + ' the Anvil Manifest...'
      : stageMessages[event.stage];
  const counter =
    event.index !== undefined && event.total !== undefined
      ? `[${event.index}/${event.total}] `
      : '';
  const files =
    event.completedFiles !== undefined && event.totalFiles !== undefined
      ? ` (${event.completedFiles}/${event.totalFiles} files)`
      : '';
  const versions =
    event.previousVersion && event.version
      ? ` ${event.previousVersion} -> ${event.version}`
      : '';
  return `${counter}${event.id ? `${event.id}${versions}: ` : ''}${message}${files}`;
}
