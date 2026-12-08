import { group, test, assert, assertEqual, assertClose } from './harness.js';
import {
  STAGE, BOOK, SLOTS, SIGN_AREA, BOTTOM_BAR, SURFACE, ROW_BOTTOMS_Y, STORAGE_PREFIX,
} from '../js/config.js';
import { computeStageTransform } from '../js/ui/stage.js';
import { load, save, remove } from '../js/storage.js';
import { STRINGS } from '../js/strings.js';

const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

group('Stage scaling (SPEC 7.1)', () => {
  test('1920 x 1080 is drawn at full size with no letterbox', () => {
    const t = computeStageTransform(1920, 1080);
    assertEqual([t.scale, t.offsetX, t.offsetY], [1, 0, 0]);
  });

  test('1366 x 768 scales down and stays 16:9', () => {
    const t = computeStageTransform(1366, 768);
    assertClose(t.scale, 768 / 1080, 1e-9, 'scale');
    assertClose(t.offsetY, 0, 1e-9, 'offsetY');
    assert(t.offsetX >= 0, 'stage should fit inside the window width');
  });

  test('a square window letterboxes top and bottom, centred', () => {
    const t = computeStageTransform(1000, 1000);
    assertClose(t.scale, 1000 / 1920, 1e-9, 'scale');
    assertClose(t.offsetX, 0, 1e-9, 'offsetX');
    assertClose(t.offsetY, (1000 - 1080 * t.scale) / 2, 1e-9, 'offsetY');
  });

  test('a very wide window letterboxes left and right, centred', () => {
    const t = computeStageTransform(3440, 1080);
    assertClose(t.scale, 1, 1e-9, 'scale');
    assertClose(t.offsetX, (3440 - 1920) / 2, 1e-9, 'offsetX');
  });
});

group('Slot layout (SPEC 7.2)', () => {
  test('there are nine slots', () => assertEqual(SLOTS.length, 9));

  test('books are 2:3', () => assertClose(BOOK.width / BOOK.height, 2 / 3, 1e-9));

  test('no two slots overlap', () => {
    for (let i = 0; i < SLOTS.length; i += 1) {
      for (let j = i + 1; j < SLOTS.length; j += 1) {
        assert(!overlaps(SLOTS[i], SLOTS[j]), `slot ${i + 1} overlaps slot ${j + 1}`);
      }
    }
  });

  test('slots stay clear of the sign area and the bottom bar', () => {
    SLOTS.forEach((s) => {
      assert(!overlaps(s, SIGN_AREA), `slot ${s.index + 1} overlaps the sign`);
      assert(!overlaps(s, BOTTOM_BAR), `slot ${s.index + 1} overlaps the bottom bar`);
    });
  });

  test('every slot sits on its row stand line', () => {
    SLOTS.forEach((s) => assertEqual(s.y + s.height, ROW_BOTTOMS_Y[s.row], `slot ${s.index + 1}`));
  });

  test('every slot is on the stage and inside the surface width', () => {
    const left = SURFACE.centreX - SURFACE.width / 2;
    SLOTS.forEach((s) => {
      assert(s.x >= left && s.x + s.width <= left + SURFACE.width, `slot ${s.index + 1} hangs off the surface`);
      assert(s.y >= 0 && s.y + s.height <= STAGE.height, `slot ${s.index + 1} is off the stage`);
    });
  });

  test('bottom bar is tall enough for touch (at least 90 px)', () => assert(BOTTOM_BAR.height >= 90));
});

group('Storage (SPEC 12)', () => {
  test('saves and loads JSON under the bookspotlight: prefix', () => {
    save('__test', { a: 1 });
    assertEqual(load('__test'), { a: 1 });
    assertEqual(JSON.parse(window.localStorage.getItem(`${STORAGE_PREFIX}__test`)), { a: 1 });
    remove('__test');
    assertEqual(load('__test', 'gone'), 'gone');
  });

  test('corrupt stored values fall back to the default', () => {
    window.localStorage.setItem(`${STORAGE_PREFIX}__bad`, '{not json');
    assertEqual(load('__bad', 42), 42);
    remove('__bad');
  });
});

group('Copy rules (SPEC 15)', () => {
  test('no em dashes in on-screen text', () => {
    const texts = [];
    const walk = (v) => {
      if (typeof v === 'string') texts.push(v);
      // Card text builders take different arguments, so check their source, which holds the wording.
      else if (typeof v === 'function') texts.push(String(v));
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(STRINGS);
    texts.forEach((t) => assert(!t.includes('—'), `em dash in "${t}"`));
  });
});
