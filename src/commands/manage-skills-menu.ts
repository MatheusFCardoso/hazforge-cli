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
import { chooseAddAgents, chooseRemoveAgents } from './agent-selection.js';
import { agentDefinitions, isCodexOnly } from '../domain/agent.js';
import type { AgentId } from '../domain/agent.js';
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
    const agents = await chooseAddAgents(
      process.cwd(),
      `${id}@${selected}`,
      logger,
    );
    if (agents === 'cancel') return cancelled();
    for (const agent of agents ?? (['codex'] as const))
      logger.info(
        `Install ${id}@${selected} into ${agentDefinitions[agent].skillsPath.join('/')}/${id}.`,
      );
    const confirmation = await confirmSkillOperation(
      'Confirm skill installation?',
    );
    if (confirmation === 'cancel') return cancelled();
    return confirmation
      ? runAdd(`${id}@${selected}`, source, logger, process.cwd(), agents)
      : 0;
  }
  if (!ids.length) {
    logger.info('No skills are declared in anvil.json.');
    return 0;
  }
  if (action === 'install') {
    for (const id of ids) {
      const { version, agents } = manifest.skills[id]!;
      const targets = isCodexOnly(agents) ? '' : ` for ${agents.join(', ')}`;
      logger.info(`Restore ${id}@${version}${targets}.`);
    }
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
        label: terminalText(`${id}@${manifest.skills[id]!.version}`),
      })),
    ],
  );
  if (id === 'cancel') return cancelled();
  let removal: AgentId[] | undefined;
  if (action === 'remove') {
    const agents = await chooseRemoveAgents(process.cwd(), id);
    if (agents === 'cancel') return cancelled();
    removal = agents;
    const { version, agents: declared } = manifest.skills[id]!;
    const targets = isCodexOnly(declared)
      ? ''
      : ` for ${(agents ?? declared).join(', ')}`;
    logger.info(`Remove ${id}@${version} from this project${targets}.`);
  } else {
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
        `${selected}: current ${manifest.skills[selected]!.version}; published latest ${latest ?? 'unavailable'}. Only higher versions will be applied.`,
      );
    }
  }
  const confirmation = await confirmSkillOperation(
    action === 'remove' ? 'Confirm skill removal?' : 'Confirm skill updates?',
  );
  if (confirmation === 'cancel') return cancelled();
  if (!confirmation) return 0;
  return action === 'remove'
    ? runRemove(id, source, logger, process.cwd(), removal)
    : runUpdate(id === '*' ? undefined : id, source, logger);
}
