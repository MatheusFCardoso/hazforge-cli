export const anvilFilename = 'anvil.json';
export const anvilSchemaVersion = 1;
export const initialProjectVersion = '0.0.1';

export interface AnvilManifest {
  schemaVersion: typeof anvilSchemaVersion;
  name: string;
  version: string;
  description: string;
  agents: string[];
  skills: Record<string, string>;
}

export type AnvilProject = Pick<
  AnvilManifest,
  'name' | 'version' | 'description'
>;

export function normalizeProjectName(directoryName: string): string {
  return (
    directoryName
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'my-project'
  );
}

export function createAnvil(project: AnvilProject): AnvilManifest {
  return {
    schemaVersion: anvilSchemaVersion,
    name: project.name,
    version: project.version,
    description: project.description,
    agents: [],
    skills: {},
  };
}

export function declaredSkillVersion(
  manifest: AnvilManifest,
  id: string,
): string | undefined {
  return Object.hasOwn(manifest.skills, id) ? manifest.skills[id] : undefined;
}
