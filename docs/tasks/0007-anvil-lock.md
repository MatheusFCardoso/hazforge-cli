# Task 0007 — Anvil Lock

## 1. Identification

- Project: Hazforge CLI
- Branch: `feat/anvil-lock`
- Base: latest approved branch containing Tasks 0006 and 0006.01; confirm before branching
- Target version: `0.0.6`
- Status: Implemented and approved by owner; CLI version 0.0.6 authorized; not committed; no official release published

## 2. Objective

Introduce `anvil.lock` to provide reproducible skill installations, immutable source references, content integrity verification and consistent dependency state. Preserve exact SemVer declarations in `anvil.json` and Codex project-local installation under `.agents/skills/`.

## 3. Preparation

Read `AGENTS.md` and previous tasks. Inspect Git, the manifest schema, registry client, download pipeline, skill manager, rollback mechanisms, terminal presentation and tests. Preserve local changes. Present an implementation plan and await explicit approval before implementation. Confirm the base branch rather than assuming that previous tasks have been merged into `main`.

## 4. Lockfile contract

Create a strict, versioned JSON schema for `anvil.lock`:

```json
{
  "lockfileVersion": 1,
  "skills": {
    "docker-best-practices": {
      "version": "0.1.0",
      "commit": "<full-commit-sha>",
      "path": "skills/docker-best-practices",
      "integrity": "sha256-<base64-digest>"
    }
  }
}
```

The values above are illustrative placeholders, not valid resolved entries.

- `anvil.json` declares the desired exact versions; `anvil.lock` records their resolved immutable sources and integrity.
- Validate skill identifiers, exact SemVer, full commit identifiers supported by the existing registry, safe relative paths and SHA-256 digest encoding.
- Reject unknown fields, duplicate JSON keys, unsupported lockfile versions and malformed entries.
- Require exact agreement between manifest and lockfile skill IDs and versions for a synchronized state.
- Use the existing trusted repository origin; never accept arbitrary download URLs from the lockfile.
- Serialize deterministically: sorted skill IDs, fixed field order, UTF-8, two-space indentation, LF and final newline.
- Do not include timestamps, machine-specific paths, credentials or installation status.
- Both files should be committed to the project repository.

## 5. Content integrity

Use Node.js `crypto` with SHA-256. Define and document a canonical directory hashing algorithm for lockfile version 1:

1. Enumerate all regular files belonging to the skill, including `SKILL.md`, resources and nested files.
2. Normalize relative path separators to `/`; preserve case and file bytes. Reject unsafe paths, symlinks, special files and ambiguous or non-portable path collisions.
3. Sort paths by UTF-8 byte order, independent of locale and filesystem enumeration order.
4. Feed the domain separator `hazforge-skill-integrity-v1\0` into SHA-256. For each file, feed its UTF-8 path length as an unsigned 64-bit big-endian integer, its path bytes, its content length as an unsigned 64-bit big-endian integer, and its raw content bytes.
5. Encode the digest as standard padded Base64 prefixed by `sha256-`.

Do not hash timestamps, ownership, permissions or empty directories. Do not normalize file contents or line endings. Preserve the existing download and extraction safety limits. Verify staged content before installation and verify existing managed content before treating it as unchanged. Document that integrity detects changes relative to a trusted lockfile; it is not a digital signature or proof of publisher authenticity.

## 6. Command behavior

| Command | Lockfile behavior |
|---|---|
| `init` | Create an empty lockfile together with the manifest. Never overwrite an existing file. |
| `add` | Resolve the requested exact version, download and validate content, record its immutable source and digest. |
| `remove` | Remove the corresponding lock entry after successful removal, preserving local modification safeguards. |
| `update` | Resolve the new version and replace its lock entry only after successful validation and installation. |
| `install` | Restore synchronized entries directly from pinned sources; generate missing entries for legacy projects using the registry. |
| `list` | Remain read-only and offline. |
| `search`, `info` | Preserve existing registry behavior; never modify the lockfile. |

Interactive menu actions must reuse the same application logic as direct commands.

### 6.1. Standard installation

For a valid synchronized lockfile, download directly from the recorded commit and path without consulting the registry to resolve versions. Network access to the source is still required for missing skills. Already installed matching content should not require a download.

For an absent lockfile, resolve exact manifest versions using the registry and generate a complete lockfile only after successful validation and installation. Never establish a trusted digest from unverified local files alone.

For a valid but stale lockfile, preserve matching entries, resolve missing or version-changed declarations and remove obsolete lock entries only as part of a successful reconciliation. Never silently replace a matching entry because its integrity check failed.

Reject malformed or unsupported lockfiles with actionable errors. Do not silently overwrite them. Preserve existing safeguards for unmanaged or locally modified skill directories.

### 6.2. Frozen installation

Add:

```bash
hazforge install --frozen-lockfile
```

- Require an existing, valid and synchronized lockfile.
- Fail before filesystem mutations when the manifest and lockfile disagree.
- Never resolve versions through the registry or regenerate the lockfile.
- Verify downloaded and existing managed content against the recorded digest.
- Fail on integrity mismatches, unavailable pinned sources or unsafe content.
- Never modify `anvil.json` or `anvil.lock`, including their bytes and timestamps.
- Permit restoration of missing skill directories from verified pinned content.
- Preserve unmanaged and locally modified files.
- Document the option in command help and both READMEs.

## 7. Persistence and rollback

Extend the existing transaction and concurrency mechanisms to cover the manifest, lockfile and installed skill directories.

- Stage and validate downloads before modifying final destinations.
- Stage metadata writes using temporary files on the same filesystem where practical.
- Protect concurrent mutations using the existing project-level locking strategy.
- Never report success before all required changes are persisted.
- On recoverable failures, restore previous metadata bytes and affected skill directories; clean temporary resources.
- For collective operations, preserve existing partial-success semantics while ensuring each committed result has consistent metadata. Legacy migration must not publish an incomplete lockfile as synchronized.
- Define recovery behavior for interrupted multi-file writes. Do not claim that separate filesystem renames provide a single atomic transaction.
- Report rollback failures explicitly; never claim the project is unchanged unless verified.
- Preserve cancellation and existing exit-code conventions.

## 8. Security and compatibility

Reuse existing path validation, extraction limits, trusted registry configuration and local modification checks. Do not execute downloaded scripts. Do not introduce global installation, additional agents, arbitrary repositories, version ranges or new dependencies without justification.

Maintain Windows, Linux and macOS compatibility. Preserve `NO_COLOR`, ASCII fallback, `--debug`, and non-interactive behavior. Existing output must remain byte-for-byte compatible where the new lockfile functionality does not require a new message or error. Explicitly document and test any necessary output differences.

## 9. Terminal presentation

Reuse the visual architecture from Tasks 0006 and 0006.01. Show lockfile validation and integrity verification only when those operations actually occur. Preserve existing loading indicator lifecycle, semantic logger colors and compact summaries. Avoid artificial delays, duplicate messages and misleading success states.

Suggested thematic completion message: `The knowledge of the forge is sealed.` Use an existing approved rune or a neutral lock symbol with ASCII fallback. Do not introduce a new rune without approval.

## 10. Testing

Cover at minimum:

- Strict schema validation, duplicate keys, unsupported versions and unsafe paths.
- Deterministic serialization and canonical hashing with fixed test vectors.
- File enumeration order independence, nested files, binary files, changed paths and changed bytes.
- Cross-platform path handling, collisions, symlinks and special files.
- Empty project initialization and existing-file conflicts.
- Add, remove, update and install synchronization.
- Legacy project migration and stale lockfile reconciliation.
- Frozen installation with missing, malformed, stale and valid lockfiles.
- Pinned restoration without registry resolution.
- Integrity mismatches in downloaded and locally installed content.
- Preservation of unmanaged and modified directories.
- Metadata write failures, rollback, interruption and concurrent operations.
- Collective operations, partial failures and cancellation.
- Interactive menu parity, non-TTY output, ASCII fallback and semantic logging.

Use controlled fixtures and mocked network responses. Do not depend on live registry availability for automated tests. Preserve existing coverage thresholds.

## 11. Documentation

Update `README.md`, `README.pt-BR.md` and `CHANGELOG.md` (Unreleased). Explain the roles of both files, deterministic integrity, migration, frozen installation, failure recovery, Git versioning and the trust limitations of checksums. Include CI usage examples and keep both languages equivalent.

## 12. Acceptance criteria

- [ ] New projects initialize both metadata files safely.
- [ ] Lockfile schema and serialization are deterministic and validated.
- [ ] SHA-256 integrity is portable and verified before installation.
- [ ] Skill management operations maintain consistent metadata.
- [ ] Synchronized installations use immutable pinned sources.
- [ ] Existing projects can migrate without losing local content.
- [ ] Frozen installation never modifies either metadata file.
- [ ] Integrity failures cannot silently regenerate trusted digests.
- [ ] Rollback and concurrent mutation safeguards are tested.
- [ ] Existing interactive and non-interactive contracts are preserved except for documented lockfile-specific changes.
- [ ] Tests, lint, formatting, typecheck, coverage, build, packaging, checksum and temporary-prefix installation pass.
- [ ] Cross-platform validation is performed where available; unavailable environments are explicitly reported.
- [ ] Bilingual documentation and changelog are updated.

## 13. Delivery

Provide a technical report in Brazilian Portuguese covering architecture, schema, hashing algorithm, command behavior, migration, transaction and recovery strategy, security limitations, changed files, test and coverage results, packaging, cross-platform validation, output differences and final Git status.

Keep changes local. Do not commit, push, merge, rebase, tag, publish, create releases or change the project version without explicit authorization. Do not modify `hazforge-skills`.

**The knowledge of the forge is sealed.**
