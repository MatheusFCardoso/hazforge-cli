import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { gunzipSync } from 'node:zlib';

const numeric = '(0|[1-9]\\d*)';
const identifier = '(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)';
const semver = new RegExp(
  `^${numeric}\\.${numeric}\\.${numeric}(?:-${identifier}(?:\\.${identifier})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$`,
);

export function validateTag(tag, version) {
  assert.equal(typeof tag, 'string', 'A release tag is required.');
  assert(
    semver.test(tag.slice(1)) && tag.startsWith('v') && !/\s/.test(tag),
    'Expected a v-prefixed Semantic Version.',
  );
  assert.equal(
    tag,
    `v${version}`,
    'Release tag must match package.json version.',
  );
}

export function checksum(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function verifyChecksum(artifact) {
  const expected = readFileSync(`${artifact}.sha256`, 'utf8');
  assert.equal(
    expected,
    `${checksum(readFileSync(artifact))}  ${basename(artifact)}\n`,
    'SHA-256 checksum or artifact filename mismatch.',
  );
}

// Inspect the small npm-generated ustar archive in memory, without extracting
// files or depending on a platform-specific tar executable. Fail closed for
// links, extended headers or unexpected paths: this is not a general tar reader.
export function readArchive(bytes) {
  const tar = gunzipSync(bytes, { maxOutputLength: 16 * 1024 * 1024 });
  const files = new Map();
  const text = (block, start, end) =>
    block.subarray(start, end).toString('utf8').replace(/\0.*$/s, '');
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      assert(
        tar.subarray(offset).every((byte) => byte === 0),
        'Unexpected data after tar terminator.',
      );
      assert(tar.length - offset >= 1024, 'Missing tar terminator.');
      return files;
    }
    const stored = text(header, 148, 156).trim();
    assert(/^[0-7]+$/.test(stored), 'Invalid tar checksum field.');
    const sum = header.reduce(
      (total, byte, index) => total + (index >= 148 && index < 156 ? 32 : byte),
      0,
    );
    assert.equal(
      sum,
      Number.parseInt(stored, 8),
      'Invalid tar header checksum.',
    );
    const prefix = text(header, 345, 500);
    const name = `${prefix ? `${prefix}/` : ''}${text(header, 0, 100)}`;
    assert(
      name.startsWith('package/') &&
        !name.includes('\\') &&
        !name
          .split('/')
          .some((part) => part === '..' || part === '.' || part === ''),
      'Unsafe package path.',
    );
    assert(
      header[156] === 0 || header[156] === 48,
      'Only regular files are allowed.',
    );
    const sizeText = text(header, 124, 136).trim();
    assert(/^[0-7]+$/.test(sizeText), 'Invalid tar file size.');
    const size = Number.parseInt(sizeText, 8);
    const start = offset + 512;
    assert(start + size <= tar.length, 'Truncated tar entry.');
    const path = name.slice('package/'.length);
    assert(!files.has(path), 'Duplicate package entry.');
    files.set(path, tar.subarray(start, start + size));
    offset = start + Math.ceil(size / 512) * 512;
  }
  throw new Error('Missing tar terminator.');
}

export function validatePackage(files, expected) {
  for (const path of [
    'package.json',
    'dist/index.js',
    'README.md',
    'README.pt-BR.md',
  ]) {
    assert(files.has(path), `Missing required package file: ${path}`);
  }
  for (const path of files.keys()) {
    assert(
      path.startsWith('dist/') ||
        /^(package.json|readme[^/]*|licen[cs]e[^/]*)$/i.test(path),
      `Unexpected package file: ${path}`,
    );
  }
  const metadata = JSON.parse(files.get('package.json').toString('utf8'));
  assert.equal(metadata.name, expected.name);
  assert.equal(metadata.version, expected.version);
  assert.equal(metadata.private, true);
  assert.equal(metadata.type, 'module');
  assert.equal(metadata.bin?.hazforge, './dist/index.js');
  assert.deepEqual(metadata.dependencies, expected.dependencies);
  for (const hook of [
    'prepare',
    'prepack',
    'postpack',
    'preinstall',
    'install',
    'postinstall',
    'prepublish',
    'dependencies',
  ]) {
    assert.equal(
      metadata.scripts?.[hook],
      undefined,
      `Package must not contain ${hook}.`,
    );
  }
  assert.match(
    files.get('dist/index.js').toString('utf8'),
    /^#!\/usr\/bin\/env node\r?\n/,
  );
  return metadata;
}
