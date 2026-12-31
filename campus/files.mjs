// The files a local server may hand out: the pages of the site, and nothing of the servers themselves.
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = new Set(['shell', 'start', 'report', 'pictures', 'university', 'desk', 'docs', 'topology']);
const TOP = new Set(['index.html', 'login.html', 'gate.js', 'view.mjs', 'film.mjs', 'updates.mjs', 'room.css', 'app.js', 'tower.svg', 'icon.svg', 'manifest.webmanifest', 'faranlms.cmd']);
const CAMPUS = new Set(['console.html', 'console.css', 'console.mjs', 'engine.mjs', 'sim.mjs', 'scene.mjs', 'university.mjs', 'administration.mjs', 'room.mjs']);
export const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', pdf: 'application/pdf', webmanifest: 'application/manifest+json', md: 'text/plain', cmd: 'application/octet-stream' };
/** The file behind an address, or null. */
export function siteFile(url) {
  let name; try { name = decodeURIComponent(url.split(/[?#]/)[0]).replace(/^\//, ''); } catch { return null; }
  if (name === '' || name.endsWith('/')) name += 'index.html';
  const parts = name.split('/');
  if (!parts.every(p => /^[\w][\w.-]*$/.test(p) && !p.includes('..'))) return null;
  const allowed = parts.length === 1 ? TOP.has(name) : parts[0] === 'campus' ? parts.length === 2 && CAMPUS.has(parts[1]) : DIRS.has(parts[0]);
  const type = TYPES[name.split('.').pop()], file = path.join(ROOT, ...parts);
  return allowed && type && existsSync(file) && statSync(file).isFile() ? { file, type: type + (/^text|json/.test(type) ? '; charset=utf-8' : '') } : null;
}
