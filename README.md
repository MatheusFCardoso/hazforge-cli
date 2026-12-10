# Hazforge CLI

[Português brasileiro](README.pt-BR.md)

Forge your development workflow.

Hazforge CLI is the command-line foundation of the Hazforge ecosystem, a developer toolkit intended to manage reusable AI agent skills. The CLI and the [official catalog](https://github.com/MatheusFCardoso/hazforge-skills) have independent versioning.

## Status and scope

Version `0.0.2` implements the Anvil Manifest on the existing foundation. The terminal interface, help, version and manifest initialization are available locally, with no official release published. Skill management, registry access, agent integrations and `anvil.lock` remain planned.

## Stack and requirements

- Node.js 24 LTS and NPM. Use an updated Node.js 24 installation: the build tooling requires at least 24.11.0. Development was validated with Node.js 24.15.0 and NPM 11.12.1.
- TypeScript strict mode and ESM; tsdown for production builds and tsx for development.
- Commander, Clack, Chalk, Figlet, gradient-string, and Zod.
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
npm install -g ./artifacts/hazforge-cli-0.0.2.tgz
hazforge --version
```

The archive includes the compiled executable. Installing it requires runtime dependencies, but no TypeScript compiler or tsdown. Global installation changes your npm prefix; automated checks use a temporary prefix instead.

The supported distribution is a prebuilt GitHub Release archive. No official release is available yet. After the owner publishes `v0.0.2`, the intended installation command is:

```bash
npm install -g https://github.com/MatheusFCardoso/hazforge-cli/releases/download/v0.0.2/hazforge-cli-0.0.2.tgz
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

| Invocation                                 | Behavior                                                                           |
| ------------------------------------------ | ---------------------------------------------------------------------------------- |
| `hazforge`                                 | Opens the initial menu in an interactive terminal; otherwise prints help and exits |
| `hazforge --help`                          | Prints available options                                                           |
| `hazforge --version`                       | Prints the version from `package.json`                                             |
| `hazforge init`                            | Interactively creates `anvil.json` in the current directory                        |
| `hazforge init -y` / `hazforge init --yes` | Creates the manifest with defaults, without prompts                                |
| `hazforge init --help`                     | Prints initialization usage                                                        |
| `hazforge --debug`                         | Runs the CLI with diagnostic details on stderr                                     |

The English menu provides Initialize Anvil, Help, About, and Exit. Successful initialization returns to the menu. Help and About return to the menu. Exit completes with code 0; prompt cancellation completes with code 130. Invalid arguments and unexpected errors use a nonzero code and stderr, without a stack trace by default. `--debug` enables diagnostic messages and stacks with nested error causes for unexpected failures; help and version output remain unchanged. Debug details may include local paths, so review them before sharing. Normal messages use stdout; warnings, errors and debug messages use stderr.

### Forge terminal identity

The interactive startup banner uses the bundled FIGlet **The Edge** font, a bronze border and decorative Elder Futhark runes. The runes are ornaments, not a translation. The original orange palette remains, complemented by gold `#FFCA79`, bronze `#BD783B` and steel `#A8A29E`. No system font installation or runtime download is required. ANSI Shadow remains an internal rendering alternative.

The full composition occupies 57 columns. Smaller terminals receive a compact framed title when it fits, then wrapped plain text. Width is checked before each menu prompt; the header is redrawn when width changes. Clack handles resizing while a prompt is active. Colors respect `NO_COLOR`, including when `FORCE_COLOR` is set. Without interactive stdin/stdout, in CI, or with `TERM=dumb`, there is no menu or decorative banner. Help and version output remain undecorated.

Unicode glyph coverage and cell widths depend on your terminal and font. If blocks, runes or borders render incorrectly, set `HAZFORGE_ASCII=1` to replace banner lettering and ornaments with ASCII. This controls banner decoration; Clack retains its own prompt symbols. `NO_COLOR` disables colors independently and does not disable Unicode. Supported targets include Windows Terminal/PowerShell, macOS Terminal, Linux terminals and the VS Code integrated terminal; glyph rendering still requires visual verification in each environment.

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

Interactive initialization opens with `Info: Awaken your anvil`, preserving the project name, version and description prompts. After successful persistence:

```text
Success: anvil.json successfully forged.
Info: Every legend begins with a single strike.
```

The second line varies between short forge phrases only in interactive terminals. CI and redirected output receive exactly the technical confirmation, without random phrases. Failed or cancelled operations never emit a success message. Cursor-control sequences in interactive prompts are distinct from colors.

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
║                        v0.0.2                         ║
╚═══════════════════════════════════════════════════════╝
```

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
| `agents`        | Required array of strings, empty by default; reserved for future integrations        |
| `skills`        | Required object mapping skill IDs to exact SemVer versions, empty by default         |

Skill IDs follow the same format as project names; for example, `"java-api-logging-standards": "0.1.0"`. Version ranges are rejected. Valid prerelease and build metadata are accepted. Unknown fields, missing fields, incorrect types and invalid JSON are rejected by the internal reader/validator. No public validation command is provided.

Interactive initialization asks for name, version and description. The suggested name comes from the current directory: accents are removed, letters are lowercased, incompatible sequences become hyphens and edge hyphens are removed. An unusable name falls back to `my-project`. `--yes` accepts these defaults without interaction. Without interactive stdin/stdout, in CI or with `TERM=dumb`, initialization requires `--yes`; otherwise it fails with code 1. Cancellation exits with code 130 and creates no files.

Creation is restricted to the current directory and refuses every existing `anvil.json` entry, including invalid JSON, directories and symbolic links. There is no `--force`. JSON uses UTF-8, two-space indentation and a trailing newline. A complete, closed temporary file is published with an exclusive hard link to protect against concurrent creation and partial destination files. Filesystems without hard-link support fail safely. Temporary files are cleaned on handled failures; abrupt termination can leave a `.anvil-*.tmp` file. Cleanup failure is reported, including when the manifest has already been created. No automatic cleanup scan is performed.

This feature makes no network requests, discovers no agents and installs no skills. Lockfiles, dependency resolution, version ranges, registry access and migrations remain outside this implementation.

## Architecture

- `src/index.ts`: executable entrypoint and final error boundary.
- `src/commands`: argument handling and CLI interaction orchestration.
- `src/ui`: centralized identity, banner, capability detection, prompts, and severity-based logging.
- `src/metadata.ts` and `src/schemas`: package metadata and strict Anvil validation.
- `src/domain`: manifest contract, defaults and project-name normalization.
- `src/application`: manifest initialization use case.
- `src/infrastructure/filesystem`: manifest reading and exclusive creation.
- `tests/unit` and `tests/integration`: focused unit tests and compiled executable tests.

Application and domain own manifest rules; infrastructure owns filesystem integration. Agent adapters will be added only when required by an authorized feature. There are no placeholder modules. Domain code must remain independent of terminal libraries. No telemetry, credential collection, or runtime network requests are introduced.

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
npm run test:installation -- --artifact artifacts/hazforge-cli-0.0.2.tgz
```

Test scripts build first so integration tests execute a current artifact. Tests cover output, version consistency, invalid arguments, interactivity, cancellation, color policy, and narrow banners without external network services. Coverage measures source imports in the test process; compiled subprocess tests do not contribute source coverage.

Before delivery, generate a local package and install it in an isolated temporary prefix, never the owner's global prefix. See [CONTRIBUTING.md](CONTRIBUTING.md) for all checks. CI runs quality checks on Ubuntu, macOS and Windows for pull requests and pushes to `main`, then packages once and tests the shared archive on Node.js 24 and 26. Ordinary CI uploads workflow artifacts without creating releases. Installation smoke tests require registry access, run outside the checkout, verify checksums when `--artifact` is supplied, exercise installed shims (PowerShell and CMD on Windows) and validate uninstallation. They do not build the application. Run `npm run build` first when testing a local package.

## Roadmap

These are planning references and may change:

| Target version | Planned milestone    |
| -------------- | -------------------- |
| `0.0.1`        | Foundation           |
| `0.0.2`        | Anvil Manifest       |
| `0.0.3`        | Registry Integration |
| `0.0.4`        | Skill Manager        |
| `0.1.0`        | First Public Release |

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md), and [SECURITY.md](SECURITY.md). Changes remain local for owner review; commits, pushes, merges, tags, releases, and publication require explicit authorization.
