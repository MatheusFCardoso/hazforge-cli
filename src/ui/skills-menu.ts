import { withPromptColors } from './prompts.js';
import { parseSkillReference } from '../application/get-skill-info.js';

export async function chooseSkillsAction() {
  return withPromptColors(async () => {
    const { select, isCancel } = await import('@clack/prompts');
    const result = await select<'browse' | 'search' | 'info' | 'back'>({
      message: 'Skills',
      input: process.stdin,
      output: process.stdout,
      options: [
        { value: 'browse', label: 'Browse available skills' },
        { value: 'search', label: 'Search skills' },
        { value: 'info', label: 'View skill information' },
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
