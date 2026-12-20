# Task 0005 — Skill Manager

## 1. Identification

- **Project:** Hazforge CLI
- **Task:** 0005
- **Feature:** Skill Manager
- **Branch:** `feat/skill-manager`
- **Base branch:** `main`
- **Current version:** `0.0.3`
- **Target version:** `0.0.4`
- **Status:** Implemented locally; version 0.0.4 approved by owner; no official release published
- **Dependency:** Task 0004 — Registry Integration
- **Thematic identity:** Runes

## 2. Background

This task specification describes the starting point and intended scope. Skill Manager is now implemented locally on `feat/skill-manager`, with package version `0.0.4` explicitly approved by the owner; no official release has been published. See the [implementation report](0005-implementation-report.md) for the delivery and validation results.

Hazforge CLI currently provides an established technical foundation, a project manifest named `anvil.json`, a Dark Fantasy-inspired visual identity, and integration with the official skill registry.

Version `0.0.3` allows developers to discover skills, retrieve information, and identify published versions.

The next milestone is to implement effective skill management, allowing developers to install, update, remove, and restore skills directly within their projects.

Hazforge must operate exclusively as a skill management and distribution tool.

The interpretation and execution of skills remain the responsibility of the AI agent.

In this release, OpenAI Codex will be the only officially supported agent.

## 3. Objective

Implement project-local skill management using the official Hazforge Registry as the distribution source.

Install skills directly into the directory natively recognized by Codex:

`.agents/skills/`

Ensure that installed versions are recorded in `anvil.json`, maintaining consistency between declared dependencies and installed content.

Do not implement integrations with AI APIs, SDKs, or models.

## 4. Preparation

Before starting implementation:

- Read the entire `AGENTS.md` file.
- Review all previous tasks.
- Analyze the existing project architecture.
- Analyze the current Registry integration.
- Analyze the Anvil Manifest schema.
- Review existing terminal UI components.
- Review the logging system.
- Review testing and distribution strategies.
- Inspect the current Git working tree.
- Preserve existing local changes.
- Fetch updated remote references.
- Confirm that Task 0004 has been merged into `main`.

Create the following branch:

`feat/skill-manager`

The branch must originate from the updated `main` branch and include all previously delivered functionality.

If unexpected changes, inconsistencies, or compatibility issues are identified, report them before proceeding.

## 5. Supported Scope

### 5.1. Supported Agent

This release must officially support only:

- OpenAI Codex.

Agent support consists exclusively of making skills available in the directory natively recognized by Codex.

The implementation must not require:

- Codex authentication.
- OpenAI subscription verification.
- OpenAI API consumption.
- Codex execution.
- Codex installation verification.
- AI model configuration.

Hazforge must operate independently of whether Codex is installed or running.

### 5.2. Installation Scope

Skills must be installed exclusively within the local project.

Official installation directory:

`.agents/skills/`

Do not implement:

- Global installation.
- Installation within the user's home directory.
- A `--global` option.
- A `.hazforge` directory.
- Directories specific to other agents.
- Multi-agent adapters.

## 6. Project Structure

After installing a skill, the expected project structure is:

```text
my-project/
├── .agents/
│   └── skills/
│       └── java-api-logging-standards/
│           ├── SKILL.md
│           ├── references/
│           ├── scripts/
│           └── assets/
├── anvil.json
└── src/
```

The `references`, `scripts`, and `assets` directories are optional and must only exist when included in the published skill version.

Preserve the original skill directory structure.

Do not install only `SKILL.md` when additional files are required by the skill.

The `.agents/skills/` directory may contain skills installed manually or by other tools.

Hazforge must not assume ownership of the entire directory.

## 7. Anvil Manifest

The `anvil.json` file must remain the source of truth for declared project dependencies.

Example:

```json
{
  "schemaVersion": 1,
  "name": "my-project",
  "version": "0.0.1",
  "description": "",
  "agents": ["codex"],
  "skills": {
    "java-api-logging-standards": "0.1.0",
    "docker-best-practices": "0.1.0"
  }
}
```

The skill identifiers and versions above are illustrative and must correspond to actual published Registry entries when used.

### 7.1. Versioning

Skill versions must be recorded using exact Semantic Versioning values.

Valid example:

```json
"java-api-logging-standards": "0.1.0"
```

Do not implement:

- Version ranges.
- Wildcards.
- `^` or `~` prefixes.
- Transitive dependencies.
- Automatic dependency conflict resolution.

### 7.2. Agents Field

Preserve the existing `agents` field.

The official identifier for the supported agent is:

`codex`

During a successful skill installation, add `codex` to the `agents` field if it is not already present.

Do not duplicate agent identifiers.

Preserve other valid existing agent identifiers without implementing functional support for them.

Removing a skill must not automatically remove the `codex` identifier.

### 7.3. Compatibility

Preserve the existing Anvil Manifest schema.

Do not change the schema version without a demonstrated technical requirement and explicit project owner approval.

Preserve all unrelated manifest fields during management operations.

Do not modify the project's `version` field when installing, updating, or removing skills.

The project version is independent of the Hazforge CLI version.

## 8. Project Resolution

Skill management commands must operate within the directory containing `anvil.json`.

For this release, the current working directory must be considered the project root.

Do not implement automatic parent-directory manifest discovery.

Before performing any management operation:

- Verify that the manifest exists.
- Validate the manifest structure.
- Validate the project directory.
- Verify all operation-specific prerequisites.

If the manifest does not exist, display a clear error message:

```text
Anvil Manifest not found.

Run 'hazforge init' to initialize your project.
```

Do not automatically initialize a project during skill installation.

The existing `search` and `info` commands must continue to operate independently of an Anvil Manifest.

## 9. Commands

Implement the following commands:

```bash
hazforge add <skill>
hazforge add <skill>@<version>

hazforge remove <skill>

hazforge update <skill>
hazforge update

hazforge install

hazforge list
```

All commands must provide documentation through the `--help` option.

Preserve existing commands:

```bash
hazforge init
hazforge search
hazforge info
```

Preserve existing global options, including `--debug`.

## 10. Add Command

The `add` command is responsible for installing a new skill and registering it in the Anvil Manifest.

### 10.1. Latest Version Installation

```bash
hazforge add java-api-logging-standards
```

The command must:

1. Validate the Anvil Manifest.
2. Retrieve the official Registry.
3. Identify the requested skill.
4. Resolve the version referenced by the `latest` field.
5. Resolve the immutable commit associated with that version.
6. Resolve the skill directory path at that commit.
7. Download the skill content.
8. Validate the downloaded content.
9. Install the skill into `.agents/skills/`.
10. Record the exact version in the manifest.
11. Display the operation result.

### 10.2. Specific Version Installation

```bash
hazforge add java-api-logging-standards@0.1.0
```

Install exactly the requested version.

Do not silently replace an unavailable version with the latest published version.

### 10.3. Previously Declared Skills

If the skill is already declared with the same version and its installation directory exists, report that it is already installed without performing unnecessary downloads or modifications.

If the skill is declared but its installation directory is missing, allow restoration of the declared version.

If a different version is requested for an already declared skill, require the use of the `update` command for version changes.

Do not perform silent upgrades or downgrades.

### 10.4. Expected Output

```text
Forging your rune...

✔ Anvil Manifest validated.
✔ Skill version resolved: 0.1.0.
✔ Skill downloaded and validated.
✔ Skill installed.
✔ Anvil Manifest updated.

java-api-logging-standards@0.1.0 installed.

A new rune has been engraved into your anvil.
```

## 11. Remove Command

The `remove` command is responsible for removing a skill managed by Hazforge.

```bash
hazforge remove java-api-logging-standards
```

The command must:

1. Validate the Anvil Manifest.
2. Verify that the skill is declared.
3. Resolve its installation directory.
4. Check for local modifications.
5. Safely remove the managed content.
6. Remove the corresponding manifest declaration.
7. Display the operation result.

Registry access must not be required merely to resolve the skill declaration or its installation path.

However, Registry access may be required to verify the integrity of existing files before performing destructive operations, as defined in Section 20.

If the skill directory is already missing, allow removal of the inconsistent manifest declaration.

Do not remove:

- Skills not declared in the manifest.
- The entire `.agents/` directory.
- The entire `.agents/skills/` directory.
- Files belonging to other tools.
- Codex configuration files.
- Files outside the skill installation directory.

If modified files or files whose ownership cannot be safely established are identified, abort the operation and display an explanatory message.

### 11.1. Expected Output

```text
✔ Skill removed.
✔ Anvil Manifest updated.

java-api-logging-standards removed.

The rune fades into ashes.
```

## 12. Update Command

The `update` command is responsible for updating skills declared in the Anvil Manifest.

### 12.1. Individual Update

```bash
hazforge update java-api-logging-standards
```

The command must:

- Identify the currently declared version.
- Resolve the `latest` version from the Registry.
- Compare versions using Semantic Versioning.
- Download the new version.
- Validate the downloaded content.
- Safely replace the previous installation.
- Update the version recorded in the manifest.

### 12.2. Update All Skills

```bash
hazforge update
```

The command must evaluate all skills declared in the manifest.

Retrieve the Registry only once per operation whenever possible.

Display a summary containing:

- Updated skills.
- Skills already up to date.
- Skills not found in the Registry.
- Skills that failed to update.

Each individual update must preserve consistency between the installed content and the manifest.

If an update fails, preserve the previous version of that skill.

Successfully completed updates may remain applied.

Return a non-zero exit code if any update fails.

### 12.3. Unnecessary Updates

If the declared version matches the latest published version and the installation exists, avoid unnecessary downloads.

If the installation is missing, instruct the developer to restore it using the `install` command.

Do not automatically downgrade a skill if the Registry's `latest` version is lower than the declared version.

### 12.4. Expected Output

```text
Updating java-api-logging-standards...

Previous version: 0.1.0
New version:      0.2.0

✔ Skill updated.
✔ Anvil Manifest updated.

The rune has been reforged.
```

## 13. Install Command

The `install` command is responsible for restoring skills declared in the Anvil Manifest.

```bash
hazforge install
```

Its behavior should resemble traditional dependency managers.

The command must:

1. Validate the Anvil Manifest.
2. Identify all declared skills.
3. Retrieve the official Registry.
4. Resolve the exact declared versions.
5. Identify missing installations.
6. Download and validate the required content.
7. Install missing skills.
8. Display an operation summary.

Do not automatically update declared versions.

Do not replace historical versions with the latest published version.

Do not introduce new skill dependencies into the manifest.

Do not remove undeclared skills.

If a skill is already present, do not automatically overwrite its content.

If inconsistencies are identified, report them without destroying local files.

If no skills are declared, report that there are no dependencies to install and return exit code zero.

### 13.1. Expected Output

```text
Restoring the runes of your forge...

✔ java-api-logging-standards@0.1.0 installed.
✔ docker-best-practices@0.1.0 installed.

2 skills installed.

The ancient runes have been restored.
```

## 14. List Command

The `list` command is responsible for displaying project skills and their local installation status.

```bash
hazforge list
```

The command must operate without an internet connection.

Display:

- Skill identifier.
- Declared version.
- Local installation status.
- Local installation path.

Minimum supported statuses:

| Status | Description |
|---|---|
| `Present` | Installation directory and required file are present. |
| `Missing` | Installation directory or required content is missing. |
| `Unmanaged` | Skill exists locally but is not declared in the manifest. |
| `Invalid` | Local structure is invalid or unsafe. |

The `Present` status must not imply cryptographic integrity verification or confirmation of the actual installed file version.

Such guarantees will be addressed by a future implementation.

### 14.1. Expected Output

```text
Skills

Behold the runes of your forge.

java-api-logging-standards  0.1.0  Present
docker-best-practices       0.1.0  Missing
custom-local-skill          -      Unmanaged

2 declared skills.
1 present.
1 missing.
1 unmanaged.
```

Unmanaged skills must be displayed for informational purposes only.

Do not modify the manifest during listing operations.

## 15. Registry Integration

Reuse the Registry integration implemented in Task 0004.

The official Registry must remain the source of truth for:

- Skill identifiers.
- Published versions.
- Latest versions.
- Immutable commit references.
- Version-specific skill paths.

Official repository:

https://github.com/MatheusFCardoso/hazforge-skills

Before implementation, analyze the actual repository structure and publication contract.

Do not duplicate existing version resolution logic.

Do not introduce custom registries.

Do not use the catalog's `main` branch as the download reference for published skill content.

## 16. Skill Download

Implement an infrastructure component responsible for retrieving skill content.

Downloads must exclusively use the immutable commit associated with the published version.

Evaluate the most appropriate strategy between:

- Downloading an archive associated with the immutable commit.
- Retrieving the file tree and downloading individual files.

The selected strategy must:

- Preserve the complete skill directory structure.
- Avoid unnecessary downloads.
- Respect GitHub rate limits.
- Require no authentication.
- Require no Git installation.
- Support Windows, Linux, and macOS.
- Use HTTPS.
- Reuse existing HTTP infrastructure when applicable.

Present the selected strategy and its technical justification before implementation.

Do not execute Git or shell commands to install skills.

Do not require external operating system dependencies.

## 17. Content Validation

Before installation, validate:

- Presence of `SKILL.md`.
- Directory structure.
- Required skill metadata according to the catalog contract.
- Compatibility between the registered identifier and skill metadata.
- File paths.
- File count.
- Individual file sizes.
- Total content size.
- Supported entry types.

Reuse existing skill metadata validation components when applicable.

Do not automatically modify the original skill content.

Do not execute scripts included in the package.

Do not interpret instructions contained in `SKILL.md` during installation.

All downloaded files must be treated exclusively as data.

## 18. Security

This task introduces filesystem write operations based on remote content.

Implement protections against:

- Path Traversal.
- Zip Slip, when archives are used.
- Absolute paths.
- Symbolic links.
- Hard links contained in archives.
- Special filesystem entries.
- Overwriting unmanaged files.
- Filenames incompatible with supported operating systems.
- Path collisions on case-insensitive filesystems.
- Excessively large content.
- Malicious archives.
- Terminal control sequence injection.
- HTTP redirects to unauthorized destinations.

Validate local destination directories, including their parent path components.

Do not follow symbolic links that could redirect operations outside the project.

Ensure that all filesystem operations remain within authorized directories.

Preserve TLS certificate validation.

Do not execute:

- Installation scripts.
- Installation hooks.
- Commands contained in skills.
- Downloaded executable files.
- Unnecessary external processes.

Installing a skill must not grant additional permissions to Codex or automatically execute its content.

## 19. Unmanaged Skill Protection

The `.agents/skills/` directory may contain manually installed skills.

Example:

```text
.agents/skills/
├── java-api-logging-standards/
├── custom-local-skill/
└── third-party-skill/
```

Hazforge must manage only skills declared in `anvil.json`.

If the requested skill already has an installation directory but is not declared in the manifest:

- Abort the installation.
- Report the conflict.
- Preserve all existing content.

Do not implement automatic adoption of existing skills.

Do not implement a `--force` option in this release.

Do not assume that a directory can be removed merely because its name matches a Registry skill identifier.

## 20. Local Modification Protection

Before replacing or removing an existing skill, verify whether its content matches the version declared in the Anvil Manifest.

Evaluate a comparison strategy using the original content retrieved from the immutable Registry reference.

The comparison may use hashes calculated during the operation without introducing a persistent lockfile.

Detect:

- Modified files.
- Additional files.
- Missing files.
- Unexpected directory structures.

Abort operations that could result in data loss.

Do not overwrite developer modifications.

If verification requires Registry access and the Registry is unavailable, do not perform destructive operations whose safety cannot be established.

Offline removal of a manifest declaration may remain supported when the corresponding installation directory is already missing.

Clearly document the limitations of this strategy.

## 21. Consistency and Transactional Operations

Installation, update, and removal operations must preserve consistency between:

- Installed content.
- Declared versions.
- Anvil Manifest.

### 21.1. Temporary Installation

Download and validate skill content in a temporary directory before committing the installation.

Temporary directories must be created securely and, when required for atomic moves, within the same filesystem as the destination.

Do not expose partially completed installations as valid skills.

### 21.2. Manifest Updates

Update `anvil.json` using an atomic write strategy compatible with supported operating systems.

Preserve the formatting conventions established in previous tasks.

Do not leave partially written JSON files.

### 21.3. Rollback

If an operation fails after modifying the filesystem:

- Restore the previous state whenever possible.
- Preserve the previous manifest version.
- Preserve previously installed content.
- Remove temporary files when safe.

If rollback also fails, display clear recovery instructions.

Do not suppress recovery failures.

### 21.4. Concurrency

Prevent simultaneous Hazforge operations from modifying the same project in conflicting ways.

Evaluate a temporary project-scoped mutual exclusion mechanism.

Do not confuse this mechanism with the future `anvil.lock` file.

Do not introduce permanent management directories.

### 21.5. Limitations

Do not claim absolute atomicity across multiple files and directories.

Document limitations involving abrupt process termination, operating system failures, and power interruptions.

## 22. Interactive Menu

Extend the existing Skills menu.

Proposed structure:

```text
Skills

Ancient runes hold the knowledge to shape your forge.

  Browse available skills
  Search skills
  View skill information
  Install a new skill
  Install project skills
  List project skills
  Update skills
  Remove a skill
  Back
```

### 22.1. Interactive Installation

Allow developers to:

- Browse available skills.
- Select a skill.
- Select the latest version or a specific version.
- Review the selected version.
- Confirm installation.

### 22.2. Interactive Updates

Allow developers to:

- Select an individual skill.
- Update all declared skills.
- Review current and target versions.
- Confirm updates.

### 22.3. Interactive Removal

Allow developers to:

- Select a managed skill.
- Review its identifier and version.
- Confirm removal.

Do not expose unmanaged skills as removal options.

### 22.4. Reusability

The interactive menu must use the same application use cases exposed by public CLI commands.

Do not duplicate business rules.

Preserve existing navigation and cancellation behavior.

## 23. Thematic Identity

Preserve the Dark Fantasy identity established in previous tasks.

| Technical term | Thematic representation |
|---|---|
| Skills | Runes |
| Agents | Master Smiths |
| Manifest | Anvil |
| Project | Forge |
| Developer | Master of the Forge |

Maintain technical terminology in commands, menus, schemas, source code, and technical documentation.

Use thematic terminology exclusively within visual experiences and contextual messages.

### 23.1. Thematic Messages

**Installation started**

"Forging your rune..."

**Installation completed**

"A new rune has been engraved into your anvil."

**Update completed**

"The rune has been reforged."

**Removal completed**

"The rune fades into ashes."

**Skill listing**

"Behold the runes of your forge."

**Restoration completed**

"The ancient runes have been restored."

**Skill already installed**

"This rune is already engraved."

**All skills up to date**

"Your runes stand at their finest."

Centralize thematic messages within the existing thematic message module.

Display success messages only after the corresponding operation has effectively completed.

Do not replace essential technical information with thematic messages.

## 24. Terminal Experience

Preserve:

- Dark Fantasy typography.
- Existing color palette.
- Decorative borders.
- Norse runes.
- Compatibility with different terminal widths.
- ASCII fallback.
- `NO_COLOR` support.
- Existing logging system.
- `--debug` option.
- Clack interactive components.

Use loading indicators during network and installation operations when appropriate.

Ensure that all loading indicators terminate on success, failure, or cancellation.

Do not introduce artificial delays.

In non-interactive environments:

- Do not request interactive input.
- Do not display animations or decorative messages.
- Produce clear and deterministic output.
- Preserve meaningful exit codes.

Commands explicitly executed with all required arguments must not require additional interactive confirmation.

## 25. Error Handling

Implement clear error messages for:

- Missing manifest.
- Invalid manifest.
- Unknown skill.
- Unknown version.
- Registry unavailability.
- Download failure.
- Timeout.
- Cancellation.
- Invalid content.
- Missing required files.
- Unsafe paths.
- Insufficient permissions.
- Insufficient disk space.
- Conflicts with unmanaged skills.
- Local modifications.
- Installation failures.
- Update failures.
- Removal failures.
- Manifest write failures.
- Concurrent operations.
- Rollback failures.

Reuse the existing logging system.

Do not display unnecessary stack traces during normal execution.

Preserve exit code `130` for cancellation.

Unsuccessful operations must return non-zero exit codes.

## 26. Architecture

Preserve the modular architecture established in previous tasks.

Suggested structure:

```text
src/
├── commands/
│   ├── add.ts
│   ├── remove.ts
│   ├── update.ts
│   ├── install.ts
│   ├── list.ts
│   └── skills-menu.ts
├── application/
│   ├── add-skill.ts
│   ├── remove-skill.ts
│   ├── update-skills.ts
│   ├── install-skills.ts
│   └── list-skills.ts
├── domain/
│   ├── registry.ts
│   └── skill.ts
├── infrastructure/
│   ├── registry/
│   ├── skills/
│   │   ├── skill-downloader.ts
│   │   ├── skill-installer.ts
│   │   └── skill-validator.ts
│   └── filesystem/
├── schemas/
└── ui/
```

This structure is illustrative and must be reconciled with the actual project architecture.

### 26.1. Responsibilities

- **Commands:** CLI arguments and options.
- **Application:** Use case orchestration.
- **Domain:** Business rules.
- **Infrastructure:** Networking, downloads, and filesystem operations.
- **Schemas:** Contract validation.
- **UI:** Presentation and developer interaction.

Avoid speculative abstractions.

Do not implement a generic multi-agent architecture.

Centralize the Codex installation path to allow future evolution without introducing unnecessary complexity in this release.

## 27. Technology Stack

Reuse the existing technology stack:

- Node.js 24 or higher, according to the project requirements.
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

Evaluate the need for additional dependencies for secure archive processing if the archive-based download strategy is selected.

Any additional dependency must have a technical justification considering:

- Security.
- Maintainability.
- Compatibility.
- Package size.
- Licensing.
- Distribution impact.

Do not replace existing technologies without authorization.

## 28. Unit Tests

Implement unit tests covering at least the following scenarios.

### 28.1. Installation

- Latest version installation.
- Specific version installation.
- Unknown skill.
- Unknown version.
- Previously installed skill.
- Declared skill with missing installation.
- Conflict with an unmanaged skill.
- Preservation of unrelated manifest fields.
- Registration of the `codex` agent.

### 28.2. Download and Validation

- Download using an immutable commit.
- Preservation of the complete skill structure.
- Timeout.
- Cancellation.
- Invalid content.
- Missing `SKILL.md`.
- File size limits.
- File count limits.
- Path Traversal.
- Symbolic links.
- Absolute paths.
- Filename collisions.

### 28.3. Updates

- Individual update.
- Collective update.
- Skill already up to date.
- Semantic Versioning comparison.
- Automatic downgrade prevention.
- Partial failure.
- Preservation of the previous version.
- Local modification protection.

### 28.4. Removal

- Managed skill removal.
- Undeclared skill.
- Missing installation directory.
- Unmanaged skill protection.
- Modified file protection.
- Preservation of unrelated directories.

### 28.5. Restoration

- Exact version restoration.
- Multiple skills.
- Manifest without dependencies.
- Existing installations.
- Partial failure.
- Historical versions.

### 28.6. Listing

- Present skills.
- Missing skills.
- Unmanaged skills.
- Invalid local structures.
- Offline execution.

### 28.7. Consistency

- Manifest write failure.
- Installation failure.
- Update failure.
- Removal failure.
- Rollback.
- Temporary file cleanup.
- Concurrent operations.

### 28.8. Terminal Interface

- Interactive navigation.
- Confirmation prompts.
- Cancellation.
- Thematic messages.
- Loading indicators.
- Non-interactive execution.
- `NO_COLOR` support.

## 29. Integration Tests

Validate the behavior of the compiled CLI:

```bash
hazforge init --yes

hazforge search java

hazforge add java-api-logging-standards

hazforge list

hazforge remove java-api-logging-standards

hazforge add java-api-logging-standards@0.1.0

hazforge update java-api-logging-standards

hazforge update

hazforge install

hazforge list
```

Additionally, validate:

- Execution without a manifest.
- Registry unavailability.
- Invalid manifest.
- Network failures.
- Filesystem write failures.
- Local file preservation.
- Installation conflicts.
- Unmanaged skills.
- Cancellation.
- Exit codes.
- Standard output and standard error.
- Compatibility with existing commands.

Use mocked HTTP responses or controlled fixtures.

Automated tests must not depend on GitHub availability.

Use isolated temporary directories.

Do not modify real projects or personal user directories.

## 30. Codex Validation

Perform a manual smoke test within a temporary project.

Expected workflow:

1. Initialize a project using Hazforge.
2. Install a published skill.
3. Verify the `.agents/skills/` directory structure.
4. Verify the presence of `SKILL.md`.
5. Verify the recorded version in `anvil.json`.
6. Open Codex within the project, if available.
7. Verify that the skill appears among the available skills.
8. Verify that the skill can be explicitly selected.

Example usage:

```text
$java-api-logging-standards
```

Codex must not become a dependency of automated tests.

Do not execute prompts that could incur costs or modify files without authorization.

If Codex is unavailable, report manual validation as pending.

Do not claim that functional compatibility has been tested without performing the corresponding validation.

## 31. Documentation

Update the following files when applicable:

- `README.md`.
- `README.pt-BR.md`.
- `CHANGELOG.md`.
- `AGENTS.md`.

Document:

- Skill management.
- Available commands.
- Project-local installation.
- Exclusive Codex support.
- The `.agents/skills/` directory.
- Specific version installation.
- Updates.
- Removal.
- Restoration.
- Listing.
- Local file protection.
- Failure behavior.
- Current limitations.
- Codex usage examples.

Maintain equivalence between English and Brazilian Portuguese documentation.

Record changes in the `Unreleased` section of `CHANGELOG.md`.

Update `AGENTS.md` only when establishing permanent project conventions.

## 32. Build and Distribution

Preserve the existing GitHub Releases distribution strategy.

Ensure:

- Successful build.
- Functional executable.
- Successful packaging.
- Checksum generation.
- Isolated package installation.
- Windows compatibility.
- Linux compatibility.
- macOS compatibility.
- Compatibility with Node.js versions defined in the CI matrix.

Do not modify the distribution strategy without authorization.

## 33. Out of Scope

Do not implement the following features in this task:

- Global installation.
- A `--global` option.
- A `.hazforge` directory.
- Claude Code support.
- Gemini CLI support.
- Cursor support.
- Support for other agents.
- Generic agent adapters.
- AI API integrations.
- Agent execution.
- Automatic skill script execution.
- Custom registries.
- Private registries.
- Authentication.
- Skill publishing.
- Persistent caching.
- Transitive dependencies.
- Version ranges.
- Explicit downgrades.
- A `--force` option.
- Automatic skill adoption.
- Background synchronization.
- Telemetry.
- Backend services.
- Databases.
- Graphical interfaces.
- Anvil Lock.

The implementation of `anvil.lock` will be addressed in Task 0006.

## 34. Final Validation

Inspect `package.json` and execute all applicable validation scripts, including the equivalents of:

```bash
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run build
npm test
npm run test:coverage
npm run test:installation
npm run pack:release
npm pack --dry-run

git diff --check
git status
```

Use the actual script names defined in the project.

Preserve existing tests.

Investigate regressions introduced by this implementation.

Do not reduce quality requirements or coverage thresholds to artificially obtain passing results.

Report pre-existing failures separately from failures introduced by this task.

Do not claim that the remote CI matrix has passed without verifying its actual results.

## 35. Acceptance Criteria

### Preparation

- [ ] Development branch created from updated `main`.
- [ ] Registry contract reviewed.
- [ ] Download strategy defined and justified.

### Core Functionality

- [ ] Immutable commit-based downloads implemented.
- [ ] Installation into `.agents/skills/` implemented.
- [ ] Exclusive Codex support maintained.
- [ ] Global installation not implemented.
- [ ] `add` command implemented.
- [ ] `remove` command implemented.
- [ ] `update` command implemented.
- [ ] `install` command implemented.
- [ ] `list` command implemented.
- [ ] Specific version installation implemented.
- [ ] Complete skill directory structure preserved.

### Security and Consistency

- [ ] Content validation implemented.
- [ ] Unsafe path protection implemented.
- [ ] Symbolic link protection implemented.
- [ ] Unmanaged skill protection implemented.
- [ ] Local modification protection implemented.
- [ ] Safe manifest updates implemented.
- [ ] Rollback implemented.
- [ ] Temporary file cleanup implemented.
- [ ] Concurrent operation protection implemented.

### Terminal Experience

- [ ] Interactive Skills menu updated.
- [ ] Thematic messages implemented.
- [ ] Existing visual identity preserved.
- [ ] Existing logging system preserved.

### Quality and Distribution

- [ ] Unit tests passing.
- [ ] Integration tests passing.
- [ ] Existing tests preserved.
- [ ] Build successful.
- [ ] Packaging successful.
- [ ] Bilingual documentation updated.
- [ ] CHANGELOG updated.
- [ ] Manual Codex validation result reported.
- [ ] Cross-platform compatibility preserved.

## 36. Delivery

Provide a comprehensive technical report in Brazilian Portuguese containing:

- Implementation summary.
- Base branch and development branch.
- Resulting architecture.
- Selected download strategy.
- Installation strategy.
- Local file protection strategy.
- Rollback strategy.
- Created and modified files.
- Additional dependencies.
- Technical decisions.
- Security considerations.
- Test results.
- Test coverage.
- Build results.
- Packaging results.
- CLI execution examples.
- Interactive menu preview.
- Codex validation results.
- Identified issues.
- Known limitations.
- Pending items.
- Final Git working tree status.

Keep all changes local for review.

Do not perform:

- Commits.
- Pushes.
- Merges.
- Tag creation.
- Release creation.
- Package publishing.
- Automatic Hazforge CLI version changes.

The version must only be updated to `0.0.4` after explicit review and approval from the project owner.

## 37. Final Considerations

Hazforge must remain a simple, secure, and independent tool.

Its responsibility is to distribute and manage skills.

Codex is responsible for discovering, interpreting, and using installed skills.

Do not prematurely implement functionality planned for future tasks.

The objective of this release is to allow developers to initialize a project, discover a skill, install it, and use it directly within Codex.

Preserve the technical quality, security, maintainability, and thematic identity established throughout previous releases.

---

**The runes have been discovered. Now, let the forging begin.**
