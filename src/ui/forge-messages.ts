export const forgeMessages = [
  'The forge is lit. Your anvil awaits.',
  'Every legend begins with a single strike.',
  'From embers, greatness rises.',
  'The first strike has been made.',
  'Your forge stands ready.',
  'The embers burn. Your journey begins.',
] as const;

export function selectForgeMessage(random: () => number = Math.random): string {
  return (
    forgeMessages[Math.floor(random() * forgeMessages.length)] ??
    forgeMessages[0]
  );
}
