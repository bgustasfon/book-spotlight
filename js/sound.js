// Sounds (SPEC 13): a page flip when a book opens and a whoosh when it closes.
// Files are only fetched once Sound is switched on, so a kiosk with sound off (the default)
// never asks for them. A missing or unplayable file is remembered and simply stays silent.

export const SOUNDS = {
  open: 'assets/sounds/page-flip.mp3',
  close: 'assets/sounds/whoosh.mp3',
};

/** 0 to 100 from the panel's slider, as the 0 to 1 the browser wants. */
export function volumeLevel(volume) {
  const v = Number(volume);
  if (!Number.isFinite(v)) return 0.7;
  return Math.min(1, Math.max(0, v / 100));
}

/**
 * getSwitches(): { sound, volume } from the teacher panel.
 * makeAudio(url): injectable for tests; defaults to new Audio(url).
 */
export function createSound({ getSwitches, makeAudio = (url) => new Audio(url) }) {
  const players = new Map(); // name -> HTMLAudioElement
  const missing = new Set();

  function player(name) {
    if (!players.has(name)) {
      const audio = makeAudio(SOUNDS[name]);
      audio.preload = 'auto';
      audio.addEventListener?.('error', () => missing.add(name), { once: true });
      players.set(name, audio);
    }
    return players.get(name);
  }

  return {
    /** Plays a sound if Sound is on and the file exists. Never throws. */
    play(name) {
      const { sound, volume } = getSwitches();
      if (!sound || !SOUNDS[name] || missing.has(name)) return false;
      try {
        const audio = player(name);
        audio.volume = volumeLevel(volume);
        audio.currentTime = 0;
        // Browsers reject play() before the first tap, or if the file is missing; both stay quiet.
        audio.play()?.catch?.(() => {});
        return true;
      } catch {
        return false;
      }
    },
    /** Loads the files early, once Sound is switched on. */
    warm() {
      if (getSwitches().sound) for (const name of Object.keys(SOUNDS)) player(name);
    },
    isMissing: (name) => missing.has(name),
  };
}
