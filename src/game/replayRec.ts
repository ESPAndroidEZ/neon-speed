import type { GameSnapshot } from '../core/gameSave';
import { InputLog } from '../core/replayLog';
import { DRIVING, HANDLING, type HandlingModel } from '../physics/assists';
import type { CarTuning } from '../physics/carTuning';
import { GEARBOX } from '../physics/gearbox';
import type { Game } from './game';
import { captureGame } from './saveGame';

/** Everything outside the race state that shapes the player's physics: the resolved car (upgrades and driving style included) and the driving settings. */
export interface ReplayPhysics { tuning: CarTuning; driving: typeof DRIVING; handling: HandlingModel; gearbox: { manual: boolean; forced: boolean } }

/** A recorded race: the game snapshot at the countdown, the physics header and the player's input per fixed step. */
export interface Replay { v: 1; start: GameSnapshot; physics: ReplayPhysics; log: InputLog }

const LIVE = new InputLog();
let start: GameSnapshot | null = null;
let physics: ReplayPhysics | null = null;

export function capturePhysics(tuning: CarTuning): ReplayPhysics {
  return { tuning: structuredClone(tuning), driving: { ...DRIVING }, handling: HANDLING.model, gearbox: { ...GEARBOX } };
}

/** Puts the recorded physics settings in place (the caller keeps a capturePhysics() of the player's own to put back). */
export function applyPhysics(p: ReplayPhysics, tuning: CarTuning): void {
  Object.assign(tuning, structuredClone(p.tuning));
  Object.assign(DRIVING, p.driving);
  HANDLING.model = p.handling;
  Object.assign(GEARBOX, p.gearbox);
}

/**
 * Starts recording when a race begins (Game.goRacing) or is resumed (restoreGame). Online races are not recorded: the
 * other players' cars follow the network, not our inputs. Races without save metadata (no snapshot) are not either.
 */
export function beginRecording(g: Game): void {
  LIVE.reset();
  start = g.rm.racers.some((r) => r.remote) ? null : captureGame(g);
  physics = start ? capturePhysics(g.tuning) : null;
  g.rec = start ? LIVE : null;
}

/** The race being / just recorded, or null. Its log is the live one: serialise it (toBytes) before the next race starts. */
export function lastReplay(): Replay | null {
  return start && physics ? { v: 1, start, physics, log: LIVE } : null;
}
