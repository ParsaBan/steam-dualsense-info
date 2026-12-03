// Runs in Steam's browser views. Only acts on store app pages and only touches
// the page DOM, so Steam client updates don't affect it.
// @ts-ignore: plain JS shared with the userscript
import { run } from '../../src/core.js';

async function fetchParse(appId: string): Promise<string> {
  const body: string = await backend.fetch_pcgw(appId);
  if (body.startsWith('error:')) throw new Error(body.slice(6));
  return body;
}

function start() {
  if (!/^https:\/\/store\.steampowered\.com\/app\/\d+/.test(location.href)) return;
  run(document, location.href, localStorage, fetchParse);
}

export default async function main() {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
