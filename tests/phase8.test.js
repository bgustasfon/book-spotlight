import { group, test, assert, assertEqual } from './harness.js';
import {
  SCENES, sceneById, sceneForTab, TOUCH_GAPS, TOUCH_MAX, pickTouchGaps, touchBoxes, touchSeason,
} from '../js/themes.js';
import { resolvePieces, resolveTouches, sceneHasArt, setStudentFiles } from '../js/ui/scene.js';
import { SLOTS, ROW_BOTTOMS_Y } from '../js/config.js';

// Seasons drawn so far in Phase 8. Add each batch here as it lands.
const DRAWN = ['season-christmas', 'season-winter'];

group('Phase 8: seasonal scenes', () => {
  test('drawn seasons have Claude art for every piece; the rest still fall back to No Theme', () => {
    for (const s of SCENES.filter((x) => x.kind === 'season')) {
      assertEqual(s.drawn, DRAWN.includes(s.id), s.id);
    }
    const p = resolvePieces(sceneById('season-christmas'));
    assertEqual(p.background, 'assets/scenes/season-christmas/background.svg');
    assertEqual(p.surfaces, ['top', 'middle', 'bottom'].map((r) => `assets/scenes/season-christmas/surface-${r}.svg`));
    assertEqual(p.extras.map((x) => x.name), ['snow', 'lights']);
    assert(sceneHasArt(sceneById('season-christmas')));
  });

  test('Winter has its window snow and fire, and its touches', () => {
    assertEqual(resolvePieces(sceneById('season-winter')).extras.map((x) => x.name), ['snow', 'fire']);
    assertEqual(resolveTouches(sceneById('season-winter'))[2], 'assets/touches/winter/bottom.svg');
  });

  test('a December day shows the Christmas scene on the Spotlight page', () => {
    const christmas = sceneById('season-christmas');
    assertEqual(sceneForTab('Spotlight', { theme: 'Christmas', seasonHasArt: () => sceneHasArt(christmas) }).id, 'season-christmas');
  });
});

group('Phase 8: genre room touches (9.3)', () => {
  test('there are four gaps per row, each beside a book and on the surface', () => {
    assertEqual(TOUCH_GAPS.map((g) => [g.x, g.width]), [[510, 100], [800, 160], [1120, 160], [1410, 100]]);
  });

  test('a touch never overlaps a book slot and fits a 110 x 110 box', () => {
    for (let g0 = 0; g0 < 4; g0 += 1) {
      for (const box of touchBoxes([g0, g0, g0])) {
        assert(box.size <= TOUCH_MAX);
        assertEqual(box.y + box.size, ROW_BOTTOMS_Y[box.row], 'stands on its row');
        for (const s of SLOTS.filter((slot) => slot.row === box.row)) {
          assert(box.x + box.size <= s.x || box.x >= s.x + s.width, `gap ${g0} clears slot ${s.index}`);
        }
      }
    }
  });

  test('one random gap per row, always a valid gap', () => {
    assertEqual(pickTouchGaps(() => 0), [0, 0, 0]);
    assertEqual(pickTouchGaps(() => 0.9999), [3, 3, 3]);
    let i = 0;
    const seq = [0.1, 0.4, 0.8];
    assertEqual(pickTouchGaps(() => seq[i++]), [0, 1, 3]);
  });

  test('touches only appear in genre rooms, with a theme, and when Seasonal Touches is TRUE', () => {
    const room = sceneById('room-sci-fi');
    assertEqual(touchSeason({ scene: room, theme: 'Christmas', seasonalTouches: true })?.id, 'season-christmas');
    assertEqual(touchSeason({ scene: room, theme: 'Christmas', seasonalTouches: false }), null);
    assertEqual(touchSeason({ scene: room, theme: null, seasonalTouches: true }), null, 'No Theme has none');
    assertEqual(touchSeason({ scene: sceneById('season-christmas'), theme: 'Christmas', seasonalTouches: true }), null, 'not on Spotlight');
  });

  test('touch art: Claude\'s SVGs for drawn seasons, a student file wins, none for undrawn seasons', () => {
    setStudentFiles([]);
    assertEqual(resolveTouches(sceneById('season-christmas')), ['top', 'middle', 'bottom'].map((r) => `assets/touches/christmas/${r}.svg`));
    assertEqual(resolveTouches(sceneById('season-fall')), [null, null, null]);
    setStudentFiles([{ scene: 'touches-christmas', file: 'middle.png' }]);
    assertEqual(resolveTouches(sceneById('season-christmas'))[1], 'assets/touches/christmas/middle.png');
    setStudentFiles([]);
  });
});
