# Task 0006 — Terminal Visual Refinement

## 1. Identification

- **Project:** Hazforge CLI
- **Task:** 0006
- **Feature:** Terminal Visual Refinement
- **Branch:** `feat/terminal-visual-refinement`
- **Base branch:** `feat/skill-manager`
- **Expected current version:** `0.0.4`
- **Target version:** `0.0.5`
- **Dependency:** Task 0005 — Skill Manager
- **Status:** Approved by owner; CLI version 0.0.5 authorized; local package closure and commit authorized; no official release published

## 2. Background

Hazforge CLI provides a Dark Fantasy-inspired visual identity featuring custom typography, Norse runes, thematic colors, and forge-related messages.

With the implementation of the Skill Manager, Hazforge now supports skill installation, updates, removal, and restoration.

However, thematic messages are still displayed similarly to technical logging messages, reducing their visual impact.

Additionally, operations involving Registry communication, downloads, and Anvil Manifest modifications can benefit from visual progress indicators.

This task aims to refine the terminal experience without modifying existing business rules.

## 3. Objectives

- Strengthen the Dark Fantasy visual identity.
- Implement operation-specific runes.
- Implement state-specific runes.
- Highlight thematic messages using contextual colors and bold typography.
- Separate thematic messages from technical logging.
- Implement loading animations.
- Display progress during skill management operations.
- Visually represent Anvil Manifest modifications.
- Standardize the visual experience across commands.
- Improve the interactive menu experience.
- Preserve cross-platform compatibility.

## 4. Preparation

Before starting implementation:

- Read the entire `AGENTS.md` file.
- Review all previous tasks.
- Analyze existing terminal UI components.
- Analyze the logging system.
- Analyze the thematic message module.
- Analyze existing loading indicators.
- Review the workflows implemented by the Skill Manager.
- Inspect the current Git working tree.
- Preserve existing local changes.
- Fetch updated remote references.
- Confirm that `feat/skill-manager` contains the completed Task 0005 implementation and compare it with its updated remote reference.
- Confirm the current project version.

Create the following branch:

`feat/terminal-visual-refinement`

The development branch must originate from `feat/skill-manager`, the most up-to-date branch containing the completed Task 0005 implementation, as explicitly directed by the project owner. Do not use `main` as the base for this task.

If inconsistencies or unexpected changes are identified, report them before proceeding.

## 5. Visual Identity

Preserve the thematic identity established in previous tasks.

| Technical term | Thematic representation |
|---|---|
| Skills | Runes |
| Agents | Master Smiths |
| Manifest | Anvil |
| Project | Forge |
| Developer | Master of the Forge |

Maintain technical terminology in commands, menus, schemas, source code, and technical documentation.

Use thematic terminology exclusively in contextual messages and visual presentation.

## 6. Color Palette

Reuse and centralize the existing color palette.

| Name | Color | Hexadecimal |
|---|---|---|
| Forge Gold | Gold | `#FFCA79` |
| Forge Orange | Orange | `#FF8C00` |
| Ember | Ember Orange | `#DF792E` |
| Dark Ember | Dark Red | `#8C3018` |
| Bronze | Bronze | `#BD783B` |
| Steel | Steel Gray | `#A8A29E` |
| Ash | Ash Gray | `#78716C` |

Extend the palette with semantic colors for operational states.

| State | Hexadecimal |
|---|---|
| Success | `#86C99A` |
| Error | `#F87171` |
| Warning | `#EAB308` |
| Cancelled | `#93C5FD` |

Semantic colors must remain visually distinguishable.

Do not rely exclusively on color to communicate operational states.

## 7. Operation-Specific Runes

Each command must have a characteristic rune.

| Command | Rune | Name | Thematic association |
|---|---|---|---|
| `init` | ᛞ | Dagaz | New beginnings |
| `search` | ᚱ | Raidho | Journey and discovery |
| `info` | ᚨ | Ansuz | Knowledge |
| `add` | ᚷ | Gebo | Acquisition |
| `update` | ᚲ | Kenaz | Fire and transformation |
| `remove` | ᚺ | Hagalaz | Disruption |
| `install` | ᛃ | Jera | Cycles and renewal |
| `list` | ᛗ | Mannaz | Community |

These associations are artistic interpretations inspired by the Elder Futhark alphabet.

Do not randomly select runes.

The characteristic rune must remain consistent throughout the corresponding operation.

## 8. State-Specific Runes

In addition to operation-specific runes, implement dedicated runes for operational states.

| State | Rune | Name |
|---|---|---|
| Generic success | ᚹ | Wunjo |
| Error | ᚾ | Nauthiz |
| Warning | ᚦ | Thurisaz |
| Cancellation | ᛁ | Isa |

For successfully completed operations, prioritize the characteristic rune associated with the command.

Use Wunjo for generic success messages that are not associated with a specific operation.

For errors, warnings, and cancellations, use the rune corresponding to the reported state.

Do not replace technical messages with thematic messages.

## 9. Thematic Messages

Thematic messages must receive visual treatment independently of the logging system.

Apply:

- Bold typography.
- Contextual colors.
- Corresponding runes.
- Appropriate spacing.
- Consistent visual hierarchy.

Do not use technical logging prefixes such as `Info:` or `Success:` for purely thematic messages.

### 9.1. Initialization

**ᛞ A new forge has awakened.**

### 9.2. Search

**ᚱ Seeking the ancient runes...**

### 9.3. Skill Information

**ᚨ Unveiling the knowledge within.**

### 9.4. New Skill Installation

**ᚷ A new rune has been engraved into your anvil.**

### 9.5. Skill Update

**ᚲ The rune has been reforged.**

### 9.6. Skill Removal

**ᚺ The rune fades into ashes.**

### 9.7. Skill Restoration

**ᛃ The ancient runes have been restored.**

### 9.8. Skill Listing

**ᛗ Behold the runes of your forge.**

### 9.9. Skill Already Installed

**ᚷ This rune is already engraved.**

### 9.10. All Skills Up to Date

**ᚹ Your runes stand at their finest.**

### 9.11. Error

**ᚾ The flames of the forge have faltered.**

### 9.12. Warning

**ᚦ Beware, Master of the Forge.**

### 9.13. Cancellation

**ᛁ The flames have been silenced.**

Preserve thematic messages previously approved in earlier tasks.

Centralize new messages within the existing thematic message module.

Do not introduce random phrases that could compromise visual consistency.

## 10. Separation Between Logging and Presentation

The logging system must remain responsible for technical information and diagnostics.

The presentation layer must be responsible for:

- Thematic messages.
- Runes.
- Colors.
- Bold typography.
- Loading indicators.
- Spacing.
- Visual summaries.

Preserve existing logging levels.

Preserve the `--debug` option.

Do not modify the functional behavior of logging solely to achieve visual improvements.

Do not introduce ANSI escape sequences directly into business rules.

## 11. Loading Animations

Implement animated loading indicators during operations involving asynchronous processing, external services, or filesystem modifications.

Prioritize loading components provided by Clack and the existing terminal UI infrastructure.

Evaluate a custom implementation only if existing components cannot satisfy the requirements.

### 11.1. Animation Style

Each animation must combine:

- The characteristic rune associated with the operation.
- An animated loading indicator.
- A contextual color.
- A message representing the current processing stage.

Example animation frames:

```text
⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏
```

Example presentation:

```text
ᚷ ⠋ Downloading skill files...
```

The characteristic rune must remain stationary while the loading indicator animates.

Avoid excessively distracting animations that could compromise readability.

### 11.2. Animation Lifecycle

Loading indicators must support:

- Initialization.
- Message updates.
- Successful completion.
- Error completion.
- Cancellation.
- Resource cleanup.

Do not leave timers or loading indicators active after an operation completes.

Ensure that the cursor and terminal state are properly restored.

### 11.3. Animation Duration

Animations must reflect the actual duration of the operation.

Do not introduce artificial delays.

Do not use sleep operations to prolong visual presentation.

Instantaneous operations may display their results directly.

### 11.4. Actual Progress

Update loading messages according to the actual processing stages.

Do not simulate nonexistent stages.

Do not display fabricated percentages.

Use determinate progress bars only when actual total progress information is available.

When total progress cannot be determined, use an indeterminate spinner.

## 12. Skill Installation Animation

During execution of the `add` command, visually represent applicable processing stages.

```text
ᚷ ⠋ Retrieving the registry...
ᚷ ⠙ Resolving skill version...
ᚷ ⠹ Downloading skill files...
ᚷ ⠸ Validating skill content...
ᚷ ⠼ Installing the rune...
ᚷ ⠴ Engraving the Anvil Manifest...
```

The lines above represent successive loading indicator states, not necessarily multiple simultaneous terminal lines.

Expected successful output:

```text
✔ docker-best-practices@0.1.0 installed.
✔ Anvil Manifest updated.

ᚷ A new rune has been engraved into your anvil.
```

Display the thematic success message only after both skill installation and manifest modification have successfully completed.

## 13. Anvil Manifest Modification Animation

Introduce a dedicated visual identity for operations that write to `anvil.json`.

Use messages associated with engraving knowledge into the Anvil.

Proposed messages:

```text
Forging the Anvil Manifest...
Engraving the Anvil Manifest...
Reforging the Anvil Manifest...
Updating the Anvil Manifest...
```

Select the appropriate message according to the operation context.

### 13.1. Initialization

```text
ᛞ ⠋ Forging the Anvil Manifest...
✔ anvil.json successfully forged.
```

### 13.2. Installation

```text
ᚷ ⠋ Engraving the Anvil Manifest...
✔ Anvil Manifest updated.
```

### 13.3. Update

```text
ᚲ ⠋ Reforging the Anvil Manifest...
✔ Anvil Manifest updated.
```

### 13.4. Removal

```text
ᚺ ⠋ Updating the Anvil Manifest...
✔ Anvil Manifest updated.
```

Preserve existing atomic write, consistency, and rollback mechanisms.

Do not modify the Anvil Manifest schema.

Do not display successful write confirmation before persistence has effectively completed.

## 14. Skill Restoration Animation

During execution of the `install` command, display the actual restoration progress.

Example:

```text
ᛃ Restoring the runes of your forge...

✔ Anvil Manifest validated.
✔ Registry retrieved.

[1/2] ✔ docker-best-practices@0.1.0
[2/2] ⠋ java-api-logging-standards@0.1.0
```

Expected successful output:

```text
2 skills installed.
0 failures.

ᛃ The ancient runes have been restored.
```

Display counters based on the actual number of processed skills.

Distinguish between:

- Successfully installed skills.
- Previously installed skills.
- Failed installations.

Do not display an overall success message when partial failures have occurred.

## 15. Skill Update Animation

During execution of the `update` command, visually represent:

- Retrieval of published versions.
- Version comparison.
- New version download.
- Content validation.
- Safe file replacement.
- Anvil Manifest modification.

Example:

```text
ᚲ Reforging your rune...

docker-best-practices
0.1.0 → 0.2.0

ᚲ ⠋ Downloading the new rune...
```

Expected successful output:

```text
✔ docker-best-practices@0.2.0 updated.
✔ Anvil Manifest updated.

ᚲ The rune has been reforged.
```

For collective updates, display actual progress counters and a final summary.

Preserve the existing partial success behavior.

## 16. Skill Removal Animation

During execution of the `remove` command, visually represent actual processing stages.

```text
ᚺ ⠋ Checking local modifications...
ᚺ ⠙ Removing skill files...
ᚺ ⠹ Updating the Anvil Manifest...
```

Expected successful output:

```text
✔ docker-best-practices@0.1.0 removed.

ᚺ The rune fades into ashes.
```

Do not display animations suggesting that files are being removed before the required safety checks have completed.

## 17. Error Presentation

Standardize the presentation of technical errors.

Example:

```text
ᚷ ⠋ Retrieving the registry...

✖ Error: Registry connection timed out.

ᚾ The flames of the forge have faltered.
```

Technical error messages must remain clear and informative.

Provide recovery information when applicable.

When rollback occurs, display its actual result.

Do not claim that the project remained unchanged when successful recovery cannot be confirmed.

Preserve existing exit codes.

## 18. Warning Presentation

Use the Thurisaz rune and the semantic warning color.

Example:

```text
⚠ Warning: Local modifications detected.

ᚦ Beware, Master of the Forge.
```

Do not replace technical explanations with thematic messages.

Avoid repeating decorative messages for multiple warnings within the same operation.

## 19. Cancellation

Immediately terminate active loading indicators when an operation is cancelled.

Preserve cancellation behavior established in previous tasks.

Example:

```text
Operation cancelled.

ᛁ The flames have been silenced.
```

Do not display success messages after cancellation.

Preserve exit code `130` when applicable.

## 20. Listing Refinement

Improve the visual presentation of results produced by:

- `hazforge search`
- `hazforge info`
- `hazforge list`

Standardize:

- Headers.
- Spacing.
- Alignment.
- Skill identifier highlighting.
- Version highlighting.
- Installation states.
- Summaries.
- Visual separators.

Example:

```text
ᛗ Behold the runes of your forge.

SKILL                       VERSION   STATUS
─────────────────────────────────────────────
docker-best-practices       0.1.0     Present
java-api-logging-standards  0.1.0     Present

2 declared skills.
2 present.
```

Use semantic colors for existing installation states.

Do not modify the functional criteria used to classify skills.

## 21. Interactive Menu

Refine the visual presentation of the main menu and the Skills menu.

Preserve:

- Dark Fantasy banner.
- Existing navigation.
- Existing menu options.
- Confirmation behavior.
- Cancellation behavior.

Apply contextual runes to menu options when they do not compromise readability.

Standardize the presentation of operations initiated through interactive menus and direct CLI commands.

Do not duplicate visual components.

## 22. Visual Architecture

Centralize thematic styles and configurations.

Evaluate an organization similar to:

```text
src/
└── ui/
    ├── theme/
    │   ├── forge-colors.ts
    │   ├── forge-runes.ts
    │   └── forge-theme.ts
    ├── components/
    │   ├── forge-spinner.ts
    │   ├── forge-message.ts
    │   ├── forge-status.ts
    │   └── forge-summary.ts
    └── messages/
        └── forge-messages.ts
```

This structure is illustrative.

Reconcile the proposed structure with the actual project architecture.

Avoid creating redundant modules when equivalent responsibilities are already implemented.

The presentation layer must consume actual operation events or progress information.

If application use cases need to expose progress events, introduce minimal changes that remain independent of presentation technologies.

Do not introduce terminal UI dependencies into business rules.

## 23. Compatibility

Ensure compatibility with:

- Windows.
- PowerShell.
- Windows Terminal.
- Linux.
- macOS.
- Different terminal widths.
- Terminals without adequate Unicode support.
- Terminals without color support.
- Non-interactive environments.

Preserve `NO_COLOR` support.

Implement ASCII fallbacks for runes, symbols, and loading indicators when necessary.

Example ASCII spinner frames:

```text
| / - \
```

Do not depend exclusively on custom fonts installed within the operating system.

Preserve the existing distribution strategy.

## 24. Non-Interactive Execution

In non-interactive environments:

- Do not execute animations.
- Do not hide the cursor.
- Do not use terminal control sequences to rewrite lines.
- Do not display decorative thematic messages.
- Preserve essential technical information.
- Preserve existing exit codes.
- Produce deterministic output.

Do not compromise CI/CD pipelines, redirected output, or automated workflows.

The enhanced visual experience must primarily target interactive terminals.

## 25. Performance

Visual improvements must not compromise Hazforge performance.

Do not introduce:

- Artificial delays.
- Unnecessary visual processing.
- Permanent timers.
- Animations that continue after operations complete.
- Excessively large dependencies.

Avoid unnecessarily frequent terminal updates.

When custom animation timing is required, evaluate an initial frame interval of approximately 80 to 120 milliseconds.

## 26. Dependencies

Prioritize reuse of existing libraries:

- Chalk.
- Clack.
- Commander.js.
- Figlet.
- Gradient String.
- Native Node.js APIs.

Any additional dependency must have a technical justification.

Do not introduce animation libraries when the existing infrastructure is sufficient.

## 27. Tests

Implement unit and integration tests covering at least the following scenarios.

### 27.1. Thematic Identity

- Operation-specific rune mapping.
- State-specific rune mapping.
- Contextual color application.
- Bold typography application.
- Separation between technical logging and thematic messages.

### 27.2. Loading Indicators

- Indicator initialization.
- Indicator message updates.
- Successful completion.
- Error completion.
- Cancellation.
- Timer cleanup.
- Cursor restoration.
- Progress based on actual operation events.
- Absence of fabricated percentages.
- Absence of artificial delays.

### 27.3. Operational Presentation

- Individual skill operations.
- Collective skill operations.
- Partial failures.
- Anvil Manifest modification messages.
- Rollback messages.
- Error presentation.
- Warning presentation.
- Cancellation presentation.

### 27.4. Terminal Compatibility

- `NO_COLOR` support.
- ASCII fallback.
- Non-interactive execution.
- Different terminal widths.
- Preservation of existing exit codes.
- Preservation of existing functionality.

Use mocked timers when necessary.

Avoid tests that depend on actual animation timing.

Preserve all existing tests.

## 28. Manual Validation

Validate the terminal experience for the following commands:

```bash
hazforge
hazforge init
hazforge search docker
hazforge info docker-best-practices
hazforge add docker-best-practices
hazforge list
hazforge update
hazforge remove docker-best-practices
hazforge install
```

Additionally, validate:

- Registry communication errors.
- Installation failures.
- Local file conflicts.
- Operation cancellations.
- Collective operations.
- Execution with `--debug`.
- Execution with `NO_COLOR`.
- Redirected output.

Use temporary projects and controlled environments.

Provide screenshots or terminal output records whenever possible.

## 29. Documentation

Update the following files when applicable:

- `README.md`.
- `README.pt-BR.md`.
- `CHANGELOG.md`.
- `AGENTS.md`.

Document the visual identity and permanent thematic conventions.

Maintain equivalence between English and Brazilian Portuguese documentation.

Record changes in the `Unreleased` section of `CHANGELOG.md`.

Do not modify the `hazforge-skills` repository as part of this task.

## 30. Out of Scope

Do not implement the following features in this task:

- Anvil Lock.
- New functional commands.
- Anvil Manifest schema modifications.
- Registry contract modifications.
- Support for additional agents.
- Global installation.
- New distribution strategies.
- Versioning rule modifications.
- Telemetry.
- Graphical user interfaces.
- Sounds or audio effects.
- Animations involving artificial delays.
- Skill Manager business rule modifications.

This release must remain focused on terminal presentation and developer experience.

## 31. Final Validation

Inspect `package.json` and execute all applicable validation scripts defined in the project.

Validate:

- Formatting.
- Linting.
- Type checking.
- Build.
- Unit tests.
- Integration tests.
- Test coverage.
- Installation tests.
- Packaging.
- Compiled executable.
- Cross-platform compatibility.
- Final Git working tree status.

Do not reduce existing quality requirements.

Do not claim that remote CI checks have passed without verifying their actual results.

## 32. Acceptance Criteria

### Preparation

- [x] Development branch created correctly.
- [x] Previous tasks reviewed.
- [x] Existing terminal architecture analyzed.

### Visual Identity

- [x] Dark Fantasy identity preserved.
- [x] Color palette centralized.
- [x] Operation-specific runes implemented.
- [x] State-specific runes implemented.
- [x] Bold thematic messages implemented.
- [x] Contextual colors applied.
- [x] Thematic messages separated from technical logging.

### Loading Animations

- [x] Skill installation animations implemented.
- [x] Skill update animations implemented.
- [x] Skill removal animations implemented.
- [x] Skill restoration animations implemented.
- [x] Anvil Manifest modification animations implemented.
- [x] Loading indicators connected to actual progress.
- [x] No artificial delays introduced.
- [x] Loading indicators safely terminated.
- [x] Timers properly released.
- [x] Terminal cursor properly restored.

### Terminal Presentation

- [x] Error presentation implemented.
- [x] Warning presentation implemented.
- [x] Cancellation presentation implemented.
- [x] Skill listings refined.
- [x] Interactive menus refined.
- [x] Existing logging system preserved.
- [x] `--debug` option preserved.

### Compatibility and Quality

- [x] `NO_COLOR` support preserved.
- [x] ASCII fallback implemented.
- [x] Non-interactive execution preserved.
- [x] Existing business rules preserved.
- [x] Existing tests preserved.
- [x] New tests passing.
- [x] Build successful.
- [x] Packaging successful.
- [x] Documentation updated.

## 33. Delivery

Provide a comprehensive technical report in Brazilian Portuguese containing:

- Implementation summary.
- Resulting visual architecture.
- Created and modified components.
- Operation-specific rune mapping.
- State-specific rune mapping.
- Color palette.
- Animation strategy.
- Progress presentation strategy.
- Visual examples for each command.
- Error presentation behavior.
- Warning presentation behavior.
- Cancellation presentation behavior.
- Non-interactive execution behavior.
- Additional dependencies.
- Test results.
- Test coverage.
- Build results.
- Packaging results.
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

The project version must only be updated to `0.0.5` after explicit review and approval from the project owner.

## 34. Final Considerations

The Hazforge terminal experience must convey the feeling of an active forge.

Each operation must have its own visual identity.

Animations must communicate actual progress.

Thematic messages must complement technical information, never replace it.

Hazforge must remain fast, secure, functional, maintainable, and suitable for professional development workflows.

Visual improvements must strengthen the project's identity without compromising its technical foundation.

---

**The forge is alive. Let its flames guide your craft.**
