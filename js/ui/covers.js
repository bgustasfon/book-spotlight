// Covers (SPEC 6.2, 6.3). A real cover image sits on top of a stand-in: a cloth book in a
// colour chosen from the title, with the title and author in a serif. The stand-in shows
// while the image loads, and stays if it never does, so a cover never looks broken.
// Sizes use container units (cqw), so one design works on the shelf and in the open book.

import { hashString } from '../shelf.js';

// Book-cloth colours: deep enough that cream foil lettering reads clearly on all of them.
export const CLOTH = [
  { base: '#7b2d2b', foil: '#f3dfb5' }, // oxblood
  { base: '#22406b', foil: '#f0e2bf' }, // navy
  { base: '#2f5a3e', foil: '#f2e3bb' }, // forest
  { base: '#5b3561', foil: '#f4e1c4' }, // plum
  { base: '#1f5c63', foil: '#efe5c8' }, // teal
  { base: '#8a5a1c', foil: '#fbecc8' }, // mustard brown
  { base: '#9a4527', foil: '#fbe7cc' }, // rust
  { base: '#3e4a5c', foil: '#ecdfc0' }, // slate
  { base: '#6a2a3f', foil: '#f5dfc3' }, // burgundy
  { base: '#4f5a2a', foil: '#f1e7c0' }, // olive
  { base: '#2c3157', foil: '#efe3c6' }, // ink
  { base: '#5c4030', foil: '#f4e4c8' }, // walnut
];

export const clothFor = (title) => CLOTH[hashString(String(title).toLowerCase()) % CLOTH.length];

// Title size as a share of cover width, so long titles still fit without being cut off.
export function titleSize(title) {
  const words = String(title).split(/\s+/);
  const longestWord = Math.max(...words.map((w) => w.length));
  const len = String(title).length;
  let size = 15;
  if (len > 12) size = 13;
  if (len > 22) size = 11;
  if (len > 34) size = 9.5;
  if (len > 48) size = 8.5;
  // A single long word must fit on one line (about 0.55 em per letter, 76% of the width free).
  return Math.min(size, 76 / (Math.max(longestWord, 1) * 0.58));
}

export function standInCover(book) {
  const cloth = clothFor(book.title);
  const el = document.createElement('div');
  el.className = 'cover stand-in';
  el.style.setProperty('--cloth', cloth.base);
  el.style.setProperty('--foil', cloth.foil);

  const frame = document.createElement('div');
  frame.className = 'cover-frame';
  const title = document.createElement('div');
  title.className = 'cover-title';
  title.style.fontSize = `${titleSize(book.title).toFixed(2)}cqw`;
  title.textContent = book.title;
  const rule = document.createElement('div');
  rule.className = 'cover-rule';
  const author = document.createElement('div');
  author.className = 'cover-author';
  author.textContent = book.author;

  frame.append(title, rule, author);
  el.append(frame);
  return el;
}

/** book.cover: an image URL, or '' for the stand-in only. */
export function bookCover(book) {
  const el = standInCover(book);
  if (!book.cover) return el;
  const img = document.createElement('img');
  img.className = 'cover-img';
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';
  img.addEventListener('load', () => el.classList.add('has-image'), { once: true });
  img.addEventListener('error', () => img.remove(), { once: true });
  img.src = book.cover;
  el.append(img);
  return el;
}
