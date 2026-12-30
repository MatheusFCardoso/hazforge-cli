# Changelog

All notable changes will be documented here, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html). CLI versioning is independent of the catalog and skills.

## [Unreleased]

### Added

- Project-local skills for Claude Code (`.claude/skills/`) alongside OpenAI Codex, with per-skill targets chosen through a checkbox selector (ASCII `[x]`/`[ ]`) or the repeatable `--agent <id>` option of `init`, `add` and `remove`.
- Anvil Manifest schema 2 with per-skill `version` and `agents`. Schema 1 is still read as Codex and migrates only on a successful content change.
- Multi-destination transactions: one download and lock entry per skill, verification of every destination and rollback of all of them.
- `@clack/core` 1.6.0 as a direct dependency (already installed through `@clack/prompts`) for the ASCII selector.

### Changed

- Updated the CLI package and root lockfile versions to `0.0.8` with owner approval for the Compressed Skill Download fix; synchronized current documentation and archive examples without creating an official release.
- Updated the CLI package and root lockfile versions to `0.0.7` with owner approval for Multi-Agent Skill Installation; synchronized current documentation and archive examples without creating an official release.
- `init` records `agents: ["codex"]` by default. Interactive `add` and `remove` ask for targets.
- Interactive `list` has one column per agent and counts installations; interactive results name the agent. Non-interactive output of Codex-only projects is unchanged; other projects add `[codex]`/`[claude]`.
- `add` verifies installed content against the locked digest before reporting it as already installed.
- Skills found in `.claude/skills/` are listed. Help and About no longer describe Codex only.
- Writes that change nothing semantically no longer reformat `anvil.json` or `anvil.lock`.

- `anvil.lock` (lockfile v1): a strict, deterministic record of each declared skill's immutable commit, path and canonical SHA-256 content digest. It is created by `init`, maintained by `add`, `update`, `remove` and `install`, and never read or written by `list`, `search` or `info`.
- `hazforge install --frozen-lockfile`: installs only from a valid, synchronized lockfile, never resolves versions or writes `anvil.json`/`anvil.lock`, verifies all content and restores missing skills from pinned sources.
- Canonical skill integrity algorithm `hazforge-skill-integrity-v1`, using UTF-8 byte path ordering, length-prefixed path/content framing and padded Base64 digests. It is verified before staging, after staging and before existing content is treated as unchanged, removed or replaced.
- Lockfile-aware installation: synchronized lockfiles restore offline-verified or pinned content without the registry; legacy projects migrate through registry resolution and release-tree verification, and get a lockfile only when complete; stale lockfiles are reconciled without silently replacing digests.
- Lockfile transactions covered by the existing mutex, compare-and-swap writes, recovery files (`original-anvil.lock`, `change-*/previous-anvil.lock`) and rollback, plus progress stages for lockfile validation, integrity verification and sealing.
- Schema, hashing vector, use case, rollback, concurrency, frozen installation, presentation and compiled CLI tests, and bilingual Anvil Lock documentation with CI usage and trust limitations.

### Changed

- Updated the CLI package and root lockfile versions to `0.0.6` with owner approval for Anvil Lock; synchronized current documentation and archive examples without creating an official release.
- `init` reports `anvil.json and anvil.lock successfully forged.` and refuses an existing `anvil.lock`.
- Non-interactive output adds `Success: Anvil Lock updated.` after a retained lockfile write; interactive summaries add `Anvil Lock updated.`, and lockfile-only or frozen installations end with `The knowledge of the forge is sealed.`.
- With a matching lock entry, `remove` and `update` verify local content offline against its digest instead of downloading the release tree. A local modification is then reported as `Local skill differs from the integrity recorded in anvil.lock.`.
- Duplicate JSON key detection is shared by the registry and lockfile parsers, and manifest file writes share a metadata persistence module, without changing manifest behavior.

- Compact interactive results for `add`, `install`, `update` and `remove`, shared by commands and menus. Rows show version transitions, followed by a technical summary without zero counters and then the thematic message. The manifest is confirmed only after a retained write.
- Installation status symbols (`●` Present, `○` Missing, `◇` Unmanaged, `✗` Invalid) and presentation symbols (`✓`, `→`, `·`), with ASCII equivalents.
- Contextual interactive recommendations: `install` for missing skills, `search` for empty projects and an exact `add` command in `info`.
- Standardized interactive headers (`<rune> <Title> · <message>`) for `search`, `info` and `list`; `info` adds aligned metadata, a latest-version label and a 12-character display commit.
- Compiled non-interactive output contract test using bytes captured before the refinement, plus interactive layout, symbol and logger color tests.

- Operation/state-specific runes, bold contextual forge messages independent of technical logging, and semantic status colors with ASCII alternatives.
- Native cancellable loading indicators driven by real skill/manifest/recovery events and verified-file/batch counters, without artificial delays or Clack's animated input blocker.
- Responsive skill tables, decorated menu options, lifecycle/progress regression tests and bilingual terminal documentation.

- Project-local Codex skill management through `add <skill[@version]>`, `remove <skill>`, `update [skill]`, `install` and offline `list`, with equivalent interactive Skills actions and confirmations.
- Immutable Git tree/file downloads preserving complete skill resources, binary bytes and executable modes, with bounded HTTP requests, metadata/blob validation and portable path protection; no additional dependencies.
- Local modification and unmanaged skill protection, temporary project mutex, staged publication, atomic manifest replacement, per-skill failure recovery and whole-batch cancellation rollback without a persistent lockfile.
- Deterministic content, transaction, menu and compiled CLI tests, expanded isolated installed-package checks and equivalent English/Portuguese management and recovery documentation.

- Version-specific skill descriptions from immutable SKILL.md YAML frontmatter in `info` and the Skills menu, with bounded retrieval, in-memory reuse, safe wrapping and nonfatal metadata warnings; adds the `yaml` runtime parser.

- Read-only official registry v1 discovery through `hazforge search [term]` and `hazforge info <skill[@version]>`, with immutable release references and exact historical version selection.
- Strict registry validation, duplicate JSON key detection, safe root paths, stable numeric version ordering, bounded cancellable HTTP retrieval and in-memory session reuse.
- Interactive Skills submenu, contextual Rune messages, loading lifecycle and terminal-safe diagnostics using the existing visual identity and logger.
- Deterministic registry unit/compiled integration tests, installed-package command help checks and equivalent English/Portuguese documentation.

- Bronze-framed The Edge startup banner, decorative runes, responsive layouts and explicit `HAZFORGE_ASCII=1` banner fallback.
- Forge-inspired initialization heading and interactive success phrases, selected only after successful manifest persistence.

- Anvil Manifest schema version 1 with strict validation, internal reading and independent project/skill versions.
- Interactive `hazforge init`, automatic `-y`/`--yes` initialization and the shared Initialize Anvil menu action.
- Exclusive manifest creation with complete-file publication, overwrite/race protection and cancellation handling.
- Manifest unit/integration tests, installed-package initialization smoke checks and equivalent English/Portuguese documentation.

- Prebuilt archive and SHA-256 generation, strict package inspection, and offline distribution validation tests.
- Manual, version-checked GitHub Release draft workflow gated by shared-archive installation tests on Windows, macOS and Linux with Node.js 24 and 26.

- Node.js 24 ESM and strict TypeScript CLI foundation for version 0.0.1.
- Interactive Help/About/Exit menu, help and package-derived version output.
- Centralized forge palette, ANSI Shadow banner, narrow-terminal fallback, and non-interactive behavior.
- Unit and compiled executable integration tests with V8 coverage.
- Code quality tooling, cross-platform CI, package preparation, and bilingual documentation.

### Fixed

- Fixed skill downloads incorrectly rejected when compressed HTTP response sizes exceed the original file size, while preserving decoded size limits and integrity validation.

- Indentation loss when wrapping interactive terminal lines. Continuation lines keep their margin, and widths are measured in terminal cells (graphemes, wide characters, ignored ANSI) without loops at minimal widths.
- Excessive interactive `list` output: absolute paths now appear as a project-relative location, zero counters are omitted and the summary fits on one line.
- Logger labels shared one color; interactive terminals now use the semantic accent, success, warning, error and muted colors. Non-interactive output keeps its previous styles.
- Interactive layout in narrow terminals: tables, headers, metadata and results use a two-space margin and vertical fallbacks without overflow.
- Lint and format checks failing on local editor-extension state: `.github/modernize/` and `.ui5-tools/` are excluded, scoped narrowly.

- Made the skill installation test independent of filesystem directory enumeration order while preserving exact content assertions across platforms.

- Aligned English/Portuguese status, architecture, roadmap and security documentation with the locally implemented Codex Skill Manager, separating available features from planned work and keeping package version `0.0.3`, the proposed `0.0.4` milestone and official release publication distinct.

- Use a file URL for the registry test preload so Node's ESM loader works on Windows as well as macOS and Linux.

- Excluded Markdown documents from Prettier checks; documents remain tracked and other file types remain subject to formatting and lint.
- Made the initialization unit test independent of the checkout directory name using an explicit project-directory fixture.

- Corrected CMD argument escaping in Windows installation smoke tests for prefixes containing spaces; added independent installed-artifact execution and runner labels.
- Added isolated package and Git installation smoke checks across the CI operating-system matrix, including Windows shell shims and explicit npm Git preparation limitation reporting.
- Standardized application message severity and output streams; added opt-in `--debug` diagnostics with preserved error causes.
- Documented compiled archive installation as the preferred alternative to affected npm global Git preparation flows.

### Changed

- Updated the CLI package and root lockfile versions to `0.0.5` with owner approval for Terminal Visual Refinement; synchronized current documentation and archive examples without creating an official release.

- Ignore repository-local `.agents/` resources in Git, retaining the existing `anvil.json` ignore rule.

- Updated the CLI package and lockfile version to `0.0.4` with explicit owner approval for Skill Manager; synchronized current documentation and package examples without creating an official release.

- Updated the CLI package version to `0.0.3` with explicit owner approval for Registry Integration; registry/Anvil schema versions and project/skill versions remain independent.

- Interactive exit now displays the centralized forge farewell: “The forge rests. Your next legend awaits.”

- Made The Edge the default FIGlet font, retaining ANSI Shadow as an internal alternative.
- Initialization now confirms `anvil.json successfully forged.`; CI and non-interactive output omit decorative phrases.

- Updated the CLI package version to `0.0.2` with explicit owner authorization; Anvil schema version `1` and default project version `0.0.1` remain independent.

- Removed install-time `prepare` compilation; builds are explicit and direct Git installation is no longer supported.
- Installation checks accept a prebuilt archive with checksum and verify isolated global installation and uninstallation.

- Replaced the originally specified tsup build tool with tsdown, authorized by the owner because tsup is no longer actively maintained.

### Removed

- The unreferenced `registryMessages.info` phrase, superseded by the standardized `info` header.
