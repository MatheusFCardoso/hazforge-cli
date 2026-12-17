import { forgeState } from '../ui/forge-message.js';
import { compareRegistryVersions } from '../domain/registry.js';
import type { SkillContentSource } from '../domain/skill.js';
import { parseAnvil } from '../schemas/anvil-schema.js';
import { readAnvilContent } from '../infrastructure/filesystem/anvil-repository.js';
import {
  createRegistrySession,
  fetchRegistry,
} from '../infrastructure/registry/registry-client.js';
import { createSkillContentSource } from '../infrastructure/skills/skill-downloader.js';
import type { createLogger } from '../ui/logger.js';
import { confirmSkillOperation, selectSkillOption } from '../ui/skills-menu.js';
import { terminalText } from '../ui/terminal-text.js';
import { withRegistryRequest } from '../ui/registry-request.js';
import { runAdd } from './add.js';
import { runInstall } from './install.js';
import { runList } from './list.js';
import { runRemove } from './remove.js';
import { runUpdate } from './update.js';

export type ManagementMenuAction =
  'add' | 'install' | 'list' | 'update' | 'remove';

export async function runManagementMenuAction(
  action: ManagementMenuAction,
  logger: ReturnType<typeof createLogger>,
  source: SkillContentSource = createSkillContentSource(
    createRegistrySession((signal) => fetchRegistry(signal ? { signal } : {})),
  ),
): Promise<number> {
  const cancelled = () => {
    logger.warning('Cancelled.');
    forgeState('cancelled');
    return 130;
  };
  if (action === 'list') return runList();
  const manifest = parseAnvil(await readAnvilContent(process.cwd()));
  const ids = Object.keys(manifest.skills).sort();
  if (action === 'add') {
    const registry = await withRegistryRequest(
      (signal) => source.getRegistry(signal),
      undefined,
      undefined,
      action,
    );
    if (!registry.skills.length) {
      logger.info('No skills are currently published.');
      return 0;
    }
    const id = await selectSkillOption(
      'Select a skill',
      registry.skills.map((skill) => ({ value: skill.id, label: skill.id })),
    );
    if (id === 'cancel') return cancelled();
    const skill = registry.skills.find((skill) => skill.id === id)!;
    const version = await selectSkillOption('Select a published version', [
      { value: 'latest', label: `Latest (${skill.latest})` },
      ...Object.keys(skill.versions)
        .sort((a, b) => compareRegistryVersions(b, a))
        .map((version) => ({ value: version, label: version })),
    ]);
    if (version === 'cancel') return cancelled();
    const selected = version === 'latest' ? skill.latest : version;
    logger.info(`Install ${id}@${selected} into .agents/skills/${id}.`);
    const confirmation = await confirmSkillOperation(
      'Confirm skill installation?',
    );
    if (confirmation === 'cancel') return cancelled();
    return confirmation ? runAdd(`${id}@${selected}`, source, logger) : 0;
  }
  if (!ids.length) {
    logger.info('No skills are declared in anvil.json.');
    return 0;
  }
  if (action === 'install') {
    for (const id of ids) logger.info(`Restore ${id}@${manifest.skills[id]}.`);
    const confirmation = await confirmSkillOperation(
      'Confirm restoration of project skills?',
    );
    if (confirmation === 'cancel') return cancelled();
    return confirmation ? runInstall(source, logger) : 0;
  }
  const id = await selectSkillOption(
    action === 'remove'
      ? 'Select a declared skill to remove'
      : 'Select skills to update',
    [
      ...(action === 'update'
        ? [{ value: '*', label: 'Update all declared skills' }]
        : []),
      ...ids.map((id) => ({
        value: id,
        label: terminalText(`${id}@${manifest.skills[id]}`),
      })),
    ],
  );
  if (id === 'cancel') return cancelled();
  if (action === 'remove')
    logger.info(`Remove ${id}@${manifest.skills[id]} from this project.`);
  else {
    const registry = await withRegistryRequest(
      (signal) => source.getRegistry(signal),
      undefined,
      undefined,
      action,
    );
    for (const selected of id === '*' ? ids : [id]) {
      const latest = registry.skills.find(
        (skill) => skill.id === selected,
      )?.latest;
      logger.info(
        `${selected}: current ${manifest.skills[selected]}; published latest ${latest ?? 'unavailable'}. Only higher versions will be applied.`,
      );
    }
  }
  const confirmation = await confirmSkillOperation(
    action === 'remove' ? 'Confirm skill removal?' : 'Confirm skill updates?',
  );
  if (confirmation === 'cancel') return cancelled();
  if (!confirmation) return 0;
  return action === 'remove'
    ? runRemove(id, source, logger)
    : runUpdate(id === '*' ? undefined : id, source, logger);
}
