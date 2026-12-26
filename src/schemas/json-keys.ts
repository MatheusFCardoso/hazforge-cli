// JSON.parse owns syntax validation; this iterative pass only checks object
// keys (decoded escapes included) and depth before the parsed data is used.
export function checkJsonKeys(content: string): void {
  const stack: ({ keys: Set<string>; expectingKey: boolean } | null)[] = [];
  for (let i = 0; i < content.length; i++) {
    const character = content[i];
    if (character === '"') {
      const start = i;
      for (i++; i < content.length; i++) {
        if (content[i] === '\\') i++;
        else if (content[i] === '"') break;
      }
      const object = stack.at(-1);
      if (object?.expectingKey) {
        const key: string = JSON.parse(content.slice(start, i + 1));
        if (object.keys.has(key)) throw new Error('Duplicate JSON key.');
        object.keys.add(key);
        object.expectingKey = false;
      }
    } else if (character === '{' || character === '[') {
      stack.push(
        character === '{' ? { keys: new Set(), expectingKey: true } : null,
      );
      if (stack.length > 64) throw new Error('JSON nesting exceeds 64 levels.');
    } else if (character === '}' || character === ']') stack.pop();
    else if (character === ',') {
      const object = stack.at(-1);
      if (object) object.expectingKey = true;
    }
  }
}
