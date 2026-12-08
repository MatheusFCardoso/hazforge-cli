import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { checksum, readArchive, validatePackage } from './distribution.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = resolve(process.argv[2] ?? join(root, 'artifacts'));
assert(process.env.npm_execpath, 'Run through npm run pack:release.');
const metadata = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
mkdirSync(destination, { recursive: true });
const result = spawnSync(
  process.execPath,
  [process.env.npm_execpath, 'pack', '--pack-destination', destination],
  { cwd: root, stdio: 'inherit', shell: false },
);
assert.ifError(result.error);
assert.equal(result.status, 0, 'npm pack failed.');
const filename = `${metadata.name}-${metadata.version}.tgz`;
const artifact = join(destination, filename);
const bytes = readFileSync(artifact);
const files = readArchive(bytes);
validatePackage(files, metadata);
const digest = checksum(bytes);
writeFileSync(`${artifact}.sha256`, `${digest}  ${filename}\n`);
process.stdout.write(
  `Validated ${filename}: ${bytes.length} bytes\nFiles: ${[...files.keys()].join(', ')}\nSHA-256: ${digest}\n`,
);
