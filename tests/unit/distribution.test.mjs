import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checksum,
  readArchive,
  validatePackage,
  validateTag,
  verifyChecksum,
} from '../../scripts/distribution.mjs';

const metadata = {
  name: 'hazforge-cli',
  version: '0.0.1',
  private: true,
  type: 'module',
  bin: { hazforge: './dist/index.js' },
  dependencies: { example: '1.0.0' },
};
const validFiles = () =>
  new Map([
    ['package.json', Buffer.from(JSON.stringify(metadata))],
    ['dist/index.js', Buffer.from('#!/usr/bin/env node\n')],
    ['README.md', Buffer.from('English')],
    ['README.pt-BR.md', Buffer.from('Português')],
  ]);

// Minimal ustar fixture lets malformed archives be tested without subprocesses.
function archive(name = 'package/dist/index.js', type = '0') {
  const header = Buffer.alloc(512);
  header.write(name);
  header.write('00000000001\0', 124);
  header.write('        ', 148);
  header.write(type, 156);
  const sum = header.reduce((total, byte) => total + byte, 0);
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  return Buffer.concat([
    header,
    Buffer.from('x'),
    Buffer.alloc(511),
    Buffer.alloc(1024),
  ]);
}

const temporary = [];
afterEach(() => {
  for (const path of temporary.splice(0))
    rmSync(path, { recursive: true, force: true });
});

describe('release identity', () => {
  it.each(['0.0.1', '1.2.3-rc.1', '1.2.3+build.4'])(
    'accepts matching SemVer %s',
    (version) => {
      expect(() => validateTag(`v${version}`, version)).not.toThrow();
    },
  );
  it.each([
    '0.0.1',
    'v00.0.1',
    'v0.0',
    'v0.0.1-01',
    'v0.0.1;echo bad',
    'v0.0.1\n',
  ])('rejects invalid tag %s', (tag) => {
    expect(() => validateTag(tag, '0.0.1')).toThrow();
  });
  it('rejects a tag/version mismatch', () =>
    expect(() => validateTag('v0.0.2', '0.0.1')).toThrow(/match/));
});

describe('package inspection', () => {
  it('accepts compiled files and expected metadata', () =>
    expect(validatePackage(validFiles(), metadata)).toEqual(metadata));
  it.each(['dist/index.js', 'package.json', 'README.md', 'README.pt-BR.md'])(
    'rejects missing %s',
    (path) => {
      const files = validFiles();
      files.delete(path);
      expect(() => validatePackage(files, metadata)).toThrow(
        /Missing required/,
      );
    },
  );
  it.each([
    'src/index.ts',
    '.npmrc',
    'node_modules/tsdown/index.js',
    'tests/test.ts',
  ])('rejects development or local file %s', (path) => {
    const files = validFiles();
    files.set(path, Buffer.from('secret'));
    expect(() => validatePackage(files, metadata)).toThrow(
      /Unexpected package file/,
    );
  });
  it.each(['prepare', 'preinstall', 'install', 'postinstall', 'prepack'])(
    'rejects lifecycle hook %s',
    (hook) => {
      const files = validFiles();
      files.set(
        'package.json',
        Buffer.from(
          JSON.stringify({ ...metadata, scripts: { [hook]: 'tsdown' } }),
        ),
      );
      expect(() => validatePackage(files, metadata)).toThrow(
        /must not contain/,
      );
    },
  );
  it('rejects a missing shebang', () => {
    const files = validFiles();
    files.set('dist/index.js', Buffer.from('console.log("hi")'));
    expect(() => validatePackage(files, metadata)).toThrow();
  });
  it('rejects mismatched package metadata', () =>
    expect(() =>
      validatePackage(validFiles(), { ...metadata, version: '0.0.2' }),
    ).toThrow());
  it('reads a regular npm tar entry without extraction', () =>
    assert.equal(
      readArchive(gzipSync(archive())).get('dist/index.js').toString(),
      'x',
    ));
  it.each(['package/../secret', 'elsewhere/file', 'package/dist/../../secret'])(
    'rejects unsafe tar path %s',
    (path) =>
      expect(() => readArchive(gzipSync(archive(path)))).toThrow(/Unsafe/),
  );
  it('rejects symlinks', () =>
    expect(() => readArchive(gzipSync(archive('package/link', '2')))).toThrow(
      /regular files/,
    ));
  it('rejects a corrupt header', () => {
    const tar = archive();
    tar[0] = 1;
    expect(() => readArchive(gzipSync(tar))).toThrow(/checksum/);
  });
  it('rejects a truncated archive', () =>
    expect(() => readArchive(gzipSync(archive().subarray(0, 512)))).toThrow(
      /Truncated/,
    ));
});

describe('SHA-256', () => {
  it('checks bytes and the exact archive filename', () => {
    const path = mkdtempSync(join(tmpdir(), 'hazforge-checksum-'));
    temporary.push(path);
    const artifact = join(path, 'hazforge-cli-0.0.1.tgz');
    writeFileSync(artifact, 'original');
    writeFileSync(
      `${artifact}.sha256`,
      `${checksum(Buffer.from('original'))}  hazforge-cli-0.0.1.tgz\n`,
    );
    expect(() => verifyChecksum(artifact)).not.toThrow();
    writeFileSync(artifact, 'tampered');
    expect(() => verifyChecksum(artifact)).toThrow(/checksum/);
    writeFileSync(
      `${artifact}.sha256`,
      `${checksum(Buffer.from('tampered'))}  other.tgz\n`,
    );
    expect(() => verifyChecksum(artifact)).toThrow(/filename/);
  });
});
