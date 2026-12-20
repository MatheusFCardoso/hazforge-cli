import { RegistryError } from '../domain/registry.js';
import { registryMessages } from './forge-messages.js';
import { createForgeSpinner } from './forge-spinner.js';
import { forgeMessage } from './forge-message.js';
import type { ForgeOperation } from './runes.js';

export async function withRegistryRequest<T>(
  request: (signal: AbortSignal) => Promise<T>,
  externalSignal?: AbortSignal,
  messages: { retrieving: string; retrieved: string } = registryMessages,
  action: ForgeOperation = 'search',
): Promise<T> {
  const controller = new AbortController();
  const signal = externalSignal
    ? AbortSignal.any([externalSignal, controller.signal])
    : controller.signal;
  const indicator = createForgeSpinner(action);
  const cancel = () => controller.abort();
  const stop = () => indicator.clear();
  process.on('SIGINT', cancel);
  signal.addEventListener('abort', stop, { once: true });
  try {
    if (signal.aborted) throw new RegistryError('cancelled', 'Cancelled.');
    indicator.start(messages.retrieving);
    const result = await request(signal);
    if (signal.aborted) throw new RegistryError('cancelled', 'Cancelled.');
    indicator.clear();
    forgeMessage(messages.retrieved, action);
    return result;
  } finally {
    indicator.clear();
    signal.removeEventListener('abort', stop);
    process.removeListener('SIGINT', cancel);
  }
}
