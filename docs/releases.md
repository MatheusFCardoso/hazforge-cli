# Prebuilt distribution and release procedure

Hazforge CLI is versioned independently from the catalog. The current package version is `0.0.3`; no official release is implied by this guide. NPM Registry publication is not implemented. No license has been selected.

## Build and inspect locally

Use an updated Node.js 24 (at least 24.11.0 for development tooling) and npm:

```bash
npm ci
npm run build
npm pack --dry-run
npm run pack:release
npm run test:installation -- --artifact artifacts/hazforge-cli-0.0.3.tgz
```

The pack command creates `artifacts/hazforge-cli-0.0.3.tgz` and its `.tgz.sha256` sidecar. It does not build: a missing or incomplete build fails package inspection. An optional directory can be passed with `npm run pack:release -- <directory>`. The archive contains `dist/index.js`, `package.json`, and both READMEs. Runtime dependencies remain external and are declared in package metadata. Development dependency declarations remain metadata; their packages are not shipped or installed by the smoke test.

The shebang and package version come from the existing build and metadata. `private: true` remains set. No `prepare`, packing or installation hook compiles application code. Installation requires npm registry access for production dependencies, but no Git, TypeScript compiler or tsdown. `dist/`, generated archives and the artifact directory are ignored by Git.

## Authorized release

1. Complete review and obtain owner authorization for any commit, push and tag. Ensure the reviewed commit contains the release workflow and prebuilt-distribution scripts. Merge the workflow into `main` through the authorized process; manual dispatch requires the workflow on the default branch.
2. After separate authorization, create and push an existing version tag such as `v0.0.3` pointing to that reviewed commit. The version in its `package.json` must match exactly. Version changes and tag creation or movement require explicit owner authorization.
3. In GitHub Actions, select **Prepare release draft**, select branch `main`, and supply the existing tag. Dispatch from other branches is skipped. The resolver pins the tag to a commit; the reusable CI checks out that commit throughout.
4. Quality checks run on Ubuntu, macOS and Windows with Node.js 24. A separate job builds and packs the distribution once. Six smoke jobs download the same bytes and checksum, using Node.js 24 and 26 on all three systems. They install outside the checkout in temporary global prefixes, test Node and executable shims (CMD and PowerShell on Windows), and uninstall. They do not run `npm ci` or build the checkout.
5. Only after all jobs succeed, the final job rechecks the checksum, tag/version and current remote tag commit, then creates a draft with the archive and checksum. Default token permission is `contents: read`; only this job receives `contents: write`. Runs for the same tag are serialized. Existing releases, including drafts, are rejected; assets are never overwritten.
6. Review the draft, assets, SHA-256 and full CI results. Public publication is a separate owner action. Update user-facing documentation to describe the download as available only after publication.

A failed validation prevents draft creation. If upload fails after a draft is created, inspect that draft and its assets; reruns will reject the existing release. Do not delete or replace it without owner authorization. No automatic cleanup destroys release records.

Normal pull-request and `main` CI runs upload workflow artifacts only; they do not create releases. SHA-256 verifies the downloaded archive against its sidecar; it is not a signature or a lock for transitive runtime dependencies. Locked development dependencies do not guarantee bit-for-bit reproducibility of future runtime dependency resolution.

## Verify and install a published archive

After publication, download both assets from the same trusted release. In the download directory, use one of:

```bash
# Linux
sha256sum --check hazforge-cli-0.0.3.tgz.sha256
# macOS
shasum -a 256 --check hazforge-cli-0.0.3.tgz.sha256
```

```powershell
# Windows PowerShell
$expected = ((Get-Content ./hazforge-cli-0.0.3.tgz.sha256 -Raw) -split '\s+')[0]
$actual = (Get-FileHash ./hazforge-cli-0.0.3.tgz -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -ne $expected) { throw 'SHA-256 mismatch' }
```

Only after a successful check:

```bash
npm install -g ./hazforge-cli-0.0.3.tgz
hazforge --version
hazforge --help
npm uninstall -g hazforge-cli
```

Installation and removal use the user's configured global npm prefix. Automated checks use a disposable prefix and never modify the owner's global installation.

## Confirmed findings and limitations

The previous package had `prepare: npm run build`, and build tooling was a development dependency. The supplied Git-installation logs show tsdown unavailable during npm's Git preparation. The new release path removes that application-build lifecycle entirely; the precise upstream cause of the Git preparation failure remains unconfirmed. Installing directly from Git is no longer supported because the source tree has no compiled entrypoint.

`TAR_ENTRY_ERROR`, `EPERM` and `git dep preparation failed` are npm diagnostics, not Hazforge messages. No evidence establishes a single shared cause for all those reports. Keep their full output when investigating; do not use `--force`, `--silent`, `--ignore-scripts`, or OS security changes to conceal them.

The lockfile marks `esbuild@0.28.2` as development-only, reached through tsx and build tooling. Its `postinstall` script selects and verifies the platform executable; its fallback can fetch a missing platform binary. It is not needed by the installed Hazforge runtime. This review does not grant blanket approval to dependency scripts or change npm's script policies. Review dependency updates separately. A warning about script approval is not proof of a failed Hazforge runtime installation.

Platform success must be established by actual CI runs. A local macOS test does not validate Windows or Linux, and configuring the matrix is not evidence that it passed.
