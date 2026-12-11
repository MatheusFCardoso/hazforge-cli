# Task 0004 — Registry Integration

## 1. Identification

- **Project:** Hazforge CLI
- **Task:** 0004
- **Feature:** Registry Integration
- **Branch:** `feat/registry-integration`
- **Target version:** `0.0.3`
- **Status:** Pending
- **Dependency:** Task 0003 — Anvil Manifest
- **Official registry:** https://github.com/MatheusFCardoso/hazforge-skills

## 2. Context

The Hazforge CLI provides a modular technical foundation, a versioned project manifest named `anvil.json`, and a terminal experience inspired by Dark Fantasy, medieval blacksmithing, and Norse mythology.

The next step is to establish communication between the CLI and the official Hazforge skills repository.

The registry must serve as the authoritative source for available skills, published versions, and immutable release references.

This integration will establish the foundation for future skill installation, updates, removal, and dependency management.

## 3. Objective

Implement a read-only integration with the official Hazforge Skills Registry.

Allow developers to discover available skills, search the catalog, inspect individual skills, and retrieve published version information directly through the CLI.

The implementation must preserve the independent versioning of the CLI, registry schema, Anvil Manifest, and individual skills.

## 4. Preparation

Before starting the implementation:

- Read the entire `AGENTS.md`.
- Review previous tasks.
- Inspect the current repository architecture.
- Inspect the existing commands, logging system, UI components, and tests.
- Verify the current Git status.
- Preserve existing local changes.
- Fetch the latest remote references.
- Identify the branch containing the completed Anvil Manifest and terminal visual enhancements.
- Create `feat/registry-integration` from the branch containing the complete Task 0003 implementation.
- Do not create the feature branch from an outdated `main` branch.

If Task 0003 has already been merged into `main`, use the updated `main` branch as the base.

Inspect the official `hazforge-skills` repository before implementing the integration.

Review:

- `registry.json`.
- Registry validation scripts.
- Registry schema conventions.
- Skill directory structure.
- Skill versioning strategy.
- Immutable Git commit references.
- Existing documentation.
- Skill metadata conventions.

The actual registry contract must be treated as the source of truth.

Do not implement the integration based exclusively on assumptions or illustrative examples.

Report incompatible contracts or conflicting instructions before proceeding.

## 5. Official Registry

The initial implementation must consume the official registry hosted in:

```text
https://github.com/MatheusFCardoso/hazforge-skills
```

The expected registry endpoint is:

```text
https://raw.githubusercontent.com/MatheusFCardoso/hazforge-skills/main/registry.json
```

Verify the endpoint and repository structure before implementation.

Centralize the registry URL and related configuration.

Do not hardcode registry URLs throughout commands or application modules.

Custom registries, authentication, private repositories, and user-defined registry endpoints are outside the scope of this task.

## 6. Registry Contract

Implement a versioned registry schema using Zod.

The schema must reflect the actual contract published by the official Hazforge Skills repository.

The following structure is illustrative and must be reconciled with the official registry before implementation:

```json
{
  "schemaVersion": 1,
  "skills": [
    {
      "id": "java-api-logging-standards",
      "path": "java-api-logging-standards",
      "latest": "0.1.0",
      "versions": {
        "0.1.0": {
          "commit": "<full-git-commit-sha>",
          "path": "java-api-logging-standards"
        }
      }
    }
  ]
}
```

The registry integration must support:

- Registry schema version.
- Unique skill identifiers.
- Current skill paths.
- Latest published versions.
- Available historical versions.
- Immutable Git commit references.
- Version-specific skill paths.

Do not require metadata fields that are not part of the official registry contract.

Do not fabricate descriptions, authors, categories, tags, or other metadata.

## 7. Registry Validation

Implement validation covering:

- Supported registry schema versions.
- Required fields.
- Valid data types.
- Unique skill identifiers.
- Valid skill paths.
- Published Semantic Versioning values.
- Full Git commit SHA references.
- Consistency between `latest` and published versions.
- Consistency between the latest version and the registry's versioning rules.
- Invalid or malformed JSON.
- Duplicate JSON keys.
- Invalid registry structures.
- Unsafe repository paths.

Align validation rules with the official registry validator.

Do not silently repair invalid registry data.

Unsupported schema versions must produce clear and actionable error messages.

Registry validation must remain independent of the Anvil Manifest schema.

## 8. HTTP Registry Client

Implement a dedicated HTTP client responsible for retrieving the official registry.

Prefer the native Node.js `fetch` API.

The client must support:

- HTTP GET requests.
- Configurable internal request timeout.
- Request cancellation using `AbortSignal`.
- HTTP status validation.
- Response size limits.
- JSON parsing.
- Registry schema validation.
- Network error handling.
- Centralized logging.

Use a finite request timeout to prevent indefinite execution.

The registry client must not:

- Disable TLS verification.
- Execute remote content.
- Execute shell commands.
- Download or install skill packages.
- Require authentication.
- Modify local project files.

Treat all remote content as untrusted data.

Do not introduce Axios or another HTTP dependency without technical justification.

## 9. Error Handling

Provide clear error handling for:

- Network unavailability.
- DNS resolution failures.
- Connection timeouts.
- Request cancellation.
- HTTP 403 responses.
- HTTP 404 responses.
- HTTP 429 responses.
- HTTP 5xx responses.
- Invalid JSON.
- Invalid registry schemas.
- Unsupported schema versions.
- Unknown skill identifiers.
- Unknown skill versions.

Reuse the existing logging system and centralized error handling.

Preserve the existing `--debug` behavior.

Technical details may be displayed in debug mode but must not expose unnecessary stack traces during normal execution.

Operational failures must return a non-zero exit code.

Preserve exit code `130` for user cancellation.

## 10. Commands

Implement the following public commands:

```bash
hazforge search
hazforge search java
hazforge search logging
hazforge search --help

hazforge info java-api-logging-standards
hazforge info java-api-logging-standards@0.1.0
hazforge info --help
```

Preserve all existing commands and global options.

Do not require an existing `anvil.json` to search or inspect the registry.

Registry discovery must be available independently of project initialization.

## 11. Search Command

The `hazforge search` command must retrieve and display available skills.

### 11.1. List All Skills

```bash
hazforge search
```

When no search term is provided, display all available skills.

Each result must include:

- Skill identifier.
- Latest published version.
- Additional metadata only when supported by the official registry.

### 11.2. Search by Term

```bash
hazforge search java
```

Implement case-insensitive partial matching against skill identifiers.

Additional searchable fields may be supported only when they exist in the official registry contract.

Search results must have deterministic ordering.

Do not perform unnecessary HTTP requests for each individual search result.

### 11.3. Empty Results

When no skills match the search term, display a clear informational message.

Example:

```text
No skills found matching "python".
```

An empty search result is not an operational failure and must return exit code `0`.

### 11.4. Search Output

Example:

```text
Skills

Ancient runes hold the knowledge to shape your forge.

  java-api-logging-standards    v0.1.0

1 skill found.
```

The example represents the intended presentation and must be adapted to the existing terminal UI.

## 12. Info Command

The `hazforge info` command must display detailed information about a registered skill.

### 12.1. Latest Version

```bash
hazforge info java-api-logging-standards
```

Display:

- Skill identifier.
- Latest published version.
- Available versions.
- Selected version.
- Immutable Git commit reference.
- Version-specific repository path.

### 12.2. Specific Version

```bash
hazforge info java-api-logging-standards@0.1.0
```

Resolve the requested exact version using the registry.

Display the commit and path associated with that specific version.

Do not resolve historical versions using the current repository HEAD.

Do not substitute an unavailable requested version with the latest version.

### 12.3. Version Ordering

Available versions must be displayed using Semantic Versioning precedence rather than lexicographical ordering.

Reuse existing version validation utilities when applicable.

### 12.4. Example Output

```text
Skill Information

Ancient knowledge awaits within every rune.

  ID:                java-api-logging-standards
  Latest version:    0.1.0
  Selected version:  0.1.0
  Available versions:
    - 0.1.0

  Commit:            <full-git-commit-sha>
  Path:              java-api-logging-standards
```

Do not invent metadata that is not provided by the official registry.

## 13. Interactive Menu Integration

Extend the existing interactive main menu with a `Skills` entry.

Example:

```text
What shall we forge today?

  Initialize Anvil
  Skills
  Help
  About
  Exit
```

When the developer selects `Skills`, display the contextual thematic message:

```text
Ancient runes hold the knowledge to shape your forge.
```

The Skills submenu must provide:

```text
Skills

  Browse available skills
  Search skills
  View skill information
  Back
```

Reuse the same application use cases used by the public commands.

Do not duplicate business logic between interactive and command-based execution.

Returning to the previous menu must not terminate the CLI.

Do not expose installation, update, removal, or agent configuration options before their functionality is implemented.

## 14. Thematic Identity

Preserve the Dark Fantasy visual identity established in Task 0003.

Maintain the following thematic vocabulary:

| Technical term | Thematic representation |
|---|---|
| Skills | Runes |
| Agents | Master Smiths |
| Manifest | Anvil |
| Project | Forge |
| Developer | Master of the Forge |

Technical terminology must remain unchanged in:

- Public commands.
- Menu labels.
- Source code.
- Schemas.
- Manifest properties.
- Technical documentation.

Thematic terminology must be used exclusively for contextual messages and visual presentation.

### 14.1. Contextual Messages

**Entering the Skills menu**

```text
Ancient runes hold the knowledge to shape your forge.
```

**Retrieving the registry**

```text
Unveiling the ancient runes...
```

**Successful registry retrieval**

```text
The runes have answered your call.
```

**Viewing skill information**

```text
Every rune carries the wisdom of its creator.
```

**No matching skills**

```text
No runes answer your call.
```

Always accompany thematic messages with clear technical information when necessary.

Reuse the existing thematic message module.

Do not introduce duplicated or hardcoded thematic messages throughout the application.

Do not display decorative messages in CI or non-interactive environments.

## 15. Terminal Experience

Preserve:

- Dark Fantasy typography.
- Decorative borders.
- Norse runes.
- Existing Hazforge color palette.
- Terminal width handling.
- ASCII fallback.
- `NO_COLOR` support.
- Existing interactive components.
- Standard output and standard error conventions.

Use Clack loading indicators during interactive registry requests when appropriate.

Loading indicators must always terminate after success, failure, or cancellation.

Do not introduce artificial delays.

Non-interactive execution must remain concise and deterministic.

## 16. Architecture

Preserve the existing modular architecture.

Suggested structure:

```text
src/
├── commands/
│   ├── search.ts
│   └── info.ts
├── application/
│   ├── search-skills.ts
│   └── get-skill-info.ts
├── domain/
│   └── registry.ts
├── infrastructure/
│   └── registry/
│       ├── registry-client.ts
│       └── registry-config.ts
├── schemas/
│   └── registry.schema.ts
└── ui/
    ├── skills-menu.ts
    └── forge-messages.ts
```

This structure is illustrative and must be reconciled with the existing repository architecture.

### Responsibilities

- **Commands:** CLI arguments, options, and entry points.
- **Application:** registry discovery and skill information use cases.
- **Domain:** registry contracts and versioning rules.
- **Infrastructure:** HTTP communication and remote data retrieval.
- **Schemas:** registry validation.
- **UI:** terminal presentation, menus, and thematic messages.

Keep HTTP communication independent of presentation logic.

Keep registry validation independent of filesystem operations.

Create only modules that are effectively used.

Avoid speculative abstractions and unnecessary dependencies.

## 17. Registry Session Reuse

Avoid unnecessary repeated requests during a single command or interactive operation.

The registry may be reused in memory during the current CLI session.

Do not implement persistent disk caching.

Do not create cache directories or global configuration files.

Define and document how registry data is refreshed during interactive sessions.

Never silently substitute invalid remote registry data with fabricated or outdated information.

## 18. Security

Treat the registry and all remote metadata as untrusted input.

The implementation must:

- Validate remote data before using it.
- Reject malformed registry structures.
- Reject unsafe repository paths.
- Prevent terminal control sequence injection.
- Preserve TLS verification.
- Enforce request timeouts.
- Enforce response size limits.
- Avoid executing remote content.
- Avoid exposing sensitive environment variables.
- Avoid modifying the local filesystem.

Git commit references and repository paths must be treated as metadata only.

Do not execute Git operations based on remote registry entries in this task.

## 19. Technology Stack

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

Evaluate whether existing utilities can support Semantic Versioning validation and comparison.

If an additional dependency is required, justify its purpose, maintenance status, compatibility, and impact on package size.

Do not replace existing technologies without authorization.

## 20. Unit Tests

Implement unit tests covering:

### Registry Schema

- Valid registry.
- Invalid registry.
- Missing required fields.
- Unsupported schema version.
- Duplicate skill identifiers.
- Duplicate JSON keys.
- Invalid skill identifiers.
- Invalid versions.
- Invalid Git commit references.
- Unsafe repository paths.
- Inconsistent latest version.
- Empty registry.

### Registry Client

- Successful HTTP response.
- Network failure.
- DNS failure.
- Request timeout.
- Request cancellation.
- HTTP 403.
- HTTP 404.
- HTTP 429.
- HTTP 500.
- Invalid JSON.
- Invalid registry schema.
- Response size limits.

### Search

- Listing all skills.
- Exact matching.
- Partial matching.
- Case-insensitive matching.
- Empty results.
- Deterministic ordering.

### Skill Information

- Latest version resolution.
- Exact version resolution.
- Unknown skill.
- Unknown version.
- Historical commit resolution.
- Historical path resolution.
- Semantic Versioning ordering.

### User Interface

- Skills submenu.
- Contextual thematic messages.
- Loading indicator lifecycle.
- Cancellation.
- Returning to the main menu.
- Non-interactive output.
- `NO_COLOR` support.
- Terminal control sequence sanitization.

## 21. Integration Tests

Validate the compiled CLI behavior for:

```bash
hazforge search
hazforge search java
hazforge search nonexistent
hazforge search --help

hazforge info java-api-logging-standards
hazforge info java-api-logging-standards@0.1.0
hazforge info nonexistent
hazforge info java-api-logging-standards@99.0.0
hazforge info --help
```

Validate:

- Standard output.
- Standard error.
- Exit codes.
- Registry unavailability.
- Request timeout.
- Invalid registry responses.
- Non-interactive execution.
- CI execution.
- `NO_COLOR`.
- Existing command compatibility.
- Execution without `anvil.json`.
- Preservation of existing `anvil.json` contents.
- Absence of unintended filesystem modifications.

Automated tests must use mocked HTTP responses or controlled local HTTP fixtures.

Tests must not depend on the availability of GitHub or the official remote registry.

An optional manual smoke test against the official registry may be performed and reported separately.

## 22. Documentation

Update existing documentation when applicable:

- `README.md`
- `README.pt-BR.md`
- `CHANGELOG.md`
- `AGENTS.md`

Document:

- Official registry integration.
- Registry architecture.
- Registry schema compatibility.
- Available commands.
- Search examples.
- Skill information examples.
- Exact version selection.
- Network requirements.
- Error handling.
- Interactive Skills menu.
- Thematic identity.
- Current limitations.

Maintain equivalence between English and Brazilian Portuguese documentation.

Record changes in the `Unreleased` section of `CHANGELOG.md`.

Update `AGENTS.md` only when introducing permanent project conventions.

## 23. Build and Distribution

Preserve the existing GitHub Releases distribution strategy.

Ensure that:

- The CLI build remains functional.
- The executable continues to work.
- Registry integration works through the compiled artifact.
- Package generation remains functional.
- Checksum generation remains functional.
- Existing workflows do not suffer regressions.
- Windows, Linux, and macOS compatibility is preserved.

Do not modify the release strategy without authorization.

## 24. Out of Scope

Do not implement:

- Skill installation.
- Skill downloads.
- Skill updates.
- Skill removal.
- Skill dependency resolution.
- Skill version ranges.
- Skill installation directories.
- Modification of `anvil.json`.
- `anvil.lock`.
- Agent integration.
- Master Smith configuration.
- Custom registries.
- Private registries.
- Registry authentication.
- Persistent caching.
- Global configuration files.
- Offline registry synchronization.
- Telemetry.
- Backend services.
- Databases.

This task must remain exclusively focused on read-only registry discovery.

## 25. Final Validation

Inspect `package.json` and execute the available project scripts, including the equivalents of:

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

Validate isolated installation of the compiled package in a temporary directory.

Execute the existing package and checksum generation workflows locally when supported.

Do not modify the user's global NPM installation.

Perform an optional manual smoke test against the official registry:

```bash
hazforge search
hazforge search java
hazforge info java-api-logging-standards
```

Report remote registry availability separately from automated test results.

Do not report the remote CI matrix as successful until it has been verified through GitHub Actions.

## 26. Acceptance Criteria

- [ ] Official registry contract inspected.
- [ ] Registry endpoint verified.
- [ ] Registry schema implemented.
- [ ] HTTP registry client implemented.
- [ ] Request timeout implemented.
- [ ] Request cancellation implemented.
- [ ] Remote response validation implemented.
- [ ] Registry security validation implemented.
- [ ] `hazforge search` implemented.
- [ ] Search filtering implemented.
- [ ] `hazforge info` implemented.
- [ ] Exact version resolution implemented.
- [ ] Historical commit resolution implemented.
- [ ] Historical path resolution implemented.
- [ ] Semantic Versioning ordering implemented.
- [ ] Skills submenu implemented.
- [ ] Thematic Rune messages implemented.
- [ ] Existing terminal identity preserved.
- [ ] Existing logging system preserved.
- [ ] Non-interactive execution supported.
- [ ] No local manifest modifications.
- [ ] No unintended filesystem modifications.
- [ ] Unit tests passing.
- [ ] Integration tests passing.
- [ ] Existing tests preserved.
- [ ] Build functional.
- [ ] Packaging functional.
- [ ] Bilingual documentation updated.
- [ ] CHANGELOG updated.
- [ ] Cross-platform compatibility preserved.

## 27. Delivery

Provide a final report in Brazilian Portuguese containing:

- Implementation summary.
- Base branch and feature branch.
- Registry contract analysis.
- Registry endpoint.
- Resulting architecture.
- Created and modified files.
- Technical decisions.
- Added dependencies, if any.
- Security considerations.
- Test results.
- Test coverage.
- Search command preview.
- Info command preview.
- Interactive Skills menu preview.
- Build and packaging results.
- Manual registry smoke test results.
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

The version update to `0.0.3` must occur only after the implementation has been reviewed and approved by the project owner.

## 28. Implementation Notes

The official Hazforge Skills Registry must remain the authoritative source for published skill versions and immutable release references.

The registry contract illustrated in this task is provisional until verified against the actual repository.

The proposed module structure, in-memory registry reuse, search behavior, and terminal presentation must be reconciled with the existing implementation.

Report any necessary deviations before proceeding.

Do not anticipate the responsibilities of Task 0005 — Skill Manager.

The purpose of this task is to discover the runes, not to engrave them.

*Ancient runes hold the knowledge. The forge awaits your command.*
