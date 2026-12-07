import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { readMetadata } from '../../src/metadata.js';

vi.mock('node:fs', () => ({ readFileSync: vi.fn() }));

describe('package metadata', () => {
  it.each(['{', '{}', '{"name":12}', 'null'])(
    'reports malformed or invalid metadata (%s)',
    (data) => {
      vi.mocked(readFileSync).mockReturnValue(data);
      expect(readMetadata).toThrow(
        'Unable to read package metadata. Reinstall Hazforge.',
      );
    },
  );

  it('reports a missing metadata file without exposing its path', () => {
    vi.mocked(readFileSync).mockImplementation(() => {
      throw new Error('ENOENT: private path');
    });
    expect(readMetadata).toThrow(
      'Unable to read package metadata. Reinstall Hazforge.',
    );
  });
});
