// Book lookup (SPEC 6.1, 6.2): covers, summaries, ratings, pages and year.
// The sources and their order come from the Settings tab (Phase 9.7); by default Open Library,
// then Wikipedia and Apple Books, then Google Books if it answers.
// The network and image checks are passed in, so tests run without the internet.

import { SOURCES } from './config.js';
import { normaliseName, editDistance } from './books.js';
import { cleanSummary, trimPromo } from './summaries.js';
import { LOOKUP_SOURCES } from './settings.js';

// Bump when the shape of a result changes, so old cached results are looked up again.
export const LOOKUP_VERSION = 5;
export const MAX_AT_ONCE = 3;
export const PACE_MS = 400; // gap between lookup starts, so a first sync doesn't hammer the APIs
export const RETRY_MS = 30 * 60 * 1000; // a lookup that couldn't reach a source tries again after this
// New books often have no stars or summary anywhere yet. Ask again weekly, so they fill in once readers rate them.
export const RECHECK_MS = 7 * 24 * 60 * 60 * 1000;
export const MIN_RATINGS = 3;

// ---------- Matching ----------

// A subtitle can follow a colon or a spaced dash: "THE NEVERFEAR - IMPOSSIBLE CREATURES BOOK 3".
// Searches still use the whole title, because in a series like "HISTORY SMASHERS - THE SPACE RACE"
// the part after the dash names the book; an exact whole-title match is always preferred.
const SUBTITLE = /:|\s[-\u2013\u2014]\s/;
// ": A Novel" is not part of the name: "SOUNDTRACK" is exactly "Soundtrack: A Novel" (the store also
// lists a Dutch "Soundtrack", which must not win just for having no subtitle).
const plainTitle = (t) => String(t ?? '').replace(/\s*(?::|\(|\s[-\u2013\u2014]\s)\s*an?\s+novel\)?\s*$/i, '');
const exactTitle = (wanted, found) => !!found && normaliseName(plainTitle(wanted)) === normaliseName(plainTitle(found));

/** Best match first: the exact whole title, then the right author, then the list's own order. */
function rankHits(hits, title, author, titleOf, authorOf) {
  const score = (x) => (exactTitle(title, titleOf(x)) ? 2 : 0) + (authorMatches(author, authorOf(x)) ? 1 : 0);
  return hits.map((x, i) => ({ x, i, s: score(x) })).sort((a, b) => b.s - a.s || a.i - b.i).map(({ x }) => x);
}

// Title core: no leading article, no "(novel)" or "(Book 1)", nothing after a colon or spaced dash.
function core(title) {
  const t = String(title ?? '').replace(/\([^)]*\)/g, '').split(SUBTITLE)[0];
  return normaliseName(t.replace(/^\s*(the|a|an)\s+/i, ''));
}

export function titleMatches(wanted, found) {
  if (!wanted || !found) return false;
  if (normaliseName(wanted) === normaliseName(found)) return true;
  const a = core(wanted);
  const b = core(found);
  if (!a || !b) return false;
  if (a === b) return true;
  return Math.min(a.length, b.length) >= 6 && editDistance(a, b) <= 2;
}

/**
 * When the sheet names a series rather than a book ("RIVAL HIGH"), stores list the books as
 * "Avery's Story: A NEXT Novel (Rival High #1)". Returns the book's number in that series, or null.
 */
export function seriesNumber(wanted, found) {
  const m = String(found ?? '').match(/\(([^()#]+?),?\s*(?:#|book\s+)(\d+(?:\.\d+)?)\)/i);
  return m && core(m[1]) && core(m[1]) === core(wanted) ? Number(m[2]) : null;
}

/**
 * The first author only, without nicknames in quotes or brackets. Searching with a whole cell like
 * 'Maia Kobabe & Swati "Lucky" Srikumar' finds nothing on Open Library; 'Maia Kobabe' finds the book.
 */
export function firstAuthor(author) {
  const first = String(author ?? '').split(/&|,|;|\band\b/i)[0];
  return first.replace(/["“”][^"“”]*["“”]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
}

const lastNames = (author) => String(author ?? '')
  .split(/,|&|\band\b/i)
  .map((name) => normaliseName(name.trim().split(/\s+/).pop()))
  .filter(Boolean);

// True when any found author shares a surname with any wanted author.
export function authorMatches(wanted, found = []) {
  const want = new Set(lastNames(wanted));
  return [].concat(found).some((name) => lastNames(name).some((n) => want.has(n)));
}

/** Best Open Library search result (6.1): exact title, then author, then one with a cover. */
export function pickOpenLibrary(docs = [], title, author) {
  let best = null;
  docs.forEach((doc, i) => {
    if (!titleMatches(title, doc.title)) return;
    const score = (exactTitle(title, doc.title) ? 8 : 0) + (core(doc.title) === core(title) ? 4 : 0)
      + (authorMatches(author, doc.author_name) ? 2 : 0)
      + (doc.cover_i ? 1 : 0);
    if (!best || score > best.score || (score === best.score && i < best.i)) best = { doc, score, i };
  });
  return best?.doc ?? null;
}

export const roundRating = (avg, count) => (Number.isFinite(avg) && count >= MIN_RATINGS
  ? Math.round(avg * 10) / 10 : null);

// Open Library has been seen sending a 79 x 79 grey square with a success status (DECISIONS
// 2026-12-08), so a cover only counts if it is a real, portrait-shaped image.
export const goodCoverSize = (size) => !!size && size.width >= 100 && size.height > size.width;

// ---------- Sheet overrides (6.2) ----------

/** A typed Cover Link, with Google Drive share links turned into a direct image link. */
export function coverLinkUrl(link) {
  const t = String(link ?? '').trim();
  if (!t) return '';
  const m = t.match(/drive\.google\.com\/(?:file\/d\/|(?:open|uc|thumbnail)\?(?:[^#]*&)?id=)([\w-]{10,})/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w800` : t;
}

// ---------- One book ----------

// ---------- Sources (Phase 9.7) ----------

/**
 * The sources the librarian can list on the Settings tab, in the order they are tried. Each one
 * fills only what is still missing. To add a source: give it an adapter here, add its name to
 * LOOKUP_SOURCES in settings.js, the sheet's dropdown, and Check connections. It must answer a
 * browser directly (CORS) with no secret key, because the kiosk is public static files.
 */
const ADAPTERS = {
  'Open Library': {
    gives: ['cover', 'summary', 'rating', 'pages', 'year'],
    async run({ title, author, r, fetchJson, tryCover }) {
      try {
        const found = await fetchJson(SOURCES.openLibrarySearch(title, author));
        const doc = pickOpenLibrary(found?.docs, title, author);
        if (!doc) return;
        r.pages ??= doc.number_of_pages_median || null;
        r.year ??= doc.first_publish_year || null;
        if (r.rating === null) r.rating = roundRating(doc.ratings_average, doc.ratings_count);
        if (doc.cover_i) await tryCover(SOURCES.openLibraryCover(doc.cover_i), 'Open Library');
        if (doc.key && !r.summary) {
          try {
            const work = await fetchJson(SOURCES.openLibraryWork(doc.key));
            setSummary(r, work?.description, 'Open Library');
          } catch {
            r.incomplete = true;
          }
        }
      } catch {
        r.incomplete = true; // the main source: try the whole book again later
      }
    },
  },
  Wikipedia: {
    gives: ['cover'],
    async run({ title, author, fetchJson, tryCover }) {
      try {
        const data = await fetchJson(SOURCES.wikipedia(title, author));
        const page = Object.values(data?.query?.pages ?? {})[0];
        if (page && titleMatches(title, page.title)) await tryCover(page.original?.source, 'Wikipedia');
      } catch {
        // A backup source; the next one in the list may still have it.
      }
    },
  },
  'Apple Books': {
    gives: ['cover', 'summary', 'rating'],
    async run({ title, author, r, fetchJson, tryCover }) {
      try {
        const data = await fetchJson(SOURCES.itunes(title, author));
        const results = data?.results ?? [];
        const hits = results.filter((x) => titleMatches(title, x.trackName));
        // A series name in the sheet: the first book of that series by this author.
        const series = results
          .map((x) => ({ x, n: seriesNumber(title, x.trackName) }))
          .filter(({ x, n }) => n !== null && authorMatches(author, x.artistName))
          .sort((a, b) => a.n - b.n)
          .map(({ x }) => x);
        const hit = rankHits(hits, title, author, (x) => x.trackName, (x) => x.artistName)[0] ?? series[0];
        if (!hit) return;
        if (r.rating === null) r.rating = roundRating(Number(hit.averageUserRating), Number(hit.userRatingCount));
        setSummary(r, hit.description, 'Apple Books');
        if (hit.artworkUrl100) await tryCover(hit.artworkUrl100.replace('100x100', '600x600'), 'iTunes');
      } catch {
        // A backup source.
      }
    },
  },
  'Google Books': {
    gives: ['cover', 'summary', 'rating', 'pages', 'year'],
    async run({ title, author, r, fetchJson, tryCover, googleBooks }) {
      // Without a key it is often refused ("too many requests"), so one failure turns it off for the session.
      if (googleBooks.disabled) return;
      try {
        const data = await fetchJson(SOURCES.googleBooks(title, author, googleBooks.key));
        const items = (data?.items ?? []).map((x) => x.volumeInfo ?? {}).filter((v) => titleMatches(title, v.title));
        const fullTitle = (v) => (v.subtitle ? `${v.title}: ${v.subtitle}` : v.title);
        const item = rankHits(items, title, author, fullTitle, (v) => v.authors)[0];
        if (!item) return;
        setSummary(r, item.description, 'Google Books');
        if (r.rating === null) r.rating = roundRating(item.averageRating, item.ratingsCount);
        r.pages ??= item.pageCount || null;
        r.year ??= Number(String(item.publishedDate ?? '').slice(0, 4)) || null;
        const thumb = item.imageLinks?.thumbnail ?? item.imageLinks?.smallThumbnail;
        if (thumb) await tryCover(thumb.replace(/^http:/, 'https:').replace('&edge=curl', ''), 'Google Books');
      } catch {
        googleBooks.disabled = true;
      }
    },
  },
};

export const DEFAULT_SOURCE_LIST = LOOKUP_SOURCES;

function setSummary(r, raw, source) {
  if (r.summary) return;
  const summary = cleanSummary(trimPromo(raw));
  if (summary) {
    r.summary = summary;
    r.summarySource = source;
  }
}

const missing = (r, field) => (field === 'cover' || field === 'summary' ? !r[field] : r[field] === null);

/** A short fingerprint of the source list, so cached results are looked up again when it changes. */
export const sourcesSignature = (sources = DEFAULT_SOURCE_LIST, googleKey = '') =>
  `${sources.join('|')}${googleKey ? '+key' : ''}`;

// ---------- One book ----------

/**
 * Looks one book up. deps:
 *   fetchJson(url) -> parsed JSON; throws if the source can't be reached or says no.
 *   imageSize(url) -> { width, height }, or null if the image didn't load.
 *   sources: names from the Settings tab's Lookup Sources card, tried in that order.
 *   googleBooks: { disabled, key } shared for the session; set to disabled after one failure.
 *   now(): time stamp.
 * Never throws. A source that couldn't be reached marks the result incomplete, so it is
 * tried again later (RETRY_MS) instead of being remembered as "nothing found".
 */
export async function lookupBook(book, {
  fetchJson, imageSize, sources = DEFAULT_SOURCE_LIST, googleBooks = { disabled: true }, now = Date.now, keep = null,
}) {
  const { title } = book;
  const author = firstAuthor(book.author) || book.author;
  const r = {
    v: LOOKUP_VERSION, src: sourcesSignature(sources, googleBooks.key), cover: '', coverSource: '', summary: '', summarySource: '',
    rating: null, pages: null, year: null, incomplete: false, at: now(),
  };
  // A weekly re-check keeps what was already found, so an approved summary never changes under the
  // librarian; only the gaps are asked for again.
  if (keep) {
    for (const f of ['cover', 'coverSource', 'summary', 'summarySource']) r[f] = keep[f] ?? r[f];
    for (const f of ['rating', 'pages', 'year']) r[f] = keep[f] ?? null;
  }
  const tryCover = async (url, source) => {
    if (r.cover || !url) return;
    if (goodCoverSize(await imageSize(url))) {
      r.cover = url;
      r.coverSource = source;
    }
  };
  for (const name of sources) {
    const adapter = ADAPTERS[name];
    if (!adapter || !adapter.gives.some((f) => missing(r, f))) continue;
    await adapter.run({ title, author, r, fetchJson, tryCover, googleBooks });
  }
  return r;
}

// ---------- Many books: cache, queue and pacing ----------

/**
 * cache: { load() -> object, save(object) }. deps: as lookupBook, plus wait(ms).
 * onResult(key, result): called after each lookup or link check finishes.
 */
export function createLookups({
  cache, fetchJson, imageSize, onResult = () => {}, now = Date.now,
  getSources = () => ({ sources: DEFAULT_SOURCE_LIST, googleKey: '' }),
  wait = (ms) => new Promise((r) => setTimeout(r, ms)), pace = PACE_MS, maxAtOnce = MAX_AT_ONCE,
}) {
  const results = cache.load() ?? {};
  const googleBooks = { disabled: false, key: '' };
  // The Settings tab can change the source list or the Google key at any sync.
  const current = () => {
    const { sources = DEFAULT_SOURCE_LIST, googleKey = '' } = getSources() ?? {};
    if (googleKey !== googleBooks.key) Object.assign(googleBooks, { key: googleKey, disabled: false });
    return { sources, sig: sourcesSignature(sources, googleKey) };
  };
  const queue = [];
  const queued = new Set();
  const failedAt = new Map(); // in memory: a lookup that crashed outright backs off too
  const links = new Map(); // typed cover link -> true, false, or a pending promise
  let running = 0;
  let lastStart = -Infinity;
  let pumping = false;

  const gaps = (res) => res.rating === null || !res.summary;
  const fresh = (res) => res && res.v === LOOKUP_VERSION && res.src === current().sig
    && (!res.incomplete || now() - res.at < RETRY_MS)
    && (!gaps(res) || now() - res.at < RECHECK_MS);
  const needs = (key) => !fresh(results[key]) && !queued.has(key) && !(now() - (failedAt.get(key) ?? -Infinity) < RETRY_MS);

  async function runOne(book) {
    running += 1;
    try {
      const { sources, sig } = current();
      const prev = results[book.key];
      const keep = prev && prev.v === LOOKUP_VERSION && prev.src === sig ? prev : null;
      const res = await lookupBook(book, { fetchJson, imageSize, sources, googleBooks, now, keep });
      results[book.key] = res;
      cache.save(results);
      onResult(book.key, res);
    } catch {
      failedAt.set(book.key, now());
    } finally {
      running -= 1;
      queued.delete(book.key);
      pump();
    }
  }

  async function pump() {
    if (pumping) return;
    pumping = true;
    try {
      while (queue.length && running < maxAtOnce) {
        const gap = lastStart + pace - now();
        if (gap > 0) await wait(gap);
        lastStart = now();
        runOne(queue.shift());
      }
    } finally {
      pumping = false;
    }
  }

  return {
    get: (key) => results[key],
    /**
     * books: the books worth looking up. keepKeys: every book key still in the sheet; cached
     * results for books that left the sheet are dropped so storage doesn't grow forever.
     */
    request(books, keepKeys) {
      if (keepKeys) {
        let dropped = false;
        for (const key of Object.keys(results)) {
          if (!keepKeys.has(key)) { delete results[key]; dropped = true; }
        }
        if (dropped) cache.save(results);
      }
      for (const book of books) {
        if (!needs(book.key)) continue;
        queued.add(book.key);
        queue.push(book);
      }
      pump();
    },
    /** A typed Cover Link: true once it loads, false if it fails, undefined while checking. */
    linkStatus(url) {
      if (!url) return undefined;
      if (!links.has(url)) {
        links.set(url, imageSize(url).then((size) => {
          links.set(url, !!size);
          onResult(null, null);
        }));
      }
      const v = links.get(url);
      return typeof v === 'boolean' ? v : undefined;
    },
    get pending() { return queue.length + running; },
    get googleBooksDisabled() { return googleBooks.disabled; },
    clear() {
      for (const key of Object.keys(results)) delete results[key];
      cache.save(results);
      failedAt.clear();
      links.clear();
    },
  };
}

// ---------- Browser versions of the network helpers ----------

export async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function imageSize(url, timeoutMs = 15000) {
  return new Promise((resolve) => {
    const img = new Image();
    const finish = (v) => {
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    img.onload = () => finish({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => finish(null);
    img.src = url;
  });
}
