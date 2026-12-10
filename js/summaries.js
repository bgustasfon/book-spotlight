// Summaries: cleaning, approval and rejection, and the visibility rule (SPEC 4.3, 6.4).
// Pure functions, plus a small approval store that takes its storage functions as arguments.

import { hashString } from './shelf.js';

export const CAREFUL_LENGTH = 900;

// A hint list only: the adult still reads and decides (SPEC 6.4). Whole words, lowercase.
const CAREFUL_WORDS = [
  'damn', 'hell', 'crap', 'shit', 'fuck', 'fucking', 'bitch', 'bastard', 'ass', 'asshole',
  'sex', 'sexy', 'sexual', 'sexually', 'nude', 'naked', 'porn', 'erotic', 'orgasm',
  'rape', 'raped', 'whore', 'slut', 'penis', 'vagina', 'cocaine', 'heroin', 'meth',
];
const CAREFUL_RE = new RegExp(`\\b(${CAREFUL_WORDS.join('|')})\\b`, 'i');

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

// Publisher descriptions (Apple Books especially) wrap the story in sales text. Before it: "An
// instant New York Times bestseller!", quoted blurbs, "This edition features sprayed edges". After
// it: "Perfect for readers who love:", award lists, more praise, "Check out more titles in the
// series", a note about the publisher. Students want the story, so trimPromo keeps only that.

// A sales paragraph: skipped wherever it is, and the story carries on after it.
const HYPE_RE = /best-?sell|award finalist|finalist!|edition features|supplies last|beautifully designed|starred review|praise for|^\s*["“][^"”]{1,200}["”]\s*[—–-]/i;
// The end of the story: this paragraph and everything after it is cut.
const STOP_RE = new RegExp([
  '^(?:perfect|great|ideal|recommended) for (?:readers|fans|kids|anyone)',
  '^(?:for )?(?:readers|fans) who (?:love|loved|enjoy|enjoyed)',
  'check out (?:more|the other|all|the rest)',
  '(?:more|other) (?:titles|books|adventures) in the',
  'also available|don[’\']t miss|look for (?:more|the next|book)',
  'is the premier|is an imprint|imprint of',
  '^(?:an? |the )[^.!?]{0,70}(?:selection|pick|honor book|award winner|winner|best book)s?!',
  '^praise for',
].join('|'), 'i');
// A sentence about the author's awards rather than the book: "Printz Award Honoree Rex Ogle explores..."
const CREDIT_RE = /award-winning|acclaimed|best-?selling|honoree|medalist|award winner|award honor|finalist/i;
const PARAGRAPH_RE = /(?:<br\s*\/?>\s*(?:<\/?(?:b|i|em|strong)>\s*)*){2,}|<\/?p[^>]*>|\n\s*\n/i;
const SENTENCE_RE = /(?<=[.!?…])\s+(?=["“‘(]?[A-Z])/;
const plain = (html) => html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Keeps the story part of a publisher description and cuts the sales text around it (see above).
 * Also drops "For fans of..." lines, a leading "From the award-winning author X comes" clause and
 * sentences about the author's awards. Never returns less than the first story paragraph.
 * raw: a string, or Open Library's { type, value } object. Run before cleanSummary.
 */
export function trimPromo(raw) {
  const t = String((typeof raw === 'object' && raw !== null ? raw.value : raw) ?? '');
  const paras = t.split(PARAGRAPH_RE).map((p) => (p ? plain(p) : '')).filter(Boolean);
  const story = [];
  for (const p of paras) {
    if (story.length && STOP_RE.test(p)) break;
    if (!HYPE_RE.test(p) && !STOP_RE.test(p)) story.push(p);
  }
  if (!story.length) return t;
  story[0] = story[0].replace(/^From\b.{0,120}?\b(?:author|illustrator|creator)s?\b.{0,80}?(?:,\s+|\s+comes\s+)([a-z])/i,
    (m, first) => first.toUpperCase());
  const kept = story.map((p) => p.replace(/\s*For fans of [^.!?]*[.!?]/gi, '')
    .split(SENTENCE_RE).filter((sentence) => !CREDIT_RE.test(sentence)).join(' ').trim()).filter(Boolean);
  return (kept.length ? kept : story).join('\n\n');
}

/**
 * Turns a looked-up description into plain text a student can read.
 * raw: a string, or Open Library's { type, value } object.
 */
export function cleanSummary(raw) {
  let t = typeof raw === 'object' && raw !== null ? raw.value : raw;
  t = String(t ?? '');
  // Open Library puts "Contains:" lists and other notes after a line of dashes.
  t = t.split(/\n\s*-{3,}/)[0];
  // Markdown reference lines like "[1]: https://..."
  t = t.replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, '');
  t = t
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#39|[a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
  // "([source][1])", "(Source: Amazon)" and similar trailers
  t = t.replace(/\(\s*\[?\s*source[^)]*\)/gi, '');
  // Markdown links and emphasis: keep the words, drop the markup.
  t = t
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|\s)[*_]([^*_\n]+)[*_](?=\s|[.,;:!?]|$)/g, '$1$2');
  return t.replace(/\s+/g, ' ').trim();
}

// "Read this one carefully": long, has a web address, or has a word from the list (6.4).
export function needsCareful(text) {
  const t = String(text ?? '');
  return t.length > CAREFUL_LENGTH || /https?:\/\/|www\./i.test(t) || CAREFUL_RE.test(t);
}

// Approval id: the book plus a hash of the exact summary, so a changed summary needs re-approval.
export const summaryId = (bookKey, text) => `${bookKey}#${hashString(text).toString(36)}`;

/**
 * Where a book's summary stands.
 * book: from parseBooks. info: the lookup result, or undefined while it hasn't run yet.
 * Returns { state, text, id }. state is one of:
 *   typed     typed in the sheet, counts as approved
 *   approved  auto summary approved on this kiosk
 *   pending   auto summary waiting for an adult
 *   rejected  auto summary turned down
 *   none      the lookup finished and found no summary
 *   waiting   the lookup hasn't finished (or couldn't reach a source yet)
 */
export function summaryState(book, info, { approvals, rejections }) {
  if (book.summary) return { state: 'typed', text: book.summary };
  if (!info) return { state: 'waiting' };
  if (!info.summary) return { state: info.incomplete ? 'waiting' : 'none' };
  const id = summaryId(book.key, info.summary);
  if (approvals.has(id)) return { state: 'approved', text: info.summary, id };
  if (rejections.has(id)) return { state: 'rejected', text: info.summary, id };
  return { state: 'pending', text: info.summary, id };
}

export const summaryVisible = (s) => s.state === 'typed' || s.state === 'approved';

/**
 * Approvals and rejections kept on this kiosk (SPEC 12). load/save are storage.js functions,
 * passed in so tests can use a plain object.
 */
export function createApprovalStore({ load, save }) {
  let approvals;
  let rejections;
  const read = () => {
    approvals = new Set(load('approvals', []) ?? []);
    rejections = new Set(load('rejections', []) ?? []);
  };
  const write = () => {
    save('approvals', [...approvals]);
    save('rejections', [...rejections]);
  };
  read();
  return {
    get approvals() { return approvals; },
    get rejections() { return rejections; },
    approve(id) { rejections.delete(id); approvals.add(id); write(); },
    reject(id) { approvals.delete(id); rejections.add(id); write(); },
    // Another tab (the debug page, later the panel) may have changed them.
    reload: read,
  };
}
