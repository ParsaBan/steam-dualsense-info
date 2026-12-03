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
