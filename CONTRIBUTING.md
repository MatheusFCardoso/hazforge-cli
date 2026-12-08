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
npm run test:installation -- --git
git diff --check
git status --short
```

Use `npm run format` and `npm run lint:fix` when needed. Add deterministic behavioral tests for meaningful changes, including compiled executable integration tests. No external services are required for tests. Test scripts build first; watch mode watches source unit tests, and compiled integration tests require a fresh build after CLI changes.

For a repository without commits, `git diff --check` does not inspect untracked files. Use an isolated temporary `GIT_INDEX_FILE`, populate it from the working tree with `git add --all`, and run `git diff --cached --check` against that temporary index. Delete the temporary index afterward. Do not stage files in the real index just to validate them.

Generate an archive with `npm pack --pack-destination <temporary-directory>`. Install that archive with `npm install --prefix <isolated-directory> --no-audit --no-fund <archive-path>`, then run its executable using Node and verify its version, help, and default non-interactive output. Do not modify the owner's global NPM installation. `npm link` is for the owner's optional local use.

`test:installation` packs the working tree and installs the archive globally into a disposable prefix with production dependencies. It validates package contents, installed executable shims, exit codes, streams, and error diagnostics. Registry access is required; ordinary Vitest tests remain offline. The `--git` variant installs the committed checkout revision via a Git file URL. It prints the full failure output and reports the specific npm 11 missing-tsdown preparation failure as a known external limitation; every other failure is blocking. Neither check commits, publishes, or changes the owner's global installation.

## Documentation and review

Keep English and Brazilian Portuguese READMEs equivalent. Document implemented behavior separately from roadmap entries. Record changes in `CHANGELOG.md` under `Unreleased`, using Keep a Changelog and Semantic Versioning. CLI versions are independent of catalog and skill versions.

Report executed checks, failures, limitations, dependency changes, and final Git status. Leave changes local for owner review. Do not commit, push, merge, tag, release, publish to NPM, select a license, or modify the skill catalog without explicit authorization.
