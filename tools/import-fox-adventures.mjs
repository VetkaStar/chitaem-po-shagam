/** Use the verified, self-contained gallery built by the game author. Keep the
 * offline page's script and credits, but download a track only on demand. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = path.resolve(
  root,
  process.argv[2] || '../reading-games/adventures',
);
const dest = path.join(root, 'public/games/adventures');
const hash = (b) => createHash('sha256').update(b).digest('hex');
const original = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const input = original.replaceAll('\r\n', '\n');
const tag = 'window.__foxAssets=';
const prefix = input.indexOf(tag);
const end = input.indexOf(';\n"use strict";', prefix);
assert(
  prefix > 0 &&
    end > prefix &&
    input.includes('fox-adventures:v2:') &&
    input.includes('opts.embedded?catalog.filter('),
  'Use the adventure build with embedded mode and local profiles',
);
const assets = JSON.parse(input.slice(prefix + tag.length, end));
const games = [
  'jump',
  'isles',
  'rail',
  'robot',
  'lemon',
  'shape',
  'cargo',
  'factory',
];
assert.deepEqual(Object.keys(assets.tracks).sort(), [...games].sort());
assert.equal(assets.only, '');
const output = new Map();
const link = (name, bytes) => {
  if (name.startsWith('../'))
    assert.deepEqual(fs.readFileSync(path.join(dest, name)), bytes);
  else output.set(name, bytes);
  return name + '?v=' + hash(bytes).slice(0, 10);
};
for (const name of games) {
  const uri = assets.tracks[name];
  assert.ok(uri.startsWith('data:audio/mpeg;base64,'));
  const bytes = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  assert.equal(
    hash(bytes),
    hash(fs.readFileSync(path.join(dir, 'public/music', name + '.mp3'))),
    name + ' has a newer audio file. Rebuild the games first.',
  );
  assets.tracks[name] = link(name + '.mp3', bytes);
}
// The first gallery already includes the full songbook. Set the same embedded
// flag even when the child URL is opened directly without its parent frame.
assets.melody = '';
const guard = 'optionsFor(location.search,location.hash)';
assert(input.includes(guard));
const media = new Map(
  [
    ['art/reading-fox.webp', '../../reading-fox.webp'],
    ['art/music.webp', '../music.webp'],
    ['art/forest-atlas.webp', 'forest-atlas.webp'],
    ['art/mill-atlas.webp', 'mill-atlas.webp'],
    [
      'fonts/nunito-cyrillic-wght-normal.woff2',
      '../nunito-cyrillic-wght-normal.woff2',
    ],
    [
      'fonts/nunito-latin-wght-normal.woff2',
      '../nunito-latin-wght-normal.woff2',
    ],
  ].map(([file, url]) => [
    hash(fs.readFileSync(path.join(dir, 'public', file))),
    url,
  ]),
);
const html = (
  input.slice(0, prefix) +
  tag +
  JSON.stringify(assets) +
  input.slice(end)
)
  .replace(guard, "optionsFor(location.search,location.hash+'&embedded=1')")
  .replace(
    /data:(?:image\/webp|font\/woff2);base64,([A-Za-z0-9+/=]+)/g,
    (_, data) => {
      const bytes = Buffer.from(data, 'base64');
      const name = media.get(hash(bytes));
      assert.ok(name, 'Adventure art differs from the offline build');
      return link(name, bytes);
    },
  );
assert(!html.includes(';base64,') && html.length < 500000);
assert.equal(output.size, 10);
const js = html.match(/<script type="module">([\s\S]+?)<\/script>/)?.[1];
assert.ok(js);
new Script(js);
output.set('index.html', Buffer.from(html));
fs.mkdirSync(dest, { recursive: true });
for (const [file, data] of output)
  fs.writeFileSync(path.join(dest, file), data);
console.log(
  'Source',
  hash(original),
  '8 games, 2 illustrated sheets, 8 local audio tracks. HTML bytes',
  Buffer.byteLength(html),
);
