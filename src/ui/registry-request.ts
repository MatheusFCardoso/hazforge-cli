import { RegistryError } from '../domain/registry.js';
import { registryMessages } from './forge-messages.js';
import { withPromptColors } from './prompts.js';
import { isInteractive } from './theme.js';

export async function withRegistryRequest<T>(
  request: (signal: AbortSignal) => Promise<T>,
  externalSignal?: AbortSignal,
  messages: { retrieving: string; retrieved: string } = registryMessages,
): Promise<T> {
  const controller = new AbortController();
  const signal = externalSignal
    ? AbortSignal.any([externalSignal, controller.signal])
    : controller.signal;
  const cancel = () => controller.abort();
  process.on('SIGINT', cancel);
  try {
    return await withPromptColors(async () => {
      const interactive = isInteractive(
        process.stdin.isTTY,
        process.stdout.isTTY,
      );
      const { spinner } = interactive
        ? await import('@clack/prompts')
        : { spinner: undefined };
      const indicator = spinner?.({
        // Clack 1.9's animated input blocker calls process.exit(0) on Ctrl+C.
        // Its accessible indicator leaves SIGINT to our cancellable request.
        accessible: true,
        output: process.stdout,
        onCancel: cancel,
        cancelMessage: '',
        errorMessage: '',
      });
      try {
        if (signal.aborted) throw new RegistryError('cancelled', 'Cancelled.');
        indicator?.start(messages.retrieving);
        const result = await request(signal);
        if (signal.aborted) throw new RegistryError('cancelled', 'Cancelled.');
        indicator?.stop(messages.retrieved);
        return result;
      } finally {
        indicator?.clear();
      }
    });
  } finally {
    process.removeListener('SIGINT', cancel);
  }
}
