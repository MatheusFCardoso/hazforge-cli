# Task 0001 — Initial Project Foundation

## Metadata

| Field          | Value                                   |
| -------------- | --------------------------------------- |
| Task ID        | 0001                                    |
| Project        | Hazforge CLI                            |
| Target version | 0.0.1                                   |
| Type           | Foundation                              |
| Status         | Completed locally; pending owner review |
| Priority       | High                                    |
| Branch         | `feat/cli-foundation`                   |
| Dependencies   | None                                    |

## 1. Context

Hazforge CLI is a developer-oriented command-line tool designed to manage reusable skills for AI coding agents.

The Hazforge ecosystem consists of two independent repositories:

- `MatheusFCardoso/hazforge-cli`: command-line interface.
- `MatheusFCardoso/hazforge-skills`: official versioned skill catalog.

Both repositories must maintain independent release cycles.

This task establishes the technical foundation of Hazforge CLI without implementing skill management functionality.

## 2. Objective

Initialize a maintainable, modular, cross-platform TypeScript CLI with consistent engineering standards, automated quality checks, documentation, and a recognizable terminal identity.

The resulting project must be ready to support future features without unnecessary architectural changes.

## 3. Technology Stack

### Runtime and language

- Node.js 24 LTS
- TypeScript
- NPM
- ECMAScript Modules (ESM)
- TypeScript Strict Mode

### CLI and terminal interface

- Commander.js
- @clack/prompts
- Chalk
- Figlet
- gradient-string

### Schema validation

- Zod

### Authorized technical decision

The owner authorized replacing tsup with tsdown because tsup is no longer actively maintained. This supersedes the original build-tool requirement; the foundation scope remains unchanged.

### Build and development

- tsdown
- tsx

### Testing

- Vitest
- @vitest/coverage-v8

### Code quality

- ESLint
- typescript-eslint
- Prettier
- EditorConfig

### Continuous integration

- GitHub Actions

Use stable, maintained, and mutually compatible dependency versions.

If a proposed dependency is deprecated or no longer maintained, report the issue before introducing a replacement.

Prefer native Node.js APIs over unnecessary third-party dependencies.

## 4. Project Structure

Use the following structure as an architectural reference:

```text
hazforge-cli/
├── .github/
│   └── workflows/
│       └── ci.yml
├── docs/
│   └── tasks/
│       └── 0001-initial-task.md
├── src/
│   ├── commands/
│   ├── application/
│   ├── domain/
│   ├── infrastructure/
│   ├── adapters/
│   ├── schemas/
│   ├── ui/
│   │   ├── banner.ts
│   │   ├── theme.ts
│   │   └── prompts.ts
│   └── index.ts
├── tests/
│   ├── unit/
│   └── integration/
├── AGENTS.md
├── CHANGELOG.md
├── CONTRIBUTING.md
├── SECURITY.md
├── README.md
├── README.pt-BR.md
├── package.json
├── package-lock.json
├── tsconfig.json
├── tsdown.config.ts
├── vitest.config.ts
├── eslint.config.js
├── .prettierrc
├── .prettierignore
├── .editorconfig
├── .nvmrc
└── .gitignore
```

This structure represents the intended architecture.

Do not create empty directories, placeholder services, unnecessary interfaces, or speculative abstractions.

Create modules only when required by the current implementation.

## 5. Architectural Principles

- Separation of concerns.
- Modular architecture.
- Explicit dependencies.
- High cohesion and low coupling.
- Predictable error handling.
- Testability.
- Cross-platform compatibility.
- Minimal external dependencies.
- No unnecessary enterprise abstractions.

Terminal presentation must remain independent of business logic.

Future business rules must reside in the application and domain layers.

External integrations must reside in the infrastructure or adapter layers.

Avoid circular dependencies and unjustified usage of `any`.

## 6. Package Configuration

Configure `package.json` with the following properties:

```json
{
  "name": "hazforge-cli",
  "version": "0.0.1",
  "description": "A developer toolkit for managing AI agent skills.",
  "author": "Matheus Cardoso",
  "private": true,
  "type": "module",
  "bin": {
    "hazforge": "./dist/index.js"
  },
  "engines": {
    "node": ">=24"
  }
}
```

Extend this configuration as required.

Requirements:

- Include repository metadata.
- Include a valid executable shebang.
- Commit the dependency lockfile.
- Exclude generated build artifacts from Git.
- Configure the package lifecycle for installation directly from GitHub.
- Restrict packaged files to those required at runtime.
- Do not configure automatic NPM publication.
- Do not select a license without owner approval.

## 7. NPM Scripts

Provide the following scripts:

| Script          | Purpose                            |
| --------------- | ---------------------------------- |
| `dev`           | Run the CLI in development mode    |
| `start`         | Execute the compiled CLI           |
| `build`         | Build the production artifact      |
| `lint`          | Validate source code               |
| `lint:fix`      | Apply supported lint fixes         |
| `format`        | Format project files               |
| `format:check`  | Validate formatting                |
| `typecheck`     | Validate TypeScript types          |
| `test`          | Execute automated tests            |
| `test:watch`    | Execute tests in watch mode        |
| `test:coverage` | Generate test coverage             |
| `prepare`       | Prepare the distributable artifact |

Ensure all scripts work across supported operating systems.

## 8. Terminal Identity

### Product name

Hazforge

### Executable

`hazforge`

### Tagline

Forge your development workflow.

### Color palette

| Token     | Color     |
| --------- | --------- |
| Primary   | `#FF4500` |
| Secondary | `#FF8C00` |
| Accent    | `#FFB347` |
| Dark      | `#141414` |

### Banner

Implement an ASCII banner using Figlet.

Use ANSI Shadow as the initial font.

Centralize the banner configuration and color palette so that the visual identity can be changed without modifying command implementations.

The terminal interface must:

- Respect the `NO_COLOR` environment variable.
- Detect terminal color capabilities.
- Support non-interactive environments.
- Provide a fallback for narrow terminals.
- Avoid decorative output when used in automated workflows.
- Avoid hardcoded terminal escape sequences where possible.

The initial visual identity is subject to owner review.

## 9. Initial Commands

Implement only the following entry points:

```bash
hazforge
hazforge --help
hazforge --version
```

### Default execution

When executed without arguments in an interactive terminal:

- Display the Hazforge banner.
- Display the tagline.
- Display the current version.
- Present a minimal interactive menu.

Initial menu options:

- Help
- About
- Exit

All displayed options must be functional.

### Help

Display available commands and options.

Do not advertise unimplemented functionality as available.

### Version

Display the version defined in `package.json`.

Do not duplicate the version across source files.

### Non-interactive execution

When standard input or output is not interactive:

- Do not request user input.
- Do not block execution.
- Provide concise, predictable output.
- Exit successfully when appropriate.

## 10. Error Handling

Establish a consistent error-handling strategy.

Requirements:

- Exit code `0` for successful execution.
- Non-zero exit codes for failures.
- Clear and actionable error messages.
- Appropriate separation between stdout and stderr.
- Graceful handling of interrupted interactive prompts.
- No unnecessary stack traces in standard user-facing output.
- No silent failures.

## 11. Security and Privacy

- Do not collect telemetry.
- Do not collect personal information.
- Do not request credentials.
- Do not introduce unnecessary network requests.
- Do not execute unsanitized shell commands.
- Do not access files outside the required project scope.
- Do not hardcode secrets.
- Do not introduce dependencies with known unresolved critical vulnerabilities without reporting them.

## 12. Automated Testing

Use Vitest for unit and integration tests.

Cover at least the following scenarios:

- CLI initialization.
- Help output.
- Version output.
- Version consistency with `package.json`.
- Invalid arguments.
- Non-interactive execution.
- Execution with `NO_COLOR`.
- Narrow terminal banner fallback.
- Interactive prompt cancellation where practical.
- Execution of the compiled artifact.

Tests must be deterministic and must not depend on external network services.

Do not create meaningless tests solely to increase coverage.

## 13. Continuous Integration

Create `.github/workflows/ci.yml`.

Trigger the workflow on:

- Pull requests.
- Pushes to `main`.

Use a matrix containing:

- Ubuntu.
- macOS.
- Windows.

Use Node.js 24 and the committed NPM lockfile.

The pipeline must execute:

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run test
```

Use minimum required GitHub Actions permissions.

Do not implement automatic deployment, publication, tagging, or release creation.

## 14. Documentation

### README.md

Primary documentation in English.

### README.pt-BR.md

Equivalent documentation in Brazilian Portuguese.

Both documents must include:

- Project overview.
- Project status.
- Technology stack.
- Requirements.
- Local installation.
- Available commands.
- Development instructions.
- Testing instructions.
- Architecture overview.
- Roadmap.
- Contribution guidelines.

### AGENTS.md

Create permanent instructions for AI coding agents working on this repository.

Include:

- Project context.
- Technology stack.
- Architectural principles.
- Coding conventions.
- Naming conventions.
- Testing requirements.
- Security requirements.
- Documentation standards.
- Git workflow.
- Versioning strategy.
- Definition of done.

Do not duplicate temporary task requirements in `AGENTS.md`.

### CHANGELOG.md

Follow Keep a Changelog and Semantic Versioning.

Record initial changes under `Unreleased`.

### CONTRIBUTING.md

Document the contribution process, development workflow, and required quality checks.

### SECURITY.md

Document security reporting guidelines without inventing maintainer contact information.

## 15. Distribution Strategy

Support local installation:

```bash
npm install
npm run build
npm link
```

Prepare the project for installation directly from GitHub:

```bash
npm install -g github:MatheusFCardoso/hazforge-cli
```

The GitHub installation command must be documented as a future distribution method until the repository is available and the installation flow is verified.

Do not publish to NPM.

## 16. Roadmap

| Task   | Target version | Scope                |
| ------ | -------------- | -------------------- |
| 0001   | 0.0.1          | Initial Foundation   |
| 0002   | 0.0.2          | Anvil Manifest       |
| 0003   | 0.0.3          | Registry Integration |
| 0004   | 0.0.4          | Skill Manager        |
| Future | 0.1.0          | First Public Release |

Future versions are planning references and may change.

## 17. Out of Scope

Do not implement any of the following:

- `hazforge init`.
- `anvil.json`.
- `anvil.lock`.
- Registry consumption.
- Skill discovery.
- Skill installation.
- Skill updates.
- Skill removal.
- Skill version resolution.
- Agent-specific integrations.
- Backend services.
- Databases.
- Mandatory Docker infrastructure.
- Telemetry.
- NPM publication.

Do not modify the `hazforge-skills` repository.

## 18. Git Workflow

Before implementation:

1. Inspect the current repository.
2. Check the current branch and Git status.
3. Identify and preserve existing local changes.
4. Initialize Git locally only if necessary.
5. Create or switch safely to `feat/cli-foundation`.

Do not use destructive Git commands.

Do not overwrite existing user changes.

Do not commit, push, merge, create tags, or publish releases without explicit owner authorization.

## 19. Acceptance Criteria

- [x] Node.js and TypeScript project initialized.
- [x] Stable and compatible dependencies configured.
- [x] Strict TypeScript configuration enabled.
- [x] Modular architecture established.
- [x] Hazforge executable configured.
- [x] ASCII banner implemented.
- [x] Terminal theme centralized.
- [x] Interactive menu implemented.
- [x] Help command working.
- [x] Version command working.
- [x] Non-interactive execution supported.
- [x] NO_COLOR supported.
- [x] ESLint configured.
- [x] Prettier configured.
- [x] Vitest configured.
- [x] Unit tests passing.
- [x] Integration tests passing.
- [x] Production build working.
- [x] Local package installation verified.
- [x] GitHub Actions workflow configured.
- [x] English README completed.
- [x] Brazilian Portuguese README completed.
- [x] AGENTS.md completed.
- [x] CHANGELOG.md completed.
- [x] CONTRIBUTING.md completed.
- [x] SECURITY.md completed.
- [x] Existing user changes preserved.
- [x] No out-of-scope functionality implemented.

## 20. Validation Commands

Execute the following commands before completing the task:

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run test
npm run test:coverage

node dist/index.js --help
node dist/index.js --version

npm pack --dry-run

git diff --check
git status --short
```

Additionally, verify installation using a locally generated package in an isolated temporary environment.

Avoid modifying the owner's global NPM installation during automated validation.

Do not claim that a validation passed unless it was actually executed successfully.

## 21. Final Delivery Report

After implementation, provide a report containing:

1. Implementation summary.
2. Final project structure.
3. Dependencies and installed versions.
4. Created and modified files.
5. Test results.
6. Build results.
7. Package validation results.
8. Terminal interface preview.
9. Architectural decisions.
10. Known limitations.
11. Pending items.
12. Final Git branch and status.

Leave all changes available locally for owner review.

## Definition of Done

The task is complete when all applicable acceptance criteria are satisfied, the CLI can be built and executed locally, automated validations pass, and no functionality outside the foundation scope has been introduced.

The owner must be able to review the implementation before any commit, publication, or release.

---

**Hazforge — Forge your development workflow.**

## Local validation record — 2026-12-07

Validated on macOS with Node.js 24.15.0 and NPM 11.12.1:

- Clean `npm ci`, including the `prepare` build; audit reported zero vulnerabilities.
- Formatting, lint, type checking, production build, and all 46 tests passed.
- V8 coverage: 100% of statements, branches, functions, and lines in source imports.
- Compiled help and version output passed; version is `0.0.1` from package metadata.
- `npm pack --dry-run` passed using a temporary cache after the sandbox denied writes to the default NPM cache.
- A generated tarball was installed with production dependencies in a temporary prefix. Its executable, help, version, and non-interactive output passed.
- Installed-package PTY checks passed at 120 and 30 columns, including font availability, narrow fallback, `NO_COLOR` precedence over `FORCE_COLOR`, and cancellation with exit code 130.
- Help, About, and Exit were also exercised in a local interactive terminal.

The GitHub Actions matrix is configured but has not run remotely. Installation directly from GitHub remains unverified. No global NPM installation was changed, and no commit, push, merge, tag, release, or publication was performed.
