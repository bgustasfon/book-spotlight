// Book lookup (SPEC 6.1, 6.2): covers, summaries, ratings, pages and year.
// Open Library first, then Wikipedia and iTunes for covers, then Google Books if it answers.
// The network and image checks are passed in, so tests run without the internet.

import { SOURCES } from './config.js';
import { normaliseName, editDistance } from './books.js';
import { cleanSummary } from './summaries.js';

// Bump when the shape of a result changes, so old cached results are looked up again.
export const LOOKUP_VERSION = 2;
export const MAX_AT_ONCE = 3;
export const PACE_MS = 400; // gap between lookup starts, so a first sync doesn't hammer the APIs
export const RETRY_MS = 30 * 60 * 1000; // a lookup that couldn't reach a source tries again after this
export const MIN_RATINGS = 3;

// ---------- Matching ----------

// Title core: no leading article, no "(novel)" or "(Book 1)", nothing after a colon.
function core(title) {
  const t = String(title ?? '').replace(/\([^)]*\)/g, '').split(':')[0];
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
    const score = (core(doc.title) === core(title) ? 4 : 0)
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

/**
 * Looks one book up. deps:
 *   fetchJson(url) -> parsed JSON; throws if the source can't be reached or says no.
 *   imageSize(url) -> { width, height }, or null if the image didn't load.
 *   googleBooks: { disabled } shared for the session; set to disabled after one failure.
 *   now(): time stamp.
 * Never throws. A source that couldn't be reached marks the result incomplete, so it is
 * tried again later (RETRY_MS) instead of being remembered as "nothing found".
 */
export async function lookupBook(book, { fetchJson, imageSize, googleBooks = { disabled: true }, now = Date.now }) {
  const { title } = book;
  const author = firstAuthor(book.author) || book.author;
  const r = {
    v: LOOKUP_VERSION, cover: '', coverSource: '', summary: '', summarySource: '',
    rating: null, pages: null, year: null, incomplete: false, at: now(),
  };
  const tryCover = async (url, source) => {
    if (r.cover || !url) return;
    if (goodCoverSize(await imageSize(url))) {
      r.cover = url;
      r.coverSource = source;
    }
  };

  // Open Library: details, cover and summary.
  try {
    const found = await fetchJson(SOURCES.openLibrarySearch(title, author));
    const doc = pickOpenLibrary(found?.docs, title, author);
    if (doc) {
      r.pages = doc.number_of_pages_median || null;
      r.year = doc.first_publish_year || null;
      r.rating = roundRating(doc.ratings_average, doc.ratings_count);
      if (doc.cover_i) await tryCover(SOURCES.openLibraryCover(doc.cover_i), 'Open Library');
      if (doc.key) {
        try {
          const work = await fetchJson(SOURCES.openLibraryWork(doc.key));
          const summary = cleanSummary(work?.description);
          if (summary) {
            r.summary = summary;
            r.summarySource = 'Open Library';
          }
        } catch {
          r.incomplete = true;
        }
      }
    }
  } catch {
    r.incomplete = true;
  }

  // Backup covers, in order.
  if (!r.cover) {
    try {
      const data = await fetchJson(SOURCES.wikipedia(title, author));
      const page = Object.values(data?.query?.pages ?? {})[0];
      if (page && titleMatches(title, page.title)) await tryCover(page.original?.source, 'Wikipedia');
    } catch {
      // Wikipedia is a backup; if it's unreachable, iTunes may still have the cover.
    }
  }
  // Apple Books: a backup cover, and reader ratings when Open Library has too few.
  if (!r.cover || r.rating === null) {
    try {
      const data = await fetchJson(SOURCES.itunes(title, author));
      const hits = (data?.results ?? []).filter((x) => titleMatches(title, x.trackName));
      const hit = hits.find((x) => authorMatches(author, x.artistName)) ?? hits[0];
      if (r.rating === null && hit) r.rating = roundRating(hit.averageUserRating, hit.userRatingCount);
      if (hit?.artworkUrl100) await tryCover(hit.artworkUrl100.replace('100x100', '600x600'), 'iTunes');
    } catch {
      // Both backups failed. If Open Library worked, "no cover" is still a real answer.
    }
  }

  // Google Books: optional, often blocked at school. One failure turns it off for the session.
  if (!googleBooks.disabled && (!r.cover || !r.summary || r.rating === null)) {
    try {
      const data = await fetchJson(SOURCES.googleBooks(title, author));
      const item = (data?.items ?? []).map((x) => x.volumeInfo ?? {}).find((v) => titleMatches(title, v.title));
      if (item) {
        if (!r.summary && item.description) {
          r.summary = cleanSummary(item.description);
          if (r.summary) r.summarySource = 'Google Books';
        }
        if (r.rating === null) r.rating = roundRating(item.averageRating, item.ratingsCount);
        r.pages ??= item.pageCount || null;
        r.year ??= Number(String(item.publishedDate ?? '').slice(0, 4)) || null;
        const thumb = item.imageLinks?.thumbnail ?? item.imageLinks?.smallThumbnail;
        if (thumb) await tryCover(thumb.replace(/^http:/, 'https:').replace('&edge=curl', ''), 'Google Books');
      }
    } catch {
      googleBooks.disabled = true;
    }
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
  wait = (ms) => new Promise((r) => setTimeout(r, ms)), pace = PACE_MS, maxAtOnce = MAX_AT_ONCE,
}) {
  const results = cache.load() ?? {};
  const googleBooks = { disabled: false };
  const queue = [];
  const queued = new Set();
  const failedAt = new Map(); // in memory: a lookup that crashed outright backs off too
  const links = new Map(); // typed cover link -> true, false, or a pending promise
  let running = 0;
  let lastStart = -Infinity;
  let pumping = false;

  const fresh = (res) => res && res.v === LOOKUP_VERSION && (!res.incomplete || now() - res.at < RETRY_MS);
  const needs = (key) => !fresh(results[key]) && !queued.has(key) && !(now() - (failedAt.get(key) ?? -Infinity) < RETRY_MS);

  async function runOne(book) {
    running += 1;
    try {
      const res = await lookupBook(book, { fetchJson, imageSize, googleBooks, now });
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
