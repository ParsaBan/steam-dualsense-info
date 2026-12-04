import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const { version, repository } = JSON.parse(read('package.json'));
const others = {
  'millennium/millennium.toml': /^version\s*=\s*"([^"]+)"/m,
  'millennium/webview/preload.ts': /^const VERSION = '([^']+)'/m,
};
for (const [file, re] of Object.entries(others)) {
  const found = re.exec(read(file))?.[1];
  if (found !== version) {
    console.error(`Version mismatch: package.json ${version}, ${file} ${found}`);
    process.exit(1);
  }
}
const repo = repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
// Updates come from the latest tagged release, not the main branch, so a push to
// main never reaches users until it is released.
const raw = `${repo}/releases/latest/download/steam-dualsense-info.user.js`;

const header = `// ==UserScript==
// @name         Steam DualSense Info
// @namespace    ${repo}
// @version      ${version}
// @description  Shows DualSense feature support from PCGamingWiki on Steam store pages.
// @match        https://store.steampowered.com/app/*
// @noframes
// @grant        GM_xmlhttpRequest
// @connect      www.pcgamingwiki.com
// @homepageURL  ${repo}
// @supportURL   ${repo}/issues
// @updateURL    ${raw}
// @downloadURL  ${raw}
// @license      MIT
// ==/UserScript==
`;

const strip = (src) => src.replace(/^export /gm, '');
const body = `${strip(read('src/core.js'))}\n${read('src/userscript.js')}`;

mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/steam-dualsense-info.user.js', root), `${header}\n(() => {\n'use strict';\n${body}})();\n`);
console.log('built dist/steam-dualsense-info.user.js');
