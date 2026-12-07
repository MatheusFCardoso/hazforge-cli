import { readFileSync } from 'node:fs';
import { packageMetadataSchema } from './schemas/package-metadata.js';

export function readMetadata() {
  try {
    const data: unknown = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    );
    return packageMetadataSchema.parse(data);
  } catch {
    throw new Error('Unable to read package metadata. Reinstall Hazforge.');
  }
}
