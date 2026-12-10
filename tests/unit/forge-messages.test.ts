import { describe, expect, it } from 'vitest';
import {
  forgeMessages,
  selectForgeMessage,
} from '../../src/ui/forge-messages.js';

describe('forge success phrases', () => {
  it('can select each phrase with an injected random source', () => {
    for (const [index, phrase] of forgeMessages.entries()) {
      expect(selectForgeMessage(() => index / forgeMessages.length)).toBe(
        phrase,
      );
    }
    expect(selectForgeMessage(() => 0.999999)).toBe(forgeMessages.at(-1));
  });
  it('always returns a known phrase, including for an invalid injected index', () => {
    expect(forgeMessages).toContain(selectForgeMessage());
    expect(selectForgeMessage(() => 1)).toBe(forgeMessages[0]);
  });
});
