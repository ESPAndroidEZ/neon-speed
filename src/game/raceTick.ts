import { PLAY } from '../core/playState';
import type { RaceManager } from '../core/raceManager';
import { quantizeInput, type InputLog } from '../core/replayLog';
import { fillEnv, type PhysicsEnv, type PhysicsLevel } from '../physics/weatherLevels';
import type { CarInput, Weather } from '../types/game';

/** What one race step needs from its owner: the live Game, a replay, or a Node test. */
export interface TickHost {
  rm: RaceManager;
  weather: Weather;
  weatherIntensity: number;
  physicsLevel: PhysicsLevel;
  plan: { at: number; to: Weather } | null;
  readonly surfaces: { setConditions(w: Weather, level: PhysicsLevel, intensity: number): void };
  setWeather(w: Weather): void;
  onWeatherChange: ((w: Weather) => void) | null;
}

/**
 * ONE fixed 1/60 s race step, shared by the live game and replays so both run the same code: the player's input is
 * rounded and logged, rain/snow build up, the race steps, a planned weather change fires. `log` null = not recording.
 */
export function raceTick(h: TickHost, dt: number, input: CarInput, env: PhysicsEnv, log: InputLog | null): void {
  quantizeInput(input);
  PLAY.drivingAt = performance.now();
  if (log && !(h.rm.phase === 'FINISHED' && h.rm.raceTime - h.rm.player.finishTime > 5)) log.push(input); // stops 5 s after the flag
  h.weatherIntensity = Math.min(1, h.weatherIntensity + dt / 20);
  h.surfaces.setConditions(h.weather, h.physicsLevel, h.weatherIntensity);
  h.rm.step(dt, input, fillEnv(env, h.weather, h.physicsLevel, h.weatherIntensity));
  if (h.plan && h.rm.phase === 'RACING' && h.rm.raceTime > h.plan.at) {
    const to = h.plan.to;
    h.plan = null;
    h.setWeather(to);
    h.onWeatherChange?.(to);
  }
}

/** R: put the player back on the track (live: between steps, logged as RESET on the next step; replay: before that step). */
export function resetPlayer(rm: RaceManager): void {
  const p = rm.player;
  p.contact.place(p.car, p.contact.nearestIndex(p.car));
  p.laps.teleport(p.contact.hit.index);
}

/** Replay step k of a log: the same raceTick as live, with the logged input (and the logged R reset before it). */
export function replayTick(h: TickHost, log: InputLog, k: number, input: CarInput, env: PhysicsEnv): void {
  if (log.read(k, input)) resetPlayer(h.rm);
  raceTick(h, 1 / 60, input, env, null);
}
