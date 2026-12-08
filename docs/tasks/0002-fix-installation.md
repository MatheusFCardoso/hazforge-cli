# Task 0002 — Prebuilt CLI Distribution

## 1. Overview

- **Project:** Hazforge CLI
- **Current version:** 0.0.1
- **Type:** Bug Fix / Distribution Improvement
- **Priority:** High
- **Suggested branch:** `fix/prebuilt-cli-distribution`

## 2. Background

The global installation of Hazforge CLI directly from GitHub fails on both Windows and macOS when executing:

```bash
npm install -g github:MatheusFCardoso/hazforge-cli
```

The failure occurs during the npm Git dependency preparation lifecycle, when the `prepare` script attempts to execute `npm run build` without access to the `tsdown` executable.

### Windows Environment

- Node.js: 26.14.0
- npm: 11.21.3
- Git: 2.56.1.windows.2

Reported error:

```text
npm error code 1
npm error git dep preparation failed
npm error > hazforge-cli@0.0.1 prepare
npm error > npm run build
npm error > hazforge-cli@0.0.1 build
npm error > tsdown
npm error 'tsdown' is not recognized as an internal or external command
```

### macOS Environment

- Node.js: 24.15.0

Reported error:

```text
npm error code 127
npm error git dep preparation failed
npm error > hazforge-cli@0.0.1 prepare
npm error > npm run build
npm error > hazforge-cli@0.0.1 build
npm error > tsdown
npm error sh: tsdown: command not found
```

### Local Build Validation

Local dependency installation and compilation were successfully validated on Windows using:

```bash
npm ci --include=dev
```

Build results:

- tsdown: 0.23.8
- Rolldown: 1.3.4
- Build target: Node.js 24
- Generated artifact: `dist/index.js`
- Bundle size: 6.09 KB
- Build duration: 27 ms
- Reported vulnerabilities: 0

These results demonstrate that the local build pipeline works correctly.

The installation failure is associated with the npm Git dependency preparation workflow. The exact upstream root cause has not been confirmed.

## 3. Architectural Decision

Adopt a prebuilt distribution strategy using GitHub Actions and GitHub Releases.

The CLI must be compiled, tested, packaged and validated before being distributed to end users.

The installation process must not require TypeScript compilation, tsdown, development dependencies or Git.

### Distribution Flow

```text
GitHub Repository
        |
        v
GitHub Actions
        |
        v
Quality Checks and Automated Tests
        |
        v
Production Build (tsdown)
        |
        v
Package Generation (npm pack)
        |
        v
Cross-Platform Installation Tests
        |
        v
GitHub Release
        |
        v
End-User Installation
```

## 4. Technical Requirements

### 4.1. Preserve the Existing Technology Stack

Maintain the following technologies:

- TypeScript
- tsdown
- ESM
- Node.js 24+
- ESLint
- Prettier
- Vitest
- npm
- GitHub Actions

Do not replace the bundler or migrate the application to JavaScript.

### 4.2. Package Lifecycle

Review and update `package.json` to ensure that:

- Build operations are explicitly controlled by development and CI workflows.
- The distributed package does not trigger compilation during installation.
- The `prepare` lifecycle script is removed or restructured where necessary.
- The `tsdown` package remains a development dependency.
- Runtime dependencies are correctly declared.
- The `bin` configuration points to the compiled CLI entry point.
- The compiled entry point preserves the required Node.js shebang.
- Development files and dependencies are excluded from the distribution artifact.
- The package remains compatible with global npm installation.

Do not introduce installation hooks that download or compile application code on the user's machine.

### 4.3. Production Build

The CI pipeline must explicitly execute the production build:

```bash
npm ci
npm run build
```

The expected entry point is:

```text
dist/index.js
```

Validate that all required runtime files are generated.

Keep the `dist/` directory excluded from source control.

### 4.4. Package Generation

Generate the distribution artifact using:

```bash
npm pack
```

Expected artifact:

```text
hazforge-cli-0.0.1.tgz
```

Validate package contents using:

```bash
npm pack --dry-run
```

The package must contain:

- Compiled application files.
- Package metadata.
- Runtime dependency declarations.
- README documentation.
- License information, where applicable.
- Any additional assets required at runtime.

The package must not contain unnecessary development files, test fixtures, credentials, local configuration files or development dependencies.

### 4.5. GitHub Actions Release Workflow

Implement a dedicated release workflow responsible for:

1. Checking out the source code.
2. Configuring the supported Node.js version.
3. Installing dependencies.
4. Running formatting checks.
5. Running lint checks.
6. Running TypeScript type checks.
7. Executing automated tests.
8. Building the production CLI.
9. Generating the npm distribution artifact.
10. Generating a SHA-256 checksum.
11. Validating the artifact across supported operating systems.
12. Publishing the validated artifact to GitHub Releases.

Build the distribution artifact once and reuse the exact same artifact across all installation validation jobs.

The release workflow must not publish artifacts when any mandatory validation fails.

Use least-privilege GitHub Actions permissions.

Release publication must require an explicitly authorized trigger.

Do not automatically publish a release on every commit.

### 4.6. Versioning

Use Semantic Versioning for distribution artifacts and GitHub Releases.

Example:

```text
Git tag: v0.0.1

Release assets:
  hazforge-cli-0.0.1.tgz
  hazforge-cli-0.0.1.tgz.sha256
```

Validate that the release tag matches the version declared in `package.json`.

Do not increment the current project version without authorization.

Do not silently overwrite existing release artifacts.

### 4.7. Cross-Platform Installation Validation

Implement an installation smoke-test matrix covering:

- `windows-latest`
- `ubuntu-latest`
- `macos-latest`

Validate the supported Node.js 24 runtime and, where practical, Node.js 26.

Each installation test must:

- Use the prebuilt `.tgz` artifact.
- Execute outside the source repository.
- Use an isolated installation environment.
- Avoid relying on globally installed development tools.
- Avoid relying on the source repository's `node_modules`.
- Validate global installation.
- Validate executable registration.
- Validate CLI startup.
- Validate application exit codes.
- Validate uninstallation.
- Confirm that no application compilation occurs during installation.

Required smoke-test commands:

```bash
npm install -g ./hazforge-cli-0.0.1.tgz

hazforge --version
hazforge --help

npm uninstall -g hazforge-cli
```

### 4.8. Logging and Error Handling

Preserve and improve existing logging conventions where necessary.

- Keep normal application output on `stdout`.
- Keep errors and appropriate warnings on `stderr`.
- Provide clear and actionable error messages.
- Preserve the existing terminal branding.
- Avoid unnecessary stack traces during normal execution.
- Do not suppress npm warnings to conceal underlying problems.
- Distinguish npm-generated warnings from Hazforge-generated messages.
- Document any remaining external npm limitations.

Investigate the previously reported warnings:

```text
TAR_ENTRY_ERROR ENOENT
EPERM: operation not permitted
git dep preparation failed
```

Also review the npm install-script warning involving `esbuild@0.28.2`.

Do not automatically approve dependency installation scripts without reviewing their purpose and security implications.

### 4.9. Documentation

Update the project documentation to explain:

- Development setup.
- Local build commands.
- Distribution architecture.
- Package generation.
- Release workflow.
- Supported operating systems.
- Supported Node.js versions.
- Installation instructions.
- Uninstallation instructions.
- Artifact checksum verification.
- Known limitations of Git-based installation.

The recommended end-user installation command must use the prebuilt GitHub Release artifact:

```bash
npm install -g https://github.com/MatheusFCardoso/hazforge-cli/releases/download/v0.0.1/hazforge-cli-0.0.1.tgz
```

The documented installation URL must not be presented as available until the corresponding release artifact has actually been published.

## 5. Constraints

- Follow all instructions defined in `AGENTS.md`.
- Preserve the existing modular architecture.
- Preserve the existing CLI functionality.
- Preserve the terminal banner, colors and interactive menu.
- Maintain strict TypeScript configuration.
- Maintain ESM compatibility.
- Maintain Node.js 24+ compatibility.
- Keep tsdown as the production build tool.
- Keep tsdown as a development dependency.
- Do not commit compiled files to source control.
- Do not require Git on the end user's machine.
- Do not require globally installed build tools.
- Do not compile the application during end-user installation.
- Do not introduce unnecessary runtime dependencies.
- Do not use `--force`, `--silent` or `--ignore-scripts` to conceal installation problems.
- Do not disable operating system security mechanisms.
- Do not publish to the npm registry.
- Do not create an external GitHub organization.
- Do not increment the project version.
- Do not commit, push, create tags or publish releases without explicit authorization.
- Do not introduce functionality unrelated to this task.

## 6. Acceptance Criteria

- [ ] Existing architecture and technology stack preserved.
- [ ] Production build successfully executed.
- [ ] Valid `.tgz` distribution artifact generated.
- [ ] Package contents inspected and validated.
- [ ] SHA-256 checksum generated.
- [ ] The same artifact tested across all supported operating systems.
- [ ] Windows global installation succeeds.
- [ ] macOS global installation succeeds.
- [ ] Linux global installation succeeds.
- [ ] Installation does not require Git.
- [ ] Installation does not require tsdown.
- [ ] Installation does not trigger application compilation.
- [ ] CLI executable is correctly registered.
- [ ] `hazforge --version` works.
- [ ] `hazforge --help` works.
- [ ] Uninstallation succeeds.
- [ ] Existing automated tests pass.
- [ ] Release workflow implemented.
- [ ] Installation smoke tests implemented.
- [ ] Documentation updated.
- [ ] External npm limitations documented.
- [ ] Project version remains `0.0.1`.

## 7. Expected Deliverables

Provide a technical report containing:

- Summary of the architectural changes.
- Root cause analysis and confirmed findings.
- List of modified and created files.
- Package lifecycle changes.
- Release workflow implementation details.
- Generated artifact contents and size.
- Cross-platform installation test results.
- Logging improvements.
- Security considerations.
- Known limitations.
- Remaining risks.
- Instructions for the first authorized release.
- Suggested Conventional Commit message.

Clearly distinguish between tests that were executed successfully and tests that remain pending.

Do not fabricate test results.

## 8. Suggested Commit Message

```text
fix(distribution): implement prebuilt CLI distribution workflow
```

## 9. Definition of Done

Hazforge CLI is built and packaged through a reproducible CI/CD workflow, producing a versioned distribution artifact that can be installed globally on Windows, macOS and Linux without Git, TypeScript compilation or development tools.

The distribution process is validated, documented and ready for an explicitly authorized GitHub Release.

The original Git-based installation limitation must remain documented until its underlying cause is confirmed and resolved.
