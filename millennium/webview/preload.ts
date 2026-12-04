// Runs in Steam's browser views. Only acts on store app pages and only touches
// the page DOM, so Steam client updates don't affect it.
// @ts-ignore: plain JS shared with the userscript
import { run, checkForUpdate } from '../../src/core.js';

// Kept in sync with package.json and millennium.toml by scripts/build-userscript.mjs.
const VERSION = '1.0.5';
const RELEASES = 'https://github.com/ParsaBan/steam-dualsense-info/releases';

// Millennium parses JSON-looking return values, so the body may arrive as an object.
async function fetchParse(appId: string): Promise<unknown> {
  const body: unknown = await backend.fetch_pcgw(appId);
  if (typeof body === 'string' && body.startsWith('error:')) throw new Error(body.slice(6));
  return body;
}

async function start() {
  if (!/^https:\/\/store\.steampowered\.com\/app\/\d+/.test(location.href)) return;
  await run(document, location.href, localStorage, fetchParse);
  await checkForUpdate(document, localStorage, VERSION, () => backend.latest_release(), RELEASES);
}

export default async function main() {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
