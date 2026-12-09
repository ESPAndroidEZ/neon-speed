/**
 * UI round 2026-12-09 (every screen on every display): shared rules that fix collisions, tiny text and phone looks.
 * Loaded after polishCss, so these win at equal specificity. Rules of thumb in docs/ui-style.md.
 */
export const FIT_CSS = `
.rb-prose{text-transform:none!important;letter-spacing:.2px!important;font-size:max(13px,.9em)!important;line-height:1.45;font-weight:600;color:var(--text-dim)}
.rb-layer:not(.rb-main)>.rb-sub,.rb-layer:not(.rb-main)>.rb-hint{text-align:center;max-width:min(720px,100%)}
h2.rb-title{text-transform:uppercase}
@container rb (max-width:640px){.rb-tabbar{gap:6px}.rb-tabbar .rb-btn{min-width:0!important;flex:1 1 0;padding-left:6px;padding-right:6px;letter-spacing:1px;font-size:.8em}}
/* garage: the pinned action row owns the panel's bottom edge (nothing scrolls out under it); portrait = bottom sheet
   capped so the car stays visible above it (GARAGE_CONFIG.sheet lifts the car) */
.rb-garage-layer>.rb-garage{padding-bottom:0!important}.rb-gact{padding-bottom:max(var(--sp-2),var(--safe-b))!important}
@container rb (orientation:portrait){.rb-garage-layer>.rb-garage{max-height:56cqh!important}}
@container rb (max-height:480px){.rb-garage .rb-row:has(>.rb-sw){flex-wrap:nowrap;gap:8px;margin:4px 0!important}.rb-garage>.rb-title{font-size:30px!important}.rb-garage-layer>.rb-garage{gap:3px}} /* one paint row: Look & details stays above the action row */
@container rb (min-height:481px){.rb-pause>.rb-btn,.rb-pause>.rb-row>.rb-btn{min-width:min(300px,80cqw)}} /* pause buttons share one width (short screens use the 2-column grid) */
/* touch button editor (ui/layoutEditor): one card in the middle, the draggable buttons stay free at the edges */
.rb-led{pointer-events:auto;width:min(460px,50cqw);display:flex;flex-direction:column;gap:8px;text-align:center}
.rb-led .rb-row{flex-wrap:nowrap;gap:8px}.rb-led .rb-row>.rb-btn{flex:1 1 0;min-width:0;font-size:.76em;letter-spacing:1px;padding-left:8px;padding-right:8px}
.rb-led input[type=range]{flex:1 1 auto;width:auto;min-width:0}.rb-led .rb-lbl{flex:none;min-width:0;text-align:left}.rb-led>.rb-btn{min-width:0;width:100%}
@container rb (orientation:portrait){.rb-led{width:min(460px,92cqw)}}
/* online lobby card (ui/onlineMenu): label + field rows, full-width create, the how-to inside the card */
.rb-onl{width:min(520px,94cqw);display:flex;flex-direction:column;gap:10px;align-items:stretch;flex:none}
.rb-onl>.rb-row{flex-wrap:nowrap;justify-content:flex-start;gap:10px}.rb-onl>.rb-row>.rb-lbl{flex:0 0 6.5em;min-width:0;text-align:left}
.rb-onl>.rb-row>.rb-input{flex:1 1 auto;min-width:0}.rb-onl>.rb-row>.rb-btn{min-width:0;flex:0 0 auto}
.rb-onl>.rb-btn{min-width:0;width:100%}.rb-onl>.rb-sub,.rb-onl>.rb-hint{text-align:left}
/* settings: two columns as soon as two 340 px panels fit (landscape phones too), never more than two; a panel narrower
   than 440 px puts a row's label above its choice buttons */
.rb-settings{grid-template-columns:repeat(auto-fit,minmax(min(100%,max(340px,calc(50% - 9px))),1fr))}
.rb-settings .rb-panel{container:panel / inline-size}
@container panel (max-width:440px){.rb-settings .rb-row:has(>.rb-btn~.rb-btn){flex-wrap:wrap;row-gap:6px}.rb-settings .rb-row:has(>.rb-btn~.rb-btn)>.rb-lbl{flex:1 1 100%}.rb-settings .rb-row:has(>.rb-btn~.rb-btn)>.rb-btn{flex:1 1 0}}
/* short landscape: a smaller screen title so the content starts higher */
@container rb (max-height:480px){h2.rb-title{font-size:clamp(22px,7cqh,32px);margin-top:0}h2.rb-title::after{margin-top:4px}}
/* Now playing: in a race or Free Drive (no menu layer) it sits at the top centre, clear of the gauge and the pedals */
body:not(:has(.rb-layer)) .rb-np{right:auto!important;bottom:auto!important;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%)}
body.rb-roaming .rb-np{top:calc(max(12px,env(safe-area-inset-top)) + 96px)} /* under the Free Drive icon bar and location line */
body:has(.rb-garage-layer) .rb-np{bottom:auto!important;top:calc(max(10px,env(safe-area-inset-top)) + 54px)} /* garage: under the LV / $ chips, never over the action row */
/* settings: the hint under a row is a sentence; panel sub-headers stay labels */
.rb-settings .rb-row+.rb-sub{text-transform:none;letter-spacing:.2px;font-size:12.5px;font-weight:600;line-height:1.4}
/* long screens: while the page can still scroll, the sticky Back sits on a dark full-width band (content slides under
   it instead of peeking around a floating button); the band fades out over the last 60 px, where Back is in place */
.rb-layer:not(.rb-pause):has(>.rb-back)::after{content:'';position:sticky;bottom:0;z-index:5;flex:none;align-self:stretch;height:calc(72px + var(--safe-b));margin:calc(-86px - var(--safe-b)) -16px 0;background:linear-gradient(180deg,#05060d00,#05060df0 55%);pointer-events:none;opacity:0;animation:rb-band linear both;animation-timeline:scroll(nearest block);animation-range-start:calc(100% - 60px)}
@keyframes rb-band{from{opacity:1}to{opacity:0}}
.rb-wx{align-items:stretch!important}
/* big screens: the header chips, Now playing and toasts grow in the same steps as the menus (polishCss zoom) */
@container rb (min-width:1500px) and (min-height:950px){.rb-hdr,.rb-np,.rb-toast{zoom:1.25}}
@container rb (min-width:1900px) and (min-height:1000px){.rb-hdr,.rb-np,.rb-toast{zoom:1.35}}
@container rb (min-width:1900px) and (min-height:1200px){.rb-hdr,.rb-np,.rb-toast{zoom:1.5}}
@container rb (min-width:2800px) and (min-height:1500px){.rb-hdr,.rb-np,.rb-toast{zoom:2}}
/* short screens: room below the last content so it scrolls clear of the sticky Back (online help, load slots, settings) */
@container rb (max-height:560px){.rb-layer:not(.rb-pause):has(>.rb-back){padding-bottom:calc(max(12px,env(safe-area-inset-bottom)) + 28px)!important}}
/* no label under 12 px: settings sub-headers, card labels (crew stats), garage look chips */
.rb-settings .rb-sub{font-size:12px}.rb-layer .rb-card>.rb-sub{font-size:12px!important}.rb-garage .rb-row:not(.rb-gact)>.rb-btn{font-size:12px!important}
/* tuning: the stats line and the dyno heading are data / a sentence, not spaced capitals */
.rb-tune .rb-row>.rb-sub,.rb-tune .rb-panel>h3:has(+canvas){text-transform:none;letter-spacing:.3px}.rb-tune .rb-row>.rb-sub{font-size:12.5px}
.rb-lang .ls{display:none}
@container rb (max-width:520px){.rb-lang .lf{display:none}.rb-lang .ls{display:inline}.rb-lang .rb-btn{padding:4px 10px!important}}
/* Short landscape phones (iPhone 15 Pro in Safari: 852 x 340-393; owner 2026-12-09: story + free race screens 'suck'):
   Back goes to the top-left corner (no sticky band across the cards), titles shrink, pick cards become compact tiles:
   small map preview, 2-line blurb, tighter padding, so a whole row of choices fits without scrolling. */
@container rb (max-height:430px){
.rb-layer>.rb-back{position:fixed!important;top:max(6px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));bottom:auto!important;min-width:0!important;min-height:40px!important;padding:4px 16px!important;z-index:33;box-shadow:0 2px 10px #0009}
.rb-layer:not(.rb-pause):has(>.rb-back)::after{display:none}
.rb-hdr{left:auto!important;background:none!important}
.rb-layer:has(>.rb-back){padding-bottom:max(10px,env(safe-area-inset-bottom))!important;padding-top:max(52px,calc(env(safe-area-inset-top) + 46px))!important;gap:6px!important}
.rb-layer .rb-title{font-size:22px!important;margin:0!important}
.rb-layer>.rb-sub{font-size:11px;margin:0}
.rb-layer .rb-row:has(>.rb-card.rb-pick){display:grid!important;grid-template-columns:repeat(auto-fill,minmax(178px,1fr))!important;gap:8px!important;width:100%}
.rb-layer .rb-row:has(>.rb-card.rb-pick)>.rb-card{min-width:0!important;width:auto!important;margin:0!important;padding:8px 10px!important;font-size:12px!important;line-height:1.3!important}
.rb-card.rb-pick canvas,.rb-card.rb-pick img{max-height:50px!important;width:auto!important;max-width:100%;margin:0 auto;display:block}
.rb-card.rb-pick div[style*="font-size:22px"],.rb-card.rb-pick div[style*="font-size:26px"]{font-size:16px!important;margin-top:4px!important}
.rb-card.rb-pick div[style*="line-height:1.35"],.rb-card.rb-pick p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:3px 0!important}
}
`;
