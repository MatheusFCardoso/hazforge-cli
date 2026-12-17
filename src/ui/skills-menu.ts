import { menuLabel } from './runes.js';
import { withPromptColors } from './prompts.js';
import { parseSkillReference } from '../application/get-skill-info.js';

export async function chooseSkillsAction() {
  return withPromptColors(async () => {
    const { select, isCancel } = await import('@clack/prompts');
    const result = await select<
      | 'browse'
      | 'search'
      | 'info'
      | 'add'
      | 'install'
      | 'list'
      | 'update'
      | 'remove'
      | 'back'
    >({
      message: 'Skills',
      input: process.stdin,
      output: process.stdout,
      options: [
        {
          value: 'browse',
          label: menuLabel('Browse available skills', 'search'),
        },
        { value: 'search', label: menuLabel('Search skills', 'search') },
        { value: 'info', label: menuLabel('View skill information', 'info') },
        { value: 'add', label: menuLabel('Install a new skill', 'add') },
        {
          value: 'install',
          label: menuLabel('Install project skills', 'install'),
        },
        { value: 'list', label: menuLabel('List project skills', 'list') },
        { value: 'update', label: menuLabel('Update skills', 'update') },
        { value: 'remove', label: menuLabel('Remove a skill', 'remove') },
        { value: 'back', label: 'Back' },
      ],
    });
    return isCancel(result) ? 'cancel' : result;
  });
}

export async function promptSkillInput(
  kind: 'search' | 'info',
): Promise<{ value: string } | 'cancel'> {
  return withPromptColors(async () => {
    const { text, isCancel } = await import('@clack/prompts');
    const result = await text({
      message:
        kind === 'search'
          ? 'Search term (leave empty to list all skills)'
          : 'Skill ID or skill@X.Y.Z',
      input: process.stdin,
      output: process.stdout,
      validate(value) {
        if (kind === 'search') return;
        try {
          parseSkillReference(value ?? '');
        } catch (error) {
          return error instanceof Error
            ? error.message
            : 'Enter a valid skill reference.';
        }
      },
    });
    return isCancel(result) ? 'cancel' : { value: result };
  });
}

export async function selectSkillOption(
  message: string,
  options: { value: string; label: string }[],
): Promise<string | 'cancel'> {
  return withPromptColors(async () => {
    const { select, isCancel } = await import('@clack/prompts');
    const result = await select({
      message,
      options,
      input: process.stdin,
      output: process.stdout,
    });
    return isCancel(result) ? 'cancel' : result;
  });
}

export async function confirmSkillOperation(
  message: string,
): Promise<boolean | 'cancel'> {
  return withPromptColors(async () => {
    const { confirm, isCancel } = await import('@clack/prompts');
    const result = await confirm({
      message,
      initialValue: false,
      input: process.stdin,
      output: process.stdout,
    });
    return isCancel(result) ? 'cancel' : result;
  });
}
