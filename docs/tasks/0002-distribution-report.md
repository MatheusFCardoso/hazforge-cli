# Task 0002 — Prebuilt distribution implementation report

## Result and architecture

Implemented locally on `fix/prebuilt-cli-distribution`, with package version `0.0.1` and `private: true` preserved. The owner's pre-existing modification to `docs/tasks/0002-fix-installation.md` was preserved without editing that file.

The application architecture is unchanged: commands orchestrate terminal input/output; UI owns branding, prompts and logging; metadata and schemas validate package information. No application/domain/infrastructure placeholders or skill-management features were added.

Distribution tooling lives in `scripts/`: shared native Node.js archive/checksum/version validation, explicit packaging, tag resolution, package verification and isolated installation checks. Existing application runtime dependencies remain external. No dependencies were added or upgraded. The small archive inspector intentionally accepts regular npm-generated tar entries only, fails closed for links/extended headers and bounds decompression to 16 MiB; future packaging assets may require revisiting that contract.

## Package lifecycle and release workflow

Removed `prepare`. Developers and CI explicitly build before packing. `npm run pack:release` invokes `npm pack`, checks the actual archive and writes the SHA-256 sidecar. It does not compile. Installation hooks cannot compile or download Hazforge application code. Metadata retains development dependency declarations, but their packages are excluded from production installation.

CI performs quality checks on all three operating systems, then builds and packages the distributable once. Six installation jobs consume the same uploaded bytes and checksum on Node.js 24/26 and Ubuntu/macOS/Windows, without checkout dependency installation or compilation. Installation uses a temporary global prefix and exercises the executable and shell shims, default non-interactive behavior, output streams, invalid arguments, diagnostics and uninstallation.

The manual release workflow runs from `main`, resolves an existing version tag to a commit and invokes reusable CI for that commit. Only its final draft-creation job has `contents: write`. It revalidates the package, checksum and current remote tag commit, rejects existing releases including drafts, and creates a draft containing both assets. Public publication requires a separate owner action. Runs of the same tag are serialized; there is no asset overwrite or destructive cleanup.

## Validation executed locally

Environment: macOS, Node.js `24.15.0`, npm `11.12.1`.

| Check                                                            | Result                                                                                             |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm ci --cache /private/tmp/hazforge-npm-cache`                 | Passed; 180 development/runtime packages installed without application compilation                 |
| `npm run format:check`                                           | Passed                                                                                             |
| `npm run lint`                                                   | Passed after correcting explicit URL imports                                                       |
| `npm run typecheck`                                              | Passed                                                                                             |
| `npm run build`                                                  | Passed through the test lifecycle; tsdown generated executable `dist/index.js`                     |
| `npm run test`                                                   | Passed: 92 tests across 8 files                                                                    |
| `npm run test:coverage`                                          | Passed: 92 tests; source-process coverage 100% statements, branches, functions and lines           |
| Compiled help and version                                        | Passed; version exactly `0.0.1`                                                                    |
| `npm pack --dry-run`                                             | Passed; four expected files                                                                        |
| `npm run pack:release` and `node scripts/verify-package.mjs ...` | Passed; actual archive and checksum inspected                                                      |
| Installation using `--artifact`                                  | Passed; global installation in temporary prefix, executable checks and uninstallation              |
| Installation without arguments                                   | Passed; packed the existing build, installed and uninstalled in a temporary prefix                 |
| Interactive PTY                                                  | ANSI Shadow banner, tagline, version and Help/About/Exit menu displayed; selecting Exit returned 0 |
| `git diff --check` and temporary-index validation                | Passed for tracked and untracked files; real Git index unchanged                                   |
| Workflow YAML syntax                                             | Both files parsed successfully with Ruby YAML; this is not a remote Actions run                    |

The 34 added distribution tests cover valid and invalid version tags, version mismatch, missing package files, unexpected development files, forbidden lifecycle hooks, missing shebang, mismatched metadata, unsafe archive paths, symlinks, corrupt/truncated archives and SHA-256/filename mismatch. Coverage reporting remains scoped to `src/`; it does not measure the new distribution scripts or compiled subprocesses.

Whitespace validation included all untracked files through a temporary Git index. The real index was verified unchanged. No owner-global installation was changed.

## Generated artifact

- Archive: `artifacts/hazforge-cli-0.0.1.tgz` — 9,420 bytes.
- Sidecar: `artifacts/hazforge-cli-0.0.1.tgz.sha256`.
- SHA-256: `5190ceb9437ead2ce5537a81219dab55857ff41c140e60864e3f19fe72018734`.
- Contents: `dist/index.js`, `package.json`, `README.md`, `README.pt-BR.md`.
- Artifacts are ignored by Git and are available locally for inspection.

## Findings, security and limitations

The prior `prepare` hook coupled Git installation to development-tool availability. Supplied logs show tsdown unavailable during npm Git preparation; the exact upstream cause remains unconfirmed. The release path removes that application compilation requirement. Direct Git installation is now explicitly unsupported because compiled output is not source-controlled.

The lockfile and installed package show esbuild 0.28.2 is development-only, used by tsx/build tooling. Its installer selects and validates a platform executable, with a download fallback. It is absent from the tested production installation. No blanket script approval, script-policy changes, warning suppression or OS security changes were introduced. Existing application logging behavior was preserved.

No evidence establishes a single cause for all reported `TAR_ENTRY_ERROR` and `EPERM` warnings. These and Git preparation messages belong to npm. Local installation completed without those warnings. An npm update notice was preserved. One sandbox-restricted installation attempt encountered registry DNS errors and was interrupted; both required installation paths subsequently passed with network access and disposable prefixes. An early packaging attempt also required moving npm's cache to an allowed temporary directory. The temporary-cache `npm ci` succeeded.

Windows/Linux execution, Node.js 26 execution and the complete remote release workflow remain pending GitHub Actions. No remote checks or release assets were claimed as published. Only workflow YAML syntax was validated locally; actionlint was not installed. The shared checksum covers the application archive, not runtime dependency downloads. Registry access is required, and this is not an offline or fully bundled distribution.

## Dependencies and versions

| Dependency            | Version   | Use         |
| --------------------- | --------- | ----------- |
| `@clack/prompts`      | `1.9.0`   | Runtime     |
| `chalk`               | `6.0.1`   | Runtime     |
| `commander`           | `15.1.0`  | Runtime     |
| `figlet`              | `1.13.0`  | Runtime     |
| `gradient-string`     | `3.0.0`   | Runtime     |
| `zod`                 | `4.6.7`   | Runtime     |
| `@eslint/js`          | `10.0.1`  | Development |
| `@types/node`         | `24.19.4` | Development |
| `@vitest/coverage-v8` | `5.1.2`   | Development |
| `eslint`              | `10.16.0` | Development |
| `prettier`            | `3.10.2`  | Development |
| `tsdown`              | `0.23.8`  | Development |
| `tsx`                 | `4.23.15` | Development |
| `typescript`          | `6.0.3`   | Development |
| `typescript-eslint`   | `8.75.0`  | Development |
| `vitest`              | `5.1.2`   | Development |

## Files changed

- `.github/workflows/ci.yml`
- `.gitignore`
- `.prettierignore`
- `AGENTS.md`
- `CHANGELOG.md`
- `CONTRIBUTING.md`
- `README.md`
- `README.pt-BR.md`
- `eslint.config.js`
- `package.json`
- `scripts/test-installation.mjs`
- `vitest.config.ts`

## Files created

- `.github/workflows/release.yml`
- `docs/releases.md`
- `docs/releases.pt-BR.md`
- `scripts/distribution.mjs`
- `scripts/pack.mjs`
- `scripts/resolve-release.mjs`
- `scripts/verify-package.mjs`
- `tests/unit/distribution.test.mjs`
- `docs/tasks/0002-distribution-report.md`

## Terminal preview

```text
[ANSI Shadow HAZFORGE banner]
Forge your development workflow.
v0.0.1

Choose an action
  Help
  About
  Exit

Success: Goodbye.
```

Automation receives plain usage output, without the decorative banner or menu.

## Pending owner actions and Git state

Review all local changes. Follow `docs/releases.md` (or `docs/releases.pt-BR.md`) for the first authorized release: merge the workflow to `main`, authorize creation/push of the matching tag, manually dispatch **Prepare release draft**, inspect all six installation results and assets, then separately publish the reviewed draft. Version remains `0.0.1`; NPM Registry distribution is only a future possibility.

The branch is `fix/prebuilt-cli-distribution`; modified and new source files remain local for review, including the owner's original task-document change. No commit, push, merge, tag, release, NPM publication or catalog modification was performed. Generated build/package files remain ignored.

Suggested Conventional Commit message, for an authorized future commit:

```text
fix(distribution): implement prebuilt CLI distribution workflow
```
