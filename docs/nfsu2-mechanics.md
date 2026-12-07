# Need for Speed: Underground 2 (2004): how its systems behave

Research note (2026-11-25), written so we can rebuild the same behaviour in our own code. It uses public sources only: fan wikis, modders' documentation and settings files, a public dump of the game's English UI text, reviews and speedrun guides. Nothing was decompiled, and no EA code was copied. Each fact names its source key (list below). **Confidence:** [T] (the game's own text) and the wiki pages are solid. [C] is a modder's measurement. [S] is a fan "reverse spec" that disagrees with the wiki in places (for example its map icon colours), so treat its numbers as rough guesses only.

## Sources
- [W] Wikipedia: https://en.wikipedia.org/wiki/Need_for_Speed:_Underground_2
- [F-x] NFS Wiki pages (fetched through the MediaWiki API): Outrun https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Outrun, Drag https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Drag, Drift https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Drift, Racebreaker https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Racebreaker, Career https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Career, Stage 1 https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Career/Stage_1, Sponsors https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Sponsors, Special Event https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Special_Event, Circuit / Street X https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Street_X, Bayview https://nfs.fandom.com/wiki/Bayview, Nitrous parts https://nfs.fandom.com/wiki/Need_for_Speed:_Underground_2/Performance_Shop/Nitrous_Oxide
- [T] In-game English text dump (tutorial tips, HUD strings, SMS): https://github.com/yugecin/nfsu2-re/blob/HEAD/docs/dumps/language_english.txt
- [X] NFSU2 Extra Options settings file (mod defaults): https://github.com/ExOptsTeam/NFSU2ExOpts/blob/HEAD/NFSU2ExtraOptionsSettings.ini
- [C] Camera research and a memory-read measurement of U2's camera: https://github.com/RedInBlue/MWmechanics/blob/HEAD/MW_Camera_Port_Research.md and https://github.com/RedInBlue/MWmechanics/tree/HEAD/tools/u2cam
- [S] Fan "UG2 reverse spec" (low confidence): https://github.com/mbadua11/Full-Throttle--Underground/blob/HEAD/Docs/UG2_REVERSE_SPEC.md
- [R] Reviews: Worthplaying PS2 https://worthplaying.com/article/2004/11/27/reviews/20866-ps2-review-need-for-speed-underground-2/ and a SuperCheats user review https://www.supercheats.com/need-for-speed-underground-2/full-review/446-lambo84136/ (quoted from search snippets)
- [SR] Speedrun guide: https://www.speedrun.com/nfsu2/guides/858md

## 1. Handling feel
**What the player feels:** grippy, arcade-real handling. Cars do differ (AWD, FWD and RWD "all drive and handle differently" [T]), but the car mostly goes where you point it. Slides happen when you ask for them.
- **Stability Control** is a player option (Pause > Options > Player, On/Off). The game's tip says: "Turning it off will allow your car to slide around corners" [T]. So the default car has an assist that holds it straight, and drifting outside drift events happens mostly with the assist off, or by provoking it.
- **Brake-to-drift:** the trail-braking tip warns "Be careful not to throw the car into a drift" [T]. Braking while turned in rotates the car. Another tip: one downshift going into a turn can slow you enough to skip the brakes [T].
- **Rain:** "traction will be reduced slightly ... your car may slide more than normal" [T]. [S] guesses 10 to 15 % less grip.
- **Tuning:** a dyno and live test-track tuning adjust springs, shocks, gearing, aero, brake bias, tyre grip and turbo. Spoilers and hoods change downforce [W][T].
- **Drift events** use a looser, drift-specific handling, according to player consensus. I found no hard U2 source for this. The same studio's next engine (Carbon, through the ExOpts mod) has an explicit Normal/Drift physics switch.
- Unverified numbers from [S]: at top speed, steering authority falls to about 35 to 40 % of the low-speed value. A mild counter-steer assist starts above about 12 to 15° of rear slip. An anti-spin yaw correction starts above about 45°. A handbrake tap cuts rear grip by 60 to 70 % for 0.3 to 0.5 s. Releasing the throttle straightens the car in about 0.5 s.
- **How to mimic:** keep STANDARD as it is, and add a "Stability control" setting where ON adds yaw damping and auto-straightening, so slides need handbrake or brake-in-turn. In drift events, swap to a looser rear-grip preset.

## 2. Walls, objects, traffic collisions
**What the player feels:** forgiving contact. Reviewers note that cars "didn't flip when hitting something in a straight line", that there are invisible barriers after a crash on a U-turn, and that cars "can crash into anything and nothing happens" [R].
- Route and locked-area edges are **glowing neon barriers** (the ExOpts options `RemoveRaceBarriers` and `RemoveLockedAreaBarriers` show that both exist [X]).
- **Car Damage** is a gameplay option, but it is visual only (cracked glass and similar) [T][X]. There is no mechanical damage and no wrecking.
- **Hitting traffic:** the "TRAFFIC HIT" popup costs Racebreaker points and resets the action multipliers [F-Racebreaker][T]. In Drag, any crash into traffic or an obstacle means "Totaled!" and you are out of the race [F-Drag]. In Drift, touching a wall ends the current drift, loses its points and resets the multiplier to x1 [F-Drift].
- I found no documented numbers for speed lost along a wall, traffic mass or breakable props. [S] (a guess) says walls give a high-restitution bounce with low speed loss and no crumple.
- **How to mimic:** keep our low-bounce walls with only a small speed loss when sliding along them. Make traffic heavy but not race-ending in free roam. Put the punishment into the *score* (wipe nitrous and style multipliers) rather than into physics.

## 3. Camera
**What the player feels:** a calm chase camera that swings to show the drift angle and leans slightly into turns.
- Views: Bumper, Hood, Close, Far, plus a hidden "Super Far". There is a "Jump Camera" option for big jumps and a "Favorite Drive Camera" setting [T].
- U2 stores each view as type, angle, **lag**, **height** and lateral offset [C]. No public source lists U2's numbers.
- **Measured in U2** [C]: the chase views roll into the turn by **2.1° per g** of sideways acceleration (Close 1.9, Far 2.3), with a **0.5 s first-order lag**, linear up to about 10° with no clamp. Hood and Bumper never roll.
- **Shared camera mover** [C]: these were measured in MW and Carbon, and U2 runs the same mover. The heading target blends from the car's nose below **8 m/s** to the direction of travel above **13 m/s**. That is why a drifting car shows its angle on screen. Forward lag runs from **0.4 s at low speed to 0.2 s at high speed**. The speed blend is full at about 71 m/s (256 km/h). An extra drift lag term ramps with speed over 10 to 20 m/s and with slip over 0 to 90°.
- Unverified numbers from [S]: about 6 m back and 2 m up, FOV 65° at rest rising to 86° at top speed, nitrous adds a +8 to 12° FOV kick over 0.2 s that decays over 1.5 s, and the camera stays calm on impacts.
- **How to mimic:** in `chaseCam`, aim the yaw at the velocity direction above 13 m/s (blend from 8 m/s), add roll of 2.1°·g_lat with a 0.5 s filter, and shrink the position lag from 0.4 s to 0.2 s with speed.

## 4. Nitrous ("Racebreaker")
**What the player feels:** nitrous is earned by driving with style, and you can bank up to **two bars**. The second bar (bright blue, gold in Drag) makes the shot stronger: "Double the N2O output ... by gaining enough points to fill the meter's overflow gauge" [T][F-Racebreaker][W].
- Nitrous needs an installed kit (Street / Pro / Extreme, $750 / $2,000 / $4,000) [F-Nitrous]. **Leaving a shop refills one bar.** One full bar does more than several small bursts [F-Racebreaker].
- Fixed points per action (points, max multiplier): 360° donut 400 (x1), **Avoided Accident** (close pass at speed) 150 (x5), **Clean Section** 150 (x3), Gained 1st/2nd/3rd/4th 200/100/50/20, J-Turn 500, Lead Lap 150 (x2), **Leap Frog** (jump over traffic) 1000, Shortcut 200, Spray Show (nitrous purge) 100 [F-Racebreaker].
- Points that grow over time: Burnout, **Draft**, Hang Time, Hydros, **Power Slide**, Reverse. **Traffic Hit** costs points and resets the multipliers [F-Racebreaker].
- No nitrous in Street X or Drift [F-StreetX][W]. Speedrunners farm a Spray Show 360 at the start line and a Lead Lap bonus for early nitrous [SR].
- Visuals: taillight light-trails while nitrous is on (`NosTrailRepeatCount = 8` [X]), plus the FOV and blur kick from §3 [S].
- **How to mimic:** turn our refills into a points-to-nitrous meter with a second overflow bar that doubles the boost. Use the action table above as the default points.

## 5. Traffic
- Quick Race "Traffic Level" is None / Minimum / Moderate / Maximum [T]. As a hint from the same engine family, Carbon's ExOpts densities are 3 / 10 / 50 (out of 100) for Min / Mod / Max.
- Traffic runs in both directions. The organic-drift tip warns that "the outside lane is risky because of the likelihood of oncoming traffic" [T]. The freeway tip, "Early lane changes will help avoid ... unsuspecting traffic vehicles" [T], suggests traffic hardly reacts to you.
- Traffic is part of scoring: near misses, Leap Frog and hits (§4), and Downhill Drift bonus zones include areas "near traffic vehicles" [F-Drift]. Drag lanes contain oncoming and cross traffic [F-Drag].
- **No police in U2** [W]. That is a series first since Hot Pursuit 2.
- **How to mimic:** add a traffic-level setting, keep the IDM agents mostly oblivious (late, mild braking, rare lane changes), and reward near misses.

## 6. Outrun and rival AI
- **Start:** drive beside or behind a roaming tuner at about their speed and **flash your headlights** when prompted [F-Outrun]. There is **no route**: "Drive anywhere and do anything to shake him from your tail" [T].
- **Rules:** the leader wins on reaching a **1000 ft (300 m) lead**. The chaser must catch up and pass to take the lead. HUD states: "Catch Them!" / "Lose Them!", "You have the Lead!" / "You Lost the Lead!", and an **"Overtime"** state [T]. When you are behind, an orange GPS arrow points at the opponent once the gap is over **180 ft (55 m)** [F-Outrun].
- **Rewards:** bank cash (100 or 250 per a wiki search snippet). Each stage limits the number of wins (3 in the intro). Win counts unlock unique parts, for example Stage 2: 4 wins give hoods; Stage 4: 9 wins give ECU/turbo/brakes; Stage 5: 11 wins give wide-body kits [F-Outrun][W].
- Game tip: when trailing, "hang back a little to react to quick turns", then pass on a straight [T].
- **Race AI by difficulty** [F-Career]: on Easy, opponents rarely dodge traffic or use shortcuts and make more mistakes. On Medium they may brake into corners and block passes. On Hard they almost always brake properly and block, and rarely make mistakes. Quick Race has a **"Catch Up"** on/off option [T]. A review says it is "really easy to catch up to the other cars after a mistake" [R]. [S] guesses that the AI gets about 1.2 to 1.4x acceleration when far behind.
- Every grid race has a **Head Start** bonus for hitting the optimal revs at the end of the countdown [F-Drift][F-Circuit].
- **How to mimic:** see top-10 item 1. Our current outrun (a set route, a 240 s cap, losing at 400 m) is stricter than U2's.

## 7. Drag
- **No steering, lane changes only.** A course has at least 4 lanes and is 1.0 to 1.9 mi (1.6 to 3.1 km) long. Oncoming traffic, cross traffic, roadworks and train-yard doors force lane changes. Hitting any of them means "Totaled!" and a DNF [F-Drag][T].
- **Manual shifting** with feedback on the tachometer and a centre circle: White "Short Shift", Blue "Good Shift" (no loss), **Green "Perfect Shift" (a speed boost)**, Red "Over Rev" (adds heat), and "Missed Shift" [F-Drag][T]. Each car and gear has its own perfect point [T].
- **Engine temperature:** a bar fills while above the redline (including at top speed in top gear) and drains below it. A fire icon flashes near the limit, and full means "Blown Engine" and a DNF [F-Drag][T].
- **Drafting** behind a car gives a slingshot for passing [T]. Nitrous works, and its double bar pulses gold [F-Racebreaker]. The HUD enlarges the tach and temperature gauges [W].
- **How to mimic:** a drag mode with auto-steer that snaps to lanes, shift-quality bands on the tach, a heat bar, and traffic that ends the run.

## 8. Drift events
- A drift's points grow with **speed x angle x duration** and are **banked only when the drift ends**. Switching direction keeps it alive as a "Chained Drift" [F-Drift][T].
- **Multiplier** for this drift and the following ones, earned by points in a single drift: x2 at 250, x3 at 1,000, x4 at 3,000, **x5 at 8,000** ("Maxxxed"). The ExOpts default maximum is 5 [F-Drift][X].
- **Labels:** Good 1,000, Great 3,000, Superb 7,000, Colossal 15,000, Outrageous 20,000, Insane 50,000, Drift King 100,000 [F-Drift][T].
- **Bonus Zones:** diagonal white markings at the edge of closed courses, and off-road areas or spots near traffic on Downhill (Jackson Heights) runs [F-Drift][T]. A **wall hit** loses the current drift and resets to x1 [F-Drift].
- Closed courses race 3 rivals plus you. If the rivals finish well ahead, you get a 30 s timer to keep scoring [W]. Downhill drift is solo against posted scores, in normal traffic [F-Drift]. Tandem drift: stay close to your partner, and contact loses the drift [T].
- **How to mimic:** reuse `driftScorer` with these thresholds and labels, a banked score, and zone bonuses.

## 9. Open-world flow
- **Bayview** has 4 districts (City Core, Beacon Hill, Jackson Heights, Coal Harbor) joined by only a few roads. The 5 stages open them one by one. Locked areas are closed off by neon barriers [F-Bayview][F-Career][X].
- **Events start by driving into them.** Map icons: Circuit purple ring, Drag dark-blue ring, Drift lime ring, Street X light-blue ring, Outrun orange arrows, Special Event gold star, sponsor races an **X** [F-pages][T]. Some events are hidden and hinted at by SMS. The World Map can also launch past and uncompleted events [W][F-Career].
- **GPS:** open the World Map, pick an event or shop, choose "Activate GPS", then "follow the blue arrow" [T]. It sometimes gives wrong directions [R]. Map filters can hide categories [T].
- **Hidden shops** are marked by **coloured street lights**: performance blue, car specialties yellow, body green-yellow, graphics red, car lot aqua. Found shops appear on the map, and new parts arrive by SMS [T][R]. Megalow Parts is a discount shop [T].
- **Progress:** Stage 1 needs 5 world-event wins. Regular Stage 1 events pay $250 and up to 300 REP, and **REP grows with the winning margin** [F-Stage1][F-Career]. Sponsor offers depend on your average REP. A contract needs URL races plus 3 sponsor races plus N races of your choice plus DVD covers (Stage 2: 3 + 3 + 9 + 1 cover; Stage 5: 9 + 3 + 34 + 4) [F-Sponsors].
- **Visual Rating** runs from 0 to 10. DVD covers unlock from the rating, magazine covers from win counts, and Special Events are timed sprints with no barriers where you pick your own path [F-SpecialEvent][W]. Cash and info icons are collectibles you drive through [W].
- **How to mimic:** colour-coded markers, an outer-ring compass on the minimap, a World Map with a GPS arrow, hidden shops found by street lights, and REP that scales with the winning margin.

## 10. HUD
- **Minimap at bottom-left.** Far events show as icons on the outer ring pointing toward them, and in range they snap to their exact spot. Static or rotating, set separately for Explore and Race [T].
- The gauges (speed and tach), lap info and position can each be turned off [T]. The nitrous meter has two bars [F-Racebreaker]. Style popups appear ("DRAFTING", "CLEAN SECTION" and so on) [T].
- Drag: enlarged tach, temperature bar and shift circle. Drift: current drift, multiplier and "Best Drift" [T][W]. Outrun: lead or catch text plus the opponent arrow [T]. An SMS envelope flashes on new messages, with icons coloured by message type [T].

## Top 10 changes for a more Underground 2 open world (ranked)
1. **Outrun as in U2:** no route and no finish line. Win at a 300 m lead, the lead can swap, the chaser gets an arrow above 55 m, and there is no hard timer (or a long one with an "overtime" state). Effort S.
2. **Racebreaker nitrous:** a points-to-nitrous meter with an overflow second bar that doubles the boost, filled by the §4 action table, a refill on leaving the garage, and traffic hits that wipe the multipliers. Effort M.
3. **U2 chase camera:** the heading follows the direction of travel above 13 m/s, a 2.1°/g roll with a 0.5 s filter, and lag that shrinks from 0.4 s to 0.2 s with speed. A nitrous FOV kick is optional. Effort S.
4. **Minimap compass ring and World Map GPS:** off-screen events sit on the outer ring, and an "Activate GPS" button gives a blue arrow and route line. Effort M.
5. **Colour-coded event rings you drive into** (U2's colours), plus SMS-hinted hidden events. Effort S.
6. **Hidden shops found by coloured street lights** and kept on the map once found, with new parts announced by SMS. Effort M.
7. **"Stability control" setting:** ON is the calm default, OFF lets the car slide around corners. Brake-in-turn and handbrake start drifts. Effort S.
8. **Traffic level setting** (None/Min/Moderate/Max), two-way traffic that barely reacts, and near-miss and leap-frog rewards. Effort S.
9. **Optional police in free roam**, since U2 has none (cops off by default in free roam, kept for heat missions). Effort S.
10. **Drift and drag scoring as in U2:** drift multiplier thresholds 250/1k/3k/8k, labels and bonus zones; drag shift-quality bands, a heat bar and drafting. Effort M.
