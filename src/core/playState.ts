/**
 * When the player last drove (performance.now ms), stamped by every race step (game/raceTick) and Free Drive step
 * (game/roamActivities). The auto quality watchdog never switches tiers while this is fresh: a tier change recompiles
 * every material, a freeze of a few hundred ms on a phone, right when the frame was already heavy (owner 2026-12-08).
 */
export const PLAY = { drivingAt: -1e9 };

/** True while a race or Free Drive is running (stamped within the last half second). */
export const driving = (): boolean => performance.now() - PLAY.drivingAt < 500;
