# Hazforge CLI — Foundation v0.0.1

## 1. Context

You are a senior software engineer responsible for implementing the technical foundation of Hazforge CLI, a command-line tool for managing skills intended for artificial intelligence agents.

The project is part of the Hazforge ecosystem.

- Owner: MatheusFCardoso
- Repository: MatheusFCardoso/hazforge-cli
- Official catalog: MatheusFCardoso/hazforge-skills
- Executable name: `hazforge`
- Initial version: `0.0.1`
- Future manifest: `anvil.json`
- Future lockfile: `anvil.lock`

The CLI must be versioned independently of the catalog and skills.

## 2. Objective

Implement only the project's technical foundation, including architecture, visual identity, quality tooling, documentation, and continuous integration.

Do not implement business rules related to skill management at this stage.

## 3. Required Stack

### Runtime and language

- Node.js 24 LTS
- TypeScript
- NPM
- ECMAScript Modules (ESM)
- TypeScript Strict Mode

### Terminal interface

- Commander.js
- @clack/prompts
- Chalk
- Figlet
- gradient-string

### Validation

- Zod

### Engineering and quality

- Vitest
- tsdown
- ESLint
- Prettier
- EditorConfig
- GitHub Actions

Use stable, mutually compatible versions. Do not use experimental versions or deprecated dependencies.

Prefer native Node.js features whenever possible.

## 4. Architecture

Adopt a modular architecture inspired by Clean Architecture, avoiding unnecessary abstractions.

Planned structure:

```text
hazforge-cli/
├── .github/
│   └── workflows/
│       └── ci.yml
├── src/
│   ├── commands/
│   ├── application/
│   ├── domain/
│   ├── infrastructure/
│   ├── adapters/
│   │   └── agents/
│   ├── schemas/
│   ├── ui/
│   │   ├── banner.ts
│   │   ├── theme.ts
│   │   └── prompts.ts
│   └── index.ts
├── tests/
│   ├── unit/
│   └── integration/
├── docs/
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
├── .editorconfig
├── .nvmrc
└── .gitignore
```

This structure represents the intended architecture. Do not create empty classes, interfaces, services, or files merely to populate directories.

### Architectural rules

- The domain must not depend on terminal libraries.
- Commands must be responsible for CLI input and output.
- Business rules must reside in the application and domain layers.
- External integrations must remain in infrastructure.
- Agent integrations must use dedicated adapters.
- Visual identity must be centralized in the `ui` module.
- Avoid circular dependencies.
- Do not use `any` without an explicit technical justification.
- Do not introduce design patterns without a real need.

## 5. Visual Identity

Hazforge's identity is inspired by forges, metal, and fire.

### Palette

- Primary: `#FF4500`
- Secondary: `#FF8C00`
- Accent: `#FFB347`
- Dark: `#141414`

### Tagline

Forge your development workflow.

Implement an ASCII banner using Figlet.

Initially use the ANSI Shadow font, keeping its configuration centralized to support future changes.

The interface must be clean, professional, and consistent.

Respect the following:

- NO_COLOR
- Terminals without color support.
- Non-interactive execution.
- Terminal resizing.
- Windows, Linux, and macOS compatibility.

Do not display decorative banners in output intended for automation.

## 6. Initial Commands

Implement:

```bash
hazforge
hazforge --help
hazforge --version
```

When `hazforge` runs without arguments in an interactive terminal, display the visual identity and an initial interface.

Do not present nonexistent commands as implemented features.

In non-interactive environments, provide appropriate output without requesting user input.

The `--version` option must use the version defined in `package.json`, without manual duplication.

## 7. Package Configuration

Configure `package.json` with:

- Name: `hazforge-cli`
- Version: `0.0.1`
- Author: Matheus Cardoso
- Type: `module`
- Private: `true`
- Executable: `hazforge`
- Runtime requirement: Node.js 24 or later

Configure the `bin` field correctly to point to the compiled artifact.

Ensure the final executable includes a valid shebang.

The tool must support local installation:

```bash
npm install
npm run build
npm link
```

Distribute prebuilt `.tgz` packages through GitHub Releases with SHA-256 sidecars. Build explicitly before packing; do not compile during end-user installation or introduce installation download hooks. Direct Git installation is not supported because compiled files are not tracked.

Do not publish the package to NPM.

## 8. NPM Scripts

Provide consistent scripts for:

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run lint:fix
npm run format
npm run format:check
npm run typecheck
npm run test
npm run test:watch
npm run test:coverage
```

Keep dependency installation separate from compilation. Do not add `prepare` or `prepack` build hooks; use explicit build and packaging scripts.

Ensure compiled files are not unnecessarily tracked in Git.

## 9. Error Handling

Establish an initial error-handling convention.

- Use clear, concise messages.
- Use exit code `0` for success.
- Use a nonzero exit code for failures.
- Do not display unnecessary stack traces to users.
- Do not execute shell commands using unsanitized input.
- Do not collect telemetry.
- Do not collect personal information.
- Do not access files beyond the necessary scope.

## 10. Tests

Use Vitest.

Implement meaningful tests for:

- CLI initialization.
- The `--help` option.
- The `--version` option.
- Consistency between the displayed version and `package.json`.
- Behavior in non-interactive environments.
- Invalid argument handling.
- Behavior without color support.

Include integration tests that execute the compiled CLI artifact.

Do not create meaningless tests solely to increase coverage.

## 11. Continuous Integration

Create a GitHub Actions workflow that runs on pull requests and pushes to the main branch.

Use an operating system matrix:

- Ubuntu
- Windows
- macOS

The pipeline must run:

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run test
```

Configure the minimum required permissions.

Ordinary CI must not publish releases. A manually dispatched workflow may create a validated draft for an existing version tag; public release publication remains an explicit owner action.

## 12. Documentation

Create documentation in English and Brazilian Portuguese.

### README.md

Primary documentation in English.

### README.pt-BR.md

Equivalent version in Brazilian Portuguese.

Both must include:

- Overview.
- Project objective.
- Technology stack.
- Requirements.
- Local installation.
- Available commands.
- Architecture.
- Development.
- Tests.
- Roadmap.
- Contributing.

Do not document future features as if they were already available.

### AGENTS.md

Document permanent instructions for development agents:

- Architecture.
- Stack.
- Coding conventions.
- Naming conventions.
- Testing strategy.
- Security.
- Versioning.
- Documentation rules.
- Publication restrictions.
- Task completion criteria.

### CHANGELOG.md

Follow Keep a Changelog and Semantic Versioning.

Record initial changes under `Unreleased`, without creating an official release.

### Licensing

Do not choose or add a license without the owner's explicit approval.

## 13. Roadmap

Document the following milestones as plans, not implemented features:

- `0.0.1` — Foundation
- `0.0.2` — Anvil Manifest
- `0.0.3` — Registry Integration
- `0.0.4` — Skill Manager
- `0.1.0` — First Public Release

Versions may be revised as the project evolves.

## 14. Restrictions

At this stage, do not implement:

- `anvil.json`.
- `anvil.lock`.
- The `hazforge init` command.
- Skill installation.
- Skill updates.
- Skill removal.
- Registry consumption.
- Codex or Claude Code integrations.
- Backend services.
- Databases.
- Mandatory Docker infrastructure.
- Telemetry.
- NPM publication.

Do not modify the hazforge-skills repository.

## 15. Git Workflow

Before starting:

1. Inspect the current directory.
2. Check the branch and Git status.
3. Preserve existing changes.
4. If the repository has not been initialized, initialize it locally.
5. Work on the `feat/cli-foundation` branch.

Do not use destructive commands.

Do not commit, push, merge, tag, or release without explicit authorization.

## 16. Completion Criteria

Run and validate:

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
git diff --check
```

Adjust the executable path to match the actual build configuration.

Also test local packaging with `npm pack --dry-run`.

Upon completion, present:

- Implementation summary.
- Architecture actually created.
- Dependencies and versions used.
- Created or modified files.
- Test results.
- Terminal interface preview.
- Technical decisions.
- Problems encountered.
- Pending items.
- Final Git status.

Do not claim tests passed unless they were executed.

Leave all local changes available for owner review.

## Additional Permanent Conventions

- Owner-authorized decision: use tsdown instead of tsup, which is no longer actively maintained.
- Use kebab-case filenames, camelCase functions and variables, and PascalCase types. Prefer small functions, ESM imports with `.js` extensions, and explicit types at boundaries.
- Keep tests deterministic in `tests/unit` and `tests/integration`; integration tests execute the compiled artifact and do not access external services.
- Update both READMEs when changing public behavior. Record changes under `Unreleased`; the CLI and catalog have independent versioning.
- Use `docs/tasks` for temporary requirements of new tasks; do not duplicate those requirements in this file.
- Preserve existing changes. Without explicit authorization, do not commit, push, merge, tag, release, or publish.
- Before completion, also validate untracked files without modifying the real Git index and test installation of a local package in a temporary directory without changing the global NPM installation.
