# Hoki Off!

Mobile, single-player, top-down ice hockey. The person only passes and shoots. Not for sale or commercial use.

The name is written "Hoki Off!", with the exclamation mark and without a hyphen, and "Hoki Off" under the icon on the home screen. Until 26 Dec 2026 the game was called "Kaukalo". That name stays wherever people would lose something without it: the keys in the store (`kaukalo.` and `kaukalo3d.`), the caches in `sw.js`, the address of the relay. The repository and the address of the page keep "hokipeli".

"The person" in these notes and in the code is whoever is playing the game.

What the game is trying to become, and what matters most in it, is in `VISION.md`. Read it before choosing what to work on or how something should look or play.

## The rest of the notes

This file is loaded into every session, so only what everybody needs stands here. The rest is in `docs/`: how the code works, what has been decided, and the tests, by subject. **Before you change something, or judge it, read the file for it, whole.** What it says under "Decided" holds as much as what stands here. Most work needs one or two of them:

| You touch | Read first |
|---|---|
| Passes, shots, goalies, defence, hits, faceoffs, taps, the Shoot button, practice (`engine.js`, `ai.js`, `plays.js`, `spots.js`, `draw.js`, `ghost.js`, `target.js`, `power.js`, input in `main.js`) | `docs/play.md`, and `docs/playbook.md` for the plays of a set attack |
| Breakaways, penalty shots, the shootout (`solo.js`, `shootout.js`, `shotcam.js`) | `docs/duel.md` |
| How skaters and goalies move and stand (`body.js`, goalies in `render.js`, `CLIPS`) | `docs/bodies.md` |
| Whatever is drawn on the ice, 3D and classic, sweaters, faces, cameras, replays, speed (`js/3d/`, `render.js`, `side.js`) | `docs/3d.md` |
| Screens, strip, result, notes, sounds, adverts, the app and its updates (`index.html`, `front.js`, `quick.js`, `look.js`, `notes.js`, `audio.js`, `app.js`, `sw.js`) | `docs/screens.md` |
| The career (`climb.js`, `climb-ui.js`, `credits.js`, `goods.js`, `nhl.js`) | `docs/career.md`, and `docs/screens.md` for a new screen |
| ReelSeason, the real season of a club (`reel.js`, `reel-ui.js`) | `docs/reelseason.md`, and `docs/screens.md` |
| Last night's NHL, the endings of real games (`night.js`, `night-ui.js`), and `taken.js`, which it shares with ReelSeason | `docs/lastnight.md`, and `docs/screens.md` |
| Logos of one's own and crests (`logos.js`, `logos-ui.js`, `crests.js`), and whatever draws a club's name, letters or centre ice | `docs/logos.md` |
| The season of one's own, its save, awards and records (`league.js`, `office.js`) | `docs/season.md` |
| Two people on two phones (`net.js`, `turn.js`, `friend.js`, `relay/`) | `docs/friend.md` |

A new rule, decision or test goes into the file it belongs to, in a sentence or two; here only what everybody has to know, whatever they work on. When something changes, change the sentence that is there instead of adding another. Of measurements keep the latest.

## How it is built

Plain JavaScript, no framework, no bundler, no build step. `index.html` loads `js/*.js` in order; each file is an IIFE that puts one
object on `window` (or `globalThis`, so the engine also runs in Node).

| File | What is in it |
|---|---|
| `js/engine.js` | `Hockey.Match`: skating, puck, goalies, passes, shots, dump-ins, rules (offside, icing, penalties, overtime), line changes. No drawing, no sound. |
| `js/spots.js` | Measured average positions for the players off the puck |
| `js/plays.js` | `HockeyPlays`: the playbook, with a man more and five on five: what sets a play off, who goes where, what it opens. Loaded before `ai.js` |
| `js/ai.js` | `HockeyAI`: roles and spots for each team, decisions of the computer's puck carrier, `path` / `reach` / `lane` helpers |
| `js/body.js` | `HockeyBody`: the skaters. `pose()` works out a skeleton in three dimensions once a frame, `Painter` draws it, for both cameras; the goalies borrow its trunk, arms and mask |
| `js/tired.js` | `HockeyTired`: what one sees of tired legs: how much a team has left for the bars on the scoreboard, and who has an orange or red ring on the ice, for both looks. Runs in Node |
| `js/render.js` | `View`: canvas drawing. `paintIce()` paints rink, boards, benches and crowd once; players are posed every frame |
| `js/side.js` | `HockeySide`: the TV camera, for now only for goal replays. Borrows ice, skate marks and poses from the `View` and gives them height |
| `js/solo.js` | One against one, added to `Match`: shooter, goalie, saves, `watch()`, which finds breakaways in a game, and penalty shots. Loaded after `ai.js`, before `shootout.js` |
| `js/shootout.js` | `HockeyShootout`: the shootout, a `Match` of its own with turns and marks. Runs in Node |
| `js/target.js` | `HockeyTarget`: target practice, a `Match` of its own with five passes and what is lit in the net, seen by the camera of `shotcam.js`. Runs in Node, but for `light()`, which draws what is lit for both looks. Loaded after `solo.js` |
| `js/power.js` | `HockeyPower`: power play practice, without an end or of three attacks, played on an ordinary `Match` from outside. Runs in Node |
| `js/shotcam.js` | `HockeyShotCam`: the TV camera put down on the ice, behind the shooter or behind the person's own net, and its way down from the top-down view and back; in target practice too |
| `js/draw.js` | `HockeyDraw`: the window with the faceoff close up. Only drawing: what a flick does is in `engine.js` |
| `js/ghost.js` | `HockeyGhost`: the puck to shoot with when seen from behind the shooter, never in play: how a finger that slides off it is read (`Thumb`), and when the net on it is there, to aim at (`Net`). Runs in Node, but for `Net` |
| `js/ads.js` | `HockeyAds`: the adverts, sixteen made-up companies, painted into a box of any size, for boards, ice and the scoreboard, in both looks |
| `js/turn.js` | `HockeyTurn`: the match turned half round for the person of team 1, so that both people attack up, in every way of drawing |
| `js/net.js` | `HockeyNet`: two people on two phones. `Link` the line through the relay, `Pace` keeps the two matches in step, `Pair` everything from the code for a friend to playing again. No page in it, runs in Node |
| `js/friend.js` | `HockeyFriend`: the "Play a friend" screen, and what `main.js` needs to play such a game |
| `relay/` | The relay on Cloudflare Workers (`worker.js`, `wrangler.toml`): passes on what one phone says to the other. Cloudflare puts it live by itself when `main` changes in that folder (build watch path `relay/*`: without it every push would cut the lines of whoever is playing) |
| `js/notes.js` | `HockeyNotes`: notes from the pause screen. `Past` keeps the last seconds of the match, `freeze()` / `thaw()` turn a match into plain JSON and back, `Book` is the list on the phone. Runs in Node, but for the list |
| `js/audio.js` | All sounds. Sticks, shots, skates, boards, post and crowd are recordings, the rest is synthesised at start-up |
| `js/samples.js` | The recordings, generated by `data/sounds/pack.py`. Do not edit by hand |
| `js/liiga.js` | Generated by `data/build.py` from `data/*.txt`. Do not edit by hand |
| `js/nhl.js` | Fourteen real players of each of the 32 NHL teams: two lines, two pairs, a goalie and three who fill in, and the order of the teams in the standings of one day, and the All-Stars of three decades, generated by `data/nhl.py` from `data/nhl.txt`, `data/seasons.txt` (their last three seasons), `data/three.txt` (who fills in since the three best go by those) and `data/allstars.txt`, where the sources and the dates are. Do not edit by hand |
| `js/league.js` | Clubs, schedule, playoffs, market, ageing, awards, careers, records, save format (`pack` / `unpack`, `v: 3`; `upgrade()` brings `v: 2` along) |
| `js/climb.js` | `HockeyClimb`: the career, from beer league to beating the All-Stars of a decade: its tables (`TIERS`, `GEAR`, `STARS`, `DEBT`, `TASKS`, `LOAN`), the 24 other teams, who asks for a game, tasks, practice before a game, money, the loan shark, crowd, ladder, stars and their wages. Runs in Node |
| `js/climb-ui.js` | `HockeyClimber`: the screens of the career, the clock of those who wait, saving |
| `js/credits.js` | `HockeyCredits`: the credits after the title: what is in them, from the save alone (`cast()`, runs in Node), and the page on which they roll |
| `js/goods.js` | `HockeyGoods`: the pictures of the career's shop, six steps of each kind, drawn as SVG: `picture(kind, step, kit)` |
| `js/quick.js` | `HockeyQuick`: the clubs of a quick game, all of the Liiga and the NHL, equally strong on average. Runs in Node |
| `js/front.js` | `HockeyFront`: the front page with the light of ReelSeason, the page of the quick game, and the clubs to pick from |
| `js/reel.js` | `HockeyReel`: ReelSeason without its page: reading the answers of liiga.fi, which game waits, the table, the match that begins after two periods. Runs in Node |
| `js/reel-ui.js` | `HockeyReelSeason`: its page, asking liiga.fi |
| `js/taken.js` | `HockeyTaken`: a real game that is taken over, for ReelSeason and last night: its match, and keeping one that was begun |
| `js/night.js` | `HockeyNight`: last night's NHL without its page: reading a night, its endings and their order, which night, the save. Runs in Node |
| `js/night-ui.js` | `HockeyLastNight`: its page, the teams one follows, asking for the night |
| `js/logos.js` | `HockeyLogos`: pictures the person has loaded for clubs: which file is whose, taking away a plain ground, keeping them on the phone, handing them to whoever draws a club. Names and cutting run in Node |
| `js/logos-ui.js` | `HockeyLogoPage`: their page |
| `js/crests.js` | `HockeyCrests`: crests of our own, drawn: one for each team of beer league and six for the person's own of the career. `logos.js` hands them out, once there is a logo |
| `js/look.js` | `HockeyLook`: what the look of the screens needs beyond the styles in `index.html`: a club's sweater, the badge for a rating in the career (`BADGES`), a club's colours for words, the puck that slides to what is chosen |
| `js/office.js` | Season and manager screens, saving |
| `js/main.js` | Game loop, input, score strip, goal replays, power play practice |
| `js/3d/` | The 3D look: see `docs/3d.md`. `referee.js` there: the signals of the referee on the card of a penalty |
| `js/app.js`, `sw.js`, `manifest.webmanifest`, `icons/` | The game as an app on the home screen, kept on the phone for playing offline. `sw.js` reads the list of files out of `index.html` |
| `js/teams.js` | Two invented teams, used only by the tests |

## Working in several threads

Several Claude threads may be open on this project at once.

- `main` is the real game. GitHub Pages serves it at https://mhei-15.github.io/hokipeli/, straight from the root of the branch, so a push to `main` is a release. The repository is public for that: nothing private goes into it, not into commit messages either. Write decisions down as plain design rules, not as who said what.
- The artifact "Kaukalo hockey", under the game's old name, is a second copy, for trying things out: publish it only from `main`, after merging. Publishing from a branch that lacks the latest `main` removes other threads' work from the page, with no warning.
- Merge each feature into `main` as soon as it is done. First bring the latest `main` into the branch, keep both sides' changes, and rerun the tests on the result.
- One session may be working through `BACKLOG.md` by itself, by the rules in `WORKING-ALONE.md`. It releases what it finishes; only what waits for a decision is on the branch `next`. Other threads leave that branch alone, and need not follow those rules.
- An idea that is not decided yet is talked through with the skill `/pitch` (`.claude/skills/pitch/`), in a thread of its own. It builds nothing: it ends with a decision and an item in `BACKLOG.md`.
- Whatever thread an idea is agreed in, also one that began as something else: before the owner is asked for a yes to something new on a screen, they see it as it would stand there, as a sketch or one finished line with made-up numbers ("GP 41, W 28, L 13, 59 - 26"). A description alone is read in two ways.
- When research needs a page on a site this session may not open, ask the owner for access before going on: which site, and what for. Do not make do with search results or memory instead. Only the rounds of `WORKING-ALONE.md` do not ask, as they run by themselves: they go on without it and name the site in the report.
- Only one thread at a time changes gameplay (`engine.js`, `ai.js`). Two changes can merge cleanly and still upset the scoring balance together.
- Other work (graphics, sound, season screens) can go on alongside it. Two threads at once is a sensible limit, as most features also touch `main.js`.

## Review after bigger features

After a medium to big feature update, start an independent subagent to review the code, before merging into `main`.

- Medium to big means new behaviour in the game, a change to gameplay, the save format or offline storage, or work across several files. Small fixes, tuning a number and text changes do not need it.
- Independent means a fresh agent, not a fork of the thread that wrote the code. Give it the diff, what the feature should do, its "done when" if it has one, and which files in `docs/` to read, but not your own opinion of the code, nor whether you think the "done when" is met. It reports problems and changes nothing itself.
- The reviewer judges the "done when", part by part, not whoever wrote the code: it runs the short tests the item names, reads what the long measurements printed, looks at the pictures, and says of each part "met", "not met" or "could not be checked". A part that is not met is a finding like any other.
- Of a screen it also says whether somebody who reads the tables of the NHL and the Liiga would take every heading, number and short form the usual way. +/− is a number of single players, for example, and a team has GF - GA.
- A change to how a match plays gets a second reviewer, who does not see the "done when": he gets the game before and after, plays it like somebody who wants to win, 5 on 4 and 5 on 3 practice too, and says what is worse or too easy now. Why, and what else such a change needs, is in `WORKING-ALONE.md`, "Changes to the play: what round 113 taught": it holds for every thread, not only for rounds.
- It names every change under `test/` that the feature is not about, and every new line in `test/known.txt`, and says of each whether it hides a failure the change itself has made.
- Before a review `node test/check.js` has to be clean. Check each finding, fix the real ones and rerun the tests they touch. Have the result reviewed again when the fixes were more than a few lines, or touched the play, a save, `sw.js` or a key in the store, however small, with the fixes as what to look at: second reviews found faults that the first fixes had made, third ones nearly never found anything. What counts is that the last such change has been seen by somebody else. Three rounds at most: whatever still has something serious in it then is not released.
- Say at the end how many rounds it took, what was fixed, and what was left open and why.

## Things to know

- Units are feet and seconds. The engine steps at a fixed 1/120 s.
- World is centred on the centre dot: x ±42.5, y ±100. Each team thinks in its own frame, `world * T.dir`: own net at y -89, other net at +89, blue lines ±25.
- The person's team is team 0 and attacks up the screen.
- `M.user` is only whose phone it is: for the picture, the sound and as the default for taps. Never let `engine.js`, `ai.js` or `solo.js` decide anything by it: two phones with different `user` and the same taps must work out the same game (`test/two.js`).
- All randomness in the engine goes through `M.rand()`, which keeps its state in the match. Never use `Math.random()` in `engine.js`, `ai.js` or `plays.js`: goal replays re-run a copy of the match and must come out identical (`test/copy.js`).
- Browsers differ in the last digit of `Math.sin`, `cos`, `atan2`, `exp`, `log`, `pow`, `hypot` and `**`: with those, Safari and Chrome were playing different games within ten seconds of the same taps. The engine has its own (`Hockey.maths` in `engine.js`), made of + - * / and `Math.sqrt` only. Use them in `engine.js`, `ai.js`, `plays.js`, `solo.js`, `shootout.js` and `target.js`; drawing and sound may use `Math`. `test/same.js` checks.
- Keep functions out of the match state, or `copy()` breaks (it uses `structuredClone`).
- A field that a man, a team, the puck or the match gets only later on is named where they are made all the same (`mk()` and the constructor in `engine.js`), as `undefined`. When each man had fields of his own, every step was slow in every browser: a game takes about twice as long that way. `test/same.js` says when one is missing.
- During a penalty shot `M.state` is `play` as well: whatever asks for that and means play has to ask for `!M.phase` too (`docs/duel.md`).
- `main.js` keeps the match turned half round on the phone of team 1. A new field of the match with a place, a direction or a team number in it that a view reads has to be added to `on()` in `turn.js` (`docs/friend.md`).
- A save is somebody's season or career of months. Changing its format means raising `v` and handling old saves (`docs/season.md`, `docs/career.md`).
- A file the game needs must be named in `index.html` (`src` or `href`), or it is missing offline.
- New motions and poses show in 3D and in the classic look by themselves, anything only drawn has to be made twice.

## Decisions already made

Those for everything. Each file in `docs/` has more, for its subject.

- The person's controls stay at pass and shoot (`docs/play.md`).
- A game level after one overtime goes to a shootout, except in the playoffs, which play on.
- No slow motion in live play. Goal replays do slow the scoring shot down.
- Defence is played live, not skipped or simulated.
- Skating, stick handling and shots should look like the real thing: snapshots, one-timers from one knee, snow on hard stops.
- The game brings no club logos or marks along, not in tests or pictures for a report either. Centre ice shows the club's name in a design of our own, and the sweaters its three letters, or both the picture the person has loaded for it, which never leaves the phone. Once there is such a picture, the teams of beer league and the person's own of the career have crests drawn for the game, after no club or company (`docs/logos.md`).
- Real names and colours for Liiga and the NHL, never logos from the game itself. Companies on the boards are made up.
- Everybody gets 3D; the classic look is only what a phone falls back to where 3D fails.
- No vibration: the game is made for iPhones first, where browsers don't offer it.
- Text in the game is plain English.
- Screens do not overexplain: people find things out by playing. No text for what can be seen on the screen, what the one before has just said, or what a button does anyway, and nothing said in two places. Explained are only hidden gestures (a swipe, holding, a second tap) and whatever costs money or loses something, in one short sentence at the moment it matters. Any other rule worth knowing goes into "How to play", not onto the screen. A new feature is held to this too: first try it without a text.

## Tests

Run from the project folder, with one command for all that say good or bad:

- `node test/check.js`: the quick ones, 2 to 3 minutes. Before any long measurement and before a review
- `node test/check.js all`: everything, before a release: 20 to 30 minutes, so in the background. Only what is new counts as a failure: what is known to fail stands in `test/known.txt`, with the reason. Mend it or leave it there, but do not prove again that it fails on `main` too. A new test goes into `test/suite.json`: name, what it is called with, seconds, and `Q` if it belongs to the quick ones
- `node test/check.js compare [ref|folder] [games]`: has the scoring moved, on Normal and on Hard, against `origin/main`? With the margin of error. Do not write a runner of your own for this

The slow ones that measure something take a first seed, so run them in parts side by side. Before finishing a change to the engine or the AI, run at least `compare`, `stuck` and `line` besides `all`.

Every test is described in the file of its subject in `docs/`; `grep -n "name.js" CLAUDE.md docs/*.md` finds one. Those everybody needs:

- `test/balance.js <games> <level> <range> <first seed>`: an ordinary player with slow reactions, goals for and against, and how they come about. Whether the scoring has moved says `check.js compare`. The numbers to compare with are in `docs/play.md`
- `test/line.js`: zone entries and passes back out. `test/stuck.js`: carriers standing still
- `test/copy.js <first> <games>`: replays identical to the live game
- `test/same.js <first seed> <games>`: the same taps give the same game in Chrome's engine (Node), in Safari's (Bun, left out if not installed) and in one whose own maths is a hair off. Run it after every change to the engine or the AI
- `test/even.js [ref|folder] [games] [first seed]`: after work that is not to change the play: is every game still the same as on `origin/main`, to the last bit of the whole match? If so, the scoring cannot have moved either. `even.js time`: how long a game takes, there and here
- `test/two.js <games> <first seed> <pace 0> <pace 1>`: two people against each other: both phones work out the same game
- `test/screens.js [folder] [WxH ...]` (Playwright): every screen on three phones. Run it after any change to a screen. `ONLY=menus`, `reel`, `night`, `season`, `career` or `play` for a part
- `test/update.js <folder of an older copy>` (Playwright): a phone with an older version gets this one. Run it before releasing anything that touches saving, `sw.js` or a key in the store

With Playwright (pictures go to `test/`, ignored by git). Of these, those without "3D" in their description are in the classic look, by `test/classic.js`.

## Ideas not done yet

- The side view for live play, with a toggle: needs a sideways layout and taps matched to the drawn bodies
- Trades between clubs
