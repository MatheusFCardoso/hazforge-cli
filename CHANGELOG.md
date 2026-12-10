# Changelog

All notable changes will be documented here, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html). CLI versioning is independent of the catalog and skills.

## [Unreleased]

### Added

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

- Corrected CMD argument escaping in Windows installation smoke tests for prefixes containing spaces; added independent installed-artifact execution and runner labels.
- Added isolated package and Git installation smoke checks across the CI operating-system matrix, including Windows shell shims and explicit npm Git preparation limitation reporting.
- Standardized application message severity and output streams; added opt-in `--debug` diagnostics with preserved error causes.
- Documented compiled archive installation as the preferred alternative to affected npm global Git preparation flows.

### Changed

- Made The Edge the default FIGlet font, retaining ANSI Shadow as an internal alternative.
- Initialization now confirms `anvil.json successfully forged.`; CI and non-interactive output omit decorative phrases.

- Updated the CLI package version to `0.0.2` with explicit owner authorization; Anvil schema version `1` and default project version `0.0.1` remain independent.

- Removed install-time `prepare` compilation; builds are explicit and direct Git installation is no longer supported.
- Installation checks accept a prebuilt archive with checksum and verify isolated global installation and uninstallation.

- Replaced the originally specified tsup build tool with tsdown, authorized by the owner because tsup is no longer actively maintained.
