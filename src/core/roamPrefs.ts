/** How much city traffic Free Drive runs (Settings > Driving > Traffic). */
export type TrafficLevel = 'NONE' | 'LIGHT' | 'NORMAL' | 'HEAVY';
export const TRAFFIC_LEVELS: readonly TrafficLevel[] = ['NONE', 'LIGHT', 'NORMAL', 'HEAVY'];
/** Active traffic cars per level (NORMAL = the amount before the setting existed). */
export const TRAFFIC_COUNT: Record<TrafficLevel, number> = { NONE: 0, LIGHT: 20, NORMAL: 40, HEAVY: 60 };
/** The fixed traffic pool (physics/roamTraffic, world/open/trafficView): the largest level. */
export const TRAFFIC_POOL = TRAFFIC_COUNT.HEAVY;

/**
 * Free Drive preferences read by the city systems: traffic amount and whether the police come out. Written by
 * `setRoamPrefs` (applyDrivingSettings and the settings rows); `seq` changes so the city re-applies the traffic mask.
 */
export const ROAM_PREFS = { traffic: 'NORMAL' as TrafficLevel, police: true, seq: 0 };

export function setRoamPrefs(traffic: TrafficLevel, police: boolean): void {
  ROAM_PREFS.traffic = traffic;
  ROAM_PREFS.police = police;
  ROAM_PREFS.seq++;
}

/**
 * Which traffic cars drive: the first `count` slots, plus the `keep` slots (the challengers, so street chases exist
 * at every level). Writes 1/0 into `out`; returns how many are on. Called only when the setting changes.
 */
export function trafficMask(count: number, keep: readonly number[], out: Uint8Array): number {
  let on = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] = i < count || keep.indexOf(i) >= 0 ? 1 : 0;
    on += out[i];
  }
  return on;
}
