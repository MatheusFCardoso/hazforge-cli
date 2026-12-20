# Hazforge CLI — Development Conventions

## Project and stack

- Owner: MatheusFCardoso; repository: `MatheusFCardoso/hazforge-cli`.
- Official catalog: `MatheusFCardoso/hazforge-skills`. Do not modify that repository as part of CLI work.
- Executable: `hazforge`; package: `hazforge-cli`, private and ESM.
- Use Node.js 24 LTS or later, NPM, strict TypeScript, Commander.js, Clack, Chalk, Figlet, gradient-string and Zod.
- Use tsdown, tsx, Vitest with V8 coverage, ESLint, Prettier, EditorConfig and GitHub Actions. The owner authorized tsdown instead of tsup.
- Prefer native Node.js APIs and stable, maintained, compatible dependencies. Justify dependency additions; report deprecated dependencies before replacing them.

## Architecture

Use modular architecture inspired by Clean Architecture, without unnecessary abstractions.

- Commands own CLI input/output and command coordination.
- Application owns use cases; domain owns contracts and business rules.
- Domain must not depend on terminal libraries or filesystem integrations.
- Infrastructure owns filesystem and external integrations; agent-specific integrations belong in dedicated adapters when authorized.
- Schemas own validation; UI owns visual identity, prompts and logging.
- Create only modules actually used. Avoid placeholder directories, services, classes, interfaces and speculative patterns.
- Avoid circular dependencies and duplicated business logic. Menu actions and equivalent commands must share their use cases.

## Coding and naming

- Use kebab-case filenames, camelCase functions/variables and PascalCase types.
- Prefer small functions, ESM imports with `.js` extensions and explicit types at boundaries.
- Do not use `any` without an explicit technical justification.
- Validate external input with Zod. Keep validation independent of terminal presentation.
- Keep the CLI interface in English and provide clear, concise, actionable messages.

## Terminal identity, logging and errors

- Centralize visual identity in `src/ui`: primary `#FF4500`, secondary `#FF8C00`, accent `#FFB347`, dark `#141414`.
- Use the Figlet The Edge banner by default, retaining ANSI Shadow as an internal alternative, and preserve the tagline: “Forge your development workflow.”
- Keep forge ornaments and thematic messages in UI modules; support `HAZFORGE_ASCII=1` for ASCII banner decoration and suppress decoration in non-interactive execution.
- Respect `NO_COLOR`, terminal color support, current terminal width, resizing and Windows/Linux/macOS compatibility.
- Never show decorative banners or request input in non-interactive execution. Commands requiring interaction must explain their non-interactive alternative.
- Keep thematic messages independent of technical logging; centralize operation/state runes and semantic styles in UI modules. ASCII mode also covers operation decorations and loading frames.
- Drive loading indicators from presentation-neutral operation events, never fabricated stages or delays. Clear timers/listeners and restore the cursor on completion, failure or cancellation; final success follows the transaction commit boundary.
- Reuse the centralized logger and severity levels. Normal messages use stdout; warnings, errors and diagnostics use stderr.
- Preserve opt-in `--debug` and the centralized executable error boundary. Do not show unnecessary stacks by default; retain error causes for diagnostics.
- Success uses exit code 0, failures a nonzero code and interactive cancellation 130.
- Cancellation must not create files. File creation must prevent overwriting, concurrent replacement and partially written destination files.

## Security and scope

- Follow the active task; do not implement roadmap features without authorization.
- Do not collect telemetry, personal information or credentials. Do not hardcode secrets.
- Avoid unnecessary network requests and access only files necessary for the operation.
- Never execute shell commands with unsanitized input or require administrative privileges unnecessarily.
- Do not hide npm warnings, automatically approve dependency scripts or disable security mechanisms to conceal failures.
- Report dependencies with known unresolved critical vulnerabilities.

## Versioning and documentation

- CLI, manifest schema, project, catalog and skill versions are independent.
- Use Semantic Versioning; the CLI version comes from `package.json`, without duplication in source.
- Do not change the CLI version without explicit owner approval.
- Keep English and Brazilian Portuguese READMEs equivalent when public behavior changes. Explain implemented functionality separately from roadmap plans.
- Record changes under `Unreleased` in `CHANGELOG.md`, following Keep a Changelog; do not create an official release entry without authorization.
- Use `docs/tasks` for temporary task requirements and delivery reports. This file contains permanent conventions only.
- Do not select or add a license without explicit owner approval.

## Build and distribution

- Preserve distribution through prebuilt GitHub Release `.tgz` archives and SHA-256 sidecars.
- Install dependencies separately from compilation. Build explicitly before packing; do not introduce `prepare`, `prepack` or application installation/download hooks.
- Keep tsdown a development dependency. End-user installation must not require compilation, Git or development tools.
- Keep runtime dependencies declared and package only compiled output, metadata, documentation and necessary runtime resources.
- Preserve the valid executable shebang and `bin` entry pointing to `dist/index.js`.
- Keep `dist/`, coverage and generated packages out of source control. Direct Git installation is unsupported.
- Do not publish to NPM. Ordinary CI must not create releases.
- Keep least-privilege workflows and the Ubuntu/Windows/macOS matrix. Installation jobs must consume the same built archive, outside the checkout, without checkout dependencies rescuing the installation.
- A manually dispatched workflow may create a validated draft for an existing matching version tag; public release publication remains an explicit owner action.

## Git workflow

- Inspect the current directory, branch, Git status and active task before changes. Preserve all existing work.
- Initialize Git locally only if necessary; use the branch specified by the active task.
- Do not use destructive commands. Do not commit, push, merge, tag, release or publish without explicit authorization.
- Leave changes local and available for owner review.

## Testing and completion

- Use deterministic Vitest tests in `tests/unit` and `tests/integration`. Integration tests execute the compiled artifact in temporary directories and do not access external services.
- Preserve existing behavioral tests, updating expectations only when authorized behavior changes. Avoid meaningless coverage-only tests.
- Test validation, non-interactive behavior, cancellation, output channels, color policy, failure handling and filesystem safety where applicable.
- Before completion, run `npm ci`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test` and `npm run test:coverage`.
- Execute compiled help/version, `npm pack --dry-run`, actual archive/checksum generation and verification, and installation of the local package in a temporary prefix without changing the owner's global NPM installation.
- Run `git diff --check`; also validate untracked files through a temporary Git index without modifying the real index. Report final branch/status.
- Report implementation, resulting architecture, dependency versions/changes, modified files, actual test/coverage results, terminal preview, technical decisions, problems, limitations and pending work.
- Never claim a check passed unless executed. Distinguish local results from pending remote GitHub Actions results.
