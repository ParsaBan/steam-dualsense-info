// ==UserScript==
// @name         Steam DualSense Info
// @namespace    https://github.com/ParsaBan/steam-dualsense-info
// @version      1.0.5
// @description  Shows DualSense feature support from PCGamingWiki on Steam store pages.
// @match        https://store.steampowered.com/app/*
// @noframes
// @grant        GM_xmlhttpRequest
// @connect      www.pcgamingwiki.com
// @homepageURL  https://github.com/ParsaBan/steam-dualsense-info
// @supportURL   https://github.com/ParsaBan/steam-dualsense-info/issues
// @updateURL    https://github.com/ParsaBan/steam-dualsense-info/releases/latest/download/steam-dualsense-info.user.js
// @downloadURL  https://github.com/ParsaBan/steam-dualsense-info/releases/latest/download/steam-dualsense-info.user.js
// @license      MIT
// ==/UserScript==

(() => {
'use strict';
// Shared by the userscript and the Millennium plugin. Plain DOM, no dependencies.

const PCGW = 'https://www.pcgamingwiki.com';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const PANEL_ID = 'sdi-panel';
const TIP_ID = 'sdi-tip';

// Rows shown in the panel: [label, wiki field, extra field shown after the value].
const ROWS = [
  ['Controller support', 'playstation controllers', 'playstation controller models'],
  ['Adaptive triggers', 'dualsense adaptive trigger support', 'dualsense adaptive trigger support modes'],
  ['Haptic feedback', 'dualsense haptics support'],
  ['Light bar', 'light bar support'],
  ['Motion sensors', 'playstation motion sensors', 'playstation motion sensors modes'],
  ['Speaker', 'playstation speaker'],
  ['Button prompts', 'playstation prompts'],
  ['Connection', 'playstation connection modes'],
  ['Steam Input API', 'steam input api'],
];

// Older pages use different names for the same fields.
const ALIASES = {
  'playstation prompts': ['dualshock prompts'],
  'steam input api': ['steam input api support'],
  'dualsense haptics support': ['dualsense haptic feedback support'],
};

function normalize(fields) {
  const out = { ...fields };
  for (const [name, olds] of Object.entries(ALIASES)) {
    for (const old of olds) {
      for (const suffix of ['', ' notes', ' modes']) {
        if (!out[name + suffix] && out[old + suffix]) out[name + suffix] = out[old + suffix];
      }
    }
  }
  return out;
}

const STATES = {
  true: ['Yes', 'yes'],
  false: ['No', 'no'],
  limited: ['Limited', 'partial'],
  hackable: ['Hackable', 'partial'],
  'always on': ['Always on', 'yes'],
  'n/a': ['N/A', 'unknown'],
  unknown: ['Unknown', 'unknown'],
};

const MODELS = { DS: 'DualSense', DSE: 'DualSense Edge', DS4: 'DualShock 4', DS3: 'DualShock 3' };

function getAppId(href) {
  const m = /\/app\/(\d+)/.exec(href);
  return m ? m[1] : null;
}

function appIdLookupUrl(appId) {
  return `${PCGW}/api/appid.php?appid=${encodeURIComponent(appId)}`;
}

function titleFromWikiUrl(url) {
  const m = /\/wiki\/([^?#]+)/.exec(url || '');
  return m ? decodeURIComponent(m[1]) : null;
}

function parseApiUrl(title) {
  return `${PCGW}/w/api.php?action=parse&format=json&formatversion=2&prop=wikitext&redirects=1&page=${encodeURIComponent(title)}`;
}

// Pull the parameters of the first {{Input ...}} template out of a page's wikitext.
function parseInput(wikitext) {
  const start = wikitext.search(/\{\{\s*Input\s*\n/i);
  if (start < 0) return null;
  let depth = 0;
  let end = start;
  for (let i = start; i < wikitext.length - 1; i++) {
    const two = wikitext.slice(i, i + 2);
    if (two === '{{') { depth++; i++; } else if (two === '}}') { depth--; i++; if (depth === 0) { end = i + 1; break; } }
  }
  const body = wikitext.slice(start, end);
  const fields = {};
  for (const line of body.split('\n')) {
    const m = /^\s*\|\s*([^=|]+?)\s*=(.*)$/.exec(line);
    if (m) fields[m[1].toLowerCase()] = m[2].trim();
  }
  return fields;
}

function plainText(wiki) {
  return (wiki || '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\{\{[^{}|]*\|([^{}]*)\}\}/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatExtra(field, raw) {
  if (!raw) return '';
  if (field === 'playstation controller models') {
    return raw.split(',').map((s) => MODELS[s.trim()] || s.trim()).filter(Boolean).join(', ');
  }
  return plainText(raw).split(',').map((s) => s.trim()).filter(Boolean)
    .map((s) => (/^usb$/i.test(s) ? 'USB' : s[0].toUpperCase() + s.slice(1)))
    .join(', ');
}

// Turn wiki fields into display rows. Rows the page doesn't mention at all are skipped,
// except the core DualSense features, which always show (as Unknown if missing).
function buildRows(rawFields) {
  const fields = normalize(rawFields);
  const always = new Set(['dualsense adaptive trigger support', 'dualsense haptics support']);
  const rows = [];
  for (const [label, key, extraKey] of ROWS) {
    if (!(key in fields) && !always.has(key)) continue;
    const raw = (fields[key] || '').toLowerCase();
    let text;
    let state;
    if (key === 'playstation connection modes') {
      text = plainText(fields[key]) || 'Unknown';
      state = fields[key] ? 'info' : 'unknown';
    } else {
      [text, state] = STATES[raw] || (raw ? [plainText(fields[key]), 'info'] : STATES.unknown);
    }
    rows.push({
      label,
      text,
      state,
      extra: extraKey ? formatExtra(extraKey, fields[extraKey]) : '',
      note: plainText(fields[`${key} notes`]),
    });
  }
  return rows;
}

const CSS = `
#${PANEL_ID}{margin-bottom:12px}
#${PANEL_ID} .sdi-row{display:flex;justify-content:space-between;gap:8px;padding:3px 0;font-size:12px;line-height:16px}
#${PANEL_ID} .sdi-label{color:#8f98a0;white-space:nowrap}
#${PANEL_ID} .sdi-val{text-align:right}
#${PANEL_ID} .sdi-yes{color:#a4d007}
#${PANEL_ID} .sdi-no{color:#c35656}
#${PANEL_ID} .sdi-partial{color:#e5b143}
#${PANEL_ID} .sdi-unknown{color:#626366}
#${PANEL_ID} .sdi-info{color:#c6d4df}
#${PANEL_ID} .sdi-extra{display:block;color:#626366;font-size:11px}
#${PANEL_ID} .sdi-note{cursor:help;border-bottom:1px dotted #626366}
#${PANEL_ID} .sdi-foot{margin-top:6px;font-size:11px}
#${PANEL_ID} .sdi-foot a{color:#66c0f4}
#${PANEL_ID} .sdi-foot a.sdi-update{color:#a4d007}
#${PANEL_ID} .sdi-msg{font-size:12px;color:#8f98a0}
#${TIP_ID}{position:fixed;z-index:10000;max-width:280px;padding:6px 8px;border-radius:3px;
  background:#3d4450;color:#dcdedf;font-size:12px;line-height:16px;white-space:normal;
  overflow-wrap:break-word;box-shadow:0 2px 8px rgba(0,0,0,.6);pointer-events:none}
#${TIP_ID}[hidden]{display:none}
`;

// Steam's client clips multi-line native `title` tooltips, so notes use this one.
function tooltip(doc) {
  let tip = doc.getElementById(TIP_ID);
  if (!tip) {
    tip = el(doc, 'div');
    tip.id = TIP_ID;
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    doc.body.appendChild(tip);
    const hide = () => { tip.hidden = true; };
    doc.defaultView.addEventListener('scroll', hide, { passive: true, capture: true });
    doc.defaultView.addEventListener('resize', hide);
  }
  return tip;
}

function showTip(doc, target) {
  const tip = tooltip(doc);
  const win = doc.defaultView;
  tip.textContent = target.dataset.note;
  tip.hidden = false;
  const r = target.getBoundingClientRect();
  const t = tip.getBoundingClientRect();
  const margin = 6;
  let top = r.bottom + margin;
  if (top + t.height > win.innerHeight - margin) top = r.top - t.height - margin;
  const left = Math.min(Math.max(margin, r.right - t.width), win.innerWidth - t.width - margin);
  tip.style.top = `${Math.max(margin, top)}px`;
  tip.style.left = `${left}px`;
}

function attachNote(doc, target, note) {
  target.classList.add('sdi-note');
  target.dataset.note = note;
  target.tabIndex = 0;
  target.setAttribute('aria-describedby', TIP_ID);
  const show = () => showTip(doc, target);
  const hide = () => { tooltip(doc).hidden = true; };
  target.addEventListener('mouseenter', show);
  target.addEventListener('focus', show);
  target.addEventListener('mouseleave', hide);
  target.addEventListener('blur', hide);
}

function el(doc, tag, cls, text) {
  const e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function link(doc, href, text) {
  const a = el(doc, 'a', null, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function mount(doc) {
  let panel = doc.getElementById(PANEL_ID);
  if (panel) { panel.replaceChildren(); } else {
    panel = el(doc, 'div', 'block responsive_apppage_details_right');
    panel.id = PANEL_ID;
    const anchor = doc.getElementById('category_block');
    const col = doc.querySelector('.game_meta_data');
    if (anchor && anchor.parentNode) anchor.after(panel);
    else if (col) col.prepend(panel);
    else return null;
    if (!doc.getElementById(`${PANEL_ID}-css`)) {
      const style = el(doc, 'style', null, CSS);
      style.id = `${PANEL_ID}-css`;
      doc.head.appendChild(style);
    }
  }
  const title = el(doc, 'div', 'block_title', 'DualSense features');
  panel.append(title);
  return panel;
}

// result: { status: 'loading' } | { status: 'error' } | { status: 'missing' }
//       | { status: 'ok', title, fields }
function render(doc, appId, result) {
  const panel = mount(doc);
  if (!panel) return;
  const foot = el(doc, 'div', 'sdi-foot');

  if (result.status === 'loading') {
    panel.append(el(doc, 'div', 'sdi-msg', 'Checking PCGamingWiki…'));
    return;
  }
  if (result.status === 'error') {
    panel.append(el(doc, 'div', 'sdi-msg', 'Could not reach PCGamingWiki.'));
    return;
  }
  if (result.status === 'missing') {
    panel.append(el(doc, 'div', 'sdi-msg', 'No PCGamingWiki page for this game yet.'));
    foot.append(link(doc, `${PCGW}/wiki/Special:Search?search=${encodeURIComponent(doc.title.replace(/ on Steam$/, ''))}`, 'Search PCGamingWiki'));
    panel.append(foot);
    return;
  }

  const pageUrl = `${PCGW}/wiki/${encodeURIComponent(result.title.replace(/ /g, '_'))}`;
  if (!result.fields) {
    panel.append(el(doc, 'div', 'sdi-msg', 'This page has no input section yet.'));
  } else {
    for (const row of buildRows(result.fields)) {
      const r = el(doc, 'div', 'sdi-row');
      const label = el(doc, 'span', 'sdi-label', row.label);
      const val = el(doc, 'span', 'sdi-val');
      const v = el(doc, 'span', `sdi-${row.state}`, row.text);
      if (row.note) attachNote(doc, v, row.note);
      val.append(v);
      if (row.extra) val.append(el(doc, 'span', 'sdi-extra', row.extra));
      r.append(label, val);
      panel.append(r);
    }
  }
  foot.append(link(doc, `${pageUrl}#Input`, 'PCGamingWiki'), doc.createTextNode(' · '),
    link(doc, `${PCGW}/w/index.php?title=${encodeURIComponent(result.title)}&action=edit`, 'Edit'));
  panel.append(foot);
}

// Turn a MediaWiki parse API response (JSON text) into a render() result.
function resultFromParse(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!data || data.error || !data.parse) return { status: 'missing' };
  return { status: 'ok', title: data.parse.title, fields: parseInput(data.parse.wikitext || '') };
}

// 1 if a > b, -1 if a < b, 0 if equal. Accepts "1.2.3" or "v1.2.3".
function compareVersions(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map(Number);
  const pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// Adds an "Update available" link to the panel footer when `latest` is newer.
// `getLatest()` returns a tag like "v1.2.3" or ''. Checked at most once a day.
async function checkForUpdate(doc, storage, current, getLatest, releasesUrl) {
  const key = 'sdi:latest';
  let latest = '';
  try {
    const c = JSON.parse(storage.getItem(key) || 'null');
    if (c && Date.now() - c.t < 24 * 60 * 60 * 1000) latest = c.v;
    else throw new Error('stale');
  } catch {
    try { latest = String(await getLatest() || ''); } catch { latest = ''; }
    try { storage.setItem(key, JSON.stringify({ t: Date.now(), v: latest })); } catch { /* quota */ }
  }
  if (!/^v\d+\.\d+\.\d+$/.test(latest) || compareVersions(latest, current) <= 0) return;
  const foot = doc.querySelector(`#${PANEL_ID} .sdi-foot`);
  if (!foot || foot.querySelector('.sdi-update')) return;
  const a = link(doc, `${releasesUrl}/tag/${encodeURIComponent(latest)}`, `Update available (${latest})`);
  a.className = 'sdi-update';
  foot.append(doc.createTextNode(' · '), a);
}

// Shared cache + fetch flow. `fetchParse(appId)` returns the parse API response
// (JSON text or parsed object), '' when PCGamingWiki has no page, and throws on errors.
async function run(doc, href, storage, fetchParse) {
  const appId = getAppId(href);
  if (!appId) return;
  const key = `sdi:${appId}`;
  let cached = null;
  try { cached = JSON.parse(storage.getItem(key) || 'null'); } catch { /* ignore */ }
  if (cached && Date.now() - cached.t < CACHE_TTL_MS) {
    render(doc, appId, cached.r);
    return;
  }
  render(doc, appId, { status: 'loading' });
  let result;
  try {
    const body = await fetchParse(appId);
    result = body ? resultFromParse(body) : { status: 'missing' };
  } catch (e) {
    console.warn('[steam-dualsense-info]', e);
    if (cached) { render(doc, appId, cached.r); return; }
    render(doc, appId, { status: 'error' });
    return;
  }
  try { storage.setItem(key, JSON.stringify({ t: Date.now(), r: result })); } catch { /* quota */ }
  render(doc, appId, result);
}

// Tampermonkey / Violentmonkey entry. Steam's CSP blocks fetch() to PCGamingWiki,
// so requests go through GM_xmlhttpRequest.

function gmGet(url) {
  return new Promise((resolve, reject) => {
    GM_xmlhttpRequest({
      method: 'GET',
      url,
      timeout: 15000,
      onload: (res) => resolve(res),
      onerror: reject,
      ontimeout: reject,
    });
  });
}

async function fetchParse(appId) {
  const lookup = await gmGet(appIdLookupUrl(appId));
  const title = titleFromWikiUrl(lookup.finalUrl);
  if (!title) return '';
  const res = await gmGet(parseApiUrl(title));
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  if (res.responseText.length > 2 * 1024 * 1024) throw new Error('response too large');
  return res.responseText;
}

run(document, location.href, localStorage, fetchParse);
})();
