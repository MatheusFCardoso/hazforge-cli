import { useAscii } from './theme.js';
// Decorative Elder Futhark characters; this composition is not a translation.
export function forgeOrnament(ascii: boolean): string {
  return ascii ? '* - * - *' : 'ᚠ · ᚲ · ᚨ';
}

// Artistic associations inspired by Elder Futhark, not historical translations.
export const operationRunes = {
  init: 'ᛞ',
  search: 'ᚱ',
  info: 'ᚨ',
  add: 'ᚷ',
  update: 'ᚲ',
  remove: 'ᚺ',
  install: 'ᛃ',
  list: 'ᛗ',
} as const;
export const stateRunes = {
  success: 'ᚹ',
  error: 'ᚾ',
  warning: 'ᚦ',
  cancelled: 'ᛁ',
} as const;
export type ForgeOperation = keyof typeof operationRunes;
export type ForgeState = keyof typeof stateRunes;
export function operationRune(
  operation: ForgeOperation,
  ascii: boolean,
): string {
  return ascii ? `[${operation}]` : operationRunes[operation];
}
export function stateRune(state: ForgeState, ascii: boolean): string {
  return ascii
    ? { success: '[+]', error: '[!]', warning: '[?]', cancelled: '[-]' }[state]
    : stateRunes[state];
}

export function menuLabel(label: string, operation: ForgeOperation): string {
  return `${operationRune(operation, useAscii())} ${label}`;
}
