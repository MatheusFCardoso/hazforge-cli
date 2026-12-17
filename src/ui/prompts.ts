import { menuLabel } from './runes.js';
import { colorLevel } from './theme.js';
import type { AnvilProject } from '../domain/anvil.js';
import {
  projectNameSchema,
  semanticVersionSchema,
} from '../schemas/anvil-schema.js';

export async function withPromptColors<T>(run: () => Promise<T>): Promise<T> {
  const previousForceColor = process.env.FORCE_COLOR;
  const disableColor = colorLevel(process.stdout) === 0;
  // Native prompt styling otherwise lets FORCE_COLOR override NO_COLOR.
  if (disableColor) process.env.FORCE_COLOR = '0';
  try {
    return await run();
  } finally {
    if (disableColor) {
      if (previousForceColor === undefined) delete process.env.FORCE_COLOR;
      else process.env.FORCE_COLOR = previousForceColor;
    }
  }
}

export async function chooseAction() {
  return withPromptColors(async () => {
    // Some prompt styles are initialized at import time.
    const { isCancel, select } = await import('@clack/prompts');
    const result = await select<'init' | 'skills' | 'help' | 'about' | 'exit'>({
      message: 'Choose an action',
      input: process.stdin,
      output: process.stdout,
      options: [
        { value: 'init', label: menuLabel('Initialize Anvil', 'init') },
        { value: 'skills', label: menuLabel('Skills', 'list') },
        { value: 'help', label: 'Help' },
        { value: 'about', label: 'About' },
        { value: 'exit', label: 'Exit' },
      ],
    });
    return isCancel(result) ? 'cancel' : result;
  });
}

export async function promptAnvilProject(
  defaults: AnvilProject,
): Promise<AnvilProject | 'cancel'> {
  return withPromptColors(async () => {
    const { isCancel, text } = await import('@clack/prompts');
    const project = { ...defaults };
    for (const field of ['name', 'version', 'description'] as const) {
      const schema =
        field === 'name'
          ? projectNameSchema
          : field === 'version'
            ? semanticVersionSchema
            : undefined;
      const result = await text({
        message: {
          name: 'Project name',
          version: 'Initial project version',
          description: 'Project description',
        }[field],
        placeholder: defaults[field],
        defaultValue: defaults[field],
        input: process.stdin,
        output: process.stdout,
        validate(value) {
          const parsed = schema?.safeParse(value || defaults[field]);
          if (parsed && !parsed.success) return parsed.error.issues[0]?.message;
        },
      });
      if (isCancel(result)) return 'cancel';
      project[field] = result;
    }
    return project;
  });
}
