import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchRegistry,
  createRegistrySession,
} from '../../src/infrastructure/registry/registry-client.js';
import { registryConfig } from '../../src/infrastructure/registry/registry-config.js';
import { parseRegistry } from '../../src/schemas/registry-json.js';
const content = readFileSync(
  new URL('../fixtures/registry.json', import.meta.url),
  'utf8',
);
const registry = parseRegistry(content);
const transport = (response: Response) =>
  vi.fn<typeof fetch>().mockResolvedValue(response);

afterEach(() => vi.useRealTimers());
describe('registry HTTP client', () => {
  it('uses the centralized official URL and a bounded GET', async () => {
    const fetch = transport(new Response(content));
    expect(await fetchRegistry({ fetch })).toEqual(registry);
    expect(fetch).toHaveBeenCalledWith(
      registryConfig.url,
      expect.objectContaining({
        method: 'GET',
        redirect: 'error',
        signal: expect.any(AbortSignal),
      }),
    );
  });
  it.each([403, 404, 429, 500, 503, 400])(
    'reports HTTP %i and cancels the body',
    async (status) => {
      const cancel = vi.fn();
      const response = new Response(new ReadableStream({ cancel }), { status });
      await expect(
        fetchRegistry({ fetch: transport(response) }),
      ).rejects.toThrow(`HTTP ${status}`);
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(response.body!.locked).toBe(false);
    },
  );
  it.each([
    new TypeError('fetch failed'),
    new Error('ENOTFOUND'),
    new Error('ECONNREFUSED'),
  ])('preserves network failure causes', async (cause) => {
    await expect(
      fetchRegistry({ fetch: vi.fn().mockRejectedValue(cause) }),
    ).rejects.toMatchObject({ code: 'network', cause });
  });
  it('rejects invalid JSON, UTF-8, missing bodies and unsupported schemas', async () => {
    for (const response of [
      new Response('{'),
      new Response(new Uint8Array([255])),
      new Response(null),
      Response.json({ schemaVersion: 2, skills: [] }),
    ]) {
      await expect(
        fetchRegistry({ fetch: transport(response) }),
      ).rejects.toThrow(/registry|Registry/);
    }
  });
  it('enforces the declared limit before reading, including failed cleanup', async () => {
    const response = new Response(
      new ReadableStream({
        cancel() {
          throw new Error('Already closed');
        },
      }),
      { headers: { 'content-length': '1025' } },
    );
    await expect(
      fetchRegistry({ fetch: transport(response), maxBytes: 1024 }),
    ).rejects.toMatchObject({ code: 'size' });
  });
  it('enforces streamed bytes despite missing or misleading content-length', async () => {
    for (const declared of [undefined, '1']) {
      const response = new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(4));
            controller.enqueue(new Uint8Array(4));
            controller.close();
          },
        }),
        declared ? { headers: { 'content-length': declared } } : {},
      );
      await expect(
        fetchRegistry({ fetch: transport(response), maxBytes: 6 }),
      ).rejects.toMatchObject({ code: 'size' });
    }
    expect(
      await fetchRegistry({
        fetch: transport(new Response(content)),
        maxBytes: Buffer.byteLength(content),
      }),
    ).toEqual(registry);
  });
  it('cancels before sending a request', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetch = vi.fn<typeof globalThis.fetch>();
    await expect(
      fetchRegistry({ fetch, signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('distinguishes timeout and user cancellation while waiting for headers', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options!.signal!.addEventListener(
            'abort',
            () => reject(options!.signal!.reason),
            { once: true },
          );
        }),
    );
    const timed = expect(
      fetchRegistry({ fetch, timeoutMs: 50 }),
    ).rejects.toMatchObject({ code: 'timeout' });
    await vi.advanceTimersByTimeAsync(50);
    await timed;
    const controller = new AbortController();
    const cancelled = expect(
      fetchRegistry({ fetch, signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'cancelled' });
    controller.abort();
    await cancelled;
    expect(vi.getTimerCount()).toBe(0);
  });
  it('aborts actual streamed HTTP reads after headers for timeout and cancellation', async () => {
    const server = createServer((_request, response) => {
      response.writeHead(200);
      response.write('{');
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('Missing fixture address');
    const localFetch: typeof fetch = (_url, options) =>
      fetch(`http://127.0.0.1:${address.port}`, options);
    try {
      await expect(
        fetchRegistry({ fetch: localFetch, timeoutMs: 100 }),
      ).rejects.toMatchObject({ code: 'timeout' });
      const controller = new AbortController();
      const cancel = setTimeout(() => controller.abort(), 50);
      try {
        await expect(
          fetchRegistry({ fetch: localFetch, signal: controller.signal }),
        ).rejects.toMatchObject({ code: 'cancelled' });
      } finally {
        clearTimeout(cancel);
      }
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});

describe('registry session', () => {
  it('shares a successful snapshot and coalesces requests', async () => {
    const load = vi.fn().mockResolvedValue(registry);
    const source = createRegistrySession(load);
    expect(
      await Promise.all([source.getRegistry(), source.getRegistry()]),
    ).toEqual([registry, registry]);
    expect(await source.getRegistry()).toBe(registry);
    expect(load).toHaveBeenCalledTimes(1);
    expect(await createRegistrySession(load).getRegistry()).toBe(registry);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('retries after failure without returning stale data', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValueOnce(registry);
    const source = createRegistrySession(load);
    await expect(source.getRegistry()).rejects.toThrow('Offline');
    expect(await source.getRegistry()).toBe(registry);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
