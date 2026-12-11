// Test-only transport replacement. Never packaged or read by production code.
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';
const { Response, queueMicrotask } = globalThis;

const content = readFileSync(
  new URL('./registry.json', import.meta.url),
  'utf8',
);
globalThis.fetch = async (url, options) => {
  const mode = process.env.HAZFORGE_FIXTURE_MODE;
  if (
    String(url) !==
    'https://raw.githubusercontent.com/MatheusFCardoso/hazforge-skills/main/registry.json'
  ) {
    const releases = new Map([
      [
        'a'.repeat(40) + '/old-logging-skill',
        'Historical logging guidance from version 0.1.0.',
      ],
      [
        'b'.repeat(40) + '/java-api-logging-standards',
        'Logging guidance from version 0.9.0.',
      ],
      [
        'c'.repeat(40) + '/java-api-logging-standards',
        'Current logging guidance from version 0.10.0.',
      ],
      ['d'.repeat(40) + '/another-skill', 'Another skill description.'],
    ]);
    const prefix =
      'https://raw.githubusercontent.com/MatheusFCardoso/hazforge-skills/';
    const address = String(url);
    const key =
      address.startsWith(prefix) && address.endsWith('/SKILL.md')
        ? address.slice(prefix.length, -'/SKILL.md'.length)
        : '';
    if (!releases.has(key))
      throw new Error('Unexpected metadata test request.');
    if (mode === 'metadata-http') return new Response('', { status: 404 });
    if (mode === 'metadata-invalid')
      return new Response('---\ndescription: [bad\n---\n');
    if (mode === 'metadata-missing') return new Response('# No frontmatter');
    if (mode === 'metadata-size')
      return new Response('', { headers: { 'content-length': '1048577' } });
    if (mode === 'metadata-timeout' || mode === 'metadata-cancel') {
      return new Promise((_resolve, reject) => {
        options.signal.addEventListener(
          'abort',
          () => reject(options.signal.reason),
          { once: true },
        );
        if (mode === 'metadata-cancel')
          queueMicrotask(() => process.emit('SIGINT'));
      });
    }
    return new Response(
      `---\nname: fixture-skill\ndescription: >-\n  ${releases.get(key)}\n---\n# Ignored body`,
    );
  }
  if (mode === 'network')
    throw new TypeError('Fixture DNS failure', {
      cause: new Error('ENOTFOUND'),
    });
  if (mode === 'timeout' || mode === 'cancel') {
    return new Promise((resolve, reject) => {
      options.signal.addEventListener(
        'abort',
        () => reject(options.signal.reason),
        { once: true },
      );
      if (mode === 'cancel') queueMicrotask(() => process.emit('SIGINT'));
    });
  }
  if (mode === 'http') return new Response('', { status: 429 });
  if (mode === 'invalid') return new Response('{');
  if (mode === 'schema') return Response.json({ schemaVersion: 2, skills: [] });
  if (mode === 'duplicate')
    return new Response('{"schemaVersion":1,"schemaVersion":1,"skills":[]}');
  if (mode === 'empty') return Response.json({ schemaVersion: 1, skills: [] });
  return new Response(content);
};
