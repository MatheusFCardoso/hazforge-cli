# Task 0006.01 — Interactive Output Refinement

## 1. Identification

- **Project:** Hazforge CLI
- **Task:** 0006.01
- **Feature:** Interactive Output Refinement
- **Branch:** `feat/terminal-visual-refinement`
- **Parent task:** Task 0006 — Terminal Visual Refinement
- **Target version:** `0.0.5`
- **Status:** Implemented and approved by owner; local package closure and commit authorized; CLI version remains 0.0.5; no official release published

## 2. Background

Hazforge CLI has an established Dark Fantasy visual identity featuring contextual runes, thematic messages, loading indicators, and semantic colors.

However, several aspects of its interactive terminal output require further refinement to improve readability, information density, visual hierarchy, and consistency.

A previous implementation addressed these issues and produced satisfactory initial results. However, all changes were subsequently reverted, and no commits were created.

This task formalizes the requirements identified during that implementation and establishes the expected behavior, validation strategy, and acceptance criteria.

The implementation must remain strictly focused on terminal presentation.

## 3. Primary Constraint

**Non-interactive output must remain byte-for-byte identical to the existing implementation.**

This requirement applies to environments such as:

- CI/CD pipelines.
- Shell scripts.
- Pipes.
- Redirected output.
- Automated workflows.
- Non-TTY environments.

Preserve:

- Standard output content.
- Standard error content.
- Output ordering within each stream.
- Whitespace.
- Indentation.
- Line breaks.
- Existing logging prefixes.
- Exit codes.
- Existing command behavior.

All visual enhancements introduced by this task must be restricted to interactive terminal output.

Any change that violates this requirement must be considered a regression.

## 4. Preparation

Before starting implementation:

- Read the entire `AGENTS.md` file.
- Review all previous tasks.
- Review Task 0006 — Terminal Visual Refinement.
- Inspect the current Git working tree.
- Confirm that the current branch is `feat/terminal-visual-refinement`.
- Preserve existing local changes.
- Inspect the current implementation of all affected modules.
- Identify existing interactive and non-interactive rendering paths.
- Capture baseline outputs before modifying the implementation.

Continue development on the existing branch:

`feat/terminal-visual-refinement`

Do not create an additional feature branch.

Do not assume that the previously reverted implementation is still available.

Use the current source code as the authoritative implementation baseline.

## 5. Known Issues

### 5.1. Loss of Indentation

The `wrapTerminalLine` function located in `src/ui/skill-table.ts` removes leading whitespace.

As a result, interactive output produced by the `info` command loses its intended indentation.

This negatively affects:

- Skill descriptions.
- Metadata alignment.
- Wrapped content.
- Visual hierarchy.
- Readability in narrow terminals.

### 5.2. Excessive List Output

The interactive `list` command currently displays absolute filesystem paths.

Long paths consume unnecessary horizontal space and may wrap in the middle of words.

Additionally, the command displays multiple summary lines, including counters whose values are zero.

This produces unnecessary visual noise.

### 5.3. Inconsistent Logger Colors

The logger located in `src/ui/logger.ts` currently uses the same color for multiple logging levels, including Info, Success, and Warning.

The existing theme already provides semantic colors that should be used to distinguish these states.

### 5.4. Inconsistent Operational Results

Interactive results produced by skill management operations require a more compact and consistent visual presentation.

Technical results, thematic messages, and operational summaries must have clearly defined visual responsibilities.

## 6. Objectives

- Preserve indentation when wrapping terminal content.
- Improve readability in narrow terminals.
- Reduce unnecessary vertical and horizontal output.
- Introduce consistent installation status symbols.
- Display project-relative paths where appropriate.
- Improve interactive skill information.
- Standardize interactive command headers.
- Standardize skill operation results.
- Apply semantic colors to logging levels.
- Preserve the Dark Fantasy visual identity.
- Preserve existing loading animations.
- Preserve all non-interactive output byte-for-byte.
- Maintain compatibility across supported operating systems.

## 7. Terminal Line Wrapping

### 7.1. Target Module

`src/ui/skill-table.ts`

### 7.2. Requirements

Refine `wrapTerminalLine` to preserve leading indentation in interactive output.

Wrapped continuation lines must maintain the intended indentation.

Example:

```text
  This skill provides production-ready logging
  standards for Java applications.
```

The implementation must:

- Preserve intentional leading whitespace.
- Preserve indentation across wrapped lines.
- Account for indentation when calculating available terminal width.
- Prefer wrapping at word boundaries.
- Handle long uninterrupted strings safely.
- Account for ANSI escape sequences.
- Avoid counting invisible formatting characters as visible width.
- Support Unicode and ASCII output.
- Avoid infinite loops when terminal width is extremely limited.

If the existing wrapping function is shared with non-interactive rendering, introduce an interactive-specific behavior without modifying the legacy output.

## 8. Skill Table Refinement

Apply a consistent two-space indentation to interactive skill tables.

Preserve the existing table data and functional classification rules.

Improve the presentation of the STATUS column by introducing state-specific symbols.

Example:

```text
  SKILL                       VERSION   STATUS
  ─────────────────────────────────────────────
  docker-best-practices       0.1.0     ● Present
  java-api-logging-standards  0.1.0     ○ Missing
```

The table must adapt to the available terminal width.

Do not introduce horizontal overflow when a compact or wrapped representation can be used.

Do not modify non-interactive table formatting.

## 9. Status Symbols

### 9.1. Target Module

`src/ui/runes.ts`

Centralize installation status symbols and their ASCII equivalents.

| Status | Unicode | ASCII |
|---|---|---|
| Present | ● | `[+]` |
| Missing | ○ | `[ ]` |
| Unmanaged | ◇ | `[?]` |
| Invalid | ✗ | `[!]` |

Introduce reusable presentation symbols.

| Purpose | Unicode | ASCII |
|---|---|---|
| Success | ✓ | `[+]` |
| Action or recommendation | → | `->` |
| Inline separator | · | `-` |

Status symbols must complement existing textual labels.

Do not rely exclusively on symbols or colors to communicate installation states.

Preserve existing operation-specific and state-specific runes.

Reuse the existing Unicode detection and ASCII fallback mechanisms.

## 10. Interactive Command Headers

### 10.1. Target Module

`src/ui/skills-output.ts`

Standardize interactive command headers using the following structure:

```text
<rune> <Title> · <Thematic message>
```

Examples:

```text
ᛗ Installed Skills · Behold the runes of your forge.
```

```text
ᚱ Skill Search · Seeking the ancient runes...
```

```text
ᚨ Skill Information · Unveiling the knowledge within.
```

Apply the existing contextual color palette and bold typography.

Maintain technical terminology in titles.

Use thematic terminology in decorative messages.

Prefer a single-line header when sufficient terminal width is available.

Allow graceful wrapping in narrow terminals.

Avoid duplicate thematic messages.

## 11. Interactive List Output

### 11.1. Compact Summary

Replace the current multi-line interactive summary with a compact representation.

Display only counters whose values are greater than zero.

Example:

```text
2 declared · 2 present
```

Example with missing skills:

```text
3 declared · 2 present · 1 missing
```

Example with additional installation states:

```text
3 declared · 1 present · 2 missing · 1 unmanaged
```

Preserve the existing semantics of each counter.

Do not calculate new installation states solely for presentation purposes.

When all counters are zero, display an explicit empty-project message rather than an empty summary.

### 11.2. Relative Installation Location

Display the standard installation directory relative to the project root.

Expected output:

```text
Location: .agents/skills
```

Do not display the full absolute project path when the standard installation directory is being used.

For skills located outside the standard directory, display their individual location.

Prefer a project-relative representation when applicable.

Preserve enough path information to identify external locations unambiguously.

Do not modify filesystem resolution or installation behavior.

### 11.3. Missing Skill Recommendation

When one or more declared skills are missing, display a contextual recommendation.

```text
→ Run hazforge install to restore missing skills.
```

Display the recommendation only when applicable.

Do not automatically execute the recommended command.

### 11.4. Empty Project Recommendation

When the project contains no declared or discovered skills, display a contextual recommendation.

```text
No skills found in this project.

→ Run hazforge search to discover available skills.
```

Do not display unnecessary zero-value counters.

### 11.5. Expected Interactive Output

```text
ᛗ Installed Skills · Behold the runes of your forge.

  SKILL                       VERSION   STATUS
  ─────────────────────────────────────────────
  docker-best-practices       0.1.0     ● Present
  java-api-logging-standards  0.1.0     ○ Missing

  2 declared · 1 present · 1 missing
  Location: .agents/skills

  → Run hazforge install to restore missing skills.
```

## 12. Interactive Skill Information

### 12.1. Skill Identification

Display the skill identifier and selected version using a compact heading.

When the selected version is the latest available version:

```text
docker-best-practices · v0.1.0 (latest)
```

When the selected version is not the latest:

```text
docker-best-practices · v0.1.0 (latest is v0.2.0)
```

Version information must originate from the existing Registry resolution logic.

Do not modify version selection behavior.

### 12.2. Description

Display the skill description with consistent indentation.

Preserve paragraph boundaries and intentional formatting.

Wrap descriptions according to the available terminal width.

Example:

```text
  Best practices for creating secure, efficient,
  and maintainable Docker images and Compose
  configurations.
```

### 12.3. Metadata Alignment

Display skill metadata using aligned labels.

Example:

```text
  Versions  0.1.0, 0.2.0
  Commit    a1b2c3d4e5f6
  Path      skills/docker-best-practices
```

Preserve the existing ordering and semantics of available versions.

### 12.4. Commit Hash Presentation

Display the first 12 characters of the commit hash in interactive output.

The abbreviated hash is strictly a presentation concern.

Do not modify:

- Registry data.
- Internal commit references.
- Version resolution.
- Download references.
- Integrity validation.
- Non-interactive output.

The complete commit hash must remain available through the existing non-interactive output.

Never use the abbreviated hash to resolve or download skill content.

### 12.5. Installation Recommendation

Display a contextual installation command.

For the latest version:

```text
→ hazforge add docker-best-practices
```

For a selected historical version:

```text
→ hazforge add docker-best-practices@0.1.0
```

The recommendation must reflect the selected version accurately.

Do not automatically execute the command.

### 12.6. Expected Interactive Output

```text
ᚨ Skill Information · Unveiling the knowledge within.

  docker-best-practices · v0.1.0 (latest)

  Best practices for creating secure, efficient,
  and maintainable Docker images.

  Versions  0.1.0
  Commit    a1b2c3d4e5f6
  Path      skills/docker-best-practices

  → hazforge add docker-best-practices
```

## 13. Interactive Search Output

Apply the standardized interactive header and table presentation to the `search` command.

Preserve:

- Search matching rules.
- Search result ordering.
- Registry validation.
- Existing filtering behavior.
- Existing empty-result behavior.
- Non-interactive output.

Example:

```text
ᚱ Skill Search · Seeking the ancient runes...

  SKILL                       VERSION
  ─────────────────────────────────────
  docker-best-practices       0.1.0
  java-api-logging-standards  0.1.0

  2 skills found.
```

The example is illustrative.

Preserve existing result fields unless a presentation-specific change is required.

## 14. Skill Operation Results

### 14.1. Target Modules

- `src/ui/skills-output.ts`
- `src/ui/skill-operation.ts`

Introduce a reusable rendering function named `renderSkillResults`, or an equivalent abstraction consistent with the current architecture.

Apply the standardized result presentation to:

- `hazforge add`
- `hazforge install`
- `hazforge update`
- `hazforge remove`

Do not duplicate rendering logic across commands.

### 14.2. Individual Results

Display successful and unchanged results using compact, aligned rows.

Example:

```text
  ✓ docker-best-practices       0.1.0  installed
  ✓ java-api-logging-standards  0.1.0  unchanged
```

For updates, display version transitions when available.

```text
  ✓ docker-best-practices  0.1.0 → 0.2.0  updated
```

For removals:

```text
  ✓ docker-best-practices  0.1.0  removed
```

Use semantic colors to distinguish result states.

Preserve textual status labels.

Do not display a successful result before the corresponding operation has completed.

### 14.3. Compact Operational Summary

Display a compact summary using actual operation results.

Examples:

```text
1 installed · Anvil Manifest updated.
```

```text
1 installed · 1 unchanged
```

```text
2 updated · 1 unchanged · Anvil Manifest updated.
```

```text
1 removed · Anvil Manifest updated.
```

Omit zero-value counters.

Preserve all meaningful result categories.

Display manifest modification confirmation only when the manifest was actually modified and successfully persisted.

Do not imply that the `install` command modified the manifest when it only restored declared skills.

### 14.4. Thematic Message Placement

Display the thematic completion message after the technical summary.

The standard output hierarchy must be:

1. Individual operation results.
2. Compact technical summary.
3. Thematic completion message.

The thematic message must retain its contextual rune, color, and bold typography.

Example:

```text
  ✓ docker-best-practices  0.1.0  installed

  1 installed · Anvil Manifest updated.

ᚷ A new rune has been engraved into your anvil.
```

This ordering ensures that technical information remains immediately accessible while the thematic message provides a consistent visual conclusion.

### 14.5. Collective Installation Example

```text
  ✓ docker-best-practices       0.1.0  installed
  ✓ java-api-logging-standards  0.1.0  unchanged

  1 installed · 1 unchanged

ᛃ The ancient runes have been restored.
```

### 14.6. Removal Example

```text
  ✓ docker-best-practices  0.1.0  removed

  1 removed · Anvil Manifest updated.

ᚺ The rune fades into ashes.
```

## 15. Failure and Partial Success Handling

Preserve existing failure reporting through the logger and standard error stream.

Do not redirect technical failures to standard output.

For operations containing partial failures:

- Display successfully completed results.
- Preserve technical error messages.
- Include failure counts in the operational summary.
- Preserve existing exit codes.
- Preserve existing rollback behavior.
- Avoid unconditional thematic success messages.

Example:

```text
  ✓ docker-best-practices  0.1.0  installed

  1 installed · 1 failed

ᚾ The flames of the forge have faltered.
```

Technical error details must continue to be emitted through standard error.

Do not introduce new error classifications or modify existing business rules.

Preserve existing warning and cancellation behavior.

## 16. Loading Indicator Integration

Preserve the loading animations implemented by Task 0006.

Ensure that the new output renderers integrate correctly with:

- Skill installation.
- Skill updates.
- Skill removal.
- Skill restoration.
- Anvil Manifest modifications.
- Registry communication.

Active loading indicators must be terminated before rendering final operation results.

Avoid:

- Duplicate success messages.
- Duplicate thematic messages.
- Duplicate operation summaries.
- Overlapping spinner and result output.
- Unreleased timers.
- Incorrect cursor positioning.
- Artificial delays.

The final result renderer must not interfere with the existing loading indicator lifecycle.

Preserve the actual progress reporting established by Task 0006.

## 17. Semantic Logger Colors

### 17.1. Target Module

`src/ui/logger.ts`

Apply the existing semantic theme colors according to logging level.

| Logging level | Theme color |
|---|---|
| Info | Accent |
| Success | Success |
| Warning | Warning |
| Error | Error |
| Debug | Muted |

Reuse the existing centralized theme configuration.

Do not introduce hardcoded colors when equivalent theme tokens already exist.

Preserve:

- Logging prefixes.
- Logging levels.
- Logging destinations.
- Message content.
- Debug behavior.
- Error reporting.
- Existing logging configuration.

Apply color changes exclusively to interactive output.

Preserve byte-for-byte compatibility in non-interactive environments.

Respect `NO_COLOR` and existing color capability detection.

## 18. Thematic Message Cleanup

### 18.1. Target Module

`src/ui/forge-messages.ts`

Review thematic messages that may become redundant after introducing standardized interactive headers.

Previously identified candidates include:

- `operationMessages.search`
- `operationMessages.info`
- `registryMessages.info`

Remove these entries only after confirming that they are no longer referenced or required.

Before removing any message:

- Inspect all references.
- Inspect interactive menu usage.
- Inspect direct command usage.
- Inspect loading indicator usage.
- Inspect non-interactive rendering paths.
- Inspect existing tests.

Do not remove messages that are required to preserve existing output or functionality.

Avoid unrelated cleanup.

## 19. Non-Interactive Output Compatibility

### 19.1. Baseline Capture

Before implementation, capture representative non-interactive outputs from the current branch.

Include at least:

- `hazforge init`
- `hazforge search`
- `hazforge info`
- `hazforge list`
- `hazforge add`
- `hazforge install`
- `hazforge update`
- `hazforge remove`

Capture successful operations, failures, warnings, and applicable cancellation scenarios.

Use controlled Registry responses and temporary project directories.

Ensure that baseline and post-implementation executions use equivalent fixtures, paths, environment variables, and command arguments.

### 19.2. Byte-for-Byte Comparison

Compare the resulting output against the captured baseline.

Validate independently:

- Standard output.
- Standard error.
- Exit codes.

Use byte-level comparison rather than normalized text comparison.

Do not trim whitespace, normalize line endings, remove ANSI sequences, or otherwise transform captured output before comparison.

### 19.3. Regression Protection

Introduce automated regression tests that protect the non-interactive output contract.

Cover:

- Piped output.
- Redirected standard output.
- Redirected standard error.
- Non-TTY execution.
- CI-style environments.
- `NO_COLOR`.
- `--debug`.
- Successful operations.
- Failed operations.
- Partial failures.
- Empty results.

Evaluate mixed TTY configurations, where only one output stream is connected to a terminal.

Preserve the existing output contract for non-interactive streams.

Do not rely exclusively on manually inspected output.

## 20. Terminal Compatibility

Validate the interactive presentation across supported environments.

### 20.1. Operating Systems

- macOS.
- Linux.
- Windows.

### 20.2. Terminal Environments

- macOS Terminal or equivalent.
- Linux terminal emulator.
- Windows Terminal.
- PowerShell.

### 20.3. Terminal Capabilities

Validate:

- Unicode rendering.
- ASCII fallback.
- Semantic colors.
- Bold typography.
- `NO_COLOR`.
- ANSI-aware width calculations.
- Narrow terminal widths.
- Wrapped descriptions.
- Long skill identifiers.
- Long filesystem paths.
- Multiple installation states.
- Loading indicator cleanup.

Suggested terminal widths for automated layout validation:

- 120 columns.
- 80 columns.
- 60 columns.
- 40 columns.

Handle smaller widths safely without crashes or infinite wrapping loops.

Do not assume that successful rendering on macOS guarantees equivalent rendering on Windows or Linux.

## 21. Lint and Formatting Scope

### 21.1. Known Environmental Issue

During the previous implementation, the following commands failed:

```bash
npm run lint
npm run format:check
```

The reported failures originated exclusively from locally generated directories:

```text
.github/modernize/
.ui5-tools/
```

These directories were reported as ignored by Git and generated by external tooling.

Linting and formatting checks passed for version-controlled project files.

### 21.2. Required Investigation

Before modifying linting or formatting configuration:

- Confirm whether these directories are ignored by Git.
- Confirm whether they contain version-controlled files.
- Confirm their ownership and purpose.
- Reproduce the reported validation failures.
- Inspect the existing ESLint configuration.
- Inspect the existing Prettier configuration.
- Inspect existing ignore rules.

### 21.3. Resolution Strategy

If the directories are confirmed to contain exclusively external, generated, and untracked tooling files, introduce narrowly scoped exclusions using the appropriate existing configuration.

Prefer explicit exclusions for the identified directories.

Do not exclude:

- The entire `.github/` directory.
- Source code directories.
- Test directories.
- Project documentation.
- Configuration files belonging to Hazforge.
- Newly created project files that have not yet been committed.

Do not restrict validation exclusively to files already tracked by Git, as this could exclude newly created implementation files.

Do not:

- Disable linting rules.
- Reduce formatting requirements.
- Delete external tooling directories.
- Modify files belonging to unrelated tools.
- Suppress unrelated validation failures.
- Modify CI quality requirements.

If exclusions cannot be introduced safely, report the environmental limitation and provide separate validation results for project-owned files.

Any remaining failure of the standard validation scripts must be explicitly documented and must not be reported as a successful validation.

## 22. Tests

Update and extend the existing test suites, including the relevant tests associated with:

- `registry-ui`
- `skills-ui`
- `terminal-refinement`

### 22.1. Terminal Wrapping

Cover:

- Preservation of leading indentation.
- Indentation across wrapped lines.
- Multiple paragraphs.
- Long uninterrupted strings.
- ANSI-formatted content.
- Unicode display width.
- Narrow terminal widths.
- Extremely limited terminal widths.

### 22.2. Interactive List Output

Cover:

- Two-space table indentation.
- Present status.
- Missing status.
- Unmanaged status.
- Invalid status.
- Unicode status symbols.
- ASCII status symbols.
- Zero-value counter omission.
- Empty project output.
- Standard relative installation location.
- Non-standard skill locations.
- Missing skill recommendation.
- Empty project recommendation.

### 22.3. Interactive Info Output

Cover:

- Latest version presentation.
- Historical version presentation.
- Description indentation.
- Description wrapping.
- Metadata alignment.
- Twelve-character commit hash presentation.
- Preservation of the complete internal commit hash.
- Latest version installation recommendation.
- Historical version installation recommendation.

### 22.4. Interactive Search Output

Cover:

- Standardized header.
- Table indentation.
- Narrow terminal behavior.
- Empty results.
- Preservation of search ordering.

### 22.5. Skill Operation Results

Cover:

- Successful installation.
- Unchanged skills.
- Successful updates.
- Version transitions.
- Successful removals.
- Collective operations.
- Partial failures.
- Complete failures.
- Manifest modification confirmation.
- Manifest unchanged behavior.
- Compact summaries.
- Thematic message placement.
- Standard error preservation.
- Loading indicator termination.

### 22.6. Logger Colors

Cover:

- Info color.
- Success color.
- Warning color.
- Error color.
- Debug color.
- Disabled colors.
- Non-interactive execution.
- Preservation of logging prefixes and destinations.

### 22.7. Compatibility Regression

Cover:

- Byte-for-byte standard output compatibility.
- Byte-for-byte standard error compatibility.
- Exit code preservation.
- Existing command behavior.
- Existing loading indicator behavior.
- Existing Registry behavior.
- Existing Anvil Manifest behavior.

Preserve existing tests.

Do not modify non-interactive test expectations merely to accommodate unintended output changes.

## 23. Previous Implementation Verification

The previous implementation reported the following results before being reverted:

| Validation | Previously reported result |
|---|---|
| Tests | 582 passing |
| Line coverage | 95.44% |
| Type checking | Passed |
| Package generation | Passed |
| Package checksum | Passed |
| Temporary-prefix installation | Passed |
| Non-TTY list compatibility | Byte-for-byte identical |
| Non-TTY search compatibility | Byte-for-byte identical |
| Non-TTY info compatibility | Byte-for-byte identical |
| Project-owned file linting | Passed |
| Project-owned file formatting | Passed |
| Full lint command | External tooling failures |
| Full formatting command | External tooling failures |
| macOS visual validation | Performed |
| Windows visual validation | Pending |
| Linux visual validation | Pending |

These results are historical references only.

They must not be treated as evidence that the new implementation has passed validation.

Reexecute all applicable checks after implementation.

Do not reduce existing coverage thresholds or quality requirements.

## 24. Documentation

Update the following files when applicable:

- `README.md`
- `README.pt-BR.md`
- `CHANGELOG.md`

### 24.1. README

Introduce equivalent documentation in English and Brazilian Portuguese describing:

- Refined interactive terminal output.
- Contextual status symbols.
- Compact operational summaries.
- Relative installation paths.
- Semantic logging colors.
- Preservation of non-interactive output.

Keep the documentation concise.

Do not introduce claims about unsupported terminal environments.

### 24.2. Changelog

Record changes in the existing `Unreleased` section.

Use the appropriate categories.

**Added**

- Compact interactive skill operation results.
- Contextual installation status symbols.
- Interactive command recommendations.
- Standardized interactive command headers.

**Fixed**

- Indentation loss during terminal line wrapping.
- Excessive interactive list output.
- Inconsistent semantic logger colors.
- Interactive layout issues in narrow terminals.

Adjust entries according to the actual implementation.

Do not create a new release entry or modify the project version.

## 25. Out of Scope

Do not implement:

- New CLI commands.
- Anvil Lock.
- Anvil Manifest schema changes.
- Registry contract changes.
- Skill installation behavior changes.
- Skill version resolution changes.
- New agent integrations.
- Global skill installation.
- Distribution strategy changes.
- Business rule modifications.
- New logging levels.
- Changes to non-interactive output.
- Unrelated architectural refactoring.
- Modifications to the `hazforge-skills` repository.

This task is exclusively focused on interactive terminal presentation and the supporting regression tests.

## 26. Final Validation

Inspect `package.json` and execute all applicable validation scripts.

Validate:

- Linting.
- Formatting.
- Type checking.
- Unit tests.
- Integration tests.
- Coverage.
- Build.
- Package generation.
- Package checksum.
- Installation using a temporary prefix.
- Compiled CLI execution.
- Interactive terminal output.
- Non-interactive output compatibility.
- Existing loading animations.
- Cross-platform behavior.

Perform manual validation using temporary projects and controlled Registry responses.

Do not claim that Windows or Linux visual validation has passed unless it has actually been performed.

If a required environment is unavailable, report it as pending.

Automated cross-platform tests must not be presented as equivalent to manual visual inspection.

## 27. Acceptance Criteria

### 27.1. Interactive Presentation

- [x] Terminal wrapping preserves indentation.
- [x] Interactive tables use consistent indentation.
- [x] Installation status symbols are implemented.
- [x] ASCII equivalents are implemented.
- [x] Interactive command headers are standardized.
- [x] List summaries omit zero-value counters.
- [x] Standard installation locations are displayed relatively.
- [x] Non-standard locations remain identifiable.
- [x] Missing skill recommendations are displayed when applicable.
- [x] Empty project recommendations are displayed when applicable.
- [x] Skill information descriptions preserve indentation.
- [x] Skill information metadata is aligned.
- [x] Interactive commit hashes are abbreviated to 12 characters.
- [x] Installation recommendations reflect selected versions.
- [x] Search output uses the refined presentation.

### 27.2. Operational Results

- [x] Shared skill result rendering is implemented.
- [x] Installation results are compact and consistent.
- [x] Update results display applicable version transitions.
- [x] Removal results are compact and consistent.
- [x] Restoration results are compact and consistent.
- [x] Operational summaries reflect actual results.
- [x] Zero-value counters are omitted.
- [x] Manifest modification confirmation is accurate.
- [x] Thematic messages appear after technical summaries.
- [x] Partial failures are represented accurately.
- [x] Technical failures remain on standard error.
- [x] Existing loading animations are preserved.
- [x] Loading indicators terminate before final result rendering.

### 27.3. Logging and Compatibility

- [x] Semantic logger colors are applied.
- [x] Existing logging behavior is preserved.
- [x] `NO_COLOR` is respected.
- [x] ASCII fallback is preserved.
- [x] Non-interactive standard output is byte-for-byte identical.
- [x] Non-interactive standard error is byte-for-byte identical.
- [x] Existing exit codes are preserved.
- [x] Automated output compatibility tests are implemented.
- [x] Existing business rules are preserved.

### 27.4. Quality and Documentation

- [x] External tooling validation failures are investigated.
- [x] Any exclusions are narrowly scoped and justified.
- [x] No legitimate project files are excluded from validation.
- [x] Existing tests remain passing.
- [x] New tests are passing.
- [x] Existing coverage requirements are preserved.
- [x] Type checking passes.
- [x] Build passes.
- [x] Packaging passes.
- [x] Package checksum validation passes.
- [x] Temporary-prefix installation passes.
- [x] macOS visual validation is performed.
- [x] Windows visual validation is performed or explicitly reported as pending (reported as pending).
- [x] Linux visual validation is performed or explicitly reported as pending (reported as pending).
- [x] README documentation is updated.
- [x] Changelog is updated.

## 28. Delivery

Provide a comprehensive technical report in Brazilian Portuguese containing:

- Implementation summary.
- Files created and modified.
- Identified root causes.
- Terminal wrapping strategy.
- Interactive rendering strategy.
- Status symbol mapping.
- Logger color mapping.
- Before-and-after terminal output examples.
- Operational summary examples.
- Loading indicator integration.
- Non-interactive output comparison results.
- Standard output compatibility results.
- Standard error compatibility results.
- Exit code compatibility results.
- Test results.
- Coverage results.
- Linting and formatting results.
- External tooling exclusions and their justification.
- Build results.
- Packaging results.
- Package checksum validation.
- Installation validation.
- Cross-platform validation results.
- Known limitations.
- Pending validations.
- Final Git working tree status.

Keep all changes local for review.

Do not perform any of the following actions without explicit authorization:

- Commits.
- Pushes.
- Merges.
- Rebases.
- Tag creation.
- Release creation.
- Package publishing.
- Version changes.
- Destructive Git operations.

## 29. Final Considerations

The interactive Hazforge experience must remain visually distinctive, compact, readable, and consistent.

The Dark Fantasy identity must enhance the developer experience without compromising technical clarity.

Interactive presentation is an enhancement, not a modification of the CLI's automation contract.

The non-interactive output must remain stable and predictable.

**Refine the craft. Preserve the foundation.**
