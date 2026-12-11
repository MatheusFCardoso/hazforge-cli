import { stripVTControlCharacters } from 'node:util';

export function terminalText(value: string): string {
  return [...stripVTControlCharacters(value)]
    .filter((character) => {
      const code = character.codePointAt(0)!;
      return (
        code >= 32 &&
        !(code >= 127 && code <= 159) &&
        !/[\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(character)
      );
    })
    .join('');
}
