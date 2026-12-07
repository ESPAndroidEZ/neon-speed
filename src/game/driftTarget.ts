import { findAnyEvent } from '../data/story2';
import { findTrackDef } from '../data/tracks';
import type { RaceSetup } from './gameTypes';

let forSetup: RaceSetup | null = null;
let cached = 0;

/** The drift target of a race: its story event's target, else its map's (drift maps and city drift runs), else 0. Cached per setup. */
export function driftTargetFor(s: RaceSetup | null): number {
  if (s === forSetup) return cached;
  forSetup = s;
  cached = 0;
  if (!s) return 0;
  const eid = s.meta?.eventId ?? null;
  const ev = eid ? findAnyEvent(eid) : null;
  if (ev && ev.id === eid) cached = ev.kind === 'drift' ? (ev.driftTarget ?? 0) : 0;
  else cached = findTrackDef(s.trackId ?? 'kestrel').driftTarget ?? 0;
  return cached;
}
