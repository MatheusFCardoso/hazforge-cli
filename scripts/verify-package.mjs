import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import process from 'node:process';
import { URL } from 'node:url';
import {
  readArchive,
  validatePackage,
  validateTag,
  verifyChecksum,
} from './distribution.mjs';

const artifact = process.argv[2];
assert(artifact, 'Usage: node scripts/verify-package.mjs <artifact.tgz>');
const metadata = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
assert.equal(basename(artifact), `${metadata.name}-${metadata.version}.tgz`);
if (process.env.RELEASE_TAG)
  validateTag(process.env.RELEASE_TAG, metadata.version);
verifyChecksum(artifact);
validatePackage(readArchive(readFileSync(artifact)), metadata);
process.stdout.write(`Verified ${basename(artifact)} and SHA-256.\n`);
