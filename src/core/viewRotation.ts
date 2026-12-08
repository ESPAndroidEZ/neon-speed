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
html.rb-rot90 #app,html.rb-rot-90 #app{width:100dvh!important;height:100dvw!important}`; // the menus need no copies of their rules here: UI CSS asks the body container (@container rb, cq units), which is landscape when turned
