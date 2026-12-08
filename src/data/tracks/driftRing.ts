import type { TrackDef } from './types';

/**
 * Drift Ring, rebuilt (owner 2026-12-08: the old perfect circle "sucks"): a dock drift course with a long straight to
 * build speed, a tight left, a flick into a right, a long sweeper, a hairpin and an S back onto the straight. Every
 * corner is a different kind of slide; the transitions decide the chain.
 */
const RING: TrackDef['vertices'] = [
  { x: -220, z: -130, r: 55, zone: 'dock', w: 17 },
  { x: 230, z: -130, r: 45, zone: 'dock', w: 17 },
  { x: 300, z: 20, r: 40, zone: 'dock', w: 17 },
  { x: 160, z: 80, r: 55, zone: 'dock', w: 17 },
  { x: 250, z: 210, r: 60, zone: 'dock', w: 17 },
  { x: 60, z: 290, r: 95, zone: 'dock', w: 17 },
  { x: -150, z: 200, r: 40, zone: 'dock', w: 17 },
  { x: -50, z: 70, r: 40, zone: 'dock', w: 17 },
  { x: -260, z: 30, r: 65, zone: 'dock', w: 17 },
];

/** Drift Ring: a dock drift course, every corner a different slide (tight left, flick, sweeper, hairpin, S). */
export const DRIFT_RING: TrackDef = {
  id: 'drift-ring',
  name: 'Drift Ring',
  district: 'Redline Docks',
  blurb: 'A dock drift course: build speed on the long straight, then a tight left, a flick, a long sweeper, a hairpin and the S. Link them all: 6,000 points wins.',
  theme: 'port',
  type: 'drift',
  vertices: RING,
  start: [-60, -130],
  laps: 3,
  propsDensity: 0.3,
  defaultWeather: 'CLEAR',
  recommendedWeather: ['CLEAR', 'RAIN'],
  driftTarget: 6000, // rebuilt course 2026-12-08: best bot run 5,584 (tests/lab/drift-mult.mts), like Serpent's 7,000 vs its best bot
};

/** Left-right sweepers in a long loop: every bend flips the slide, so the chain needs a clean transition. */
const SERPENT: TrackDef['vertices'] = [
  { x: 0, z: 0, r: 100, zone: 'street', w: 15 },
  { x: 170, z: 70, r: 100, zone: 'street', w: 15 },
  { x: 340, z: 0, r: 100, zone: 'street', w: 15 },
  { x: 510, z: 70, r: 100, zone: 'street', w: 15 },
  { x: 680, z: 0, r: 70, zone: 'street', w: 15 },
  { x: 740, z: 170, r: 70, zone: 'street', w: 15 },
  { x: 680, z: 340, r: 100, zone: 'street', w: 15 },
  { x: 510, z: 270, r: 100, zone: 'street', w: 15 },
  { x: 340, z: 340, r: 100, zone: 'street', w: 15 },
  { x: 170, z: 270, r: 100, zone: 'street', w: 15 },
  { x: 0, z: 340, r: 70, zone: 'street', w: 15 },
  { x: -60, z: 170, r: 70, zone: 'street', w: 15 },
];

/** Serpent Drift: only curves, alternating direction. Transitions are where the points are won or lost. */
export const SERPENT_DRIFT: TrackDef = {
  id: 'serpent-drift',
  name: 'Serpent Drift',
  district: 'Kestrel Bay',
  blurb: 'Nothing but sweeping bends, left then right then left. Flick the car across and keep the chain: 7,000 points wins.',
  theme: 'city',
  type: 'drift',
  vertices: SERPENT,
  start: [85, 35],
  laps: 3,
  propsDensity: 0.4,
  defaultWeather: 'RAIN',
  recommendedWeather: ['RAIN', 'CLEAR', 'SNOW'],
  driftTarget: 7000,
};
