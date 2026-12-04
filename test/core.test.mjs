import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  getAppId, titleFromWikiUrl, parseInput, plainText, buildRows, resultFromParse, compareVersions,
} from '../src/core.js';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8');
const rows = (name) => Object.fromEntries(
  buildRows(resultFromParse(fixture(name)).fields).map((r) => [r.label, r]),
);

test('app id from store urls', () => {
  assert.equal(getAppId('https://store.steampowered.com/app/1091500/Cyberpunk_2077/'), '1091500');
  assert.equal(getAppId('https://store.steampowered.com/app/620?snr=1'), '620');
  assert.equal(getAppId('https://store.steampowered.com/'), null);
});

test('wiki title from redirect url', () => {
  assert.equal(titleFromWikiUrl('https://www.pcgamingwiki.com/wiki/Ratchet_%26_Clank:_Rift_Apart'), 'Ratchet_&_Clank:_Rift_Apart');
  assert.equal(titleFromWikiUrl('https://www.pcgamingwiki.com/api/appid.php?appid=1'), null);
});

test('full support game', () => {
  const r = rows('Cyberpunk_2077');
  assert.equal(r['Adaptive triggers'].state, 'yes');
  assert.equal(r['Haptic feedback'].state, 'yes');
  assert.equal(r['Speaker'].text, 'Yes');
  assert.equal(r['Controller support'].extra, 'DualShock 4, DualSense, DualSense Edge');
});

test('limited support with notes and modes', () => {
  const r = rows('Ratchet_and_Clank__Rift_Apart');
  assert.equal(r['Haptic feedback'].text, 'Limited');
  assert.equal(r['Haptic feedback'].state, 'partial');
  assert.match(r['Haptic feedback'].note, /wired/i);
  assert.equal(r['Adaptive triggers'].extra, 'USB, Wireless');
});

test('old field names map to current ones', () => {
  const r = rows('Ratchet_and_Clank__Rift_Apart');
  assert.equal(r['Button prompts'].text, 'Yes');
  assert.equal(r['Steam Input API'].text, 'Yes');
});

test('no dualsense features', () => {
  const r = rows('Stardew_Valley');
  assert.equal(r['Adaptive triggers'].state, 'no');
  assert.equal(r['Haptic feedback'].state, 'no');
});

test('parse response as an already-parsed object', () => {
  const r = resultFromParse(JSON.parse(fixture('Cyberpunk_2077')));
  assert.equal(r.status, 'ok');
  assert.equal(r.title, 'Cyberpunk 2077');
});

test('version comparison', () => {
  assert.equal(compareVersions('v1.0.10', '1.0.9'), 1);
  assert.equal(compareVersions('1.0.3', 'v1.0.3'), 0);
  assert.equal(compareVersions('v1.0.3', '1.1.0'), -1);
  assert.equal(compareVersions('v2.0.0', '1.9.9'), 1);
});

test('missing page', () => {
  assert.deepEqual(resultFromParse(fixture('missing')), { status: 'missing' });
});

test('core features show as unknown when absent', () => {
  const r = Object.fromEntries(buildRows({}).map((x) => [x.label, x]));
  assert.deepEqual(Object.keys(r), ['Adaptive triggers', 'Haptic feedback']);
  assert.equal(r['Adaptive triggers'].text, 'Unknown');
});

test('nested templates do not end the Input block early', () => {
  const f = parseInput('{{Input\n|a = {{cn|x}}\n|dualsense haptics support = true\n}}\n|after = 1');
  assert.equal(f['dualsense haptics support'], 'true');
  assert.equal(f.after, undefined);
});

test('wikitext to plain text', () => {
  assert.equal(plainText("Needs [[Glossary:Steam Input|Steam Input]] '''off'''.<ref>x</ref>"), 'Needs Steam Input off.');
});
