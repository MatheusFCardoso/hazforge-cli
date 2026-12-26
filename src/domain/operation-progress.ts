/** Presentation-neutral observations; processed items may still be rolled back. */
export type OperationStage =
  | 'manifest-read'
  | 'lock-read'
  | 'registry'
  | 'resolve'
  | 'tree'
  | 'download'
  | 'validate'
  | 'integrity'
  | 'check-local'
  | 'stage'
  | 'publish'
  | 'remove'
  | 'lock-write'
  | 'lock-written'
  | 'manifest-write'
  | 'manifest-written'
  | 'processed'
  | 'finish'
  | 'rollback'
  | 'rolled-back';
export interface OperationProgress {
  stage: OperationStage;
  id?: string;
  index?: number;
  total?: number;
  completedFiles?: number;
  totalFiles?: number;
  previousVersion?: string;
  version?: string;
}
export type ProgressObserver = (event: OperationProgress) => void;

export function reportProgress(
  observer: ProgressObserver | undefined,
  event: OperationProgress,
): void {
  // Observability must never change transaction, recovery or cancellation behavior.
  try {
    observer?.(event);
  } catch {
    /* The operation remains authoritative. */
  }
}
