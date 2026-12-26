import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { parseArgs, stripVTControlCharacters } from 'node:util';
import {
  readArchive,
  validatePackage,
  verifyChecksum,
} from './distribution.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const metadata = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const npmCli = process.env.npm_execpath;
assert(npmCli, 'Run this check through npm run test:installation.');
const { values } = parseArgs({ options: { artifact: { type: 'string' } } });
const artifact = values.artifact ? resolve(values.artifact) : undefined;
const temporary = mkdtempSync(join(tmpdir(), 'hazforge installation '));
const prefix = join(temporary, 'prefix');
const config = join(temporary, 'empty.npmrc');
writeFileSync(config, '');
const globalConfig = join(temporary, 'global.npmrc');
writeFileSync(globalConfig, '');
const env = { ...process.env, NO_COLOR: '1' };
for (const key of Object.keys(env)) {
  // npm run injects the checkout's .bin directories. They must not rescue a
  // broken installed package using development tools here.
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

function npm(args, cwd = temporary) {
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
    cwd,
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
  for (const tool of ['tsdown', 'typescript', 'tsx', 'esbuild', 'vitest']) {
    assert.equal(existsSync(join(packageRoot, 'node_modules', tool)), false);
  }
  const shimRunners = windows
    ? [
        (args, cwd = temporary) =>
          // This command line is already quoted for CMD's /s /c parser.
          // Node's default argv escaping would add literal backslashes.
          // Arguments below are fixed smoke-test flags, never user input.
          run(
            'cmd.exe',
            ['/d', '/s', '/c', `""${executable}" ${args.join(' ')}"`],
            cwd,
            { windowsVerbatimArguments: true },
          ),
        (args, cwd = temporary) =>
          run(
            'powershell.exe',
            [
              '-NoProfile',
              '-NonInteractive',
              '-Command',
              `& '${executable.replaceAll("'", "''")}' ${args.join(' ')}; exit $LASTEXITCODE`,
            ],
            cwd,
          ),
      ]
    : [(args, cwd = temporary) => run(executable, args, cwd)];
  const runners = [
    {
      name: 'Node.js installed artifact',
      invoke: (args, cwd = temporary) =>
        run(process.execPath, [entry, ...args], cwd),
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
    const initHelp = successful(invoke(['init', '--help']));
    assert.match(initHelp.stdout, /-y, --yes/);
    for (const command of [
      'search',
      'info',
      'add',
      'remove',
      'update',
      'install',
      'list',
    ]) {
      const help = successful(invoke([command, '--help']));
      assert.match(help.stdout, new RegExp(`Usage: hazforge ${command}`));
      assert.equal(help.stderr, '');
    }
    const projectDirectory = mkdtempSync(join(temporary, 'anvil project '));
    const init = successful(invoke(['init', '--yes'], projectDirectory));
    assert.match(
      init.stdout,
      /^Success: anvil.json and anvil.lock successfully forged\.\n$/,
    );
    assert.equal(init.stderr, '');
    const manifestPath = join(projectDirectory, 'anvil.json');
    const manifestBytes = readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(manifestBytes);
    assert.equal(manifest.schemaVersion, 2);
    assert.equal(manifest.version, '0.0.1');
    assert.equal(manifest.description, '');
    assert.deepEqual(manifest.agents, ['codex']);
    assert.deepEqual(manifest.skills, {});
    assert.equal(manifestBytes, `${JSON.stringify(manifest, null, 2)}\n`);
    assert.equal(
      readFileSync(join(projectDirectory, 'anvil.lock'), 'utf8'),
      '{\n  "lockfileVersion": 1,\n  "skills": {}\n}\n',
    );
    const listing = successful(invoke(['list'], projectDirectory));
    assert.match(listing.stdout, /0 declared skills/);
    assert.equal(listing.stderr, '');
    for (const command of ['install', 'update'])
      assert.match(
        successful(invoke([command], projectDirectory)).stdout,
        /No declared skills/,
      );
    const lockBytes = readFileSync(join(projectDirectory, 'anvil.lock'));
    assert.match(
      successful(invoke(['install', '--frozen-lockfile'], projectDirectory))
        .stdout,
      /No declared skills/,
    );
    assert.deepEqual(
      readFileSync(join(projectDirectory, 'anvil.lock')),
      lockBytes,
    );
    const repeat = invoke(['init', '-y'], projectDirectory);
    assert.equal(repeat.status, 1);
    assert.equal(repeat.stdout, '');
    assert.match(repeat.stderr, /already exists/);
    assert.equal(readFileSync(manifestPath, 'utf8'), manifestBytes);
    const invalid = invoke(['--unknown']);
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, '');
    assert.match(invalid.stderr, /Error:.*unknown option/);
    assert.match(invalid.stderr, /--help/);
    assert.doesNotMatch(invalid.stderr, /\n\s+at /);
  }
  // Copy test-only fixtures beside the temporary installed project. They use
  // native APIs exclusively, so checkout dependencies cannot rescue the package.
  const fixtureDirectory = mkdtempSync(join(temporary, 'skill transport '));
  for (const filename of ['skills-preload.mjs', 'skills.json'])
    copyFileSync(
      join(root, 'tests/fixtures', filename),
      join(fixtureDirectory, filename),
    );
  const fixtureUrl = pathToFileURL(
    join(fixtureDirectory, 'skills-preload.mjs'),
  ).href;
  const skillProject = mkdtempSync(join(temporary, 'installed skill project '));
  const skillRun = (args) =>
    successful(
      run(
        process.execPath,
        ['--import', fixtureUrl, entry, ...args],
        skillProject,
      ),
    );
  skillRun(['init', '--yes']);
  assert.match(
    skillRun(['add', 'rune-one@0.1.0']).stdout,
    /rune-one@0.1.0 installed/,
  );
  assert.match(skillRun(['update']).stdout, /rune-one@0.2.0 updated/);
  assert.match(skillRun(['install']).stdout, /already installed/);
  assert.match(skillRun(['list']).stdout, /Present/);
  assert.deepEqual(
    readFileSync(join(skillProject, '.agents/skills/rune-one/assets/data.bin')),
    Buffer.from([0, 255, 128, 1, 13, 10]),
  );
  assert.match(skillRun(['remove', 'rune-one']).stdout, /removed/);
  assert.equal(
    existsSync(join(skillProject, '.agents/skills/rune-one')),
    false,
  );
  assert.equal(existsSync(join(skillProject, '.anvil-operation')), false);
  process.stdout.write(
    'Installed skill lifecycle passed with isolated HTTP fixtures.\n',
  );
  const originalMetadata = readFileSync(join(packageRoot, 'package.json'));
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
  writeFileSync(join(packageRoot, 'package.json'), originalMetadata);
}

try {
  const npmVersion = successful(
    run(process.execPath, [npmCli, '--version']),
  ).stdout.trim();
  process.stdout.write(
    `Installation check: ${process.platform}, Node ${process.version}, npm ${npmVersion}\n`,
  );
  let spec = artifact;
  if (!spec) {
    const packed = successful(
      npm(['pack', '--pack-destination', temporary], root),
    );
    process.stdout.write(packed.stdout);
    process.stderr.write(packed.stderr);
    spec = join(temporary, `${metadata.name}-${metadata.version}.tgz`);
  } else {
    verifyChecksum(spec);
  }
  const files = readArchive(readFileSync(spec));
  validatePackage(files, metadata);
  process.stdout.write(
    `Package contents validated: ${[...files.keys()].join(', ')}\n`,
  );
  const install = npm([
    'install',
    '--global',
    '--prefix',
    prefix,
    '--omit=dev',
    '--foreground-scripts',
    spec,
  ]);
  process.stdout.write(install.stdout);
  process.stderr.write(install.stderr);
  successful(install);
  assert.doesNotMatch(
    `${install.stdout}\n${install.stderr}`,
    /hazforge-cli@[^\n]* (?:prepare|preinstall|install|postinstall)|> (?:tsdown|tsc)(?:\s|$)/,
  );
  verifyInstallation();
  const uninstall = npm([
    'uninstall',
    '--global',
    '--prefix',
    prefix,
    metadata.name,
  ]);
  process.stdout.write(uninstall.stdout);
  process.stderr.write(uninstall.stderr);
  successful(uninstall);
  const windows = process.platform === 'win32';
  assert.equal(
    existsSync(
      join(
        prefix,
        windows ? 'node_modules' : 'lib/node_modules',
        metadata.name,
      ),
    ),
    false,
  );
  for (const shim of windows
    ? ['hazforge', 'hazforge.cmd', 'hazforge.ps1']
    : ['bin/hazforge']) {
    assert.equal(
      existsSync(join(prefix, shim)),
      false,
      `Shim left after uninstall: ${shim}`,
    );
  }
  process.stdout.write(
    'Installed executable, shell shims, output channels, exit codes, diagnostics and uninstallation passed.\n',
  );
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
