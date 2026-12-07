import type { CarController } from '../physics/carController';
import type { RoamContact } from '../physics/roamContact';
import type { Hud } from '../ui/hud';
import { CITY_STYLE, CityStyle } from '../core/cityStyle';
import { ROAM_PREFS, TRAFFIC_COUNT, TRAFFIC_POOL, trafficMask } from '../core/roamPrefs';
import { CHALLENGERS } from './roamFlow';
import { t } from '../i18n';

/** A banked chain this big (style points) gets a pop-up; a single close pass does not. */
const BANK_POPUP = 200;

/**
 * Free Drive traffic with a point: close passes pay nitro and chain the style combo, a hard traffic hit wipes it
 * (core/cityStyle), and Settings > Traffic switches cars on or off (core/roamPrefs). Stepped from RoamActivities.
 */
export class RoamStyle {
  readonly style = new CityStyle(TRAFFIC_POOL);
  private readonly contact: RoamContact;
  private readonly hud: Hud;
  private prefs = -1;
  private synced = false;

  constructor(contact: RoamContact, hud: Hud) { this.contact = contact; this.hud = hud; }

  step(car: CarController, dt: number): void {
    const tr = this.contact.traffic;
    if (!tr) return;
    if (this.prefs !== ROAM_PREFS.seq) { this.prefs = ROAM_PREFS.seq; trafficMask(TRAFFIC_COUNT[ROAM_PREFS.traffic], CHALLENGERS, tr.on); }
    if (!this.synced) { this.synced = true; this.style.combo.sync(car.drift.bank); } // drifts from before do not count
    const s = car.state, c = this.contact, combo = this.style.combo, before = combo.score;
    const ev = this.style.step(dt, s.position.x, s.position.z, s.heading, s.speed, tr.x, tr.z, tr.on, c.hitCar, c.impact, car.drift.bank, car.drift.chain > 0);
    if (ev === 1) {
      car.drivetrain.nitroLevel = Math.min(1, car.drivetrain.nitroLevel + CITY_STYLE.nitro);
      this.hud.popUp(t('roam.close', { m: combo.mult }), '#18d8ff');
    } else if (ev === 2) this.hud.popUp(t('roam.comboLost'), '#ff5470');
    else if (ev === 3 && combo.score - before >= BANK_POPUP) this.hud.popUp(t('roam.styleBank', { n: Math.round(combo.score - before).toLocaleString() }), '#ffd27d');
  }

  /** After a teleport: nothing was passed. */
  place(): void { this.style.side.fill(0); this.synced = false; }
}
