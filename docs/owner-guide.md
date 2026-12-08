# Neon Speed: owner's guide

Last updated: 2026-12-08 (deployed up to 1eeadce; the Fable UI round fc719b8 is merged and deploys after its brightness check; you are on a long break).

For Carlos. Plain language, no code reading needed. Updated at every checkpoint (last: 2026-11-20, after W2 lap boards, W3 lobby and Free Drive W5.1-W5.4: city, looks, traffic, maps, speed cameras). The technical version for Claude and Qwen is `docs/skills.md`; the list of changes by date is `docs/changelog.md`.

## 1. What the game is today
A 3D arcade street racer that runs in the browser (phone and PC), English and Spanish.
- **Cars:** 8 real-brand cars (Civic, Golf IV GTI, 350Z, RX-7, 535d Touring, M3, Evo VIII, Supra), upgrades in four price tiers, power stages 1-4, paint and looks.
- **Tracks:** 9 (Kestrel Bay, Neon Strip, Container Maze, Cliffside Run, Mountain Pass, Coast Run, Container Drift, **Drift Ring** and **Serpent Drift**: the last two are curves only).
- **Weather:** clear, rain, snow, with different grip. Rain and snow change how the car slides.
- **Story:** Chapter 1 (4 races), Chapter 2 (6 races, a choice that changes the ending) and the new **Chapter 3 "Blood on the Wall"** (5 races, a final choice, two endings). Six short **cinematics** play at key moments and can be replayed from Crew.
- **Modes:** story, free race, daily challenge, drift maps, online races (friends, room code), **manual gearbox** (with "perfect shift" nitro rewards).
- **Controls:** keyboard, gamepad, phone (tilt, touch wheel, buttons). On a phone you can **move the buttons** (Settings > Controls) and the game is **landscape only**.
- **Music:** 9 generative deep-house songs plus a synthwave track that shuffle and blend into each other by themselves (style Auto by default; Deep house or Synthwave only in Settings > Advanced > Sound). A small "Now playing" line shows each new song (can be turned off).
- **Driving style** (Settings > Basic, 2026-11-25): **Classic** (default, the handling you approved, unchanged) or **Street** (more grip, sharper turn-in, about 40 % stronger nitro with a stronger edge blur and FOV kick, quicker key steering, a closer camera at speed). Numbers in `docs/feel.md`.
- **Neon Harbor street life** (2026-11-25): challenger cars (flash your lights to race), shops as places (Garage, Parts, Paint), districts that open with REP, street sprints, drift runs and a runway drag from rings in the city, a Street events screen in the main menu, and paid paint-shop items (underglow kit, vinyls). Plan and file list: `docs/underground-plan.md`.
- **Settings:** Basic and Advanced tabs, graphics Auto (adjusts to the device), subtitles off by default.
- **Tutorial:** four short slides after choosing the language; it says the handbrake is overpowered.
- **Online lap boards (live since 2026-11-21, empty until people race):** your best lap per map, weather and car class goes to an online board (top 10, your rank, a daily-challenge board). The map screen shows the top 3, the results show "#3 of 41". Times are checked for plausibility (speed, length, checkpoints in order), not verified, and say so. Races driven offline are sent later. Beginner assists and drift maps are left out. It starts working once you OK `scripts/apply-server-schema.sh` (it adds three tables, after a backup).
- **Own online lobby (installed on the server 2026-11-21; players reach it once the administrator adds `/ws/`):** "Open rooms" list and Quick race on the Online screen; falls back to the old peer-to-peer method when our server is not there. If the host leaves, another player takes over and the race goes on. Install needs your OK (`scripts/setup-server-lobby.sh`) plus the administrator's `/ws/` proxy.
- **Free Drive (Neon Harbor, live since 2026-11-21):** drive your garage car around the open city from the main menu; Respawn / Pause buttons at the top; the pause menu has fast travel to the six districts and a photo button. Each district has its own look and street lights; rain and snow change the streets; traffic with traffic lights and people on the sidewalks; a minimap, and a full map in the pause menu where a tap sets a GPS route; speed cameras, drift zones and a car meet. Your city records and the spot where you stopped are saved. No missions or city races yet.
- **Neon Harbor details (new, live since 2026-11-21):** roof clutter, sidewalk furniture, 8 more shop signs, five kinds of traffic (incl. yellow taxis), and a street + district line above the minimap.
- **City races in Free Drive (new, live since 2026-11-21):** gold rings on the street, one per district (6). Stop in one and a card offers "Street race: Downtown Loop · 2 laps · 1.5 km · 3 rivals"; press Race (or Enter). The race uses a map drawn from the city's own streets (a loop found by the GPS), pays like a free race (once), keeps your best time, and "Back to Free Drive" puts you back at the ring. City races do not go to the online lap boards.
- **Feedback and support:** players can send you a message from Crew > Feedback & support, and a "Support the game" tab shows your IBAN (voluntary).

- **New in December (2026-12-07/08):** replays (Watch replay, Highlights, Save clip, Photo mode, send your race with feedback), a compact 3 km Free Drive city marked (beta), always-landscape on phones with a full-screen lock, fewer stutters, a rebuilt Drift Ring, a graphics pass (less glare, wet road, lamp light, gunmetal rims, softer neon) and a UI round for every screen size (done by Claude Fable). Before/after gallery: https://claude.ai/artifact/UMM6Hvd4rq8156qi4Vq5zE (private until you share it).

## 2. How it fits together
```
Player's browser (the game)
   |  loads the game files                 |  saves / loads progress, sends feedback
   v                                       v
nginx on notcarlos.mosidealus.nl  --->  PHP API (api/storage.php, api/feedback.php)
(static files; managed by Ansible)           |
                                              v
                                   MySQL 8.0, its own small instance
                                   (127.0.0.1:3307, database "neonspeed")

Online races: browser <-> browser (WebRTC) using the free public PeerJS service.  Your server is not involved.
Code and docs: GitHub (ESPAndroidEZ/neon-speed). Deploy script: scripts/deploy-server.sh
```
- **Progress is stored on your server**, not only in the browser. The browser keeps a copy so the game also works offline.
- Each browser gets a secret **player code** (Settings > Advanced > Game). It is the key to that player's progress: copy it to continue on another device. There are no accounts and no passwords. Whoever has the code has the progress.
- The old Percona cluster database (`mysql.service`) is **disabled**; its data in `/var/lib/mysql` was not touched.

## 3. Things you do (cheat sheet)
Run these in the Claude prompt with `!` in front, or in a WSL terminal. For anything on the server you must be logged in first: `tsh login --proxy=tele.true.nl` (the login expires after about 12 hours: error "cert has expired").

| I want to | Command |
|---|---|
| Put the new version on the website | `~/racer-blood/scripts/deploy-server.sh` |
| Get feedback emails | `FEEDBACK_EMAIL=you@example.com ~/racer-blood/scripts/set-feedback-email.sh` (once) |
| Read what players wrote | `~/racer-blood/scripts/read-feedback.sh 20` |
| Repair or rebuild the game database | `~/racer-blood/scripts/setup-server-db.sh` (safe to repeat) |
| Make a backup of all player data (NOT automated yet) | `tsh ssh root@notcarlos.mosidealus.nl 'mysqldump --defaults-file=/etc/neonspeed-mysql/root.cnf neonspeed' \| gzip > neonspeed-backup.sql.gz` |
| Run all checks | `cd ~/racer-blood && npm run build:q && npm run test:q` |
| Try the game locally | `cd ~/racer-blood && npm run dev` then open http://localhost:5173 |
| Set the git name and email (once, in a WSL terminal) | `cd ~/racer-blood && git config user.name "Karlos Georgiev" && git config user.email "<your email>"` |

## 4. Decisions made
- **Redis: not now.** The server answers in about 50 ms; the network is the slow part. Revisit for leaderboards at scale, our own lobby server, or per-person rate limits. Details: `docs/roadmap-online.md`.
- **Own online lobby: later.** Friends play fine with the current system. Build it when strangers or some phones cannot connect. Details: `docs/roadmap-online.md`.
- **A database cannot raise the frame rate.** It cut the download at every launch (526 KB to 28 bytes when nothing changed). Graphics speed is the browser's job; the Auto quality setting handles it.
- **Subtitles off by default.** The opening cinematic narration and the new cutscenes always show their text.
- **Turbo, rain and snow physics, and the handbrake feel are locked** (you approved them). They are not changed without asking.

- 2026-11-25: Street style only changes YOUR car (rivals keep their own tuning); turbo, rain/snow grip and the handbrake carry/hold are untouched. Restore point: git tag `driving-backup-2026-11-25`.

- 2026-11-25: underglow is now a paid kit per car (old choices kept free); areas open at REP levels (Strip 2, Old Town 3, Industrial 4, Hills 6, Bay 8); the story always opens the district it needs.

## 5. Security and housekeeping to know about
- **Backups (installed 2026-11-20):** the database is dumped every night at 03:30 (14 days kept, `/var/backups/neonspeed`). The first backup was restored into a scratch database and every table matched (`neonspeed-restore-test` PASSED). Our MySQL log rotates weekly.
- **Old firewall rules:** the server firewall still allows ports 3306, 4567, 4568 and 4444 from anywhere (they belonged to the old Galera cluster). Nothing listens on them now. Recommended to remove them; ask whoever manages the server, since the firewall may be managed by Ansible.
- **Mail:** feedback emails come from the server's own mail system, so Gmail may put them in spam. Every message is also stored in the database, so nothing is lost.
- **Your IBAN is in the game's code** and therefore visible to anyone who can see the repository or the website. The repo is listed as public in the notes: decide whether to make it private.
- **Teleport login** expires; the player code is a secret; Ansible manages the nginx config (do not edit it).

## 6. What is NOT verified (honest list)
- 2026-11-24 round (story places, Chapters 4-5, REP, medals, duels, Knockout, police, time of day, fly-by): built and covered by unit tests plus screenshot reviews on a software renderer; NOT tried on a real phone or a real GPU. Things to try by hand: drive into a pink ring in Free Drive and start the event, finish it and see that you return to the city; cause heat with a camera flash above 200 km/h and get busted and escape; cycle the time of day; start a Knockout race; challenge a rival in Rival duels; check the REP bar and a locked car in the garage; play with tilt steering and automatic gas.
- Never played on a real iPhone or Android phone by anyone but you and friends: landscape lock, tilt, the button editor and long-press behaviour are only tested in an emulator.
- The engine sound changes (less shrill) were never heard.
- The new Chapter 3 races have not been balanced (are they winnable with your starting cars?).
- The live website was updated on 2026-11-21 (version 2a6611b): everything built so far, incl. Free Drive and city races. Checked: site 200, health page ok, the new texts are in the live code; nobody has played it on the live site yet.
- Real-device performance of the Auto graphics setting.
- The online lap boards were tested with real AI laps on the server's PHP and with a fake server in the browser, but NOT yet against the real database (the tables need your OK: `scripts/apply-server-schema.sh`, then `node tests/lab/scores-curl.mjs`). Nobody has submitted a real human lap yet.
- The own lobby was tested with two browser windows on this PC and a local server, never on phones or through the real server; on this PC's software graphics the room list took up to a minute to show in a second window (the window was frozen while loading; it retries), so check it on real phones.
- Free Drive was driven only by a bot in a software-rendered browser on this PC (frame rate there is low); never on a phone or a real GPU. Performance on phones is unknown.
- The automatic picture check found the "Neon Night" look less colourful than its target in one race view (was fixed on 19 November, came back with an earlier update, not today's work); logged as QA #13.
- City races were tested by a bot in a software browser on this PC (one full race on the Downtown Loop); never by a person, on a phone or a real GPU. The race map is a street map built from the loop, not the Free Drive city itself, so the buildings look like the race maps, not like Neon Harbor's districts.
- Free Drive was checked with screenshots in all 6 districts and 3 weathers on this PC's software graphics; the street lights in snow still look like plain white bars (small, open).
- Story input needed: city missions (story jobs in Free Drive) wait for your ideas; the story is yours (docs/story.md).
- Decision needed: jumps in the city. The car physics is flat (2D), so a jump needs either a small vertical model or a faked airtime animation. Tell me which you prefer.
- Spanish results screen shows money as "+ $3,000" (English style); the map screen uses "2.500 $". Small, not fixed yet.
- The new song transitions and the four new songs were checked by measurement (no clicks, same loudness), not by ear: listen to `logs/music/join-*.wav` and `logs/music/house-6..9-*.wav`, or just play for a few minutes.

- Street driving style: tuned with bots and lab numbers only; nobody has driven it by hand on a phone or PC yet.

- Underground round (challengers, shops, locked areas, city sprint/drift/drag, Street events, paint shop): checked by unit tests, bots and headless screenshots only; not played by a person on a phone. Drift targets (about 1.2 points per metre) are set from bots that do not try to drift: they may be too easy or too hard for a real driver.

- Free Drive still open: lamp posts and street furniture can be driven through; some narrow gaps between downtown blocks are drivable; the Harbour is the slowest district to draw.
- Open-world block (collisions, traffic model, camera arm, in-city outrun): measured with labs and one headless browser run; nobody has driven it by hand yet, and the rival's pace on hill roads and in rain is untested.

- December work not yet checked on a real phone: replays/clips/photo mode, the landscape lock and black-flash fix, the stutter fixes (measured only with software rendering), the new road surface and lighting, the compact city's feel, and the Fable UI round (only 3 sizes fully re-photographed, Spanish only on settings).

## 7. How the documentation works (so it stays true)
| File | Who reads it | What it holds |
|---|---|---|
| `docs/owner-guide.md` (this) | you | what exists, how to operate it, decisions, risks |
| `docs/changelog.md` | you | what changed, by date |
| `docs/roadmap-online.md` | you and Claude | the online / Redis / leaderboard plan |
| `docs/master-plan.md` | you and Claude | the list of big jobs and the status of each item |
| `docs/prompts/everything.md` | you | the prompt to paste into a new session to start or resume all of it |
| `docs/handoff.md` | Claude | live status, Done and Next, one log line per session |
| `docs/skills.md` | Claude and Qwen | where things live in the code, how-tos, server facts |
| `docs/story.md`, `docs/qa-report.md`, `docs/code-map.md` | Claude | story canon, visual bugs, file index |

**The rule:** after every change the affected documents are updated in the same step, and every session ends with `/checkpoint`, which updates this guide, the changelog and the handoff, commits and pushes. If you ever see this guide disagree with the game, tell Claude: that is a bug in the docs.

## 8. Glossary
- **Deploy:** copy the built game to the web server.
- **Checkpoint:** save the work: docs updated, committed, pushed to GitHub.
- **API:** the small PHP programs on the server the game talks to.
- **Incremental sync:** at launch the game asks only for what changed, not everything.
- **P2P / WebRTC:** players' browsers connect straight to each other.
- **TURN server:** a relay that helps players behind strict networks connect.
- **Teleport (`tsh`):** the secure login tool used to reach the server.
- **Ansible:** the system that manages the server's configuration; some files must not be edited by hand.
