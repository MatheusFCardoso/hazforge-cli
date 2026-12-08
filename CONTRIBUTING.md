# Contributing

## Workflow

Use an updated Node.js 24 LTS installation (24.11.0 or later for build tooling) and NPM. Inspect the current branch, status, and task before changing files. Preserve existing work and use the branch required by the task; foundation work uses `feat/cli-foundation`.

```bash
npm ci
npm run dev -- --help
```

Keep changes limited to the assigned task. Use kebab-case filenames, camelCase functions and variables, PascalCase types, ESM imports with `.js` extensions, and strict TypeScript. Avoid `any`, circular dependencies, speculative services, and empty modules.

Commands own CLI input and output. UI identity belongs in `src/ui`. Future business rules belong in application/domain; external integrations belong in infrastructure/adapters. Never introduce terminal dependencies into the domain.

## Required checks

```bash
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run test
npm run test:coverage
node dist/index.js --help
node dist/index.js --version
npm pack --dry-run
npm run test:installation
npm run pack:release
npm run test:installation -- --artifact artifacts/hazforge-cli-0.0.1.tgz
git diff --check
git status --short
```

Use `npm run format` and `npm run lint:fix` when needed. Add deterministic behavioral tests for meaningful changes, including compiled executable integration tests. No external services are required for tests. Test scripts build first; watch mode watches source unit tests, and compiled integration tests require a fresh build after CLI changes.

For a repository without commits, `git diff --check` does not inspect untracked files. Use an isolated temporary `GIT_INDEX_FILE`, populate it from the working tree with `git add --all`, and run `git diff --cached --check` against that temporary index. Delete the temporary index afterward. Do not stage files in the real index just to validate them.

Build explicitly with `npm run build` after installing dependencies. There is no `prepare`, `prepack` or end-user compilation hook. Generate the archive and SHA-256 with `npm run pack:release`; pass an optional destination with `npm run pack:release -- <directory>`. Generated archives and `artifacts/` remain untracked.

`test:installation` packs the current build and installs it globally into a disposable prefix outside the checkout. `--artifact <path>` instead uses an existing archive and requires its `.sha256` sidecar. It validates package contents, installed executable shims, exit codes, streams, error diagnostics and uninstallation. Registry access is required; ordinary Vitest tests remain offline. No checkout dependencies or globally installed build tools may rescue the installed CLI. Git installation is no longer supported and is not a required check.

CI packages once after cross-platform quality checks, then tests that same archive on Node.js 24 and 26 across all three systems without installing checkout dependencies in the smoke jobs. The separate manual workflow creates only a release draft. See [docs/releases.md](docs/releases.md) for triggers, permissions, version checks and owner authorization. Runtime behavior changes require focused tests; distribution helpers have offline archive, lifecycle, checksum and version validation tests.

## Documentation and review

Keep English and Brazilian Portuguese READMEs equivalent. Document implemented behavior separately from roadmap entries. Record changes in `CHANGELOG.md` under `Unreleased`, using Keep a Changelog and Semantic Versioning. CLI versions are independent of catalog and skill versions.

Report executed checks, failures, limitations, dependency changes, and final Git status. Leave changes local for owner review. Do not commit, push, merge, tag, release, publish to NPM, select a license, or modify the skill catalog without explicit authorization.
