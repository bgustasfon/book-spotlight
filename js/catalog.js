// Joins the sheet's books with lookups and approvals: what students may see, what each book
// shows, and the cover and summary cards (SPEC 4.3, 6.2, 6.4, 10). Pure, for tests.

import { summaryState, summaryVisible, needsCareful } from './summaries.js';
import { coverLinkUrl } from './lookup.js';

// Find Ratings (Phase 9.7): Common Sense Media has no data feed and its terms forbid copying
// reviews, so the kiosk never fetches it. It only shows an adult what to search on their own
// computer, and which cell to type the stars into.
export const RATING_SITE = 'commonsensemedia.org';
export const ratingSearchUrl = (title) => `https://www.${RATING_SITE}/search/${encodeURIComponent(String(title).trim())}`;

// A teacher note longer than this may not fit the open book's card (about three lines).
export const TEACHER_NOTE_MAX = 220;

// Books worth looking up: ones that could reach a shelf if their summary were approved.
export const isCandidate = (book) => book.state === 'ok' && book.status !== 'Hidden'
  && (book.genres.length > 0 || book.status === 'Spotlight + Shelf' || Boolean(book.teacherPick) || Boolean(book.monthlyRead));

/**
 * books: parseBooks().books. getInfo(key): lookup result or undefined.
 * linkStatus(url): true, false or undefined (still checking) for a typed Cover Link.
 * store: { approvals, rejections } sets.
 * Returns {
 *   visible: books students may see, each with summary, rating, pages, year and cover filled in,
 *   review:  auto summaries waiting for an adult, in sheet order (for Summaries to Review),
 *   unrated: visible books with no stars once their lookup has finished (for Find Ratings),
 *   issues:  No Cover Found, Summary Needs Approval and Summary Rejected, for flags.js,
 *   states:  Map of book key -> summary state (for the debug page),
 * }
 */
export function buildCatalog(books, { getInfo, linkStatus = () => undefined, store }) {
  const visible = [];
  const review = [];
  const unrated = [];
  const issues = [];
  const states = new Map();
  let pendingCount = 0;

  for (const book of books.filter(isCandidate)) {
    const info = getInfo(book.key);
    const sum = summaryState(book, info, store);
    states.set(book.key, sum);
    const cells = book.cells?.summary ? [book.cells.summary] : [];

    // Cover: a typed link always wins (6.2). If it fails to load, the stand-in shows.
    const link = coverLinkUrl(book.coverLink);
    let cover = '';
    if (link) {
      const ok = linkStatus(link);
      if (ok === false) issues.push({ type: 'noCoverFound', why: 'linkFailed', tab: 'Books', cells: [book.cells?.coverLink].filter(Boolean), row: book.row, title: book.title });
      else cover = link;
    } else if (info?.cover) {
      cover = info.cover;
    } else if (info && !info.incomplete) {
      issues.push({ type: 'noCoverFound', why: 'notFound', tab: 'Books', cells: [book.cells?.coverLink].filter(Boolean), row: book.row, title: book.title });
    }

    // Teacher notes skip approval, but one with a web address, a word to check or too many words
    // to fit is pointed out (Phase 10). The book stays on the shelves.
    if (book.teacherNote && (needsCareful(book.teacherNote) || book.teacherNote.length > TEACHER_NOTE_MAX)) {
      issues.push({ type: 'checkTeacherNote', tab: 'Books', cells: [book.cells?.teacherNote].filter(Boolean), row: book.row, title: book.title,
        why: book.teacherNote.length > TEACHER_NOTE_MAX ? 'long' : 'careful' });
    }

    if (sum.state === 'pending') {
      pendingCount += 1;
      review.push({ book, id: sum.id, summary: sum.text, source: info.summarySource, cover });
    } else if (sum.state === 'none') {
      issues.push({ type: 'summaryNeedsApproval', why: 'none', tab: 'Books', cells, row: book.row, title: book.title });
    } else if (sum.state === 'rejected') {
      issues.push({ type: 'summaryRejected', tab: 'Books', cells, row: book.row, title: book.title });
    }

    if (!summaryVisible(sum)) continue;
    const rating = book.rating ?? info?.rating ?? null; // a typed rating always wins
    visible.push({
      ...book,
      summary: sum.text,
      rating,
      pages: info?.pages ?? null,
      year: info?.year ?? null,
      cover,
    });
    // Wait for the lookup to finish, so a book isn't listed while its stars may still arrive.
    if (rating === null && info && !info.incomplete) {
      unrated.push({ book, id: book.key, cell: book.cells?.rating ?? '', cover, url: ratingSearchUrl(book.title) });
    }
  }

  // One card for every summary waiting, not one per book (SPEC 10).
  if (pendingCount) issues.unshift({ type: 'summaryNeedsApproval', why: 'pending', tab: 'Books', cells: [], count: pendingCount });

  return { visible, review, unrated, issues, states };
}
