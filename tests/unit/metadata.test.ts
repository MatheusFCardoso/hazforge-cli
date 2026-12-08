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
    const cause = new Error('ENOENT: private path');
    vi.mocked(readFileSync).mockImplementation(() => {
      throw cause;
    });
    expect(readMetadata).toThrow(
      'Unable to read package metadata. Reinstall Hazforge.',
    );
    try {
      readMetadata();
    } catch (error) {
      expect(error).toHaveProperty('cause', cause);
    }
  });
});
