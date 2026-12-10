# Task 0003 — Anvil Manifest

## 1. Identification

- **Project:** Hazforge CLI
- **Task:** 0003
- **Feature:** Anvil Manifest
- **Branch:** `feat/anvil-manifest`
- **Current version:** `0.0.1`
- **Target version:** `0.0.2`
- **Status:** Pending

## 2. Context

The Hazforge CLI already has its technical foundation implemented, including visual identity, modular architecture, logging system, automated tests, continuous integration, and distribution through GitHub Releases.

The next step is to implement the official Hazforge ecosystem manifest, named `anvil.json`.

The manifest will represent project configurations and, in future releases, skill dependencies and integrations with artificial intelligence agents.

The `anvil.json` file should serve a purpose conceptually similar to `package.json` in the Node.js ecosystem, but specifically designed for the Hazforge ecosystem.

## 3. Objective

Implement the creation, reading, and validation of the `anvil.json` manifest through the `hazforge init` command.

The implementation must establish a consistent, versioned, extensible contract prepared for future functionality without prematurely implementing skill management capabilities.

## 4. Preparation

Before starting the implementation:

- Inspect the current repository state.
- Read the entire `AGENTS.md` file.
- Review previous tasks.
- Inspect the existing architecture, commands, logging system, and tests.
- Verify the current Git status.
- Create the `feat/anvil-manifest` branch while preserving existing changes.
- Identify temporary restrictions from previous tasks that may still be present in `AGENTS.md`.

If conflicting instructions are identified, report the conflict before proceeding.

Do not rebuild or duplicate existing functionality.

## 5. Anvil Manifest Contract

The manifest must be named `anvil.json` and initially follow the structure below:

```json
{
  "schemaVersion": 1,
  "name": "my-project",
  "version": "0.0.1",
  "description": "",
  "agents": [],
  "skills": {}
}
```

### 5.1. Schema Version

- Field: `schemaVersion`
- Type: integer
- Required: yes
- Initial value: `1`

Represents the version of the manifest contract.

It must remain independent of the Hazforge CLI version.

Unsupported schema versions must produce clear and actionable error messages.

### 5.2. Name

- Field: `name`
- Type: string
- Required: yes

Represents the project name.

The name must accept lowercase letters, numbers, and hyphens, starting and ending with an alphanumeric character.

Valid examples:

- `payment-api`
- `hazforge-blogger`
- `customer-service`

The current directory name must be used as the suggested project name, applying normalization when necessary.

### 5.3. Version

- Field: `version`
- Type: string
- Required: yes
- Default value: `0.0.1`

Represents the project version.

It must comply with the Semantic Versioning specification.

It must remain independent of the Hazforge CLI version.

### 5.4. Description

- Field: `description`
- Type: string
- Required: yes
- Default value: empty string

Represents an optional textual description of the project.

The field must always be present, even when its value is empty.

### 5.5. Agents

- Field: `agents`
- Type: array of strings
- Required: yes
- Default value: `[]`

Reserved for future integrations with artificial intelligence agents.

Do not implement agent integrations, agent discovery, or agent-specific configurations in this task.

### 5.6. Skills

- Field: `skills`
- Type: object
- Required: yes
- Default value: `{}`

Represents the project's skill dependencies.

The contract must support skill identifiers associated with exact Semantic Versioning values.

Future usage example:

```json
{
  "skills": {
    "java-api-logging-standards": "0.1.0"
  }
}
```

Do not implement skill installation, dependency resolution, updates, or removal in this task.

## 6. Versioning

The ecosystem must preserve independence between:

- Hazforge CLI version.
- Anvil Manifest schema version.
- Project version.
- Individual skill versions.

Do not automatically use the CLI version as the value of `schemaVersion` or the project version.

## 7. Commands

Implement the following commands:

```bash
hazforge init
hazforge init -y
hazforge init --yes
hazforge init --help
```

### 7.1. Interactive Initialization

The `hazforge init` command must prompt the user for:

- Project name.
- Initial project version.
- Project description.

Suggested default values:

- Name: normalized current directory name.
- Version: `0.0.1`.
- Description: empty string.

The `agents` and `skills` fields must be initialized as empty collections.

Reuse Clack and the existing visual components.

Keep the CLI interface in English.

### 7.2. Automatic Initialization

The following commands must generate the manifest using default values:

```bash
hazforge init -y
hazforge init --yes
```

They must not require user interaction.

If a valid project name cannot be generated from the current directory name, use `my-project` as the fallback value.

### 7.3. Non-Interactive Environments

When executed in non-interactive environments or CI:

- Allow initialization using `--yes`.
- Do not display interactive prompts.
- Do not block execution while waiting for input.
- When `--yes` is not provided, display an explanatory message and terminate with a non-zero exit code.

### 7.4. Main Menu

Add an `Initialize Anvil` option to the existing interactive main menu.

The option must reuse the same use case as the `hazforge init` command.

Do not duplicate business logic.

## 8. Business Rules

- Create `anvil.json` exclusively in the current working directory.
- Never overwrite an existing manifest.
- Do not provide a `--force` option at this stage.
- Protect manifest creation against race conditions.
- Prevent partially written files in case of failure.
- Do not generate files when the operation is cancelled.
- Preserve exit code `130` for cancellation.
- Use UTF-8 encoding.
- Format JSON using two-space indentation.
- Include a trailing newline.
- Preserve field ordering during initial generation.
- Do not modify files outside the task scope.
- Do not perform network requests.
- Do not require administrative privileges.

## 9. Validation

Use Zod to implement the official manifest schema.

Validation must cover:

- Required fields.
- Data types.
- Project names.
- Semantic Versioning values.
- Schema version.
- Agent collection structure.
- Skill collection structure.
- Skill identifiers and versions.
- Invalid JSON.
- Unknown fields.

Unknown fields must be explicitly rejected in the initial schema version to prevent invalid configurations from being silently ignored.

Implement reusable internal mechanisms for reading and validating the manifest.

Do not implement a public validation command in this task.

## 10. Architecture

Preserve the existing Hazforge CLI architecture.

Suggested structure, subject to repository inspection:

```text
src/
├── commands/
│   └── init.ts
├── application/
│   └── initialize-anvil.ts
├── domain/
│   └── anvil.ts
├── infrastructure/
│   └── filesystem/
│       └── anvil-repository.ts
├── schemas/
│   └── anvil.schema.ts
└── ui/
```

### Responsibilities

- **Commands:** CLI arguments, options, and entry points.
- **Application:** use case orchestration.
- **Domain:** manifest contract and business rules.
- **Infrastructure:** filesystem operations.
- **Schemas:** data validation.
- **UI:** terminal presentation and user interaction.

Create only modules that are effectively used.

Avoid speculative abstractions, code duplication, and coupling between business logic and presentation.

## 11. Technology Stack

Reuse the existing technology stack:

- Node.js 24.
- TypeScript Strict Mode.
- ESM.
- Commander.js.
- Clack.
- Zod.
- tsdown.
- Vitest.
- ESLint.
- Prettier.
- Native Node.js APIs.

Do not introduce external dependencies without technical justification.

## 12. Visual Identity and Logging

Preserve the existing Hazforge CLI visual identity.

Reuse:

- Existing color palette.
- Terminal components.
- Logging system.
- Log severity levels.
- `--debug` mode.
- Centralized error handling.

Successful initialization example:

```text
✔ anvil.json created successfully.
  Your anvil is ready.
```

Existing manifest error example:

```text
✖ An anvil.json file already exists in this directory.
```

Respect `NO_COLOR`, non-interactive environments, and terminal width limitations.

Do not expose unnecessary stack traces to the user.

## 13. Unit Tests

Implement unit tests covering:

- Default manifest generation.
- Project name normalization.
- Project name validation.
- Version validation.
- Agent validation.
- Skill validation.
- Missing required fields.
- Unknown fields.
- Unsupported schema versions.
- Invalid JSON.
- Existing manifests.
- Operation cancellation.
- Filesystem read and write failures.
- Error handling.
- Concurrent manifest creation.

## 14. Integration Tests

Validate the behavior of the compiled artifact:

- `hazforge init --help`.
- `hazforge init -y`.
- `hazforge init --yes`.
- Initialization in temporary directories.
- Initialization in paths containing spaces.
- Execution in non-interactive environments.
- Execution in CI environments.
- Execution with `NO_COLOR`.
- Invalid arguments.
- Overwrite protection.
- Generated manifest content.
- Exit codes.
- Standard output and standard error streams.

Preserve all existing tests.

Tests must not modify real projects or the user's global installations.

## 15. Documentation

Update the existing documentation when applicable:

- `README.md`
- `README.pt-BR.md`
- `CHANGELOG.md`
- `AGENTS.md`

Document:

- The Anvil Manifest concept.
- The `anvil.json` structure.
- Responsibilities of each manifest field.
- Available commands.
- Usage examples.
- Interactive and non-interactive behavior.
- Implementation limitations.

Record changes in the `Unreleased` section of `CHANGELOG.md`.

Maintain equivalence between the English and Brazilian Portuguese documentation.

The `AGENTS.md` file must contain only permanent project conventions, avoiding temporary instructions specific to this task.

## 16. Build and Distribution

Preserve the existing distribution strategy through GitHub Releases.

Ensure that:

- The build remains functional.
- The CLI executable continues to work.
- The compiled package contains all required resources.
- Package generation remains functional.
- Checksum generation remains functional.
- Existing workflows do not suffer regressions.
- Compatibility with Windows, Linux, and macOS is preserved.

Do not modify the distribution strategy without authorization.

## 17. Out of Scope

Do not implement:

- `anvil.lock`.
- Skill installation.
- Skill updates.
- Skill removal.
- Remote catalog queries.
- Hazforge Registry integration.
- Dependency resolution.
- Skill version ranges.
- Agent integrations.
- Manifest migrations.
- Global configurations.
- Caching.
- Telemetry.
- Backend services.
- Databases.

## 18. Final Validation

Execute the existing project scripts, including the equivalents of:

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run build
npm test
npm run test:coverage
npm pack --dry-run
git diff --check
git status
```

Inspect `package.json` before execution to identify the actual available script names.

Validate the isolated installation of the compiled package in a temporary directory without modifying the user's global NPM installation.

Report executed validations, failures, and limitations separately.

Remote CI matrix results must not be reported as successful until they have been verified through GitHub Actions.

## 19. Acceptance Criteria

- [ ] `hazforge init` command implemented.
- [ ] Interactive initialization functional.
- [ ] Automatic initialization functional.
- [ ] Initialization option available in the main menu.
- [ ] Versioned manifest schema implemented.
- [ ] Internal manifest reading and validation implemented.
- [ ] Existing manifests protected against overwriting.
- [ ] Cancellation handled correctly.
- [ ] Existing logging system preserved.
- [ ] Unit tests passing.
- [ ] Integration tests passing.
- [ ] Existing tests preserved.
- [ ] Build functional.
- [ ] Package generation functional.
- [ ] Bilingual documentation updated.
- [ ] CHANGELOG updated.
- [ ] Cross-platform compatibility preserved.

## 20. Delivery

Provide a final report in Brazilian Portuguese containing:

- Implementation summary.
- Resulting architecture.
- Created and modified files.
- Technical decisions.
- Added dependencies, if any.
- Test results.
- Test coverage.
- Generated manifest example.
- Terminal interface preview.
- Build and packaging results.
- Identified issues.
- Limitations and pending items.
- Final Git status.

Keep all changes local for review by the project owner.

Do not perform:

- Commits.
- Pushes.
- Merges.
- Tag creation.
- Release creation.
- Package publication.
- Automatic Hazforge CLI version changes.

The version update to `0.0.2` must occur only after the implementation has been reviewed and approved by the project owner.

## 21. Implementation Notes

The manifest contract, strict schema validation, exact skill versions, main menu integration, and suggested module structure represent the proposed technical design for this task.

The module structure must be reconciled with the actual repository architecture before implementation, as a complete source code audit has not yet been performed.

Any deviation from the proposed contract or expansion of the task scope must be reported and approved by the project owner before implementation.
