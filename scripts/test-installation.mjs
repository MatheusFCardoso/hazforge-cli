import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const metadata = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const npmCli = process.env.npm_execpath;
assert(npmCli, 'Run this check through npm run test:installation.');
const temporary = mkdtempSync(join(tmpdir(), 'hazforge installation '));
const prefix = join(temporary, 'prefix');
const config = join(temporary, 'empty.npmrc');
writeFileSync(config, '');
const globalConfig = join(temporary, 'global.npmrc');
writeFileSync(globalConfig, '');
const env = { ...process.env, NO_COLOR: '1' };
for (const key of Object.keys(env)) {
  // npm run injects the checkout's .bin directories. They must not rescue a
  // broken installed package or Git preparation using development tools here.
  if (/^path$/i.test(key)) {
    env[key] = env[key]
      .split(delimiter)
      .filter((entry) => !/[\\/]node_modules[\\/]\.bin(?:[\\/]|$)/i.test(entry))
      .join(delimiter);
  }
  if (
    /^npm_config_(global|prefix|cache|userconfig|globalconfig)$/i.test(key) ||
    key === 'FORCE_COLOR'
  )
    delete env[key];
}

function run(
  command,
  args,
  cwd = temporary,
  { windowsVerbatimArguments = false } = {},
) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 240_000,
    shell: false,
    windowsVerbatimArguments,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  result.stdout = result.stdout.replaceAll('\r\n', '\n');
  result.stderr = result.stderr.replaceAll('\r\n', '\n');
  return result;
}

function npm(args) {
  return run(
    process.execPath,
    [
      npmCli,
      ...args,
      '--cache',
      join(temporary, 'cache'),
      '--userconfig',
      config,
      '--globalconfig',
      globalConfig,
      '--no-audit',
      '--no-fund',
    ],
    root,
  );
}

function successful(result) {
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.doesNotMatch(
    `${result.stdout}\n${result.stderr}`,
    /TAR_ENTRY_ERROR|EPERM/,
  );
  return result;
}

function verifyInstallation() {
  const windows = process.platform === 'win32';
  const executable = join(prefix, windows ? 'hazforge.cmd' : 'bin/hazforge');
  const packageRoot = join(
    prefix,
    windows ? 'node_modules' : 'lib/node_modules',
    metadata.name,
  );
  const entry = join(packageRoot, 'dist/index.js');
  assert.match(readFileSync(entry, 'utf8'), /^#!\/usr\/bin\/env node\r?\n/);
  const installed = JSON.parse(
    readFileSync(join(packageRoot, 'package.json'), 'utf8'),
  );
  assert.equal(installed.version, metadata.version);
  assert.equal(installed.dependencies.tsdown, undefined);
  assert.equal(existsSync(join(packageRoot, 'node_modules/tsdown')), false);
  const shimRunners = windows
    ? [
        (args) =>
          // This command line is already quoted for CMD's /s /c parser.
          // Node's default argv escaping would add literal backslashes.
          // Arguments below are fixed smoke-test flags, never user input.
          run(
            'cmd.exe',
            ['/d', '/s', '/c', `""${executable}" ${args.join(' ')}"`],
            temporary,
            { windowsVerbatimArguments: true },
          ),
        (args) =>
          run('powershell.exe', [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            `& '${executable.replaceAll("'", "''")}' ${args.join(' ')}; exit $LASTEXITCODE`,
          ]),
      ]
    : [(args) => run(executable, args)];
  const runners = [
    {
      name: 'Node.js installed artifact',
      invoke: (args) => run(process.execPath, [entry, ...args]),
    },
    ...shimRunners.map((invoke, index) => ({
      name: windows ? ['CMD shim', 'PowerShell shim'][index] : 'Unix shim',
      invoke,
    })),
  ];
  for (const { name, invoke } of runners) {
    process.stdout.write(`Checking ${name}.\n`);
    const version = successful(invoke(['--version']));
    assert.equal(version.stdout, `${metadata.version}\n`);
    assert.equal(version.stderr, '');
    for (const args of [[], ['--help'], ['--debug']]) {
      const result = successful(invoke(args));
      assert.match(result.stdout, /Usage: hazforge/);
      assert.doesNotMatch(result.stdout, /Choose an action|██/);
      assert.equal(result.stdout, stripVTControlCharacters(result.stdout));
      if (args.includes('--debug')) assert.match(result.stderr, /Debug:/);
      else assert.equal(result.stderr, '');
    }
    const invalid = invoke(['--unknown']);
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, '');
    assert.match(invalid.stderr, /Error:.*unknown option/);
    assert.match(invalid.stderr, /--help/);
    assert.doesNotMatch(invalid.stderr, /\n\s+at /);
  }
  // Corrupt only the isolated installation to exercise the real error boundary.
  writeFileSync(
    join(packageRoot, 'package.json'),
    JSON.stringify({ type: 'module' }),
  );
  const normal = run(process.execPath, [entry]);
  assert.equal(normal.status, 1);
  assert.match(normal.stderr, /Reinstall Hazforge/);
  assert.doesNotMatch(normal.stderr, /\n\s+at |ZodError/);
  const debug = run(process.execPath, [entry, '--debug']);
  assert.equal(debug.status, 1);
  assert.equal(debug.stdout, '');
  assert.match(debug.stderr, /Debug:/);
  assert.match(debug.stderr, /ZodError/);
  assert.match(debug.stderr, /\n\s+at /);
}

try {
  const npmVersion = successful(
    run(process.execPath, [npmCli, '--version']),
  ).stdout.trim();
  process.stdout.write(
    `Installation check: ${process.platform}, Node ${process.version}, npm ${npmVersion}\n`,
  );
  let spec;
  if (process.argv.includes('--git')) {
    // Test the committed revision (the PR checkout in CI), never a stale remote branch.
    const revision = successful(
      run('git', ['rev-parse', 'HEAD'], root),
    ).stdout.trim();
    spec = `git+${pathToFileURL(resolve(root)).href}#${revision}`;
  } else {
    const result = successful(
      npm(['pack', '--json', '--pack-destination', temporary]),
    );
    // npm forwards prepare/build stdout before its JSON result. Keep that output visible.
    const jsonStart = result.stdout.startsWith('[')
      ? 0
      : result.stdout.lastIndexOf('\n[') + 1;
    process.stdout.write(result.stdout.slice(0, jsonStart));
    process.stderr.write(result.stderr);
    const packed = JSON.parse(result.stdout.slice(jsonStart));
    const files = packed[0].files.map((file) => file.path);
    assert(files.includes('dist/index.js'));
    assert(files.includes('package.json'));
    assert(files.includes('README.md'));
    assert(
      files.every(
        (file) =>
          file.startsWith('dist/') ||
          /^(package.json|readme[^/]*|licen[cs]e[^/]*)$/i.test(file),
      ),
    );
    spec = join(temporary, packed[0].filename);
    assert.equal(dirname(spec), temporary);
    process.stdout.write(`Package contents validated: ${files.join(', ')}\n`);
  }
  const install = npm([
    'install',
    '--global',
    '--prefix',
    prefix,
    '--omit=dev',
    spec,
  ]);
  if (install.status !== 0 && process.argv.includes('--git')) {
    // Only this documented npm 11 failure is classified as an external limitation.
    // Preserve the full npm output; all other failures fail the check.
    const output = `${install.stdout}\n${install.stderr}`;
    process.stderr.write(output);
    if (
      Number(npmVersion.split('.')[0]) === 11 &&
      /git dep preparation failed/.test(output) &&
      /(?:tsdown:\s*(?:command )?not found|['"]tsdown['"]\s+(?:is not recognized|n.o . reconhecido))/i.test(
        output,
      )
    ) {
      process.stderr.write(
        'KNOWN EXTERNAL LIMITATION: npm/cli#8440; Git preparation cannot resolve tsdown. Use the compiled tarball.\n',
      );
      if (process.env.GITHUB_ACTIONS)
        process.stdout.write(
          '::warning::Git installation was not validated: npm/cli#8440 preparation failure. Compiled package installation is checked separately.\n',
        );
    } else {
      successful(install);
    }
  } else {
    successful(install);
    process.stdout.write(install.stdout);
    process.stderr.write(install.stderr);
    verifyInstallation();
    process.stdout.write(
      'Installed executable, shell shims, output channels, exit codes and debug checks passed.\n',
    );
  }
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
