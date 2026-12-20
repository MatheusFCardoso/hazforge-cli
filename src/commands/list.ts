import { listSkills } from '../application/list-skills.js';
import { renderLocalSkills } from '../ui/skills-output.js';

export async function runList(directory = process.cwd()): Promise<number> {
  process.stdout.write(renderLocalSkills(await listSkills(directory)));
  return 0;
}
