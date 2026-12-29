// Import a tested standalone build from the games project. Not part of CI.
// The public site only fetches the games and their art when a pupil opens them.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.resolve(root, process.argv[2] || '../reading-games');
const target = path.join(root, 'public/games');
const digest = (data) => createHash('sha256').update(data).digest('hex');
const original = fs.readFileSync(path.join(source, 'index.html'), 'utf8');
assert.ok(
  original.includes('Игротека лисёнка') && original.includes('fox-games:v1:'),
);
assert.ok(
  original.includes("query.getAll('mute').includes('1')") &&
    original.includes('new URLSearchParams(location.hash.slice(1)') &&
    original.includes('meadowSongs'),
  'Use the tested release with the songbook, fragment settings and parent mute support',
);
const existing = new Map();
for (const name of [
  'reading-fox.webp',
  ...fs
    .readdirSync(path.join(root, 'public/illustrations'), { recursive: true })
    .filter((name) => name.endsWith('.webp'))
    .map((name) => 'illustrations/' + name.replaceAll('\\', '/')),
]) {
  existing.set(
    digest(fs.readFileSync(path.join(root, 'public', name))),
    '../' + name,
  );
}
const files = new Map();
for (const name of fs.readdirSync(path.join(source, 'assets'), {
  recursive: true,
})) {
  if (
    !/\.(webp|woff2)$/.test(name) ||
    (/[\\/]/.test(name) && !name.endsWith('.woff2'))
  )
    continue;
  const bytes = fs.readFileSync(path.join(source, 'assets', name));
  const hash = digest(bytes);
  if (!existing.has(hash))
    files.set(hash, { file: path.basename(name), bytes });
}
const used = new Set();
const page = original
  .replace(
    /data:(?:image\/webp|font\/woff2);base64,([A-Za-z0-9+/=]+)/g,
    (_, data) => {
      const hash = digest(Buffer.from(data, 'base64'));
      if (existing.has(hash)) return existing.get(hash);
      const asset = files.get(hash);
      assert.ok(asset, 'An image in the games has no matching local file');
      used.add(hash);
      return './' + asset.file + '?v=' + hash.slice(0, 10);
    },
  );
assert.ok(page.length < 300000 && !page.includes(';base64,'));
fs.mkdirSync(target, { recursive: true });
for (const hash of used) {
  const { file, bytes } = files.get(hash);
  fs.writeFileSync(path.join(target, file), bytes);
}
fs.writeFileSync(
  path.join(target, 'index.html'),
  page.replaceAll('\r\n', '\n'),
);
console.log(
  'Source SHA-256',
  digest(original),
  'new assets',
  used.size,
  'HTML bytes',
  Buffer.byteLength(page),
);
