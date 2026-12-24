# Hazforge CLI

[Português brasileiro](README.pt-BR.md)

Forge your development workflow.

Hazforge CLI is the command-line foundation of the Hazforge ecosystem, a developer toolkit intended to manage reusable AI agent skills. The CLI and the [official catalog](https://github.com/MatheusFCardoso/hazforge-skills) have independent versioning.

## Status and scope

The CLI already provides the Anvil Manifest, official registry search and information, and project-local skill management for OpenAI Codex: installation, restoration, updates, removal and listing.

Support for other agents, global skill installation and `anvil.lock` remain planned.

The current package version is `0.0.5`. No official release has been published yet.

## Stack and requirements

- Node.js 24 LTS and NPM. Use an updated Node.js 24 installation: the build tooling requires at least 24.11.0. Development was validated with Node.js 24.15.0 and NPM 11.12.1.
- TypeScript strict mode and ESM; tsdown for production builds and tsx for development.
- Commander, Clack, Chalk, Figlet, gradient-string, Zod, and YAML parsing with `yaml`.
- Vitest with V8 coverage, ESLint with typescript-eslint, Prettier, EditorConfig, and GitHub Actions.

The owner authorized tsdown in place of tsup because [tsup is no longer actively maintained](https://github.com/egoist/tsup#readme). Exact dependency versions are recorded in `package.json` and `package-lock.json`.

## Local installation

From this repository, run:

```bash
npm install
npm run build
npm link
hazforge --help
```

Dependency installation does not compile the CLI; run the build explicitly. `npm link` is an optional, owner-run step that changes your global executable links. Without linking, use `npm start -- --help` or `node dist/index.js --help`.

## Compiled package installation

Build a package from a local clone, then install the generated archive:

```bash
git clone https://github.com/MatheusFCardoso/hazforge-cli.git
cd hazforge-cli
npm ci
npm run build
npm run pack:release
npm install -g ./artifacts/hazforge-cli-0.0.5.tgz
hazforge --version
```

The archive includes the compiled executable. Installing it requires runtime dependencies, but no TypeScript compiler or tsdown. Global installation changes your npm prefix; automated checks use a temporary prefix instead.

The supported distribution is a prebuilt GitHub Release archive. No official release is available yet. After the owner publishes `v0.0.5`, the intended installation command is:

```bash
npm install -g https://github.com/MatheusFCardoso/hazforge-cli/releases/download/v0.0.5/hazforge-cli-0.0.5.tgz
```

Until publication, use the local archive workflow above. Download the archive and its `.sha256` sidecar to verify integrity before installation; see the [release guide](docs/releases.md) for Linux, macOS and PowerShell examples. To uninstall:

```bash
npm uninstall -g hazforge-cli
```

Direct installation from Git is no longer supported: source control excludes `dist/`, and installation no longer runs `prepare`. The previously observed missing-tsdown Git preparation failure remains an external npm limitation whose exact upstream cause has not been confirmed. Repeated `TAR_ENTRY_ERROR` and cleanup `EPERM` messages are npm diagnostics, not CLI logs; do not suppress them or disable security software. The package remains private and must not be published to NPM. No project license has been selected.

## Distribution and releases

GitHub Actions builds with tsdown and generates one versioned `.tgz` plus a SHA-256 sidecar. The same archive is tested on Ubuntu, Windows and macOS with Node.js 24 and 26. Runtime requires Node.js 24+; the matrix verifies those two major versions. Runtime dependencies are installed by npm, so registry access is still required; this is not an offline bundle. The checksum covers the archive, not dependency downloads.

The manually dispatched **Prepare release draft** workflow validates an existing `vX.Y.Z` tag against `package.json`, tests its exact commit and creates a draft only after every mandatory job succeeds. It never overwrites an existing release. Publishing the draft is a separate owner action. See the [release guide](docs/releases.md) for the authorized first-release procedure. NPM Registry distribution is a future possibility and is not implemented.

## Available commands

| Invocation                                        | Behavior                                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `hazforge`                                        | Opens the initial menu in an interactive terminal; otherwise prints help and exits |
| `hazforge --help`                                 | Prints available options                                                           |
| `hazforge --version`                              | Prints the version from `package.json`                                             |
| `hazforge init`                                   | Interactively creates `anvil.json` in the current directory                        |
| `hazforge init -y` / `hazforge init --yes`        | Creates the manifest with defaults, without prompts                                |
| `hazforge init --help`                            | Prints initialization usage                                                        |
| `hazforge search [term]`                          | Lists skills or filters identifiers by a case-insensitive partial match            |
| `hazforge info <skill[@version]>`                 | Inspects the latest or an exact stable published version                           |
| `hazforge search --help` / `hazforge info --help` | Prints registry command usage                                                      |
| `hazforge add <skill[@version]>` | Installs a new skill or restores its declared version |
| `hazforge remove <skill>` | Removes a declared skill after checking local modifications |
| `hazforge update [skill]` | Updates one or all skills without downgrading |
| `hazforge install` | Restores the project's exact declared versions |
| `hazforge list` | Lists skills and local status offline |
| `hazforge --debug`                                | Runs the CLI with diagnostic details on stderr                                     |

The English menu provides Initialize Anvil, Skills, Help, About, and Exit. Successful initialization returns to the menu. Help and About return to the menu. Exit displays `The forge rests. Your next legend awaits.` and completes with code 0; prompt cancellation completes with code 130. Invalid arguments and unexpected errors use a nonzero code and stderr, without a stack trace by default. `--debug` enables diagnostic messages and stacks with nested error causes for unexpected failures; help and version output remain unchanged. Debug details may include local paths, so review them before sharing. Normal messages use stdout; warnings, errors and debug messages use stderr.

### Forge terminal identity

The interactive startup banner uses the bundled FIGlet **The Edge** font, a bronze border and decorative Elder Futhark runes. The runes are ornaments, not a translation. The original orange palette remains, complemented by gold `#FFCA79`, bronze `#BD783B` and steel `#A8A29E`. No system font installation or runtime download is required. ANSI Shadow remains an internal rendering alternative.

The full composition occupies 57 columns. Smaller terminals receive a compact framed title when it fits, then wrapped plain text. Width is checked before each menu prompt; the header is redrawn when width changes. Clack handles resizing while a prompt is active. Colors respect `NO_COLOR`, including when `FORCE_COLOR` is set. Without interactive stdin/stdout, in CI, or with `TERM=dumb`, there is no menu or decorative banner. Help and version output remain undecorated.

Unicode glyph coverage and cell widths depend on your terminal and font. If blocks, runes or borders render incorrectly, set `HAZFORGE_ASCII=1` to replace banner lettering, runes, menu decorations and loading frames with ASCII. Clack retains its own prompt symbols. `NO_COLOR` disables colors independently and does not disable Unicode. Supported targets include Windows Terminal/PowerShell, macOS Terminal, Linux terminals and the VS Code integrated terminal; glyph rendering still requires visual verification in each environment.

```bash
# macOS / Linux
HAZFORGE_ASCII=1 hazforge
NO_COLOR=1 hazforge
```

```powershell
# PowerShell
$env:HAZFORGE_ASCII = '1'
hazforge
```

Interactive initialization opens with **ᛞ Awaken your anvil**, preserving the project name, version and description prompts. After successful persistence:

```text
Success: anvil.json successfully forged.

ᛞ A new forge has awakened.
ᛞ Every legend begins with a single strike.
```

The final phrase varies only in interactive terminals. Thematic messages use bold contextual styles without technical logging prefixes. CI and redirected output receive exactly the technical confirmation, without random phrases. Failed or cancelled operations never emit a success message. Cursor-control sequences in interactive prompts are distinct from colors.

Monochrome startup preview:

```text
╔═══════════════════════════════════════════════════════╗
║                       ᚠ · ᚲ · ᚨ                       ║
║                                                       ║
║  ▄  █ ██   ▄▄▄▄▄▄   ▄████  ████▄ █▄▄▄▄   ▄▀  ▄███▄    ║
║ █   █ █ █ ▀   ▄▄▀   █▀   ▀ █   █ █  ▄▀ ▄▀    █▀   ▀   ║
║ ██▀▀█ █▄▄█ ▄▀▀   ▄▀ █▀▀    █   █ █▀▀▌  █ ▀▄  ██▄▄     ║
║ █   █ █  █ ▀▀▀▀▀▀   █      ▀████ █  █  █   █ █▄   ▄▀  ║
║    █     █           █             █    ███  ▀███▀    ║
║   ▀     █             ▀           ▀                   ║
║        ▀                                              ║
║                                                       ║
║           Forge your development workflow.            ║
║                        v0.0.5                         ║
╚═══════════════════════════════════════════════════════╝
```

### Operation presentation

Command runes remain fixed while loading frames animate: `init` ᛞ, `search` ᚱ, `info` ᚨ, `add` ᚷ, `update` ᚲ, `remove` ᚺ, `install` ᛃ and `list` ᛗ. These are artistic associations inspired by Elder Futhark. Generic success uses ᚹ; errors use ᚾ, warnings ᚦ and cancellations ᛁ. ASCII mode substitutes command names and state markers.

The theme retains the original identity colors and adds ember `#DF792E`, dark ember `#8C3018`, ash `#78716C`, success `#86C99A`, error `#F87171`, warning `#EAB308` and cancellation `#93C5FD`. Labels and symbols communicate states independently of color. Thematic messages complement the centralized technical logger; diagnostics and error causes remain available with `--debug`.

Loading messages follow real registry, version resolution, download, validation, local verification, publication, manifest persistence and recovery stages. The rune stays stationary beside a frame updated every 100 ms; no artificial delays or percentages are introduced. File counts include downloaded, hash-validated files. Batch counts identify the current/processed skill out of the actual total; processed changes remain reversible until the batch commit boundary. Final confirmations appear only after transaction completion. A partial failure retains the existing successful changes and nonzero exit code, with no overall thematic success. Manifest confirmation appears only when a write actually completed and was retained.

```text
ᚷ ⠋ docker-best-practices: Downloading skill files... (4/19 files)
ᚷ ⠙ docker-best-practices: Engraving the Anvil Manifest...

  ✓ docker-best-practices  0.1.0  installed

  1 installed · Anvil Manifest updated.

ᚷ A new rune has been engraved into your anvil.
```

The first two lines illustrate successive states of one loading line. Cancellation immediately stops its animation; recovery messages report only confirmed restoration. Timers/listeners are released and the cursor restored on completion or failure. Initialization can be cancelled before manifest publication; a manifest already published is a completed creation and is preserved. Listings use aligned headers, highlighted IDs/versions and structural status colors, falling back to wrapped records in narrow terminals. No animation, cursor rewriting or thematic decoration is emitted in non-interactive execution.

### Interactive output

In an interactive terminal, `search`, `info` and `list` open with a single header in the form `<rune> <Title> · <thematic message>`. Tables, summaries and recommendations use a two-space margin. Wrapped lines keep their indentation, and widths are measured in terminal cells, ignoring color codes. When a table does not fit, it falls back to vertical records without truncating IDs, versions or paths.

- `list` complements each textual status with a symbol: `●` Present, `○` Missing, `◇` Unmanaged and `✗` Invalid. It shows a one-line summary without zero counters and the standard location relative to the project (`Location: .agents/skills`). A skill outside the standard location is listed individually. A recommendation appears only when applicable: `install` for missing skills, `search` for an empty project.
- `info` shows `skill · vX.Y.Z (latest)` or `(latest is vA.B.C)`, an indented description, aligned `Versions`/`Commit`/`Path` metadata and an `add` recommendation for the selected version. The interactive commit is abbreviated to 12 characters for display only; resolution and downloads always use the complete reference.
- `add`, `install`, `update` and `remove` print the results first, then a technical summary, then the thematic message. Rows such as `✓ skill  0.1.0 → 0.2.0  updated` are followed by a summary like `1 updated · 1 unchanged · Anvil Manifest updated.` Zero counters are omitted. The manifest is mentioned only after a write that completed and was retained. Failures stay on stderr and are counted in the summary, without a thematic success. The loading line is cleared before the results.
- Logger labels use semantic colors: Info accent, Success green, Warning yellow, Error red and Debug ash.

`HAZFORGE_ASCII=1` replaces the symbols with `[+]`, `[ ]`, `[?]`, `[!]`, `->` and `-`. `NO_COLOR` removes all colors.

```text
ᛗ Installed Skills · Behold the runes of your forge.

  SKILL                       VERSION  STATUS
  ──────────────────────────────────────────────
  docker-best-practices       0.1.0    ● Present
  java-api-logging-standards  0.1.0    ○ Missing

  2 declared · 1 present · 1 missing
  Location: .agents/skills

  → Run hazforge install to restore missing skills.
```

Non-interactive execution keeps exactly the previous technical output, byte for byte: redirected streams, pipes, CI, `TERM=dumb` or input that is not a terminal. Absolute paths, full commits, prefixes, line order and exit codes are unchanged. An automated contract test compares the compiled CLI with the captured output.


## Anvil Manifest

`anvil.json` describes a Hazforge project. Its schema version, project version, CLI version and individual skill versions are independent.

```bash
# Run inside the project directory:
hazforge init
# Use defaults in scripts or CI:
hazforge init --yes
```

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

| Field           | Contract                                                                             |
| --------------- | ------------------------------------------------------------------------------------ |
| `schemaVersion` | Required integer `1`; unsupported versions fail with guidance                        |
| `name`          | Required lowercase letters, numbers and hyphens; starts/ends with a letter or number |
| `version`       | Required exact SemVer project version; defaults to `0.0.1`                           |
| `description`   | Required string, empty by default                                                    |
| `agents`        | Required string array; installations add `codex` and preserve other identifiers        |
| `skills`        | Required object mapping skill IDs to exact SemVer versions, empty by default         |

Skill IDs follow the same format as project names; for example, `"java-api-logging-standards": "0.1.0"`. Version ranges are rejected. Valid prerelease and build metadata are accepted. Unknown fields, missing fields, incorrect types and invalid JSON are rejected by the internal reader/validator. No public validation command is provided.

Interactive initialization asks for name, version and description. The suggested name comes from the current directory: accents are removed, letters are lowercased, incompatible sequences become hyphens and edge hyphens are removed. An unusable name falls back to `my-project`. `--yes` accepts these defaults without interaction. Without interactive stdin/stdout, in CI or with `TERM=dumb`, initialization requires `--yes`; otherwise it fails with code 1. Cancellation exits with code 130 and creates no files.

Creation is restricted to the current directory and refuses every existing `anvil.json` entry, including invalid JSON, directories and symbolic links. There is no `--force`. JSON uses UTF-8, two-space indentation and a trailing newline. A complete, closed temporary file is published with an exclusive hard link to protect against concurrent creation and partial destination files. Filesystems without hard-link support fail safely. Temporary files are cleaned on handled failures; abrupt termination can leave a `.anvil-*.tmp` file. Cleanup failure is reported, including when the manifest has already been created. No automatic cleanup scan is performed.

Initialization makes no network requests and installs no skills. Management below uses the existing manifest. Lockfiles, transitive dependencies, version ranges and migrations remain out of scope.

## Official Skills Registry

```bash
hazforge search
hazforge search java
hazforge search logging
hazforge info java-api-logging-standards
hazforge info java-api-logging-standards@0.1.0
```

Discovery does not require a project or `anvil.json`. It never changes the manifest or writes cache files. `search` lists identifiers and latest versions, sorted by identifier. A search without matches succeeds with code 0. `info` shows the identifier, description, latest and selected versions, available versions in descending numeric order, full commit SHA and version-specific repository path. Exact versions never fall back to the latest.

The public endpoint is [the official registry JSON](https://raw.githubusercontent.com/MatheusFCardoso/hazforge-skills/main/registry.json). An HTTPS connection to `raw.githubusercontent.com` is required. Requests use native Node.js fetch, a 10-second timeout covering headers and body, a 1 MiB response limit and no automatic retries. Unexpected redirects are rejected. The first successful validated response is reused in memory until the process exits; restart the CLI to refresh it. Failed requests are not cached, and another menu operation can retry. No custom endpoint, authentication, persistent cache or offline synchronization is available.

Registry schema v1 is separate from the Anvil schema. It strictly accepts `schemaVersion` and `skills`; each skill contains `id`, `path`, `latest` and a nonempty `versions` map whose entries contain `commit` and `path`. Unknown fields and duplicate JSON keys are rejected, with a JSON nesting limit of 64. IDs are unique lowercase alphanumeric slugs with single hyphen separators. Current paths equal IDs; historical paths can differ. All paths refer to root directories. Releases use stable `X.Y.Z` versions only, without prerelease/build suffixes or leading zeroes. `latest` must be the highest listed version. Commits contain 40 lowercase hexadecimal characters. The registry itself contains no descriptions, authors or tags. Only `info` retrieves the published description from the YAML frontmatter of `SKILL.md` at the selected immutable commit and historical path.

The catalog's validator checks Git objects, ancestry, skill files and immutable release history. The CLI validates the received contract and displays its references; it does not independently verify Git history. `search` and `info` are read-only; `info` reads `SKILL.md` as text for the description. The management commands below download and install complete skill files.

Description lookup adds one HTTPS request on the first inspection of a release. Each request retains the 10-second timeout, 1 MiB response limit, TLS validation, redirect rejection and cancellation; registry and metadata requests each have their own timeout. Successful descriptions are cached only in memory by commit and historical path; failures can be retried. YAML frontmatter is limited to 16 KiB and descriptions to 8,192 characters. Duplicate keys, aliases, unsupported tags and invalid/empty descriptions are rejected. The `yaml` runtime dependency handles quoted, folded and literal YAML values; Zod validates the description. No Markdown is rendered or executed. Description text is sanitized and wrapped for the terminal. If metadata is unavailable, the command displays `Description: Unavailable`, emits a warning on stderr and returns the registry information with code 0. `--debug` includes the cause. User cancellation still returns 130 and produces no partial info output. Search never fetches skill files.

In the main menu, **Skills** offers **Browse available skills**, **Search skills**, **View skill information**, **Install a new skill**, **Install project skills**, **List project skills**, **Update skills**, **Remove a skill** and **Back**. Back returns to the main menu. Operational errors keep the submenu available for another choice. Cancellation exits with code 130, including during HTTP requests. Interactive requests use a shared native loading indicator with contextual runes. It does not activate Clack’s animated input blocker, which exits with code 0 on Ctrl+C in the installed version. Hazforge retains cancellation and rollback control with code 130; Clack continues to provide prompts. Technical commands and labels retain the term Skills; Runes are presentation vocabulary only. Other thematic equivalents are Agents / Master Smiths, Manifest / Anvil, Project / Forge and Developer / Master of the Forge. Existing typography, borders, runes, palette, responsive layout, ASCII fallback and color policy remain unchanged.

CI and redirected output contain technical results without prompts or decoration. Network/DNS failures, timeout, HTTP 403/404/429/5xx, oversized responses, invalid JSON/schema, unknown skills and unavailable versions produce actionable errors on stderr and a nonzero exit code. `--debug` retains diagnostic causes; ordinary execution omits stacks. Terminal control sequences are removed from interpolated user input and diagnostics. Normal results use stdout.

Example technical output (versions depend on the current catalog):

```text
Skills

  java-api-logging-standards    v0.1.0

1 skill found.
```

Project-local management is described below. Version ranges, agent configuration and lockfiles remain out of scope.

## Project-local skill management

Run commands in the directory containing `anvil.json`; there is no parent-directory discovery or automatic initialization. Every command provides `--help`. Exclusive Codex support consists of placing files in `.agents/skills/<id>/`; authentication, Codex installation, APIs, SDKs and agent execution are not required.

```bash
hazforge init --yes
hazforge add java-api-logging-standards
hazforge add docker-best-practices@0.1.0
hazforge list
hazforge update java-api-logging-standards
hazforge update
hazforge install
hazforge remove docker-best-practices
```

`add` installs `latest` for new dependencies. For an existing declaration, `add <skill>` respects the pinned version: it reports a present installation or restores an absent directory. A different explicit version requires `update`, which applies only higher versions published as `latest`. `install` restores exact versions and verifies present content without replacing it. A missing installation during `update` requires `install`. Empty manifests make `install` and `update` succeed without network access.

Installations add `codex` to `agents` without duplication, preserving other agents and unrelated fields. Removal retains `codex`. Management does not change project, schema or CLI versions. Anvil schema remains 1: it still accepts exact SemVer, while Registry v1 publishes stable `X.Y.Z` only. Unpublished dependencies never silently fall back to another version.

`list` displays identifier, declared version, path and `Present`, `Missing`, `Unmanaged` or `Invalid`. `Present` confirms the structural presence of the directory and `SKILL.md`; it does not prove actual version or cryptographic integrity. Unsafe entries are `Invalid` and are not followed. Listing uses no network and never changes the manifest.

### Downloads and local file protection

Each operation uses an in-memory registry snapshot. Each management menu action obtains a new snapshot and reuses it for review and execution; discovery retains the session snapshot described above. Git trees are requested from `api.github.com` using the published immutable commit; files use `raw.githubusercontent.com/<repository>/<commit>/<historical-path>/...`. Only the skill's files are downloaded. Binary bytes, subdirectories, `agents/openai.yaml` and published executable permissions where supported are preserved. Scripts and instructions are never executed.

No authentication, external Git, archive extractor or additional dependencies are required. GitHub's public API has an unauthenticated per-IP limit; 403/429 errors advise trying later. HTTPS preserves TLS and rejects redirects. Internal limits are 10 seconds per request, five minutes per skill download, four simultaneous downloads, an 8 MiB tree, 1,000 files/2,000 entries, 8 MiB per file and 32 MiB per skill. Truncated trees, links, submodules, special entries, unsafe paths, case/Unicode collisions and Windows-incompatible names are rejected.

The manifest defines managed dependencies. An existing undeclared directory causes a conflict without automatic adoption. Before removing or replacing an installation, Hazforge compares structure, sizes, Git blob hashes and executability where supported with the declared commit's tree. Modified, additional, missing or linked files and unexpected directories block the operation. There is no `--force`. Removing a present directory requires network access to establish safety; an absent directory's declaration can be removed offline.

### Consistency, cancellation and recovery

A temporary `.anvil-operation` directory prevents simultaneous Hazforge mutations and holds staging, backups and recovery manifests. It is neither `anvil.lock` nor a cache. Project and destination must share a filesystem with hard-link support. Complete files are published exclusively, with `SKILL.md` last; the manifest uses atomic replacement of a complete temporary file. Updated JSON uses two spaces and a trailing newline. External manifest and destination changes are checked before applying mutations.

Ordinary failures revert the current skill; earlier batch successes may remain, with a summary and exit code 1 when failures occur. Ctrl+C reverts all batch changes before the final commit boundary, cleans owned resources and returns 130. After that boundary, the batch is complete. Prompts and confirmation belong to the menu; explicit commands need no confirmation. Success is displayed after completion; CI and pipes receive technical output only. Rollback failures are reported with a nonzero exit code and recovery instructions.

There is no global atomicity across directories and manifest, or absolute protection against another program changing paths during an operation. SIGKILL, system failure or power loss can leave backups, a temporary manifest or files in transition. Residue blocks new operations and is never automatically removed. To recover: confirm no operation is active; preserve copies of current files and `.anvil-operation`; review `original-anvil.json`, `change-*/previous-anvil.json` and `change-*/backup`; restore the required content/version pairs without overwriting external changes; remove residue only after checking consistency, then run `hazforge list`. Never delete unknown backups to bypass the mutex.

Open a new Codex session in the project after installation and check skill discovery and explicit selection, for example `$java-api-logging-standards`. Hazforge does not execute Codex or grant additional permissions. Global skill installation, other agents, `.hazforge`, persistent caching, adoption, explicit downgrades and `anvil.lock` are not implemented.

## Architecture

- `src/index.ts`: executable entrypoint and final error boundary.
- `src/commands`: argument handling and CLI interaction orchestration.
- `src/ui`: centralized identity, banner, capability detection, prompts, and severity-based logging.
- `src/metadata.ts` and `src/schemas`: package metadata and strict manifest, registry, skill path, tree and frontmatter validation.
- `src/domain`: manifest, registry and skill contracts, defaults, project-name normalization, stable registry version comparison, skill states and identifiable errors.
- `src/application`: manifest initialization, registry discovery and shared add/install/update/remove/list use cases.
- `src/infrastructure/filesystem`: manifest persistence, safe local skill inspection and filesystem transactions.
- `src/infrastructure/registry`: centralized HTTP configuration, bounded retrieval and session reuse.
- `src/infrastructure/skills`: immutable Git tree retrieval, complete skill downloads and content verification.
- `tests/unit` and `tests/integration`: focused unit tests and compiled executable tests.

Application and domain own manifest, discovery and management rules; infrastructure owns HTTP, downloads, local inspection and filesystem transactions. Agent adapters will be added only when required by an authorized feature. There are no placeholder modules. Domain code must remain independent of terminal libraries. No telemetry or credential collection is introduced. Discovery and management access the network when necessary; `list` works offline. The Codex destination is centralized without generic agent adapters.

## Development

```bash
npm ci
npm run build
npm run dev -- --help
npm run start -- --version
npm run format:check
npm run lint
npm run typecheck
npm run build
```

Use `npm run format` and `npm run lint:fix` to apply supported fixes. Generated output lives in `dist/` and is ignored by Git. The distributable contains the build, package metadata, and NPM's automatically included READMEs.

## Tests and package checks

```bash
npm run test
npm run test:watch
npm run test:coverage
node dist/index.js --help
node dist/index.js --version
npm pack --dry-run
npm run test:installation
npm run pack:release
npm run test:installation -- --artifact artifacts/hazforge-cli-0.0.5.tgz
```

Test scripts build first so integration tests execute a current artifact. Tests cover output, version consistency, invalid arguments, interactivity, cancellation, color policy, and narrow banners without external network services. Coverage measures source imports in the test process; compiled subprocess tests do not contribute source coverage.

Before delivery, generate a local package and install it in an isolated temporary prefix, never the owner's global prefix. See [CONTRIBUTING.md](CONTRIBUTING.md) for all checks. CI runs quality checks on Ubuntu, macOS and Windows for pull requests and pushes to `main`, then packages once and tests the shared archive on Node.js 24 and 26. Ordinary CI uploads workflow artifacts without creating releases. Installation smoke tests require registry access, run outside the checkout, verify checksums when `--artifact` is supplied, exercise installed shims (PowerShell and CMD on Windows) and validate uninstallation. They do not build the application. Run `npm run build` first when testing a local package.

## Roadmap

Version targets and implementation status are separate; this table does not represent published releases. Future targets may change.

| Version reference | Milestone            | Local status                         |
| ----------------- | -------------------- | ------------------------------------ |
| `0.0.1`           | Foundation           | Implemented                          |
| `0.0.2`           | Anvil Manifest       | Implemented                          |
| `0.0.3`           | Registry Integration | Implemented                          |
| `0.0.4`           | Skill Manager        | Implemented                         |
| `0.0.5`           | Terminal Visual Refinement | Implemented; current package version |
| `0.1.0` (target)  | First Public Release | Planned                              |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md), and [SECURITY.md](SECURITY.md). Changes remain local for owner review; commits, pushes, merges, tags, releases, and publication require explicit authorization.
