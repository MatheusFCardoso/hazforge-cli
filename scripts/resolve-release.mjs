import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import process from 'node:process';
import { validateTag } from './distribution.mjs';

const tag = process.env.RELEASE_TAG;
validateTag(tag, tag?.slice(1));
const git = (args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const commit = git(['rev-parse', '--verify', `refs/tags/${tag}^{commit}`]);
assert.match(commit, /^[0-9a-f]{40}$/);
const metadata = JSON.parse(git(['show', `${commit}:package.json`]));
validateTag(tag, metadata.version);
assert.equal(metadata.name, 'hazforge-cli');
assert(process.env.GITHUB_OUTPUT, 'This resolver runs inside GitHub Actions.');
appendFileSync(process.env.GITHUB_OUTPUT, `commit=${commit}\n`);
process.stdout.write(`Validated ${tag} at ${commit}.\n`);
