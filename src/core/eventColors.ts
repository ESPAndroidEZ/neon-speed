/**
 * One colour per Free Drive marker kind, used everywhere: the rings on the street (world/open), the minimap, the full map,
 * its legend and the Street events screen. Our own palette, picked to stay apart at night and through bloom:
 * circuit violet, sprint gold, drift lime, drag blue, challengers orange, shops mint, story pink; drift ZONES are a pale
 * lime (smaller, no letter) so they do not read as drift races.
 */
export type MarkerKind = 'race' | 'trap' | 'zone' | 'meet' | 'token' | 'job' | 'story' | 'storyDone' | 'storyLock' | 'cop' | 'sprint' | 'drift' | 'drag' | 'run' | 'challenger' | 'garage' | 'parts' | 'paint' | 'lock';

/** Colours as numbers (three.js) per kind. */
export const EVENT_HEX: Readonly<Record<MarkerKind, number>> = {
  race: 0xb05cff, sprint: 0xffc23a, drift: 0x8cff3a, drag: 0x3d7bff, run: 0xff7a00, challenger: 0xff7a00,
  garage: 0x5dffd0, parts: 0x5dffd0, paint: 0x5dffd0,
  story: 0xff3aa6, storyDone: 0x3ddc97, storyLock: 0x6a7286,
  zone: 0xeaffc0, trap: 0xff2020, meet: 0xe0a8ff, token: 0x18d8ff, job: 0xffffff, cop: 0x4d8dff, lock: 0x3a4050,
};

const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
/** The same colours as CSS strings. */
export const EVENT_CSS: Readonly<Record<MarkerKind, string>> = Object.fromEntries(Object.entries(EVENT_HEX).map(([k, v]) => [k, css(v)])) as Record<MarkerKind, string>;

/** City event kind (core/cityRace CityKind) -> marker kind. */
export const RACE_MARK = { circuit: 'race', sprint: 'sprint', drift: 'drift', drag: 'drag', run: 'run' } as const satisfies Record<string, MarkerKind>;

/** Kinds that get an arrow on the minimap's edge when they are out of its view: things to drive to. */
export const EDGE_KIND: Readonly<Partial<Record<MarkerKind, true>>> = { race: true, sprint: true, drift: true, drag: true, run: true, challenger: true, garage: true, parts: true, paint: true, story: true };
