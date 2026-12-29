// Check the published gallery itself, including pictures shared with the lessons.
// The standalone source projects and browser dependencies are not needed in CI.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../public');
const games = path.join(root, 'games');
const files = new Set(
  fs
    .readdirSync(games, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name)),
);
const media = new Set();
for (const sub of ['', 'adventures']) {
  const page = path.join(games, sub, 'index.html');
  const source = fs.readFileSync(page, 'utf8');
  files.delete(page);
  assert.ok(
    source.includes('fox-guide') && source.includes('#skip-lesson'),
    page,
  );
  assert.ok(
    !source.includes(';base64,'),
    'Use the web import, not the standalone game archive',
  );
  const urls = new Set(
    source.match(/[\w./-]+\.(?:webp|mp3|woff2)(?:\?v=[0-9a-f]{10})?/g),
  );
  const audio = [...urls].filter((url) => url.includes('.mp3'));
  assert.equal(audio.length, sub ? 8 : 0);
  assert.ok(
    sub || [...urls].some((url) => url.startsWith('../illustrations/')),
  );
  for (const url of urls) {
    const [relative, version] = url.split('?v=');
    const file = path.resolve(games, sub, relative);
    assert.ok(file.startsWith(root + path.sep), url);
    const bytes = fs.readFileSync(file);
    assert.ok(bytes.length, url);
    if (version) {
      const digest = createHash('sha256').update(bytes).digest('hex');
      assert.equal(version, digest.slice(0, 10), url);
    } else
      assert.ok(
        !file.startsWith(games + path.sep),
        'Missing asset version for ' + url,
      );
    files.delete(file);
    media.add(file);
  }
}
assert.deepEqual(
  [...files],
  [],
  'Remove unused gallery files before publication',
);
console.log('PASS both game galleries and', media.size, 'local assets');
