import { InstancedMesh, Matrix4, MeshBasicMaterial, OctahedronGeometry, type Group } from 'three';
import type { DistrictId, Footprint, RoadGraph } from '../types/world';
import { DISTRICTS } from '../types/world';
import type { CarController } from '../physics/carController';
import type { RoamTraffic } from '../physics/roamTraffic';
import { AREA_REP, AreaGuard, districtCentres } from '../core/areaLocks';
import { placeShops, shopAt, type Shop } from '../core/shops';
import { districtAt } from '../data/world/districtMap';
import { heightAt } from '../world/roads/height';
import { zoneMesh } from '../world/open/zoneView';
import { EVENT_HEX } from '../core/eventColors';
import { LockGates } from '../world/open/lockGates';
import { t } from '../i18n';
import { roamToast } from '../ui/roamToast';

/** Traffic cars that are challengers (fixed pool slots: the pool recycles them around the player, so some are always near). */
export const CHALLENGERS: readonly number[] = [5, 18, 31];
/** Pull up this close (m) to a challenger to get the flash-lights prompt. */
const NEAR = 14;
/** A challenger's marker shows within this range (m). */
const SEEN = 260;
/** A challenger further than this (m) re-enters traffic near the player (out of view), so there is always one to find. */
const KEEP = 360;

/** Between the city step and the launcher (game/flowLaunch.ts): REP level, saved keys, and the two offers. */
export const FLOW_HOOK = {
  level: (): number => 1,
  /** A saved visit / win key (`shop:<kind>`, `win:<map id>`). */
  done: (_key: string): boolean => false,
  shop: (_s: Shop | null): void => {},
  /** A challenger is beside the car (slot index, where), or nobody (-1). */
  challenge: (_slot: number, _x: number, _z: number): void => {},
  /** Every fixed step after the flow (the in-city outrun lives in game/roamOutrun.ts); true while a race runs (no offers). */
  tick: (_car: CarController, _dt: number, _flow: RoamFlow): boolean => false,
};

/**
 * World flow in Free Drive (Underground round, stage 2): challenger cars with a marker, shops as rings, and districts that
 * open with REP (the car is turned back at a locked border). Built with RoamActivities and stepped from its step.
 */
export class RoamFlow {
  readonly shops: Shop[];
  readonly centres: { id: DistrictId; x: number; z: number }[];
  /** Story places (set by freeRoam): a district with the next story event in it is open whatever the REP. */
  story: { pins: readonly { x: number; z: number; district: DistrictId }[]; states: Uint8Array } | null = null;
  private readonly guard = new AreaGuard();
  private readonly storyOpen = new Uint8Array(DISTRICTS.length);
  private readonly marks: InstancedMesh;
  private readonly m = new Matrix4();
  private readonly ring: ReturnType<typeof zoneMesh>;
  readonly traffic: RoamTraffic | null;
  /** The city's road graph and building footprints (the in-city outrun drives on them). */
  readonly g: RoadGraph;
  readonly fs: readonly Footprint[];
  private readonly busy: () => boolean;
  private shopIn = -1;
  private armed = false;
  private near = -1;
  private clock = 0;
  private lockCool = 0;
  private racing = false;
  private mask = -1;
  private readonly gates: LockGates;
  /** Dev flags and labs (forced fast travel) may drive in locked districts. */
  free = false;

  constructor(g: RoadGraph, fs: readonly Footprint[], group: Group, traffic: RoamTraffic | null, avoid: readonly { x: number; z: number }[], busy: () => boolean) {
    this.traffic = traffic; this.g = g; this.fs = fs;
    this.busy = busy;
    this.shops = placeShops(g, avoid);
    this.centres = districtCentres(g);
    this.ring = zoneMesh(this.shops.map((s) => ({ x: s.x, z: s.z, r: 10, color: EVENT_HEX[s.kind] })));
    this.marks = new InstancedMesh(new OctahedronGeometry(0.75), new MeshBasicMaterial({ color: EVENT_HEX.challenger }), CHALLENGERS.length);
    this.marks.frustumCulled = false;
    this.gates = new LockGates(g);
    group.add(this.ring, this.marks, this.gates.mesh);
  }

  /** Is the district open for this REP level (or the story)? */
  open(d: DistrictId): boolean {
    return FLOW_HOOK.level() >= AREA_REP[d] || this.storyOpen[DISTRICTS.indexOf(d)] === 1;
  }

  /** Fast travel: refuse a locked district with the same message as the border. */
  canGo(d: DistrictId): boolean {
    if (this.open(d)) return true;
    roamToast(t('area.locked', { d: t(`district.${d}` as 'district.bay'), n: AREA_REP[d] }));
    return false;
  }

  /** After a teleport: no shop offer until the car leaves the ring it stands in; a new safe spot. */
  place(x: number, z: number): void {
    if (this.free || this.open(districtAt(x, z))) this.guard.reset(); // a respawn into a locked district keeps the old safe spot (pulled back)
    this.armed = shopAt(this.shops, x, z) < 0;
    this.shopIn = -1; this.near = -1;
    FLOW_HOOK.shop(null); FLOW_HOOK.challenge(-1, 0, 0);
  }

  step(car: CarController, dt: number): void {
    const s = car.state, x = s.position.x, z = s.position.z;
    this.clock += dt; this.lockCool = Math.max(0, this.lockCool - dt);
    if (this.story) { this.storyOpen.fill(0); const p = this.story; for (let i = 0; i < p.pins.length; i++) if (p.states[i] === 1) this.storyOpen[DISTRICTS.indexOf(p.pins[i].district)] = 1; }
    const d = districtAt(x, z), bad = this.guard.step(x, z, s.heading, d, this.open(d));
    if (bad && !this.free) { // like a wall at the gate: back to the last open spot, the speed into the locked side taken away (no spin-around)
      const bx = this.guard.safeX - x, bz = this.guard.safeZ - z, bl = Math.hypot(bx, bz) || 1, vin = -(s.velocity.x * bx + s.velocity.z * bz) / bl;
      car.nudge(bx, bz, vin > 0 ? (bx / bl) * vin * 1.15 : 0, vin > 0 ? (bz / bl) * vin * 1.15 : 0, 0);
      if (this.lockCool === 0) { roamToast(t('area.locked', { d: t(`district.${bad}` as 'district.bay'), n: AREA_REP[bad] })); this.lockCool = 6; }
    }
    let mask = 0;
    for (let k = 0; k < DISTRICTS.length; k++) if (!this.open(DISTRICTS[k])) mask |= 1 << k;
    if (mask !== this.mask) { this.mask = mask; this.gates.update((dd) => !this.open(dd), String(mask)); } // red gates on the roads into locked districts
    // shops
    const at = shopAt(this.shops, x, z);
    if (at < 0) { this.armed = true; if (this.shopIn >= 0) { this.shopIn = -1; FLOW_HOOK.shop(null); } }
    else if (this.armed && at !== this.shopIn && Math.abs(s.speed) < 11) { this.shopIn = at; FLOW_HOOK.shop(this.shops[at]); }
    // challengers: markers over their roofs, the prompt when beside one
    const tr = this.traffic;
    let close = -1;
    for (let k = 0; k < CHALLENGERS.length; k++) {
      const i = CHALLENGERS[k];
      if (tr && i < tr.agents.length && Math.hypot(tr.x[i] - x, tr.z[i] - z) > KEEP) tr.release(i); // challengers stay around: a far one comes back into traffic nearby, out of sight
      const ok = tr !== null && i < tr.agents.length && Math.hypot(tr.x[i] - x, tr.z[i] - z) < SEEN;
      if (ok && tr) {
        const cx = tr.x[i], cz = tr.z[i];
        this.m.makeRotationY(this.clock * 2);
        this.m.setPosition(cx, heightAt(cx, cz) + 3.4 + Math.sin(this.clock * 3 + k) * 0.25, cz);
        if (Math.hypot(cx - x, cz - z) < NEAR && !this.busy() && !this.racing) close = k;
      } else this.m.makeScale(0, 0, 0);
      this.marks.setMatrixAt(k, this.m);
    }
    this.marks.instanceMatrix.needsUpdate = true;
    this.racing = FLOW_HOOK.tick(car, dt, this);
    if (close !== this.near) { this.near = close; FLOW_HOOK.challenge(close, close >= 0 && tr ? tr.x[CHALLENGERS[close]] : 0, close >= 0 && tr ? tr.z[CHALLENGERS[close]] : 0); }
  }

  /** Where challenger slot k is now (map markers); null when it is not near. */
  challenger(k: number, near: { x: number; z: number }): { x: number; z: number } | null {
    const tr = this.traffic, i = CHALLENGERS[k];
    if (!tr || i >= tr.agents.length || Math.hypot(tr.x[i] - near.x, tr.z[i] - near.z) > 600) return null;
    return { x: tr.x[i], z: tr.z[i] };
  }

  dispose(): void {
    this.gates.dispose();
    for (const m of [this.ring, this.marks]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
  }
}
