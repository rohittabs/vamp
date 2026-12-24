// Gives Vamp its next version. Do this before every update of the website, and after you add, rename or remove a file:
//
//   node tools/version.mjs       the next version
//   node tools/version.mjs 7     this version
//
// It writes the version into the address of every script and style sheet, like js/main.js?v=7, so that a page never starts
// with some old files and some new ones. Scripts go on importing each other by their plain names: the import map in each
// page knows the addresses. It also writes the list of files that sw.js keeps for when there is no internet.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WORKER = 'sw.js';
const VERSION = /(?<=^const VERSION = )\d+(?=;$)/m;

const read = (name) => readFileSync(join(ROOT, name), 'utf8');

// Every file in this folder and in the folders inside it.
function filesIn(folder) {
  return readdirSync(join(ROOT, folder), { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? filesIn(`${folder}/${entry.name}`) : [`${folder}/${entry.name}`]))
    .sort();
}

export const pages = () => readdirSync(ROOT).filter((name) => name.endsWith('.html'));

export const scripts = () => filesIn('js').filter((name) => name.endsWith('.js'));

export const currentVersion = () => Number(read(WORKER).match(VERSION)[0]);

// This script and all others that it needs, also the ones that they need.
function needs(script, all = new Set()) {
  if (!all.has(script)) {
    all.add(script);
    for (const [, other] of read(script).matchAll(/^(?:import|export)\b[^;]*?\bfrom '(\.[^']+)';/gms)) {
      needs(join(dirname(script), other), all);
    }
  }
  return all;
}

// Written once for every page: the addresses of all scripts, and the ones that this page needs, so that the browser gets them all at once.
function withScripts(html, version) {
  const imports = Object.fromEntries(scripts().map((name) => [`./${name}`, `./${name}?v=${version}`]));
  const map = JSON.stringify({ imports }, null, 2).replace(/^/gm, '    ');
  const start = html.match(/<script type="module" src="(js\/[\w./-]+\.js)/);
  const early = start ? [...needs(start[1])].sort() : [];
  const links = early.map((name) => `  <link rel="modulepreload" href="${name}?v=${version}">\n`);
  return html
    .replace(/^ *<link rel="modulepreload".*\n/gm, '')
    .replace(/(<script type="importmap">).*?(<\/script>\n)/s, `$1\n${map}\n  $2${links.join('')}`)
    .replace(/((?:href|src)="(?:css|js)\/[\w./-]+\.(?:css|js))(?:\?v=\d+)?"/g, `$1?v=${version}"`);
}

// What sw.js keeps. Not the recordings, and not what only other websites or people look at.
function kept(version) {
  const assets = filesIn('assets').filter((name) => !/sounds\/|social-preview|\.txt$|\.md$/.test(name));
  const code = [...filesIn('css'), ...scripts()].map((name) => `${name}?v=${version}`);
  return ['./', ...pages(), 'manifest.webmanifest', ...code, ...assets];
}

// The files that have the version in them, the way they should be: a list of [name, text].
export function withVersion(version) {
  const list = kept(version).map((name) => `  '${name}',\n`);
  const worker = read(WORKER)
    .replace(VERSION, version)
    .replace(/(?<=^const FILES = \[\n).*?(?=^\];)/ms, list.join(''));
  return [[WORKER, worker], ...pages().map((name) => [name, withScripts(read(name), version)])];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const version = Number(process.argv[2]) || currentVersion() + 1;
  for (const [name, text] of withVersion(version)) {
    writeFileSync(join(ROOT, name), text);
  }
  console.log(`This is version ${version} now.`);
}
