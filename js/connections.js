// Check connections (SPEC 6.5): can this kiosk reach the sheet and each lookup source?
// The school filter can block a search site and its image host separately, so covers are
// checked by loading a real image. Network helpers are passed in for tests.

import { SOURCES, TAB_GIDS } from './config.js';
import { goodCoverSize } from './lookup.js';

// A book every source knows, whose Wikipedia page has a cover image.
export const SAMPLE = { title: 'A Wrinkle in Time', author: "Madeleine L'Engle" };

/**
 * Results, in order: [{ id, status }] where status is
 *   working | busy (reachable but said "too many requests") | placeholder (sent a fake image)
 *   | blocked (blocked or offline) | skipped (no sheet connected, or nothing to test)
 * deps: { fetchRaw(url) -> { ok, status, text() , json() }, imageSize(url), key, googleKey, onResult(list) }
 */
export async function checkConnections({ fetchRaw, imageSize, key, googleKey = '', onResult = () => {} }) {
  const results = [];
  const set = (id, status) => {
    const item = results.find((r) => r.id === id);
    if (item) item.status = status;
    else results.push({ id, status });
    onResult(results.slice());
  };
  const ids = ['sheet', 'openLibrary', 'openLibraryCovers', 'wikipedia', 'itunes', 'googleBooks'];
  for (const id of ids) set(id, 'checking');

  const json = async (url) => {
    const res = await fetchRaw(url);
    if (res.status === 429) return { busy: true };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { body: await res.json() };
  };
  const image = async (url) => {
    if (!url) return 'skipped';
    const size = await imageSize(url);
    if (!size) return 'blocked';
    return goodCoverSize(size) ? 'working' : 'placeholder';
  };
  const run = async (id, fn) => {
    try {
      set(id, await fn());
    } catch {
      set(id, 'blocked');
    }
  };

  await Promise.all([
    run('sheet', async () => {
      if (!key) return 'skipped';
      const res = await fetchRaw(`${SOURCES.sheetCsv(key, TAB_GIDS.books)}&t=${Date.now()}`);
      if (res.ok) return 'working';
      // The tab ids may have changed; the published page itself answering still means "reachable".
      const page = await fetchRaw(`${SOURCES.sheetPubHtml(key)}?t=${Date.now()}`);
      return page.ok ? 'working' : 'blocked';
    }),
    (async () => {
      let coverId = null;
      await run('openLibrary', async () => {
        const r = await json(SOURCES.openLibrarySearch(SAMPLE.title, SAMPLE.author));
        if (r.busy) return 'busy';
        coverId = r.body?.docs?.find((d) => d.cover_i)?.cover_i ?? null;
        return 'working';
      });
      await run('openLibraryCovers', () => image(coverId && SOURCES.openLibraryCover(coverId)));
    })(),
    run('wikipedia', async () => {
      const r = await json(SOURCES.wikipedia(SAMPLE.title, SAMPLE.author));
      if (r.busy) return 'busy';
      const page = Object.values(r.body?.query?.pages ?? {})[0];
      const img = await image(page?.original?.source);
      return img === 'skipped' ? 'working' : img;
    }),
    run('itunes', async () => {
      const r = await json(SOURCES.itunes(SAMPLE.title, SAMPLE.author));
      if (r.busy) return 'busy';
      const art = r.body?.results?.find((x) => x.artworkUrl100)?.artworkUrl100;
      const img = await image(art && art.replace('100x100', '600x600'));
      return img === 'skipped' ? 'working' : img;
    }),
    run('googleBooks', async () => {
      const r = await json(SOURCES.googleBooks(SAMPLE.title, SAMPLE.author, googleKey));
      return r.busy ? 'busy' : 'working';
    }),
  ]);
  return results;
}

export const browserFetchRaw = (url) => fetch(url, { cache: 'no-store' });
