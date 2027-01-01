// The files a local server may hand out: the pages of the site, and nothing of the servers themselves.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = new Set(['shell', 'start', 'report', 'lab', 'university', 'desk', 'docs', 'topology']);
const TOP = new Set(['index.html', 'login.html', 'gate.js', 'view.mjs', 'film.mjs', 'updates.mjs', 'room.css', 'app.js', 'tower.svg', 'icon.svg', 'manifest.webmanifest', 'faranlms.cmd']);
const CAMPUS = new Set(['console.html', 'console.css', 'console.mjs', 'engine.mjs', 'sim.mjs', 'scene.mjs', 'university.mjs', 'administration.mjs', 'room.mjs']);
export const TYPES = { wasm: 'application/wasm', bin: 'application/octet-stream', html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', pdf: 'application/pdf', webmanifest: 'application/manifest+json', md: 'text/plain', cmd: 'application/octet-stream' };
const NAME = /^\w[\w.-]*$/, PUBLIC = new Map();
function add(folder, wanted, deep) {
  if (!existsSync(path.join(ROOT, folder))) return;
  for (const e of readdirSync(path.join(ROOT, folder), { withFileTypes: true })) {
    if (!NAME.test(e.name)) continue;
    const name = folder ? `${folder}/${e.name}` : e.name, type = TYPES[e.name.split('.').pop()];
    if (e.isDirectory()) { if (deep) add(name, wanted, deep); }
    else if (e.isFile() && type && wanted(e.name)) PUBLIC.set('/' + name, { file: path.join(ROOT, name), type: type + (/^text|json/.test(type) ? '; charset=utf-8' : '') });
  }
}
add('', n => TOP.has(n), false); add('campus', n => CAMPUS.has(n), false);
for (const d of DIRS) add(d, () => true, true);
/** The file behind an address, or null. Addresses are only looked up in the list made at the start, never turned into a path. */
export function siteFile(url) {
  let name; try { name = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
  return PUBLIC.get(name.endsWith('/') ? name + 'index.html' : name) ?? null;
}
