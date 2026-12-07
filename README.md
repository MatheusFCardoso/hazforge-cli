# Hazforge CLI

[Português brasileiro](README.pt-BR.md)

Forge your development workflow.

Hazforge CLI is the command-line foundation of the Hazforge ecosystem, a developer toolkit intended to manage reusable AI agent skills. The CLI and the [official catalog](https://github.com/MatheusFCardoso/hazforge-skills) have independent versioning.

## Status and scope

Version `0.0.1` is a local foundation under review, with no official release. Only the initial terminal interface, help, and version are available. Skill management, registry access, agent integrations, `anvil.json`, and `anvil.lock` are planned and are not implemented.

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

`npm install` also builds through `prepare`. `npm link` is an optional, owner-run step that changes your global executable links. Without linking, use `npm start -- --help` or `node dist/index.js --help`.

Future distribution, pending repository availability and end-to-end verification:

```bash
npm install -g github:MatheusFCardoso/hazforge-cli
```

Git installations are prepared through `prepare`. This remote installation flow has not been verified. The package is private and must not be published to NPM. No project license has been selected.

## Available commands

| Invocation           | Behavior                                                                           |
| -------------------- | ---------------------------------------------------------------------------------- |
| `hazforge`           | Opens the initial menu in an interactive terminal; otherwise prints help and exits |
| `hazforge --help`    | Prints available options                                                           |
| `hazforge --version` | Prints the version from `package.json`                                             |

The English menu provides Help, About, and Exit. Help and About return to the menu. Exit completes with code 0; prompt cancellation completes with code 130. Invalid arguments and unexpected errors use a nonzero code and stderr, without a stack trace.

The banner uses ANSI Shadow and the forge palette: primary `#FF4500`, secondary `#FF8C00`, accent `#FFB347`, dark `#141414`. Narrow terminals display a compact product name. Width is read on each banner render; Clack manages prompt resizing. Colors respect `NO_COLOR` and terminal capabilities. Without interactive stdin and stdout, in CI, or with `TERM=dumb`, no menu or banner is displayed. Cursor-control sequences in interactive prompts are distinct from colors.

## Architecture

- `src/index.ts`: executable entrypoint and final error boundary.
- `src/commands`: argument handling and CLI interaction orchestration.
- `src/ui`: centralized identity, banner, capability detection, and prompts.
- `src/metadata.ts` and `src/schemas`: package metadata loading and validation.
- `tests/unit` and `tests/integration`: focused unit tests and compiled executable tests.

Application and domain layers will own future business rules; infrastructure and specific adapters will own external integrations. These layers have no placeholder modules. Domain code must remain independent of terminal libraries. No telemetry, credential collection, or runtime network requests are introduced.

## Development

```bash
npm ci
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
```

Test scripts build first so integration tests execute a current artifact. Tests cover output, version consistency, invalid arguments, interactivity, cancellation, color policy, and narrow banners without external network services. Coverage measures source imports in the test process; compiled subprocess tests do not contribute source coverage.

Before delivery, also generate a local package and install it in an isolated temporary prefix, never the owner's global prefix. See [CONTRIBUTING.md](CONTRIBUTING.md) for the complete checks. CI runs on Ubuntu, macOS, and Windows for pull requests and pushes to `main`; it does not publish anything.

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
