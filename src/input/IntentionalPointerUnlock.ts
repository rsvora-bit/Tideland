/** Tracks a pointer-lock release initiated while moving from gameplay into an overlay. */
export class IntentionalPointerUnlock {
  private expectedUntil = 0;

  expect(locked: boolean, now = Date.now(), graceMs = 750): void {
    if (locked) this.expectedUntil = now + graceMs;
  }

  expectNext(now = Date.now(), graceMs = 750): void {
    this.expectedUntil = now + graceMs;
  }

  consume(now = Date.now()): boolean {
    if (!this.expectedUntil) return false;
    const expected = now <= this.expectedUntil;
    // A single exitPointerLock can surface more than one unlock notification
    // during a browser focus handoff. Keep the bounded intent alive so each
    // notification from that same transition is ignored consistently.
    if (!expected) this.expectedUntil = 0;
    return expected;
  }
}

/** Only an unrequested unlock during active play should open the pause screen. */
export function shouldPauseAfterPointerUnlock(
  guard: IntentionalPointerUnlock,
  locked: boolean,
  screenIsPlaying: boolean,
  loading: boolean,
  developerToolsInteractive: boolean,
  now = Date.now(),
): boolean {
  if (locked || guard.consume(now)) return false;
  return screenIsPlaying && !loading && !developerToolsInteractive;
}
