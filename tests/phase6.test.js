import { group, test, assert, assertEqual } from './harness.js';
import {
  SCENES, sceneForTab, sceneById, resolveTheme, activeThemes, parsePreviewDate,
} from '../js/themes.js';
import { parseMonthDay } from '../js/settings.js';
import { resolvePieces, sceneHasArt, setStudentFiles } from '../js/ui/scene.js';
import { cleanCredits, groupCredits } from '../js/ui/credits.js';

const THEME_TYPES = {
  'Back to School': 'Season', Fall: 'Season', Halloween: 'Event', Thanksgiving: 'Event', Christmas: 'Event',
  Winter: 'Season', 'Lunar New Year': 'Event', "Valentine's Day": 'Event', "Presidents' Day": 'Event',
  "St. Patrick's Day": 'Event', Spring: 'Season', 'Earth Day': 'Event', Summer: 'Season',
};
const theme = (name, start, end, on = true) => ({
  name, type: THEME_TYPES[name], on, start: parseMonthDay(start), end: parseMonthDay(end), valid: true,
});
const day = (m, d, y = 2026) => new Date(y, m - 1, d, 10, 0);
const auto = { spotlightTheme: 'Auto Theme', chosenTheme: 'Christmas' };

group('Phase 6: theme resolution (9.2)', () => {
  const calendar = [
    theme('Winter', 'Dec 1', 'Feb 28'),
    theme('Christmas', 'Dec 1', 'Dec 31'),
    theme('Lunar New Year', 'Jan 25', 'Feb 8'),
    theme("Valentine's Day", 'Feb 7', 'Feb 14'),
    theme('Fall', 'Sep 15', 'Nov 30'),
    theme('Halloween', 'Oct 15', 'Oct 31'),
  ];
  test('an active event always beats an active season', () => {
    assertEqual(resolveTheme(auto, calendar, day(12, 10)), 'Christmas');
    assertEqual(resolveTheme(auto, calendar, day(10, 20)), 'Halloween');
  });
  test('a season shows when no event is active', () => {
    assertEqual(resolveTheme(auto, calendar, day(1, 5)), 'Winter');
    assertEqual(resolveTheme(auto, calendar, day(9, 20)), 'Fall');
  });
  test('two events: the shorter range wins', () => {
    // Feb 7 and 8: Valentine's (8 days) beats Lunar New Year (15 days).
    assertEqual(resolveTheme(auto, calendar, day(2, 8)), "Valentine's Day");
    assertEqual(resolveTheme(auto, calendar, day(2, 6)), 'Lunar New Year');
  });
  test('two events of equal length: the later start wins', () => {
    const cal = [theme('Thanksgiving', 'Nov 20', 'Nov 26'), theme('Earth Day', 'Nov 22', 'Nov 28')];
    assertEqual(resolveTheme(auto, cal, day(11, 23)), 'Earth Day');
  });
  test('ranges that cross New Year', () => {
    const cal = [theme('Winter', 'Dec 20', 'Jan 10')];
    assertEqual(resolveTheme(auto, cal, day(12, 31)), 'Winter');
    assertEqual(resolveTheme(auto, cal, day(1, 1, 2027)), 'Winter');
    assertEqual(resolveTheme(auto, cal, day(1, 10, 2027)), 'Winter', 'the end day is included');
    assertEqual(resolveTheme(auto, cal, day(1, 11, 2027)), null);
    assertEqual(resolveTheme(auto, cal, day(12, 19)), null);
  });
  test('themes that are off, or have unreadable dates, are skipped', () => {
    const cal = [theme('Christmas', 'Dec 1', 'Dec 31', false), { ...theme('Halloween', 'Oct 1', 'Oct 31'), valid: false }, theme('Winter', 'Dec 1', 'Feb 28')];
    assertEqual(resolveTheme(auto, cal, day(12, 10)), 'Winter');
    assertEqual(activeThemes(cal, day(10, 10)).length, 0);
  });
  test('nothing active: No Theme', () => {
    assertEqual(resolveTheme(auto, calendar, day(6, 15)), null);
  });
  test('No Theme mode and Seasonal mode', () => {
    assertEqual(resolveTheme({ spotlightTheme: 'No Theme' }, calendar, day(12, 10)), null);
    assertEqual(resolveTheme({ spotlightTheme: 'Seasonal', chosenTheme: 'Fall' }, calendar, day(6, 1)), 'Fall', 'any day of the year');
    const off = [theme('Christmas', 'Dec 1', 'Dec 31', false)];
    assertEqual(resolveTheme({ spotlightTheme: 'Seasonal', chosenTheme: 'Christmas' }, off, day(12, 10)), null, 'Theme Off shows No Theme');
  });
  test('?date= reads YYYY-MM-DD only', () => {
    assertEqual(parsePreviewDate('2026-10-31').getDate(), 31);
    assertEqual([parsePreviewDate('2026-02-30'), parsePreviewDate('Oct 31'), parsePreviewDate(null)], [null, null, null]);
  });
});

group('Phase 6: scenes registry (9.4)', () => {
  test('all 28 scene ids, each with a palette', () => {
    assertEqual(SCENES.length, 28);
    const ids = SCENES.map((s) => s.id);
    for (const id of ['no-theme', 'room-scary-stories', 'season-st-patricks-day', 'season-valentines-day', 'season-presidents-day', 'season-lunar-new-year']) {
      assert(ids.includes(id), id);
    }
    assert(SCENES.every((s) => s.palette.spot && s.palette.signText && s.palette.sign));
  });
  test('seasons hold three touches; No Theme and the rooms are drawn', () => {
    const seasons = SCENES.filter((s) => s.kind === 'season');
    assertEqual(seasons.length, 13);
    assert(seasons.every((s) => s.touches.length === 3));
    // Phase 8 draws seasons a batch at a time; the drawn ones are checked in phase8.test.js.
    // Phase 9's six new rooms are drawn two at a time; the rest are checked in phase9.test.js.
    const NEW_ROOMS = ['room-romance', 'room-historical-fiction', 'room-humor', 'room-manga', 'room-dystopian', 'room-supernatural'];
    assert(SCENES.filter((s) => s.kind !== 'season' && !NEW_ROOMS.includes(s.id)).every((s) => s.drawn));
  });
  test('Spotlight shows a season only once it has art (9.1)', () => {
    assertEqual(sceneForTab('Spotlight', { theme: 'Christmas' }).id, 'no-theme');
    assertEqual(sceneForTab('Spotlight', { theme: 'Christmas', seasonHasArt: () => true }).id, 'season-christmas');
    assertEqual(sceneForTab('Sci-Fi', { theme: 'Christmas', seasonHasArt: () => true }).id, 'room-sci-fi', 'genre tabs keep their room');
  });
  test('?scene= previews any scene on every page', () => {
    assertEqual(sceneForTab('Sports', { preview: 'room-sci-fi' }).id, 'room-sci-fi');
    assertEqual(sceneForTab('Sports', { preview: 'nope' }).id, 'room-sports');
  });
});

group('Phase 6: art pieces (9.5, ASSETS.md)', () => {
  test("Claude's SVGs by default; one shared surface file for No Theme", () => {
    setStudentFiles([]);
    const p = resolvePieces(sceneById('no-theme'));
    assertEqual(p.sign, 'assets/scenes/no-theme/sign.svg');
    assertEqual(p.surfaces, Array(3).fill('assets/scenes/no-theme/surface.svg'));
    const r = resolvePieces(sceneById('room-sci-fi'));
    assertEqual(r.surfaces[2], 'assets/scenes/room-sci-fi/surface-bottom.svg');
    assertEqual(r.extras.map((x) => x.name), ['stars', 'robot']);
  });
  test('a single student piece replaces only that piece', () => {
    setStudentFiles([{ scene: 'room-sci-fi', file: 'sign.png' }]);
    const r = resolvePieces(sceneById('room-sci-fi'));
    assertEqual(r.sign, 'assets/scenes/room-sci-fi/sign.png');
    assertEqual(r.background, 'assets/scenes/room-sci-fi/background.svg');
    assertEqual(resolvePieces(sceneById('room-sports')).sign, 'assets/scenes/room-sports/sign.svg', 'other scenes unchanged');
  });
  test('student formats: .webp beats .png beats .jpg; a shared surface file fills every row', () => {
    setStudentFiles([
      { scene: 'room-sports', file: 'background.jpg' }, { scene: 'room-sports', file: 'background.webp' },
      { scene: 'room-sports', file: 'surface.png' }, { scene: 'room-sports', file: 'surface-top.jpg' },
    ]);
    const r = resolvePieces(sceneById('room-sports'));
    assertEqual(r.background, 'assets/scenes/room-sports/background.webp');
    assertEqual(r.surfaces, ['assets/scenes/room-sports/surface-top.jpg', 'assets/scenes/room-sports/surface.png', 'assets/scenes/room-sports/surface.png']);
  });
  test('a season has no art until Phase 8, unless a student piece arrives', () => {
    setStudentFiles([]);
    assert(!sceneHasArt(sceneById('season-fall')));
    const p = resolvePieces(sceneById('season-fall'));
    assertEqual([p.background, p.sign, p.surfaces.filter(Boolean).length], [null, null, 0], 'placeholders');
    setStudentFiles([{ scene: 'season-fall', file: 'background.png' }]);
    assert(sceneHasArt(sceneById('season-fall')));
    setStudentFiles([]);
  });
});

group('Phase 6: Art by credits (7.5)', () => {
  test('bad entries and non-lists are dropped; file names must be plain', () => {
    assertEqual(cleanCredits({ name: 'x' }), []);
    const c = cleanCredits([{ name: 'Maya R.', piece: 'Background', scene: 'room-sci-fi', file: 'background.png' }, { name: '', piece: 'Sign', scene: 'no-theme' }, { name: 'Al B.', piece: 'Sign', scene: 'no-theme', file: '../x.png' }]);
    assertEqual(c.map((x) => [x.name, x.file]), [['Maya R.', 'background.png'], ['Al B.', '']]);
  });
  test('grouped Spotlight first, rooms in Tab Order, then decorations and seasons; several artists on one piece', () => {
    const groups = groupCredits(cleanCredits([
      { name: 'Jordan T.', piece: 'Snow globe decoration', scene: 'touches-christmas' },
      { name: 'Maya R.', piece: 'Background', scene: 'room-sci-fi' },
      { name: 'Sam K.', piece: 'Sign', scene: 'room-sports' },
      { name: 'Lee P.', piece: 'Background', scene: 'room-sci-fi' },
      { name: 'Ana V.', piece: 'Surface', scene: 'no-theme' },
      { name: 'Bo C.', piece: 'Background', scene: 'season-winter' },
    ]), ['Spotlight', 'Sports', 'Sci-Fi']);
    assertEqual(groups.map((g) => g.title), ['Spotlight page', 'Sports room', 'Sci-Fi room', 'Christmas decorations', 'Winter Spotlight page']);
    assertEqual(groups[2].lines, ['Maya R. and Lee P., Background']);
  });
});
