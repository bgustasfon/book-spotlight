// Turns parsing issues into Things to Check cards (SPEC 10).
// books.js and settings.js detect problems; this module only words and locates them.

import { STRINGS } from './strings.js';

// Setting keys -> the label the librarian sees in the sheet.
const SETTING_LABELS = {
  bannerTitle: 'Banner Title',
  newRibbonDays: 'New Ribbon Days',
  idleResetMin: 'Idle Reset',
  openBookCloseMin: 'Open Book Auto-Close',
  refreshEveryMin: 'Shelf Refresh Every',
  booksRefreshed: 'Books Refreshed',
  pauseLengthMin: 'Pause Length',
  emptySpotCooldownMin: 'Empty Spot Animation Cooldown',
  surpriseEveryMin: 'Surprise Pick Changes Every',
  surpriseChance: 'Surprise Pick Chance',
  saying1: 'Saying 1',
  saying2: 'Saying 2',
  saying3: 'Saying 3',
  saying4: 'Saying 4',
  saying5: 'Saying 5',
};

export const settingLabel = (key) => SETTING_LABELS[key] ?? key;

// Stable id: flag type plus where it is, so "seen" survives a re-sync (SPEC 10).
export function cardId(issue) {
  const where = issue.rows ? `rows ${issue.rows.join(',')}` : (issue.cells ?? []).join(',');
  return `${issue.type}:${issue.tab}:${where}`;
}

export function toCard(issue) {
  const s = STRINGS.flags;
  const detail = { ...issue, label: settingLabel(issue.setting) };
  let bottom;
  if (issue.type === 'summaryNeedsApproval' && issue.why === 'pending') bottom = s.where.review;
  else if (issue.rows) bottom = s.where.rows(issue.rows, issue.tab);
  else if (!issue.cells?.length && issue.row) bottom = s.where.rows([issue.row], issue.tab);
  else bottom = s.where.cell(issue.cells ?? [], issue.tab);
  const middle = s.middle[issue.type];
  return {
    id: cardId(issue),
    type: issue.type,
    name: s.names[issue.type],
    top: s.top[issue.type](detail),
    middle: typeof middle === 'function' ? middle(detail) : middle,
    bottom,
    tab: issue.tab,
    cells: issue.cells ?? [],
    rows: issue.rows ?? [],
  };
}

export function toCards(issues) {
  const seen = new Set();
  const cards = [];
  for (const issue of issues) {
    const card = toCard(issue);
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    cards.push(card);
  }
  return cards;
}
