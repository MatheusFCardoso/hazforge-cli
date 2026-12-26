import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAnvil } from '../../src/domain/anvil.js';
import {
  initializeAnvil,
  defaultAnvilProject,
} from '../../src/application/initialize-anvil.js';
import {
  assertAnvilAbsent,
  readAnvil,
  writeAnvil,
} from '../../src/infrastructure/filesystem/anvil-repository.js';

let directory: string;
const manifest = () =>
  createAnvil({ name: 'test-project', version: '0.0.1', description: 'Olá' });
const ioError = (code = 'EACCES') => Object.assign(new Error(code), { code });
beforeEach(async () => {
  directory = await fs.mkdtemp(join(tmpdir(), 'hazforge-anvil-'));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(directory, { recursive: true, force: true });
});

describe('Anvil filesystem repository', () => {
  it('creates complete UTF-8 JSON, cleans its temporary and reads the manifest', async () => {
    await assertAnvilAbsent(directory);
    const project = defaultAnvilProject(directory);
    const result = await initializeAnvil(directory, {
      ...project,
      description: 'Olá',
    });
    expect(await readAnvil(directory)).toEqual(result);
    expect(await fs.readFile(join(directory, 'anvil.json'), 'utf8')).toBe(
      `${JSON.stringify(result, null, 2)}\n`,
    );
    expect((await fs.readdir(directory)).sort()).toEqual([
      'anvil.json',
      'anvil.lock',
    ]);
    expect(await fs.readFile(join(directory, 'anvil.lock'), 'utf8')).toBe(
      '{\n  "lockfileVersion": 1,\n  "skills": {}\n}\n',
    );
  });
  it('validates before writing any files', async () => {
    await expect(
      initializeAnvil(directory, {
        name: 'Bad',
        version: '0.0.1',
        description: '',
      }),
    ).rejects.toThrow('Invalid anvil.json');
    expect(await fs.readdir(directory)).toEqual([]);
  });
  it.each(['file', 'directory', 'link'] as const)(
    'protects an existing %s',
    async (kind) => {
      const path = join(directory, 'anvil.json');
      if (kind === 'file') await fs.writeFile(path, 'original');
      if (kind === 'directory') await fs.mkdir(path);
      // A directory junction works without Windows symlink privileges, even dangling.
      if (kind === 'link')
        await fs.symlink(join(directory, 'missing'), path, 'junction');
      await expect(assertAnvilAbsent(directory)).rejects.toThrow(
        'already exists',
      );
      await expect(writeAnvil(directory, manifest())).rejects.toThrow(
        'already exists',
      );
      expect(await fs.readdir(directory)).toEqual(['anvil.json']);
      if (kind === 'file')
        expect(await fs.readFile(path, 'utf8')).toBe('original');
      if (kind === 'link')
        expect((await fs.lstat(path)).isSymbolicLink()).toBe(true);
    },
  );
  it('allows only one concurrent creator and never exposes partial bytes', async () => {
    const originalLink = fs.link.bind(fs);
    vi.spyOn(fs, 'link').mockImplementation(async (source, destination) => {
      expect(await fs.readFile(source, 'utf8')).toBe(
        `${JSON.stringify(manifest(), null, 2)}\n`,
      );
      return originalLink(source, destination);
    });
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => writeAnvil(directory, manifest())),
    );
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(4);
    expect(await readAnvil(directory)).toEqual(manifest());
    expect(await fs.readdir(directory)).toEqual(['anvil.json']);
  });
  it('reports inaccessible directory checks', async () => {
    vi.spyOn(fs, 'lstat').mockRejectedValueOnce(ioError());
    await expect(assertAnvilAbsent(directory)).rejects.toThrow(
      'Unable to check',
    );
  });
  it('reports read errors and invalid file contents', async () => {
    await expect(readAnvil(directory)).rejects.toThrow('Unable to read');
    await fs.writeFile(join(directory, 'anvil.json'), '{');
    await expect(readAnvil(directory)).rejects.toThrow('Invalid JSON');
    await fs.writeFile(join(directory, 'anvil.json'), '{}');
    await expect(readAnvil(directory)).rejects.toThrow('Invalid anvil.json');
  });
  it.each(['EACCES', 'EEXIST'])(
    'does not remove a temporary it failed to create (%s)',
    async (code) => {
      vi.spyOn(fs, 'open').mockRejectedValueOnce(ioError(code));
      const unlink = vi.spyOn(fs, 'unlink');
      await expect(writeAnvil(directory, manifest())).rejects.toThrow(
        'Unable to create',
      );
      expect(unlink).not.toHaveBeenCalled();
      expect(await fs.readdir(directory)).toEqual([]);
    },
  );
  it.each(['writeFile', 'sync', 'close'] as const)(
    'cleans up after a %s failure',
    async (method) => {
      const originalOpen = fs.open.bind(fs);
      vi.spyOn(fs, 'open').mockImplementation(async (...args) => {
        const handle = await originalOpen(...args);
        if (method === 'close') {
          const close = handle.close.bind(handle);
          vi.spyOn(handle, 'close').mockImplementationOnce(async () => {
            await close();
            throw ioError('EIO');
          });
        } else
          vi.spyOn(handle, method).mockRejectedValueOnce(ioError('ENOSPC'));
        return handle;
      });
      await expect(writeAnvil(directory, manifest())).rejects.toThrow(
        'Unable to create',
      );
      expect(await fs.readdir(directory)).toEqual([]);
    },
  );
  it('fails safely when hard links are unsupported', async () => {
    vi.spyOn(fs, 'link').mockRejectedValueOnce(ioError('ENOTSUP'));
    await expect(writeAnvil(directory, manifest())).rejects.toThrow(
      'filesystem support for hard links',
    );
    expect(await fs.readdir(directory)).toEqual([]);
  });
  it('retains write and close failures together', async () => {
    const originalOpen = fs.open.bind(fs);
    const writeFailure = ioError('ENOSPC');
    vi.spyOn(fs, 'open').mockImplementation(async (...args) => {
      const handle = await originalOpen(...args);
      const close = handle.close.bind(handle);
      vi.spyOn(handle, 'writeFile').mockRejectedValueOnce(writeFailure);
      vi.spyOn(handle, 'close').mockImplementationOnce(async () => {
        await close();
        throw ioError('EIO');
      });
      return handle;
    });
    await expect(writeAnvil(directory, manifest())).rejects.toMatchObject({
      cause: expect.objectContaining({
        errors: expect.arrayContaining([writeFailure]),
      }),
    });
    expect(await fs.readdir(directory)).toEqual([]);
  });
  it('reports cleanup failure after publishing without deleting the manifest', async () => {
    vi.spyOn(fs, 'unlink').mockRejectedValueOnce(ioError());
    await expect(writeAnvil(directory, manifest())).rejects.toThrow(
      'anvil.json was created, but',
    );
    expect(await readAnvil(directory)).toEqual(manifest());
  });
  it('retains publication and cleanup failures for diagnostics', async () => {
    vi.spyOn(fs, 'link').mockRejectedValueOnce(ioError('ENOTSUP'));
    vi.spyOn(fs, 'unlink').mockRejectedValueOnce(ioError());
    await expect(writeAnvil(directory, manifest())).rejects.toMatchObject({
      cause: expect.any(AggregateError),
    });
    expect(
      (await fs.readdir(directory)).filter((name) => name === 'anvil.json'),
    ).toEqual([]);
  });
});
