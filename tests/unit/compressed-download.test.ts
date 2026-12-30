import { promises as fs } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSkill } from '../../src/application/add-skill.js';
import { initializeAnvil } from '../../src/application/initialize-anvil.js';
import type { AgentId } from '../../src/domain/agent.js';
import { fetchBytes } from '../../src/infrastructure/registry/http-text-client.js';
import { createSkillContentSource } from '../../src/infrastructure/skills/skill-downloader.js';
import { fixture, fixtureFetch } from '../fixtures/skill-fixture.js';

type Handler = (request: IncomingMessage, response: ServerResponse) => void;

const release = fixture.registry.skills[0]!.versions['0.1.0']!;
let server: Server | undefined;

/** Real loopback HTTP server, so fetch performs its own decompression. */
async function serve(handler: Handler): Promise<string> {
  server = createServer(handler);
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
}

function sendGzip(response: ServerResponse, body: Uint8Array): void {
  const encoded = gzipSync(body);
  response.writeHead(200, {
    'content-encoding': 'gzip',
    'content-length': encoded.length,
  });
  response.end(encoded);
}

afterEach(async () => {
  server?.closeAllConnections();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(0)));
  server = undefined;
});

describe('compressed response size limits', () => {
  const body = Buffer.from('mcp>=1.0.0\npydantic>=2.0\n');

  it('accepts decoded content exactly at the limit despite a longer encoded length', async () => {
    const url = await serve((_request, response) => sendGzip(response, body));
    const probe = await fetch(url);
    expect(probe.headers.get('content-encoding')).toBe('gzip');
    expect(Number(probe.headers.get('content-length'))).toBeGreaterThan(
      body.length,
    );
    await probe.arrayBuffer();
    expect(await fetchBytes(url, { maxBytes: body.length })).toEqual(body);
  });

  it('rejects decoded content one byte over the limit', async () => {
    const url = await serve((_request, response) => sendGzip(response, body));
    await expect(
      fetchBytes(url, { maxBytes: body.length - 1 }),
    ).rejects.toMatchObject({ code: 'size' });
  });

  it('counts decoded bytes even when the encoded length is under the limit', async () => {
    const url = await serve((_request, response) =>
      sendGzip(response, Buffer.alloc(100_000)),
    );
    await expect(fetchBytes(url, { maxBytes: 1024 })).rejects.toMatchObject({
      code: 'size',
    });
  });

  it('counts bytes rather than characters', async () => {
    const text = Buffer.from('é'.repeat(10));
    const url = await serve((_request, response) => sendGzip(response, text));
    await expect(fetchBytes(url, { maxBytes: 10 })).rejects.toMatchObject({
      code: 'size',
    });
  });

  it('closes the connection without waiting for the rest of an oversized body', async () => {
    let closed: (() => void) | undefined;
    const disconnected = new Promise<void>((resolve) => (closed = resolve));
    const url = await serve((_request, response) => {
      response.on('close', () => closed!());
      // Never ends: only the client can finish this exchange.
      response.writeHead(200);
      response.write(Buffer.alloc(2048));
    });
    await expect(fetchBytes(url, { maxBytes: 1024 })).rejects.toMatchObject({
      code: 'size',
    });
    await disconnected;
  });

  it('keeps the early rejection for an unencoded declared length', async () => {
    const url = await serve((_request, response) => {
      // The body is never sent, so only the header can cause the rejection.
      response.writeHead(200, { 'content-length': '11' });
      response.flushHeaders();
    });
    await expect(fetchBytes(url, { maxBytes: 10 })).rejects.toMatchObject({
      code: 'size',
    });
  });

  it('limits a body sent without a declared length', async () => {
    const url = await serve((_request, response) => {
      response.writeHead(200);
      response.write('123456');
      response.end('789012');
    });
    await expect(fetchBytes(url, { maxBytes: 11 })).rejects.toMatchObject({
      code: 'size',
    });
    expect(await fetchBytes(url, { maxBytes: 12 })).toHaveLength(12);
  });

  it('limits an encoded response with a misleading declared length and cancels it', async () => {
    const cancel = vi.fn();
    const response = new Response(
      new ReadableStream({
        start: (controller) => controller.enqueue(new Uint8Array(8)),
        cancel,
      }),
      { headers: { 'content-encoding': 'gzip', 'content-length': '1' } },
    );
    await expect(
      fetchBytes('https://example.test', {
        fetch: async () => response,
        maxBytes: 6,
      }),
    ).rejects.toMatchObject({ code: 'size' });
    expect(cancel).toHaveBeenCalledOnce();
  });
});

describe('installing from compressed responses', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await fs.realpath(
      await fs.mkdtemp(join(tmpdir(), 'hazforge gzip ')),
    );
    await initializeAnvil(directory, {
      name: 'forge',
      version: '1.0.0',
      description: '',
    });
  });
  afterEach(() => fs.rm(directory, { recursive: true, force: true }));

  /** Serves the skill fixture over gzip, optionally replacing one file. */
  async function gzipSource(
    replace: (address: string, bytes: Buffer) => Buffer = (_, bytes) => bytes,
  ) {
    const upstream = fixtureFetch();
    const lengths: { encoded: number; decoded: number }[] = [];
    const base = await serve((request, response) => {
      const address = new URL(
        request.url!,
        'http://localhost',
      ).searchParams.get('address')!;
      void upstream(address).then(async (result) => {
        const bytes = replace(address, Buffer.from(await result.arrayBuffer()));
        lengths.push({
          encoded: gzipSync(bytes).length,
          decoded: bytes.length,
        });
        sendGzip(response, bytes);
      });
    });
    const source = createSkillContentSource(
      { getRegistry: async () => structuredClone(fixture.registry) },
      {
        fetch: (url, options) =>
          fetch(`${base}?address=${encodeURIComponent(String(url))}`, options),
      },
    );
    return { source, lengths };
  }

  const add = (
    source: Awaited<ReturnType<typeof gzipSource>>['source'],
    agents: AgentId[],
  ) =>
    addSkill(directory, 'rune-one@0.1.0', source, undefined, undefined, {
      agents,
    });
  const installed = (agent: AgentId) =>
    join(
      directory,
      agent === 'codex' ? '.agents' : '.claude',
      'skills',
      'rune-one',
    );
  const metadata = () =>
    Promise.all(
      ['anvil.json', 'anvil.lock'].map((name) =>
        fs.readFile(join(directory, name), 'utf8'),
      ),
    );

  it.each<[string, AgentId[]]>([
    ['Codex', ['codex']],
    ['Claude Code', ['claude']],
    ['both agents', ['codex', 'claude']],
  ])('installs for %s', async (_name, agents) => {
    const { source, lengths } = await gzipSource();
    await add(source, agents);
    expect(lengths.some((file) => file.encoded > file.decoded)).toBe(true);
    for (const agent of agents)
      expect(
        await fs.readFile(join(installed(agent), 'assets/data.bin')),
      ).toEqual(
        Buffer.from(
          fixture.files[`${release.commit}/${release.path}/assets/data.bin`]!,
          'base64',
        ),
      );
  });

  it.each<[string, (bytes: Buffer) => Buffer, string]>([
    ['oversized', (bytes) => Buffer.concat([bytes, bytes]), 'size'],
    ['tampered', (bytes) => Buffer.alloc(bytes.length, 1), 'modified'],
  ])(
    'leaves the project unchanged after %s decoded content',
    async (_name, change, code) => {
      const before = await metadata();
      const { source } = await gzipSource((address, bytes) =>
        address.endsWith('/assets/data.bin') ? change(bytes) : bytes,
      );
      await expect(add(source, ['codex', 'claude'])).rejects.toMatchObject({
        code,
      });
      expect(await metadata()).toEqual(before);
      for (const agent of ['codex', 'claude'] as const)
        await expect(fs.lstat(installed(agent))).rejects.toMatchObject({
          code: 'ENOENT',
        });
      await expect(
        fs.lstat(join(directory, '.anvil-operation')),
      ).rejects.toMatchObject({ code: 'ENOENT' });
    },
  );
});
