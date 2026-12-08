/**
 * GUI polish round (owner 2026-11-23: "make the GUI better looking"): menu hierarchy, horizontal card carousels on phones,
 * bigger tap targets, sticky settings tabs, readable locked cards, desktop scaling so a big monitor is not a phone UI.
 */
export const POLISH_CSS = `
.rb-stack .rb-btn.feat{border-color:var(--cyan);background:linear-gradient(180deg,#14305a,#0a1a38);box-shadow:inset 0 1px 0 #ffffff22,var(--glow-cyan);font-weight:900;letter-spacing:2px}
.rb-stack .rb-btn:not(.hot):not(.feat){letter-spacing:1.5px} /* owner 2026-12-08: no more dimmed buttons, every option reads at full strength */
.rb-card:not(.rb-pick){color:var(--text-dim);border-color:#18d8ff22;background:linear-gradient(180deg,#121833,#090c1a)}
.rb-card:not(.rb-pick) b,.rb-card:not(.rb-pick) .rb-sub{color:var(--text)}
.rb-up .u-n,.rb-up .u-d,.rb-up .u-p{display:inline-block;min-height:24px;line-height:24px}
.rb-up .rb-btn,.rb-up button{min-height:44px}
.rb-tabbar{position:sticky;top:0;z-index:3;background:var(--panel-solid);box-shadow:0 8px 10px -6px #05060dcc;padding-bottom:var(--sp-2)}
@media (pointer:coarse){.rb-btn,.rb-chip,.rb-tabbar button{min-height:44px}.rb-up .u-n{min-height:32px;line-height:32px}input[type=range]{min-height:44px}}
/* short landscape: cards as a wrapping grid that scrolls DOWN (owner 2026-12-08: no sideways panning outside the garage / tuning) */
@container rb (max-height:480px) and (orientation:landscape){
  .rb-layer .rb-row:has(>.rb-card.rb-pick){display:grid;grid-template-columns:repeat(auto-fill,minmax(min(230px,42cqw),1fr));gap:var(--sp-2);width:100%;max-width:100%;box-sizing:border-box;flex:none}
  .rb-layer .rb-row:has(>.rb-card.rb-pick)>.rb-card{min-width:0;width:auto!important;margin:0;padding:var(--sp-2) var(--sp-3);font-size:.92em}
  .rb-layer .rb-row:has(>.rb-card.rb-pick)>.rb-card img,.rb-layer .rb-row:has(>.rb-card.rb-pick)>.rb-card canvas{max-height:64px;width:auto;max-width:100%}
}
.rb-layer:not(.rb-garage-layer):not(.rb-tune){touch-action:pan-y;overflow-x:hidden}
html,body{overflow:hidden;overscroll-behavior:none}
body:has(.rb-main) .rb-hdr{background:none}
/* big screens: the menus grow with the screen instead of staying phone-sized (a stray brace used to swallow the 1.25 step); 1080p uses 1.35 so the 11-button main menu still fits the height */
@container rb (min-width:1500px) and (min-height:950px){.rb-layer{zoom:1.25}}
@container rb (min-width:1900px) and (min-height:1000px){.rb-layer{zoom:1.35}}
@container rb (min-width:1900px) and (min-height:1200px){.rb-layer{zoom:1.5}}
@container rb (min-width:2800px) and (min-height:1500px){.rb-layer{zoom:2}}
@container rb (min-height:640px){.rb-main .rb-logo{margin-top:clamp(40px,8cqh,84px)}}
/* REP level and cash in one header (docs/nfs-vision.md section 3) */
.rb-hdr{position:fixed;right:max(18px,env(safe-area-inset-right),2.5cqw);top:max(14px,env(safe-area-inset-top),2cqh);z-index:31;display:flex;gap:8px;align-items:center;max-width:90cqw}
.rb-hdr .rb-cash{position:static;right:auto;top:auto}
@container rb (max-width:900px) or (max-height:560px){body:has(.rb-hdr) .rb-layer{padding-top:max(60px,calc(env(safe-area-inset-top) + 52px))!important}.rb-hdr{top:0;left:0;right:0;max-width:none;justify-content:flex-end;padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 10px max(12px,env(safe-area-inset-left));background:linear-gradient(180deg,#05060df5 70%,#05060d00);pointer-events:none}.rb-hdr>*{pointer-events:auto}.rb-hdr .rb-rep i{display:none}}
.rb-lang{z-index:32!important}.rb-lang .rb-btn{min-height:44px!important}
@container rb (max-height:500px) and (orientation:landscape){.rb-wx{flex-wrap:nowrap!important}.rb-wx .rb-card{flex:1 1 0!important;min-width:0!important;padding:10px!important}.rb-wx .rb-card>div:first-child{font-size:20px!important}}
@container rb (max-width:420px){.rb-gact{flex-wrap:wrap}.rb-gact .rb-btn{min-width:0;flex:1 1 40%}}
.rb-tabbar{align-self:stretch;width:100%;box-sizing:border-box}
/* a CHOSEN option in a group of choices is cyan; magenta stays for the one main action of a screen (audit 2026-12-08) */
.rb-layer .rb-row:has(>.rb-btn~.rb-btn)>.rb-btn.hot:not(#rs-btns *),.rb-tabbar .rb-btn.hot{background:linear-gradient(180deg,#16406a,#0c2446);border-color:var(--cyan);color:#fff;box-shadow:inset 0 1px 0 #ffffff22,var(--glow-cyan)}
body:has(.rb-layer .rb-card) .rb-np{display:none}
.rb-layer>.rb-back{position:sticky;bottom:max(8px,env(safe-area-inset-bottom));z-index:6;box-shadow:0 -10px 24px 8px #05060dd9,0 4px 14px #0009} /* always reachable on long screens (audit 2026-12-08) */
@container rb (max-width:460px){.rb-panel .rb-row:has(>.rb-lbl){flex-wrap:wrap;row-gap:6px}.rb-panel .rb-row:has(>.rb-lbl)>.rb-lbl{flex:1 1 100%}.rb-panel .rb-row:has(>.rb-lbl)>.rb-btn{flex:1 1 0;min-width:0}}
.rb-rep{display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:#05060dcc;border:1px solid #ff3aa655;box-shadow:0 0 16px #ff3aa622;font:800 clamp(13px,1.6cqw,18px) var(--font);color:#ffd1ea;white-space:nowrap}
.rb-rep i{display:block;width:clamp(44px,6cqw,76px);height:6px;border-radius:3px;background:#ffffff22;overflow:hidden}
.rb-rep u{display:block;height:100%;background:linear-gradient(90deg,#ff3aa6,#ffb347);border-radius:3px}
@container rb (max-height:480px){.rb-rep i{width:28px}}
`;
