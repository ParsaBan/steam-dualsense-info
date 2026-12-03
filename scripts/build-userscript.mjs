import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const { version, repository } = JSON.parse(read('package.json'));
const tomlVersion = /^version\s*=\s*"([^"]+)"/m.exec(read('millennium/millennium.toml'))?.[1];
if (tomlVersion !== version) {
  console.error(`Version mismatch: package.json ${version}, millennium.toml ${tomlVersion}`);
  process.exit(1);
}
const repo = repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
const raw = `${repo.replace('github.com', 'raw.githubusercontent.com')}/main/dist/steam-dualsense-info.user.js`;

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
