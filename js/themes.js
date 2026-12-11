// Scenes registry (SPEC 9.4) and theme resolution (9.2). Pure: no DOM, so it can be tested.
// Art pieces are loaded by js/ui/scene.js; this file only says what each scene is made of.

import { SPOTLIGHT } from './shelf.js';
import { TEACHER_PICKS, NEW_TO_SGMS, AUTHOR_SPOTLIGHT, MONTHLY_READ } from './books.js';
import { dayOfYear, rangeDays } from './settings.js';
import { COLUMNS_X, BOOK, SURFACE, ROW_BOTTOMS_Y } from './config.js';

// Motifs are 24 x 24 stroke icons (round caps), drawn in code for the bookmarks.
const MOTIF = {
  star: 'M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
  castle: 'M4 21V9h3v3h2.5V9h5V12H17V9h3v12zM10 21v-4a2 2 0 0 1 4 0v4M4 9V5M20 9V5M4 5l2 1-2 1',
  rocket: 'M12 3c3.5 2.5 5 6.5 4 11h-8c-1-4.5.5-8.5 4-11zM8 14l-3 3v3l4-2M16 14l3 3v3l-4-2M10.5 18.5L12 21l1.5-2.5M12 8.5v.5',
  magnifier: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.3 15.3L20.5 20.5M8 9.5a3 3 0 0 1 2.5-2.5',
  ghost: 'M5.5 20V11a6.5 6.5 0 0 1 13 0v9l-2.2-1.6-2.1 1.6-2.2-1.6-2.2 1.6-2.1-1.6zM9.5 10.5v1M14.5 10.5v1',
  house: 'M3.5 11L12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  bubble: 'M4 5h16v10H11l-4.5 4v-4H4zM8 9h8M8 12h5',
  column: 'M4 20.5h16M5.5 18h13M7 18V9M12 18V9M17 18V9M4 8.5L12 4l8 4.5z',
  ball: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM3.8 10c3 1.5 5 4.5 5.4 9.8M20.2 10c-3 1.5-5 4.5-5.4 9.8M7 5c2 2 8 2 10 0',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.3 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  hourglass: 'M6.5 3.5h11M6.5 20.5h11M8 3.5v2c0 3 8 3.5 8 6.5s-8 3.5-8 6.5v2M16 3.5v2c0 3-8 3.5-8 6.5s8 3.5 8 6.5v2M10 18.5h4',
  smile: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM8 13.5c1 2 2.4 3 4 3s3-1 4-3M9 9.5v1M15 9.5v1',
  blossom: blossomPath(),
  ruins: 'M3.5 20.5h17M5 20.5V11h4v9.5M9 20.5V7l2.5-1.5 1.5 2.5-1 1.5 1 1.5V20.5M14 20.5v-7l2-1 1 1.5 1.5-.5v7M6.5 13.5v1M6.5 16.5v1',
  apple: 'M12 7.6c-1.5-1.2-3.6-1.6-5.2-.6C4.5 8.4 4.3 12 5.6 15c1.2 2.9 3.4 5.4 5.2 4.8.5-.2.8-.3 1.2-.3s.7.1 1.2.3c1.8.6 4-1.9 5.2-4.8 1.3-3 1.1-6.6-1.2-8.1-1.6-1-3.7-.6-5.2.6zM12 7.6c0-1.6.5-3 1.6-4.1M13.2 5.2c1.1-1.4 2.9-1.8 4.4-1.3-.6 1.5-2.4 2.3-4.4 1.3',
  moon: 'M14.5 4a8 8 0 1 0 5.5 13 6.5 6.5 0 0 1-5.5-13zM6 3.5v4M4 5.5h4M18 9v2.5M16.75 10.25h2.5',
  // Phase 11 tabs.
  quill: 'M19.5 3.5C13 4.5 8.5 9 7 16.5l-2.5 4M19.5 3.5c-1 5.5-4.5 9.5-10 11.5M19.5 3.5l-6 2.5M16.5 9l-5 1.5',
  paw: 'M12 12.5c-3 0-5.5 2.6-5.5 5S9 20.5 12 20.5s5.5-.8 5.5-3-2.5-5-5.5-5zM4.3 10a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0M8 5.8a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0M12.4 5.8a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0M16.1 10a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0',
  pen: 'M12 3l5 6-3 8.5h-4L7 9zM12 3v7.5M11 11.5a1 1 0 1 0 2 0 1 1 0 1 0-2 0M10 17.5v3h4v-3',
  calendar: 'M4 6h16v14.5H4zM4 10.5h16M8 3.5v4.5M16 3.5v4.5M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2',
};

// Five rounded petals around the centre, for the Manga bookmark.
function blossomPath() {
  const pt = (r, a) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
  let d = '';
  for (let k = 0; k < 5; k += 1) {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
    d += `M12 12Q${pt(9, a - 0.55)} ${pt(8.5, a)}Q${pt(9, a + 0.55)} 12 12z`;
  }
  return `${d}M12 10.6v2.8`;
}

/**
 * Each scene:
 *   id: the art folder in assets/scenes/, kind: room | noTheme | season, tab (rooms and No Theme)
 *   palette:
 *     wallTop / wallBottom: placeholder background wash
 *     plank / plankEdge: placeholder surfaces, and the tent card outline
 *     sign / signText: placeholder sign panel and the Banner Title colour on the sign art
 *     spot: the tent card tint (8.10)
 *     accent: the bookmark colour when its tab is selected (7.3)
 *   surfaces: 'single' (one surface file on every row) or 'rows' (surface-top, -middle, -bottom)
 *   stand: where each row's standing edge is, as a fraction down the surface image (9.5).
 *     Claude's SVGs put it at the top (0). Set it here if a student's drawing needs it.
 *   extras: [{ name, x, y, width, height, motion, front, clip }] in stage pixels. motion is a CSS class
 *     in css/scenes.css; front: true draws it in front of the surfaces (behind the books); clip: true
 *     keeps the moving art inside its box; fade: true (with clip) softens the box's top and bottom edges.
 *   drawn: true once Claude's SVGs exist for every piece. For seasons this also covers the three
 *     genre room touches in assets/touches/<touchFolder>/ (Phase 8).
 *   theme / touches (seasons): the theme name and its three genre room touches (Phase 8).
 */
const S0 = [0, 0, 0];

export const SCENES = [
  { id: 'no-theme', kind: 'noTheme', tab: SPOTLIGHT, name: 'Spotlight', motif: 'star',
    palette: { wallTop: '#efe3cf', wallBottom: '#c9ad86', plank: '#8a5a35', plankEdge: '#5e3b21', sign: '#5b3b25', signText: '#fbefd9', spot: '#e8c27a', accent: '#f1e2bd' },
    drawn: true, surfaces: 'single', stand: S0,
    extras: [{ name: 'motes', x: 1420, y: 120, width: 420, height: 640, motion: 'twinkle' }] },
  { id: 'room-adventure-fantasy', kind: 'room', tab: 'Adventure & Fantasy', name: 'Adventure & Fantasy', motif: 'castle',
    palette: { wallTop: '#dfe9d8', wallBottom: '#9fb48e', plank: '#7b6a55', plankEdge: '#524536', sign: '#3f5f3a', signText: '#f6f1df', spot: '#b9d39a', accent: '#5fae6e' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'dragon-tail', x: 1560, y: 338, width: 260, height: 200, motion: 'sway', clip: true },
      { name: 'sparkles', x: 80, y: 140, width: 380, height: 600, motion: 'twinkle' },
    ] },
  { id: 'room-sci-fi', kind: 'room', tab: 'Sci-Fi', name: 'Sci-Fi', motif: 'rocket',
    palette: { wallTop: '#1d2a4a', wallBottom: '#3c4f80', plank: '#8592ad', plankEdge: '#4d5872', sign: '#14203d', signText: '#d9f2ff', spot: '#9ad1f0', accent: '#5aa7f0' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'stars', x: 1500, y: 140, width: 360, height: 360, motion: 'drift-across' },
      { name: 'robot', x: 40, y: 770, width: 150, height: 150, motion: 'roll' },
    ] },
  { id: 'room-mystery-thrillers', kind: 'room', tab: 'Mystery & Thrillers', name: 'Mystery & Thrillers', motif: 'magnifier',
    palette: { wallTop: '#3a3346', wallBottom: '#6b5d74', plank: '#6e4e36', plankEdge: '#45301f', sign: '#2a2433', signText: '#f1e6c8', spot: '#c3b2d9', accent: '#9b7fd6' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'rain', x: 1520, y: 170, width: 300, height: 400, motion: 'drift-down', clip: true },
      { name: 'spotlight', x: 0, y: 0, width: 1920, height: 930, motion: 'sweep' },
    ] },
  // Horror, Realistic Fiction and Non-Fiction were Scary Stories, Real Life and True Stories before
  // Phase 9. Their folders keep the old names so the art and any student credits keep working.
  { id: 'room-scary-stories', kind: 'room', tab: 'Horror', name: 'Horror', motif: 'ghost',
    palette: { wallTop: '#3b3a32', wallBottom: '#6d5f4b', plank: '#5a4632', plankEdge: '#382a1d', sign: '#2b2620', signText: '#f3d9a8', spot: '#e3b07c', accent: '#e07b3c' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'ghost', x: 1640, y: 420, width: 200, height: 240, motion: 'peek', clip: true },
      { name: 'flames', x: 100, y: 230, width: 300, height: 120, motion: 'flicker' },
    ] },
  { id: 'room-real-life', kind: 'room', tab: 'Realistic Fiction', name: 'Realistic Fiction', motif: 'house',
    palette: { wallTop: '#fbeee6', wallBottom: '#f0c9b4', plank: '#c79a6f', plankEdge: '#8f6845', sign: '#a8506a', signText: '#fff4f0', spot: '#f4b6c6', accent: '#e66b93' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [{ name: 'curtain', x: 1466, y: 96, width: 140, height: 560, motion: 'sway' }] },
  { id: 'room-graphic-novels', kind: 'room', tab: 'Graphic Novels', name: 'Graphic Novels', motif: 'bubble',
    palette: { wallTop: '#fff3c9', wallBottom: '#ffd36e', plank: '#3e8fd0', plankEdge: '#245d8c', sign: '#c8352a', signText: '#fff8e1', spot: '#ffd36e', accent: '#ec5240' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'zap', x: 130, y: 300, width: 260, height: 220, motion: 'pop' },
      { name: 'boom', x: 1540, y: 520, width: 280, height: 240, motion: 'pop' },
    ] },
  { id: 'room-true-stories', kind: 'room', tab: 'Non-Fiction', name: 'Non-Fiction', motif: 'column',
    palette: { wallTop: '#efeae2', wallBottom: '#cfc4b3', plank: '#b9ab93', plankEdge: '#857862', sign: '#5d4a33', signText: '#f7ecd6', spot: '#d9c39a', accent: '#c4975a' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [{ name: 'light', x: 0, y: 0, width: 1920, height: 930, motion: 'glow' }] },
  { id: 'room-sports', kind: 'room', tab: 'Sports', name: 'Sports', motif: 'ball',
    palette: { wallTop: '#d9e8ec', wallBottom: '#8fb0bb', plank: '#a9b3b8', plankEdge: '#6c777d', sign: '#1f5d66', signText: '#eefaf8', spot: '#9fd6cd', accent: '#2fb3a1' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [] },
  // Phase 9 rooms, drawn in steps 9.3 to 9.5.
  // Romance and Historical Fiction were drawn in 9.3, Humor and Manga in 9.4, Dystopian and Supernatural in 9.5.
  { id: 'room-romance', kind: 'room', tab: 'Romance', name: 'Romance', motif: 'heart',
    palette: { wallTop: '#fde8e4', wallBottom: '#f2b8b5', plank: '#c99a7a', plankEdge: '#8f6447', sign: '#9e2f45', signText: '#fff1f3', spot: '#f7b5b0', accent: '#c9304f' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'lights', x: 0, y: 0, width: 1920, height: 160, motion: 'twinkle' },
      { name: 'hearts', x: 1458, y: 120, width: 70, height: 480, motion: 'sway' },
    ] },
  { id: 'room-historical-fiction', kind: 'room', tab: 'Historical Fiction', name: 'Historical Fiction', motif: 'hourglass',
    palette: { wallTop: '#e9dcc0', wallBottom: '#c9b48a', plank: '#6d4a2c', plankEdge: '#43291a', sign: '#3d2a1a', signText: '#f1dfb4', spot: '#d8bf8a', accent: '#a65a3a' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'pendulum', x: 170, y: 380, width: 100, height: 320, motion: 'sway', clip: true },
      { name: 'lamps', x: 400, y: 170, width: 1120, height: 200, motion: 'glow' },
    ] },
  { id: 'room-humor', kind: 'room', tab: 'Humor', name: 'Humor', motif: 'smile',
    palette: { wallTop: '#e9f7d4', wallBottom: '#a9dc6a', plank: '#f08a3c', plankEdge: '#b05a1c', sign: '#6a2f8f', signText: '#fff6e0', spot: '#c8ec8f', accent: '#9ccc3c' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'balloons', x: 1500, y: 130, width: 360, height: 570, motion: 'sway-tied' },
      { name: 'jack', x: 160, y: 545, width: 140, height: 200, motion: 'pop' },
    ] },
  { id: 'room-manga', kind: 'room', tab: 'Manga', name: 'Manga', motif: 'blossom',
    palette: { wallTop: '#fbf4ee', wallBottom: '#e7d3cf', plank: '#a8835e', plankEdge: '#6e5238', sign: '#22223a', signText: '#ffffff', spot: '#f6c6d3', accent: '#5c6bc0' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      // behind: the poster frame (scene x 1516 to 1854, y 146 to 484), so petals fall behind it.
      { name: 'petals', x: 1480, y: 140, width: 420, height: 400, motion: 'snowfall', clip: true, fade: true, behind: { x: 1516, y: 146, width: 338, height: 338 } },
      { name: 'lantern', x: 470, y: 30, width: 80, height: 200, motion: 'sway' },
    ] },
  { id: 'room-dystopian', kind: 'room', tab: 'Dystopian', name: 'Dystopian', motif: 'ruins',
    palette: { wallTop: '#4a4d47', wallBottom: '#7b7d6c', plank: '#6b6a60', plankEdge: '#3e3d36', sign: '#262622', signText: '#e8e2c4', spot: '#c9c08a', accent: '#c2b04a' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'light', x: 410, y: 34, width: 160, height: 160, motion: 'flicker' },
      { name: 'vines', x: 1462, y: 56, width: 120, height: 380, motion: 'sway' },
    ] },
  { id: 'room-supernatural', kind: 'room', tab: 'Supernatural', name: 'Supernatural', motif: 'moon',
    palette: { wallTop: '#1f2340', wallBottom: '#3d3f6e', plank: '#5b4a6e', plankEdge: '#382c47', sign: '#16182e', signText: '#dff8f4', spot: '#a9e6dc', accent: '#7be0d0' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'candles', x: 1530, y: 170, width: 340, height: 200, motion: 'bob' },
      { name: 'spirits', x: 70, y: 260, width: 360, height: 500, motion: 'drift-across' },
    ] },
  // Phase 11 rooms (Brad 2026-12-11): a cafe with a writer's nook, the Wildcats welcome hall,
  // a book signing and a featured display.
  { id: 'room-novels-in-verse', kind: 'room', tab: 'Novels in Verse', name: 'Novels in Verse', motif: 'quill',
    palette: { wallTop: '#f4e6d4', wallBottom: '#d9b99a', plank: '#a8714a', plankEdge: '#6e4630', sign: '#5a3a2a', signText: '#fff6ea', spot: '#f2c46d', accent: '#3f7f7a' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'glow', x: 60, y: 100, width: 390, height: 140, motion: 'glow' },
      { name: 'steam', x: 253, y: 462, width: 70, height: 120, motion: 'flicker' },
    ] },
  { id: 'room-new-to-sgms', kind: 'room', tab: NEW_TO_SGMS, name: 'New to SGMS', motif: 'paw',
    palette: { wallTop: '#e9e1f4', wallBottom: '#b9a6d6', plank: '#5b2a9d', plankEdge: '#17121c', sign: '#17121c', signText: '#fbf8ff', spot: '#c9b3ee', accent: '#6c3fb4' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'pennants', x: 1490, y: 250, width: 400, height: 62, motion: 'sway' },
      { name: 'sparkles', x: 1560, y: 600, width: 230, height: 170, motion: 'twinkle' },
    ] },
  // nameplate: the easel's board, where the kiosk writes "Meet the Author" and the Author Spotlight name.
  { id: 'room-author-spotlight', kind: 'room', tab: AUTHOR_SPOTLIGHT, name: 'Author Spotlight', motif: 'pen',
    palette: { wallTop: '#f3e4d8', wallBottom: '#caa694', plank: '#8a5a3a', plankEdge: '#5a3a24', sign: '#26324f', signText: '#fff4e4', spot: '#e7b84f', accent: '#9e2b3a' },
    drawn: true, surfaces: 'rows', stand: S0,
    nameplate: { x: 108, y: 328, width: 284, height: 244 },
    extras: [
      { name: 'beam', x: 60, y: 80, width: 380, height: 520, motion: 'glow' },
      { name: 'flashes', x: 1520, y: 60, width: 360, height: 130, motion: 'twinkle' },
    ] },
  { id: 'room-monthly-read', kind: 'room', tab: MONTHLY_READ, name: 'Monthly Read', motif: 'calendar',
    palette: { wallTop: '#e2f0ee', wallBottom: '#9ccac4', plank: '#b98a5e', plankEdge: '#7c5636', sign: '#14504c', signText: '#fffaf0', spot: '#f0b63c', accent: '#1f6f6a' },
    drawn: true, surfaces: 'rows', stand: S0,
    extras: [
      { name: 'page', x: 80, y: 262, width: 340, height: 96, motion: 'sway' },
      { name: 'sparkles', x: 1565, y: 215, width: 250, height: 170, motion: 'twinkle' },
    ] },
  ...[
    ['Back to School', ['Red apple', 'Ruler', 'Welcome Back! sticky note'], ['#f3ead2', '#c9b98e', '#8a5a35', '#5e3b21', '#2f4a3a', '#f6f1df', '#f2d98a']],
    ['Fall', ['Maple leaf', 'Acorn', 'Scarecrow on a post'], ['#f7d9a8', '#d98a4a', '#8a5a35', '#5e3b21', '#7a3416', '#fff1dc', '#f0b26a']],
    ['Thanksgiving', ['Ear of corn', 'Gourd', 'Tiny turkey'], ['#f3dfc0', '#b88452', '#7a4f2c', '#4f321b', '#6b3a1f', '#fbefd9', '#e8b36a']],
    ['Halloween', ['Bat', 'Pumpkin', 'Candy corn'], ['#3b3350', '#5d4a6b', '#4e3a2a', '#2e2118', '#2a2033', '#ffb347', '#f29b4b']],
    ['Christmas', ['Snow globe', 'Candy cane', 'Ornament'], ['#356752', '#2f5d4a', '#8a5a35', '#5e3b21', '#a3262a', '#fff4e6', '#f4cfc6'], {
      extras: [
        { name: 'snow', x: 104, y: 164, width: 312, height: 292, motion: 'snowfall', clip: true },
        { name: 'lights', x: 1420, y: 140, width: 540, height: 760, motion: 'twinkle' },
      ] }],
    ['Winter', ['Knitted hat', 'Mittens', 'Snowflake ornament'], ['#e6eef6', '#c9d8e6', '#9a8574', '#6a5748', '#2c4a6b', '#f2f8ff', '#bcd6ee'], {
      extras: [
        { name: 'snow', x: 500, y: 162, width: 920, height: 210, motion: 'snowfall', clip: true },
        { name: 'fire', x: 640, y: 688, width: 640, height: 180, motion: 'flicker' },
      ] }],
    ['Lunar New Year', ['Red lantern', 'Orange', 'Paper fan'], ['#f6d7c3', '#c0392b', '#6b2a1a', '#401810', '#8f1d1d', '#ffd978', '#f5b971']],
    ["Valentine's Day", ['Teddy bear holding a heart', 'Candy heart', 'Envelope with a heart seal'], ['#fde6ec', '#f3a9bd', '#f4f0ee', '#c9a9b1', '#b8325a', '#fff3f6', '#f7b8c8']],
    ["Presidents' Day", ['Flag', 'Bald eagle', 'Liberty Bell'], ['#e8ecf3', '#9fb0cc', '#8a5a35', '#5e3b21', '#1f3566', '#f4f7ff', '#c9d4ea']],
    ["St. Patrick's Day", ['Four-leaf clover', 'Gold coin', 'Green hat'], ['#e3f1dc', '#8fc27d', '#7a5a3a', '#4f3a24', '#256b3a', '#f3fbef', '#b6dca2']],
    ['Spring', ['Tulip', 'Watering can', 'Butterfly'], ['#eef7e8', '#b9dca7', '#a77d55', '#6f5236', '#4f7a3a', '#fbfff4', '#f7c6d9']],
    ['Earth Day', ['Solar panel', 'Recycling symbol', 'Globe'], ['#e4f3fb', '#9fd0b0', '#8a6a48', '#5a432c', '#2f6b4a', '#f2fff6', '#a9dcbc']],
    ['Summer', ['Sunscreen', 'Beach ball', 'Sun wearing sunglasses'], ['#dff4fb', '#7fd0e8', '#d7b48a', '#a07f58', '#1f7a99', '#f4fcff', '#ffe08a']],
  ].map(([theme, touches, [wallTop, wallBottom, plank, plankEdge, sign, signText, spot], art]) => ({
    id: `season-${slug(theme)}`, kind: 'season', theme, name: theme, touches, touchFolder: slug(theme),
    palette: { wallTop, wallBottom, plank, plankEdge, sign, signText, spot, accent: '#f1e2bd' },
    // A season is drawn once its fourth entry (art) is filled in: its extras, with the scene and
    // the three touches all drawn together in Phase 8.
    drawn: Boolean(art), surfaces: 'rows', stand: S0, extras: art?.extras ?? [],
  })),
];

function slug(name) {
  return name.toLowerCase().replace(/['.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const BY_ID = new Map(SCENES.map((s) => [s.id, s]));
const BY_TAB = new Map(SCENES.filter((s) => s.tab).map((s) => [s.tab, s]));
const BY_THEME = new Map(SCENES.filter((s) => s.theme).map((s) => [s.theme, s]));

export const sceneById = (id) => BY_ID.get(id) ?? null;
export const sceneForTheme = (theme) => BY_THEME.get(theme) ?? null;
export const NO_THEME = BY_ID.get('no-theme');

/**
 * The scene a page shows (9.1). theme: the active theme name or null. seasonHasArt(id): whether
 * a seasonal folder has any art yet; until Phase 8 it has none, so Spotlight stays No Theme.
 * preview: a scene id from ?scene=, shown on every page.
 */
export function sceneForTab(tab, { theme = null, seasonHasArt = () => false, preview = null } = {}) {
  // Teacher Picks has no room of its own: it uses the Spotlight page's scene with an apple bookmark.
  if (tab === TEACHER_PICKS) return { ...sceneForTab(SPOTLIGHT, { theme, seasonHasArt, preview }), motif: 'apple' };
  if (preview && BY_ID.has(preview)) return BY_ID.get(preview);
  if (tab !== SPOTLIGHT && BY_TAB.has(tab)) return BY_TAB.get(tab);
  const season = theme && BY_THEME.get(theme);
  return season && seasonHasArt(season.id) ? season : NO_THEME;
}

export const motifPath = (name) => MOTIF[name] ?? MOTIF.star;

// ---------- Genre room touches (9.3) ----------

// The gaps beside the books on every row: outside the first and last columns (still on the
// surface) and between columns. A decoration stands in one of these, so it never covers a cover.
const SURFACE_LEFT = SURFACE.centreX - SURFACE.width / 2;
const BOOK_EDGES = [SURFACE_LEFT, ...COLUMNS_X.flatMap((cx) => [cx - BOOK.width / 2, cx + BOOK.width / 2]),
  SURFACE_LEFT + SURFACE.width];
export const TOUCH_GAPS = [0, 2, 4, 6].map((i) => ({
  x: (BOOK_EDGES[i] + BOOK_EDGES[i + 1]) / 2, width: BOOK_EDGES[i + 1] - BOOK_EDGES[i],
}));
export const TOUCH_MAX = 110;
const TOUCH_MARGIN = 4; // clear space on each side, so a decoration never touches a cover

/** One random gap per row (top, middle, bottom). */
export function pickTouchGaps(random = Math.random) {
  return ROW_BOTTOMS_Y.map(() => Math.min(TOUCH_GAPS.length - 1, Math.floor(random() * TOUCH_GAPS.length)));
}

/** Square boxes, standing on each row's surface, that fit their gap (at most 110 x 110). */
export function touchBoxes(gaps) {
  return gaps.map((g, row) => {
    const gap = TOUCH_GAPS[g];
    const size = Math.min(TOUCH_MAX, gap.width - 2 * TOUCH_MARGIN);
    return { row, x: gap.x - size / 2, y: ROW_BOTTOMS_Y[row] - size, size };
  });
}

/**
 * The season whose touches a page shows, or null (9.1, 9.2): only genre rooms, only while a
 * theme is active (No Theme never has one) and only when Seasonal Touches is TRUE.
 */
export function touchSeason({ scene, theme, seasonalTouches }) {
  if (scene?.kind !== 'room' || !theme || !seasonalTouches) return null;
  return BY_THEME.get(theme) ?? null;
}

// ---------- Theme resolution (9.2) ----------

const today = (date) => ({ month: date.getMonth() + 1, day: date.getDate() });

// Themes that are On, readable, and include this date (ranges may wrap past New Year).
export function activeThemes(themes, date) {
  const d = dayOfYear(today(date));
  return (themes ?? []).filter((t) => t.on && t.valid && rangeDays(t.start, t.end).has(d));
}

/**
 * The active theme name, or null for No Theme.
 * settings: { spotlightTheme, chosenTheme }. themes: the calendar from parseThemeCalendar.
 */
export function resolveTheme(settings, themes, date) {
  if (settings.spotlightTheme === 'No Theme') return null;
  if (settings.spotlightTheme === 'Seasonal') {
    const chosen = (themes ?? []).find((t) => t.name === settings.chosenTheme);
    // A Chosen Theme with its On box unticked shows No Theme [Theme Off]. One missing from the
    // calendar has no On box to tick, so it is treated the same way.
    return chosen?.on ? chosen.name : null;
  }
  const active = activeThemes(themes, date);
  const events = active.filter((t) => t.type === 'Event');
  if (events.length) {
    // Shortest event wins; equal lengths go to the later start.
    const len = (t) => rangeDays(t.start, t.end).size;
    events.sort((a, b) => len(a) - len(b) || dayOfYear(b.start) - dayOfYear(a.start));
    return events[0].name;
  }
  return active.find((t) => t.type === 'Season')?.name ?? null;
}

/** ?date=YYYY-MM-DD for previewing a day's theme. Returns a local Date or null. */
export function parsePreviewDate(text) {
  const m = String(text ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}
