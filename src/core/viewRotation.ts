/**
 * Forced landscape (owner 2026-12-08: "like a real game, horizontal"): when a phone shows the page in portrait (the OS
 * flipped it, e.g. during tilt steering, or the phone is held upright) the whole game is drawn rotated 90 degrees, so it
 * stays landscape for the player. `rot` is the CSS rotation of <body>: +90 clockwise, -90 counter-clockwise, 0 none.
 * Everything that reads pointer positions or the screen angle goes through the helpers below.
 */
export const VIEW: { rot: 0 | 90 | -90 } = { rot: 0 };

/** The pointer position in the game's own (rotated) space: what the player sees as x to the right and y down. */
export function viewXY(cx: number, cy: number, out: { x: number; y: number }): { x: number; y: number } {
  if (VIEW.rot === 90) { out.x = cy; out.y = window.innerWidth - cx; }
  else if (VIEW.rot === -90) { out.x = window.innerHeight - cy; out.y = cx; }
  else { out.x = cx; out.y = cy; }
  return out;
}

/** Width and height of the game's (rotated) space. */
export const viewW = (): number => (VIEW.rot ? window.innerHeight : window.innerWidth);
export const viewH = (): number => (VIEW.rot ? window.innerWidth : window.innerHeight);

/**
 * The screen angle tilt steering should use (0 portrait, 90 / 270 landscape): while the game is drawn rotated, the
 * player holds the phone as in the landscape the rotation imitates (+90 -> 90, -90 -> 270), whatever the OS reports.
 */
export const effectiveAngle = (osAngle: number): number => (VIEW.rot === 90 ? 90 : VIEW.rot === -90 ? 270 : osAngle);

/** CSS for the rotated page (class on <html>): body becomes a landscape box turned to fit the portrait screen. */
export const ROT_CSS = `html.rb-rot90 body,html.rb-rot-90 body{position:fixed!important;top:0;left:0;width:100dvh!important;height:100dvw!important;transform-origin:0 0}
html.rb-rot90 body{transform:translateX(100dvw) rotate(90deg)}
html.rb-rot-90 body{transform:translateY(100dvh) rotate(-90deg)}
html.rb-rot90 #app,html.rb-rot-90 #app{width:100dvh!important;height:100dvw!important}
html.rb-rot90 .rb-stack,html.rb-rot-90 .rb-stack{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
html.rb-rot90 .rb-main .rb-btn,html.rb-rot-90 .rb-main .rb-btn{min-width:min(220px,30dvh);padding-top:8px;padding-bottom:8px}
html.rb-rot90 .rb-layer .rb-row:has(>.rb-card.rb-pick),html.rb-rot-90 .rb-layer .rb-row:has(>.rb-card.rb-pick){display:grid;grid-template-columns:repeat(auto-fill,minmax(min(230px,42dvh),1fr));gap:8px;width:100%;box-sizing:border-box}
html.rb-rot90 .rb-layer .rb-row:has(>.rb-card.rb-pick)>.rb-card,html.rb-rot-90 .rb-layer .rb-row:has(>.rb-card.rb-pick)>.rb-card{min-width:0;width:auto!important;margin:0}`; // media queries still see the portrait screen: the short-landscape menu rules, mirrored for the turned page
