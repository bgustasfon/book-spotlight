// Idle Reset and Open Book Auto-Close (SPEC 8.8). Timers are injected so tests can fake them.

/**
 * A restartable "nothing happened for N ms" timer.
 * getMs: () => current length in ms (settings can change between syncs).
 * poke(): input happened, start counting again. stop(): cancel without firing.
 */
export function createIdleTimer({ getMs, onIdle, timers = globalThis }) {
  let handle = null;
  const stop = () => {
    if (handle !== null) timers.clearTimeout(handle);
    handle = null;
  };
  const poke = () => {
    stop();
    handle = timers.setTimeout(() => {
      handle = null;
      onIdle();
    }, getMs());
  };
  return { poke, stop, get running() { return handle !== null; } };
}

export const minutes = (n) => n * 60 * 1000;
