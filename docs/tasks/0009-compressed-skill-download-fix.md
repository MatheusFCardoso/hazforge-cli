# Task 0009 — Compressed Skill Download Size Validation Fix

## 1. Identification

- Project: Hazforge CLI
- Type: Bugfix
- Target version: `0.0.8`
- Base branch: `feat/multi-agent-skill-installation`
- Proposed delivery branch: `fix/compressed-skill-download`
- Status: Pending independent implementation and validation

## 2. Background and reproduction

In an initialized project, execute:

```bash
hazforge add python-mcp-best-practices@0.1.0 --agent codex
```

Confirm installation. The reported failure is:

```text
Skill file response exceeds the allowed size. Contact the registry publisher.
```

The failure is independent of the selected agent and retrying does not resolve it. The message incorrectly attributes this particular failure to the registry publisher.

## 3. Reported root cause

- `skill-downloader.ts` uses the Git file size as the `maxBytes` limit.
- `http-text-client.ts` compares that limit with the HTTP `Content-Length` header.
- For gzip-encoded responses from `raw.githubusercontent.com`, the header describes the compressed representation rather than the decoded file.
- Small files may grow when compressed. The reported example is a 25-byte `requirements.txt` with a compressed `Content-Length` of 45 bytes.

Consequently, valid skill files can be rejected before their decoded content is read. Verify this diagnosis against the current implementation and HTTP client behavior.

## 4. Independent implementation and Git safety

A previous local correction, regression tests, and changelog entry were reported on `feat/multi-agent-skill-installation`, without a commit. The reported result was 820 passing tests; GitHub CI had not run. These changes may no longer exist and are not a prerequisite or authoritative implementation.

This task requires independently investigating the bug and implementing the correction from the current codebase. Reimplementation is explicitly permitted.

- Read `AGENTS.md` and relevant previous tasks.
- Inspect the current branch, working tree, staged and unstaged changes, and affected modules.
- Verify the root cause independently and reproduce it using controlled fixtures.
- Preserve all local changes. Do not reset, clean, stash, discard, or overwrite existing work without explicit authorization.
- If a previous correction exists, assess it independently and reuse or revise it where technically appropriate. If absent, implement the fix from scratch. Do not assume prior tests or code are correct.
- Distinguish bugfix changes from unrelated work.
- Propose creating `fix/compressed-skill-download` from `feat/multi-agent-skill-installation`. If branch creation or isolation is unsafe, stop and report the situation.
- Present a concise implementation and validation plan and await approval before modifying files or creating the delivery branch.

## 5. Required behavior

Implement the correction according to the following contract:

- Skip the early `Content-Length` size rejection when a `Content-Encoding` header is present, because the encoded length cannot safely be compared with the decoded file limit.
- Preserve the existing early size check for unencoded responses.
- Continue enforcing `maxBytes` against the actual decoded bytes read from the response body, regardless of headers.
- Count bytes, not JavaScript string characters. Reject oversized decoded content during reading rather than buffering an unlimited response.
- Preserve existing cancellation, timeout, stream cleanup, and error handling behavior.
- Preserve the existing Git file size and integrity verification, including lockfile integrity checks where applicable.
- Do not increase size limits, disable integrity checks, or bypass validation based on the selected agent.
- Valid compressed skill files must install normally in Codex, Claude Code, or both.

The correction must not introduce unrelated changes to logging, terminal presentation, registry contracts, manifest schemas, or lockfile schemas.

## 6. Regression tests

Create regression tests for the required cases. If relevant tests already exist, independently assess their correctness and reuse or improve them as appropriate. Preserve unrelated tests.

Required cases:

1. Encoded response with a declared compressed length greater than `maxBytes`, but decoded content within the limit: accepted.
2. Encoded response whose decoded content exceeds `maxBytes`: rejected, regardless of the declared length.
3. Unencoded response with a declared length greater than the limit: existing early rejection preserved.
4. Missing or misleading length header: actual decoded byte limit remains enforced.
5. Decoded content exactly at the limit: accepted; one byte over: rejected.
6. Existing integrity mismatch behavior remains unchanged.

Use deterministic fixtures. Include a real gzip HTTP response through the actual HTTP client where feasible, to verify transparent decompression rather than relying exclusively on mocked headers. Verify cleanup on rejection and retain existing tests. Exercise the affected skill installation workflow with controlled fixtures, including multi-agent destinations where practical.

## 7. Validation

Inspect `package.json` and run applicable lint, formatting, type checking, test, coverage, build, packaging, and installation checks. Do not lower existing quality thresholds.

Reproduce the original failure against a baseline only if this can be done safely without altering the current working tree. Verify the corrected installation with a temporary initialized project and controlled fixtures. A live registry smoke test is useful if network access is available; report it separately from deterministic tests.

Confirm that failed downloads do not leave partial installations or inconsistent manifest/lockfile state, using existing transactional behavior.

The previously reported 820 passing tests are historical evidence, not a substitute for fresh validation. GitHub CI remains pending until an actual run is available. Do not push changes merely to trigger CI without approval.

## 8. Documentation

Add or update an accurate `CHANGELOG.md` entry under `Unreleased` / `Fixed`. If an appropriate entry already exists, reuse or revise it; avoid duplicate entries.

Suggested wording:

> Fix skill downloads incorrectly rejected when compressed HTTP response sizes exceed the original file size, while preserving decoded size limits and integrity validation.

Do not create a release entry or change the package version without explicit approval.

## 9. Acceptance criteria

- [ ] Root cause is independently verified and the correction is implemented, regardless of whether a previous local fix exists.
- [ ] Encoded responses with compressed lengths above the file limit are accepted when decoded content is valid and within the limit.
- [ ] Oversized decoded content is rejected.
- [ ] Unencoded response size validation remains unchanged.
- [ ] Existing integrity validation and security limits remain intact.
- [ ] Regression tests cover both compressed response scenarios and relevant boundary cases.
- [ ] Existing skill installation behavior is preserved across supported agents.
- [ ] Applicable local validation checks are rerun and results reported.
- [ ] A single accurate entry exists under `Unreleased` / `Fixed`.
- [ ] GitHub CI status is accurately reported, including pending status if no run exists.
- [ ] CLI version remains unchanged until approval.

## 10. Delivery and restrictions

Provide a concise technical report in Brazilian Portuguese containing the implementation diff, confirmed root cause, technical decisions, any reused or revised local changes and their justification, regression test results, fresh test count and coverage, validation results, reproduction results, remaining limitations, CI status, and final Git state.

Keep all changes local for review. Do not commit, push, merge, rebase, create tags or releases, publish packages, change versions, or perform destructive Git operations without explicit authorization.

The target release is `0.0.8`; this is not authorization to bump the version.
