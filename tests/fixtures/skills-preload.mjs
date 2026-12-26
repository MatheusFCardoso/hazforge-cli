// Test-only transport and fault injection. This file is never packaged.
import { readFileSync, promises as fs } from 'node:fs';
import { basename } from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';
import { Buffer } from 'node:buffer';
const { Response, queueMicrotask } = globalThis;
const fixture = JSON.parse(
  readFileSync(new URL('./skills.json', import.meta.url), 'utf8'),
);
const mode = process.env.HAZFORGE_SKILL_FIXTURE;
const open = fs.open.bind(fs);
fs.open = async (...args) => {
  const handle = await open(...args);
  if (mode === 'cancel-init' && basename(String(args[0])).startsWith('.anvil-'))
    queueMicrotask(() => process.emit('SIGINT'));
  return handle;
};
const rename = fs.rename.bind(fs);
let injected = false;
fs.rename = async (from, to) => {
  if (
    !injected &&
    basename(String(to)) === 'anvil.json' &&
    mode === 'manifest-write'
  ) {
    injected = true;
    throw Object.assign(new Error('Fixture manifest write denied'), {
      code: 'EACCES',
    });
  }
  await rename(from, to);
  if (
    !injected &&
    basename(String(to)) === 'anvil.json' &&
    mode === 'cancel-commit'
  ) {
    injected = true;
    queueMicrotask(() => process.emit('SIGINT'));
  }
};

globalThis.fetch = async (url, options) => {
  const address = String(url);
  if (mode === 'network') throw new TypeError('Fixture DNS failure');
  if (mode === 'cancel-registry') {
    process.emit('SIGINT');
    options.signal.throwIfAborted();
  }
  if (address.endsWith('/main/registry.json')) {
    if (mode === 'registry-offline')
      throw new TypeError('Fixture registry unavailable');
    return Response.json(fixture.registry);
  }
  const commit = /\/git\/trees\/([a-f0-9]{40})\?recursive=1$/.exec(
    address,
  )?.[1];
  if (commit) {
    if (mode === 'cancel-second' && commit === 'c'.repeat(40)) {
      process.emit('SIGINT');
      options.signal.throwIfAborted();
    }
    if (mode === 'truncated')
      return Response.json({ truncated: true, tree: [] });
    if (mode === 'tree-http') return new Response('', { status: 429 });
    if (!fixture.trees[commit]) throw new Error('Unexpected fixture commit');
    return Response.json(fixture.trees[commit]);
  }
  const key = address.split('/hazforge-skills/')[1];
  if (!key || !(key in fixture.files))
    throw new Error(`Unexpected fixture request: ${address}`);
  if (mode === 'download-http') return new Response('', { status: 500 });
  if (mode === 'corrupt') return new Response('corrupted bytes');
  if (mode === 'cancel-download') {
    process.emit('SIGINT');
    options.signal.throwIfAborted();
  }
  if (mode === 'timeout') {
    return new Promise((_resolve, reject) =>
      options.signal.addEventListener(
        'abort',
        () => reject(options.signal.reason),
        { once: true },
      ),
    );
  }
  return new Response(Buffer.from(fixture.files[key], 'base64'));
};
