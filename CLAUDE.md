# Neon Speed

3D arcade street racer: TypeScript, Three.js, Vite. Web first, Capacitor (iOS/Android) later. You are the lead architect. A local Qwen model (via Hermes Agent, `scripts/qwen.sh`) builds small isolated modules from `docs/tasks/`; you review them.

## Commands
- `npm run build`: 220-line check, `tsc --noEmit`, `vite build`. Zero errors before anything counts as done.
- `npm run dev`: dev server on :5173, LAN-visible for phone testing.

## Hard rules
- Every `.ts` file under 220 lines (the build enforces it).
- No `enum`, `namespace` or constructor parameter properties. Use `import type` for types.
- Physics is pure TS (no `three` imports in `src/physics`) and advances in fixed 1/60 s steps only.
- No allocation in per-frame or per-step code. Reuse vectors.
- Car space: +Z nose, +X left. `steer > 0` is LEFT. Heading h: forward = (sin h, 0, cos h).
- Contracts live in `src/types/game.ts`. Changing one is an architecture change; log it in handoff.
- Real car brand names and logos only in `src/data/cars.ts` (swappable for fictional ones).

## Map
`src/types` contracts, `src/core` engine, math, race/lap logic, `src/camera`, `src/physics` (cars, assists, AI: aiLine/aiTraffic/aiDifficulty), `src/world` (maps, themes, characters), `src/input`, `src/data` (cars, rivals, story, `tracks/*.ts` maps, characters), `src/game` (orchestration, story, cast, versus gate), `src/fx`, `src/ui` (menus, portraits, versus, track select, garage look, tuning, graphics, theme tokens), `src/audio`, `src/dev` (throwaway).
`docs/handoff.md` status and next steps. `docs/plan.md` phases. `docs/story.md` story and cinematic. `docs/tasks/` Qwen tasks. `docs/inbox/` owner notes.

## Session start
Read `docs/skills.md` (where things live, playbooks, gotchas, server and git facts), then `docs/handoff.md` and the newest files in `docs/inbox/`. The owner reads `docs/owner-guide.md` and `docs/changelog.md` (index: `docs/README.md`). Open `plan.md` or `story.md` only when the task needs them.

## Token discipline
- Never cat files. Use Read with offset/limit (about 150 lines per read, `wc -l` first for unknown files).
- Find things with Grep (-n, head_limit 40) or docs/code-map.md before opening any file.
- After an Edit, don't re-read the file.
- Run builds and tests only through `npm run build:q` / `npm run test:q`; open logs/last-*.txt only with grep or a line range.
- Review changes with `git diff --stat` and `git diff <file> | head -80`.
- Screenshots: look at the one you need, downscaled to at most 1280 px wide; never read GLB or other binaries.
- Delegate broad searches, bot playtests and screenshot reviews to subagents (Explore or general-purpose) so only the conclusion returns to the main context.
- /clear at each phase boundary after /checkpoint; /compact at about 60% context.
- DOCS RULE (owner, 2026-11-20): after EVERY change update all affected documentation in the same step (handoff, skills.md, owner-guide.md, changelog.md, roadmap-online.md, story.md, qa-report.md, code map, memory), and end EVERY session with /checkpoint.
- After every finished block run /checkpoint. Hand well-specified boilerplate to Qwen with /new-task; keep feel-critical work yourself.
- Default model is Sonnet; Opus only for hard design or tuning problems, then switch back.

## Standing mandate (owner 2026-12-08, until changed)
- Unanswered question = take Claude's recommended option, EXCEPT anything LOCKED, deleting player progress, costing money, or deploying: those wait for an explicit yes.
- No task given: pick the highest player-visible impact per hour (playtest inbox, handoff Next, QA reports, own judgment), say in one line what and why, build it.
- Proof over claims: each block ends with numbers (tests, frame time, draw calls), before/after screenshots, "not verified on real hardware" where true, and a 3-line phone/PC checklist.
- Owner is tester, not bottleneck: batch everything needing his eyes/ears/hands into one short list per block; don't ask mid-block.
- One small unrequested "finishing touch" per block, inside the rules, named so he can keep or drop it.
- Docs stay compact: one changelog line per change, handoff only for state changes.

## Owner decisions (fixed)
- Name Neon Speed (renamed from Racer's Blood on 2026-11-17; save keys and app id `com.racersblood.game` keep the old name on purpose). Real brands. Free Chapter 1 demo first, one city loop, short tracks later.
- Rain and snow change grip and visibility (clear 1.0, rain 0.72, snow 0.63 at NORMAL; owner 2026-11-17: snow is only a little more slippery than rain and accelerates almost as fast).
- Minimise asset credits: car bodies come from the FREE tier of Tripo3D (web UI, about 13 generations; Carlos generates them and drops GLBs into `public/models/{civic,350z,supra,evo,rx7}.glb`). Everything else procedural. No paid credits. The game must work without the GLBs (procedural fallback car) and pick them up automatically when present. (Decision 2026-11-14, feedback round 1.)
- LOCKED (round 3): the turbo (boost model in `physics/drivetrain`, whistle, blow-off, flutter, shift pops in `audio/turboSound`, `AUDIO` turbo defaults, per-car turbo config) and the approved rain/snow physics are NOT to be changed. Carlos likes them.
- Camera shake is a setting (Off / Low default / Normal) and only comes from impacts and big slides (> 0.5 rad); plain acceleration or wheelspin never shakes the camera (regression test `tests/camera-check.mts`).
- Saving (round 3): every stateful module implements `Serializable` (`snapshot()`/`restore()`, contract in `src/types/game.ts`); a restored race must run identically to an uninterrupted one (`tests/save-roundtrip.mts`). Saves are versioned JSON (`core/gameSave`, `SAVE_VERSION`, `MIGRATIONS` hook), 3 manual slots + autosave; bad or future-version saves are rejected, never crash. Esc pauses (and autosaves); skipping cinematics, dialogue or cards never leaves the race.
- Sound (2026-11-16): background music changes by itself (2026-11-20, owner never wants to press Next song): `audio/musicDirector` shuffles 9 generative deep-house songs (`audio/houseSongs`) and the synthwave track with a filter-sweep crossfade; Settings > Music style Auto (default) / Deep house / Synthwave, Next song is only an extra; engines play recorded loops by default (CC0 / CC BY, `public/audio/engines/`, credits in `docs/audio-credits.md` and in-game from `public/audio/engines/CREDITS.txt`; Settings > Engine sound switches to the per-car synth). Everything else stays procedural. Voicing presets (engine Smooth/Raspy/Aggressive, squeal Soft/Sharp) are chosen in the K panel.
- Bad weather must stay readable (round 4): `npm run visual` asserts mean luminance, clipped pixels and local contrast in CLEAR/RAIN/SNOW; keep it passing when touching lights, fog, bloom or particles. Procedural cars are lofted bodies from proportion data in `data/cars.ts`.
- Weather physics is a setting `weatherPhysics`: NORMAL, AGGRESSIVE (default), EXTREME. Rain grip 0.72/0.60/0.50, snow 0.63/0.53/0.44 (braking uses the same; snow traction `SNOW_FEEL.tr` 0.35). AGGRESSIVE and EXTREME add puddles (55% grip, hydroplaning), snow banks at corners, ice in the tunnel and on the bridge, a looser tail in snow; rain and snow ramp in over ~20 s. Same rules for the AI. (Round 2.)
- Turbo is a drivetrain model (boost with lag, extra torque, events for shift, lift and limiter) with per-car config: Supra twin, Evo single, RX-7 sequential twin, Golf single, E61 twin (diesel, 5200 rpm); Civic, 350Z and M3 are naturally aspirated. The synth engine (AudioWorklet, oscillator fallback) stays as the fallback and the "Synth" setting; recorded engine loops are allowed (see Sound above), CC0 / CC BY only, every source logged in `docs/audio-credits.md`.
- Props may come from Meshy's FREE tier as GLBs in `public/models/props/` (procedural fallback otherwise). Cars: Tripo free tier (above). Round 2 lore is canonical in `docs/story.md`.
- Session 5 (fixed): STANDARD assist = the approved handling (assists BEGINNER/PRO deviate from it, never STANDARD). Weight transfer is per-car data (`CarTuning`); balance is guarded by `tests/balance-check` (lap-time bands, each car at least as fast as the cheaper one: Civic, Golf, 350Z, RX-7, E61, M3, Evo, Supra). Maps are data (`src/data/tracks`), validated by `tests/tracks-check`; sprint = one run, `raceSamples` shorter than the loop. AI never gets more grip or power than the player; its only help is the rubber band in `physics/aiDifficulty` (capped at 9 %, shrinking per level, Legend none; Legend unlocks after the story). Chapter 2 and its branching choice (flags `open` / `sponsor`) are canonical in `docs/story.md`.
- Session 6 (fixed): visual identity follows docs/art-direction.md (looks, palettes, quality bars, budgets) and menus follow docs/ui-style.md. Brands on signs, parts and upgrades are FICTIONAL. Performance upgrades never touch the locked turbo model (the turbo part only scales an existing turbo). PR must rise with every upgrade (tests/tuning-check). Mobile install: docs/mobile.md.
- Qwen branches are `qwen/<task>`. Never merge without `/review-qwen`.
- 2026-11-15 (session 8, fixed): APPROVED handling: the handbrake carry and drift hold in `physics/legacy/stability` (owner: "I love it"); keep them, tune around them. 2026-11-17: a handbrake held longer than 0.5 s fades to 20 %; on release the handbrake lets go at once (rear to its target in ~0.15 s; the throttle drift hold still keeps a slide going while on the gas) and a new pull bites at once (`handbrakeTarget`, both models, tests/handbrake-hold-check, tests/lab/hb-switch.mts); the AI re-pulls every 0.3 s, HB_ALAT 1.2 -> 0.5; balance bands re-measured. City corners were widened on purpose (tests encode the new widths). Phone controls (owner 2026-12-08): touch wheel = GAS + HANDBRAKE on the right, NITRO + BRAKE on the left over drag steering; tilt and arrow schemes unchanged. Phones always play landscape: when the OS shows portrait the page is drawn turned (core/viewRotation, ui/rotateHint), never paused. Eight cars: Civic, Golf IV GTI, 350Z, RX-7, 535d Touring (E61), M3 (E46), Evo VIII, Supra; four price tiers of two. Free races are competitive: rivals at full skill, in cars of the player's tier, with the player's upgrade levels. No more visual work on the existing car models (new cars only). Tyre smoke stays subtle (small, grey, under the bloom). Repo: private GitHub `ESPAndroidEZ/neon-speed`, push after every block.
- 2026-12-08 GRAPHICS BLOCK (owner): "everything procedural" is LIFTED for free CC0 assets (Poly Haven HDRIs + PBR textures, ambientCG, Kenney / Quaternius models); every source + licence goes in `docs/asset-credits.md`; no paid services, no AI credits. "No visual work on existing cars" is LIFTED for MATERIALS ONLY (paint, glass, chrome, tyres, rims, lights); shape changes need a before/after and the owner's OK. Still LOCKED: handling, turbo, rain/snow physics, handbrake, STANDARD assist, all gameplay. Goal: modern stylised night street racer. Every step: before/after pairs at the same camera spot, `npm run visual:q` ALL PASS, LOW draw-call budget, frame time on HIGH and LOW; best look on HIGH/ULTRA, LOW at least as fast as before. NFS games are inspiration only, never copied.
- 2026-11-15: Qwen runs through Hermes, not Aider. Qwen may also build 3D models as headless Blender scripts (`blender/`, `scripts/model-build.sh`, checked by `scripts/model-check.mts`); a Tripo GLB, if present, is never overwritten without FORCE=1. Blender: `scripts/setup-blender.sh`.
