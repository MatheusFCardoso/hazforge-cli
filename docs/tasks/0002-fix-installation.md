# Task 0002 — Fix CLI Installation and Logging Issues

## Overview

- **Project:** Hazforge CLI
- **Version:** 0.0.1
- **Type:** Bug Fix
- **Priority:** High
- **Branch:** `fix/installation-and-logging`

## 1. Background

The global installation of Hazforge CLI directly from GitHub fails on Windows when executing:

```bash
npm install -g github:MatheusFCardoso/hazforge-cli
```

The installation process produces excessive warnings and fails during the npm `prepare` lifecycle script.

The CLI has been successfully executed on Windows following an alternative installation workflow.

However, the root cause of the original installation failure has not yet been confirmed.

## 2. Reported Issues

### 2.1. Dependency Extraction Errors

```text
npm warn tar TAR_ENTRY_ERROR ENOENT
no such file or directory, lstat
```

Affected dependencies include:

- `zod`
- `figlet`

### 2.2. Directory Cleanup Errors

```text
npm warn cleanup Failed to remove some directories
Error: EPERM: operation not permitted, rmdir
errno: -4048
code: 'EPERM'
```

Affected dependencies include:

- `zod`
- `gradient-string`

### 2.3. Git Dependency Preparation Failure

```text
npm error code 1
npm error git dep preparation failed
```

### 2.4. Build Failure

```text
npm error > hazforge-cli@0.0.1 prepare
npm error > npm run build
npm error > hazforge-cli@0.0.1 build
npm error > tsdown
npm error 'tsdown' is not recognized as an internal
or external command, operable program or batch file.
```

The issue persists when explicitly including development dependencies:

```bash
npm install -g github:MatheusFCardoso/hazforge-cli --include=dev --foreground-scripts
```

## 3. Objectives

- Identify and resolve the root cause of the installation failure.
- Ensure reliable cross-platform installation.
- Eliminate unnecessary and repetitive installation warnings caused by the project.
- Improve CLI logging consistency and error handling.
- Establish reliable package distribution and installation validation.

## 4. Technical Requirements

### 4.1. Installation and Packaging

- Review `package.json` and `package-lock.json`.
- Investigate npm lifecycle scripts, particularly `prepare`.
- Investigate known npm issues related to global installations from Git repositories.
- Verify development dependency availability during the build process.
- Keep `tsdown` as a development dependency unless a technical justification requires otherwise.
- Ensure all required compiled files are included in the distributed package.
- Validate package contents using `npm pack --dry-run`.
- Ensure installation from a compiled package does not require development tools on the end user's machine.
- Avoid introducing unnecessary runtime dependencies.

### 4.2. Logging and Error Handling

- Investigate the root cause of repetitive npm warnings.
- Distinguish application-generated logs from npm-generated logs.
- Resolve underlying issues rather than suppressing their output.
- Standardize application messages according to their severity:
  - Information
  - Success
  - Warning
  - Error
  - Debug
- Direct normal application output to `stdout`.
- Direct warnings and errors to `stderr` where appropriate.
- Provide clear, concise and actionable error messages.
- Avoid exposing unnecessary stack traces to end users.
- Support detailed diagnostic output through a debug mode when appropriate.
- Preserve the existing terminal identity and visual consistency.
- Do not introduce logging libraries without technical justification.

### 4.3. Cross-Platform Compatibility

Ensure compatibility with:

- Windows
- Linux
- macOS

Validate execution in:

- PowerShell
- Windows Command Prompt
- Unix-compatible shells

Avoid platform-specific assumptions regarding filesystem paths, executable resolution, shell commands and environment variables.

### 4.4. Continuous Integration

Extend the existing GitHub Actions workflow with cross-platform smoke tests.

The validation matrix must cover:

- `windows-latest`
- `ubuntu-latest`
- `macos-latest`

Validate the following operations:

- Dependency installation.
- Type checking.
- Linting.
- Automated tests.
- Production build using `tsdown`.
- Package generation using `npm pack`.
- Global installation from the generated package.
- Global installation directly from a Git repository, where supported.
- Execution of `hazforge --version`.
- Execution of `hazforge --help`.
- Successful and unsuccessful exit codes.
- Logging and error-handling behavior.

Ensure that installation tests validate the distributed package rather than relying exclusively on the source directory.

## 5. Constraints

- Follow all instructions defined in `AGENTS.md`.
- Preserve the existing modular architecture.
- Preserve the current terminal branding, banner, color palette and interactive menu.
- Maintain strict TypeScript configuration.
- Maintain ESM compatibility.
- Maintain Node.js 24 compatibility.
- Do not replace `tsdown`.
- Do not introduce unrelated features.
- Do not suppress errors or warnings to conceal underlying issues.
- Do not use `--force`, `--silent` or `--ignore-scripts` as permanent solutions.
- Do not require globally installed build tools.
- Do not disable operating system security mechanisms.
- Do not increment the project version.
- Do not publish the package to the npm registry without authorization.
- Do not commit or push changes without authorization.

## 6. Acceptance Criteria

- [x] Root cause investigated and documented.
- [ ] Installation failures caused by the project resolved.
- [x] Compiled package successfully generated.
- [x] Package contents validated.
- [x] Global installation from the compiled package succeeds.
- [x] Git-based installation succeeds or confirmed external limitations are documented.
- [ ] Windows compatibility validated.
- [ ] Linux compatibility validated.
- [x] macOS compatibility validated.
- [ ] Repetitive warnings caused by the project eliminated.
- [x] Application logging follows consistent conventions.
- [x] Error messages are clear and actionable.
- [ ] Existing functionality remains unchanged.
- [x] Existing automated tests pass.
- [x] Cross-platform installation smoke tests implemented.
- [x] Documentation updated.
- [x] Project version remains `0.0.1`.

## 7. Expected Deliverables

Upon completion, provide a technical report containing:

- Root cause analysis.
- Implemented solution.
- List of modified files.
- Technical decisions and their rationale.
- Test results for each operating system.
- Package validation results.
- Known limitations and external dependencies.
- Remaining risks, if applicable.
- Suggested Conventional Commit message.

Do not report tests as successful unless they have actually been executed.

## 8. Suggested Commit Message

```text
fix(cli): resolve installation and logging issues
```

## 9. Definition of Done

Hazforge CLI can be reliably built, packaged, installed and executed across supported operating systems, with predictable logging behavior and without requiring unnecessary development tools on the end user's machine.

Any unresolved npm-specific limitations must be explicitly documented rather than hidden or treated as successfully resolved.

## 10. Implementation report

### Diagnosis and distribution decision

Reproduced on macOS with Node.js 24.15.0 and npm 11.12.1 using global installation from a local Git URL pinned to repository HEAD `3dc340e`. Both repeated Figlet/Zod extraction warnings (`TAR_ENTRY_ERROR ENOENT`) and `git dep preparation failed` / `tsdown: command not found` occurred with a fresh cache, empty user/global npm configuration, and an isolated prefix. This reproduces the failure signature from the attached Windows log without involving the Hazforge executable.

The package correctly declares tsdown 0.23.8 as a development dependency; the lockfile includes its executable. The failure matches [npm/cli#8440](https://github.com/npm/cli/issues/8440): global configuration leaks into the nested Git preparation install, preventing the expected local build dependency layout. Upstream addresses that configuration inheritance by adding `--global=false` in [npm/pacote#494](https://github.com/npm/pacote/pull/494). The npm 11 implementation inspected locally does not contain that override. Updating application logging cannot repair npm's preparation process, which runs before the CLI.

The extraction warnings were reproduced in that failing npm flow. Windows cleanup `EPERM` was present in the supplied log but was not reproduced locally; its exact filesystem cause remains unconfirmed. No security mechanisms were changed and no warnings were suppressed.

The chosen supported alternative is clone → `npm ci` → `npm pack` → install the compiled `.tgz`. A real global install into a disposable prefix succeeded with production dependencies, without tsdown in the installed dependency tree, and without extraction or cleanup warnings. Direct Git installation remains subject to the documented npm limitation; it has not been repaired by this application change. No arbitrary dependency upgrades or lifecycle workarounds were introduced.

### Implementation and architecture

- Added `src/ui/logger.ts` for information/success on stdout and warning/error/debug on stderr, using the existing theme and per-stream color detection.
- Added `--debug`, preserved the exact version output, and kept help/version free of diagnostic noise. Unexpected failures retain their original cause and expose stacks only with debug enabled. Diagnostics do not dump environment variables or arbitrary thrown objects.
- Routed Commander errors through the same severity formatter without duplicating messages. Cancellation remains exit 130; Exit remains exit 0. Banner, palette, menu choices and navigation are preserved.
- Added `scripts/test-installation.mjs` and `npm run test:installation`. The archive check tests current working-tree changes; `--git` tests the committed checkout revision. Both use fresh caches and disposable prefixes, including paths with spaces. Archive validation accepts only runtime build files, metadata and READMEs/license files.
- Extended the existing OS matrix with archive and Git smoke checks. Windows runners exercise both CMD and PowerShell shims. Only npm 11's specific missing-tsdown Git preparation failure is reported as a known limitation, including full npm output and a CI warning. Other failures remain blocking.
- Preserved the existing commands/UI/metadata/schema architecture. No application/domain business rules, external services or runtime dependencies were added. `prepare`, externalized runtime dependencies, the `bin` path and the lockfile remain unchanged.

### Executed validation

| Check                                                                | Local result                                                                                                                                                      |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                             | Passed, including prepare/build; 180 packages installed                                                                                                           |
| `npm run format:check`                                               | Passed                                                                                                                                                            |
| `npm run lint`                                                       | Passed                                                                                                                                                            |
| `npm run typecheck`                                                  | Passed                                                                                                                                                            |
| `npm run build`                                                      | Passed                                                                                                                                                            |
| `npm run test`                                                       | 58 tests passed in 7 files                                                                                                                                        |
| `npm run test:coverage`                                              | 58 passed; 100% statements, branches, functions and lines in source-process coverage                                                                              |
| Compiled `--help` / `--version`                                      | Passed; version exactly `0.0.1`                                                                                                                                   |
| `git diff --check` and temporary-index validation of untracked files | Passed; real index left empty                                                                                                                                     |
| `npm pack --dry-run`                                                 | Passed; four files: both READMEs, `dist/index.js`, `package.json`                                                                                                 |
| `npm run test:installation`                                          | Passed: real tarball installation, executable shim, metadata, help, version, non-interactive execution, exit codes, stderr routing and opt-in nested-cause stacks |
| Git installation                                                     | Reproduced npm 11 external limitation; not a successful installation                                                                                              |
| Interactive PTY                                                      | ANSI Shadow banner and Help/About/Exit menu displayed; keyboard Exit returned 0 and `Success: Goodbye.`                                                           |

Ordinary test execution is offline. Installation checks need registry access. Initial sandbox-restricted network attempts were interrupted and rerun with network access. Development of the smoke harness exposed and corrected harness issues: npm disallows loading the same config path as both user and global configuration, and prepare/build stdout precedes `npm pack --json` output. A repeated Git run also exposed checkout `.bin` paths inherited from `npm run`; the harness now removes those paths so local tools cannot rescue or interfere with installation. The isolated rerun again reproduced the missing-tsdown failure. ESLint also caught a missing explicit Node URL import. Final checks above were executed after those fixes.

| Operating system | Validation status                                                              |
| ---------------- | ------------------------------------------------------------------------------ |
| macOS            | Local checks and archive installation passed; npm 11 Git limitation reproduced |
| Windows          | CI configured, including CMD and PowerShell; not executed in this session      |
| Linux            | CI configured; not executed in this session                                    |

Source-process coverage excludes compiled subprocess execution. The local Git test covers the existing committed foundation; the CI checkout will cover the owner's eventual commit. No remote GitHub installation, remote Actions run, or npm 12 installation was claimed as validated.

### Files and dependencies

Modified: `.github/workflows/ci.yml`, `CHANGELOG.md`, `CONTRIBUTING.md`, both READMEs, `package.json`, `src/commands/cli.ts`, `src/index.ts`, `src/metadata.ts`, `tests/integration/cli.test.ts`, `tests/unit/cli.test.ts`, and `tests/unit/metadata.test.ts`.

Added: `src/ui/logger.ts`, `tests/unit/logger.test.ts`, and `scripts/test-installation.mjs`. This task file was already untracked when work started; its requirements were preserved and this report/checklist was added.

Dependency versions are unchanged:

| Dependency            | Version   | Kind        |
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

### Terminal preview

```text
Forge your development workflow.
v0.0.1

Choose an action
  Help
  About
  Exit

Success: Goodbye.
```

The actual interactive preview also displayed the existing ANSI Shadow banner. Non-interactive output remains plain help, including the new `--debug` option.

### Pending validation and Git state

Windows/Linux execution and remote GitHub installation remain pending. No project-specific dependency extraction defect was found, so no claim is made that upstream npm warnings have been universally eliminated. The archive installation path is validated locally.

Work is on `fix/installation-and-logging`, version remains `0.0.1`, and all changes remain uncommitted for owner review. No push, merge, tag, release, npm publication or modification of the skill catalog was performed. The real Git index and owner's global npm installation were not used for staging or installation.

Suggested commit: `fix(cli): resolve installation and logging issues`.

## 11. Windows CI follow-up

The owner supplied a Windows CI failure using Node.js 24.22.3 and npm 11.19.1. Packaging and global tarball installation completed (17 runtime packages); the first shim version probe then failed with `The network path was not found.` The CMD command string already included `/s /c` quoting, but the harness left Node's default Windows argv escaping enabled. The correction enables `windowsVerbatimArguments` only for this explicit CMD invocation, keeping the fixed smoke-test flags and existing outer quotes. PowerShell retains normal argv escaping.

The smoke test now executes the installed artifact directly with Node before exercising shell shims and labels each runner so a future failure identifies its boundary. The npm `allowScripts` warning in the supplied log is preserved; this change does not grant script permissions or disable security policies. The installation itself returned success, and the compiled tarball does not require rebuilding at the destination.

Windows confirmation requires rerunning CI; the supplied failed run is not evidence of Windows success. Earlier validation and Git-state notes above describe the initial implementation, before the owner's subsequent commit/push. Follow-up changes remain local and uncommitted.

Follow-up local validation passed: formatting, lint, typecheck, all 58 Vitest tests, `git diff --check`, and real isolated tarball installation on macOS (both the direct Node runner and Unix shim). CMD/PowerShell execution remains pending a new Windows CI run. Only the smoke script, this task report and `CHANGELOG.md` changed in this follow-up; no dependencies, version, security settings or CLI runtime behavior changed.
