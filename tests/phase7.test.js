import { group, test, assert, assertEqual } from './harness.js';
import { createSound, volumeLevel, SOUNDS } from '../js/sound.js';
import { parseSettings } from '../js/settings.js';
import { toCards } from '../js/flags.js';
import { formatLeft } from '../js/panelState.js';
import { STRINGS } from '../js/strings.js';

// A stand-in for the browser's Audio: records what was played and can fail like a missing file.
function fakeAudio({ fail = false } = {}) {
  const made = [];
  const makeAudio = (url) => {
    const listeners = {};
    const a = {
      url,
      plays: 0,
      volume: 1,
      currentTime: 5,
      addEventListener: (type, fn) => { listeners[type] = fn; },
      play() {
        a.plays += 1;
        if (fail) {
          listeners.error?.();
          return Promise.reject(new Error('missing'));
        }
        return Promise.resolve();
      },
    };
    made.push(a);
    return a;
  };
  return { made, makeAudio };
}

group('Phase 7: sounds (SPEC 13)', () => {
  test('the files are page-flip on open and whoosh on close', () => {
    assertEqual(SOUNDS, { open: 'assets/sounds/page-flip.mp3', close: 'assets/sounds/whoosh.mp3' });
  });
  test('Sound off (the default): nothing plays and no file is even loaded', () => {
    const { made, makeAudio } = fakeAudio();
    const s = createSound({ getSwitches: () => ({ sound: false, volume: 70 }), makeAudio });
    s.warm();
    assertEqual([s.play('open'), made.length], [false, 0]);
  });
  test('Sound on: plays from the start at the panel volume', () => {
    const { made, makeAudio } = fakeAudio();
    const s = createSound({ getSwitches: () => ({ sound: true, volume: 40 }), makeAudio });
    assert(s.play('close'));
    assertEqual([made[0].url, made[0].volume, made[0].currentTime, made[0].plays], [SOUNDS.close, 0.4, 0, 1]);
    s.play('close');
    assertEqual(made.length, 1, 'one player per sound, reused');
  });
  test('a missing file plays nothing, throws nothing, and is not tried again', async () => {
    const { made, makeAudio } = fakeAudio({ fail: true });
    const s = createSound({ getSwitches: () => ({ sound: true, volume: 70 }), makeAudio });
    s.play('open');
    await Promise.resolve();
    assert(s.isMissing('open'));
    assertEqual(s.play('open'), false);
    assertEqual(made[0].plays, 1);
  });
  test('volume is clamped to 0 to 1', () => {
    assertEqual([volumeLevel(0), volumeLevel(100), volumeLevel(150), volumeLevel(-5), volumeLevel('x')], [0, 1, 1, 0, 0.7]);
  });
});

group('Phase 7: spec check fixes', () => {
  test('Seasonal with a Chosen Theme missing from the calendar raises Theme Off at the Chosen Theme cell', () => {
    const rows = [
      ['', 'Spotlight Theme', 'Seasonal', '', 'Theme', 'On', 'Start', 'End'],
      ['', 'Chosen Theme', 'Christmas', '', 'Halloween', 'TRUE', 'Oct 1', 'Oct 31'],
    ];
    const { issues } = parseSettings(rows);
    assertEqual(issues.map((i) => [i.type, i.cells[0]]), [['themeOff', 'C2']]);
    const [card] = toCards(issues);
    assert(card.top.includes("isn't in the Theme Calendar"), card.top);
  });
  test('pause time units come from strings.js', () => {
    assertEqual(formatLeft(80 * 60000, STRINGS.panel.units), '1 h 20 min');
    assertEqual(formatLeft(49 * 60000 - 1, STRINGS.panel.units), '49 min');
  });
});
