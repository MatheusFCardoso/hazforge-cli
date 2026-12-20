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

export const skillManagementMessages = {
  add: 'Forging your rune...',
  install: 'Restoring the runes of your forge...',
  update: 'Reforging the runes of your forge...',
  remove: 'Removing the selected skill...',
  installed: 'A new rune has been engraved into your anvil.',
  updated: 'The rune has been reforged.',
  removed: 'The rune fades into ashes.',
  list: 'Behold the runes of your forge.',
  restored: 'The ancient runes have been restored.',
  present: 'This rune is already engraved.',
  current: 'Your runes stand at their finest.',
} as const;

export function selectForgeMessage(random: () => number = Math.random): string {
  return (
    forgeMessages[Math.floor(random() * forgeMessages.length)] ??
    forgeMessages[0]
  );
}

export const operationMessages = {
  init: 'A new forge has awakened.',
  search: 'Seeking the ancient runes...',
  info: 'Unveiling the knowledge within.',
} as const;
export const stateMessages = {
  success: 'Your forge stands ready.',
  error: 'The flames of the forge have faltered.',
  warning: 'Beware, Master of the Forge.',
  cancelled: 'The flames have been silenced.',
} as const;
