import { RegistryError } from '../../domain/registry.js';
import { registryConfig } from './registry-config.js';

export interface HttpTextOptions {
  signal?: AbortSignal;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxBytes?: number;
}

function httpMessage(status: number, resource: string): string {
  const advice: Record<number, string> = {
    403: 'Access was denied. Check network restrictions or try again later.',
    404:
      resource === 'Registry'
        ? 'The official registry was not found. Check for a compatible CLI update.'
        : 'The selected SKILL.md was not found. Contact the skill publisher.',
    429: 'Too many requests. Wait before trying again.',
  };
  return `${resource} request failed (HTTP ${status}). ${advice[status] ?? (status >= 500 ? 'The registry service is unavailable. Try again later.' : 'Check registry availability and try again.')}`;
}

export async function fetchBytes(
  url: string,
  options: HttpTextOptions = {},
  resource = 'Registry',
): Promise<Uint8Array> {
  const timeout = new AbortController();
  const timer = setTimeout(
    () => timeout.abort(),
    options.timeoutMs ?? registryConfig.timeoutMs,
  );
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeout.signal])
    : timeout.signal;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    signal.throwIfAborted();
    const response = await (options.fetch ?? globalThis.fetch)(url, {
      method: 'GET',
      redirect: 'error',
      signal,
      headers: { Accept: 'text/plain, application/json' },
    });
    reader = response.body?.getReader();
    if (!response.ok)
      throw new RegistryError('http', httpMessage(response.status, resource));
    const maxBytes = options.maxBytes ?? registryConfig.maxBytes;
    // fetch decodes compressed bodies but keeps the encoded Content-Length, so
    // only an unencoded length is comparable. Decoded bytes are limited below.
    const declared = response.headers.has('content-encoding')
      ? null
      : response.headers.get('content-length');
    if (declared !== null && Number(declared) > maxBytes)
      throw new RegistryError(
        'size',
        `${resource} response exceeds the allowed size. Contact the registry publisher.`,
      );
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes)
        throw new RegistryError(
          'size',
          `${resource} response exceeds the allowed size. Contact the registry publisher.`,
        );
      chunks.push(value);
    }
    signal.throwIfAborted();
    return Buffer.concat(chunks);
  } catch (cause) {
    if (options.signal?.aborted)
      throw new RegistryError('cancelled', 'Cancelled.', { cause });
    if (timeout.signal.aborted)
      throw new RegistryError(
        'timeout',
        `${resource} request timed out. Check your connection and try again.`,
        { cause },
      );
    if (cause instanceof RegistryError) throw cause;
    throw new RegistryError(
      'network',
      'Unable to reach the official registry. Check your connection, DNS and proxy settings, then try again.',
      { cause },
    );
  } finally {
    clearTimeout(timer);
    if (reader) {
      // Cancellation is best effort; retain the primary transport/validation error.
      try {
        await reader.cancel();
      } catch {
        /* The transport may already be closed. */
      }
      reader.releaseLock();
    }
  }
}

export async function fetchText(
  url: string,
  options: HttpTextOptions = {},
  resource = 'Registry',
): Promise<string> {
  const bytes = await fetchBytes(url, options, resource);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (cause) {
    throw new RegistryError(
      'json',
      `${resource} response must contain valid UTF-8 text.`,
      { cause },
    );
  }
}
