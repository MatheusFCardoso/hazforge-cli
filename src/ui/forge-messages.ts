export const forgeFarewell = 'The forge rests. Your next legend awaits.';

export const forgeMessages = [
  'The forge is lit. Your anvil awaits.',
  'Every legend begins with a single strike.',
  'From embers, greatness rises.',
  'The first strike has been made.',
  'Your forge stands ready.',
  'The embers burn. Your journey begins.',
] as const;

export const registryMessages = {
  enter: 'Ancient runes hold the knowledge to shape your forge.',
  retrieving: 'Unveiling the ancient runes...',
  retrieved: 'The runes have answered your call.',
  info: 'Every rune carries the wisdom of its creator.',
  empty: 'No runes answer your call.',
} as const;

export const skillMetadataMessages = {
  retrieving: 'Reading the selected skill metadata...',
  retrieved: 'Skill description retrieved.',
} as const;

export function selectForgeMessage(random: () => number = Math.random): string {
  return (
    forgeMessages[Math.floor(random() * forgeMessages.length)] ??
    forgeMessages[0]
  );
}
