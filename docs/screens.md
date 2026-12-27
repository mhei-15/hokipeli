# Screens, sound and the app

Front page, settings, strip and scoreboard, the result, how to play, notes, sounds, and the game as an app: `index.html`, `front.js`, `look.js`, `ads.js`, `notes.js`, `audio.js`, `app.js`, `sw.js`. The pages of the career are in `career.md`.

## How the code works

- A note keeps the last ten seconds or so: `past` in `main.js` is told of every step and every tap (through `jot()`). Whatever else changes a match while it is played has to go through `past.set()`, for a single value, or call `past.edge(M)` just before, or the moment does not come out the same. Just after an edge a note holds two stretches, before and after.
- On an artifact page with a database notes also go to its collection `notes`, for a session to read (`db_list`). To see one: save its `data` in a file, then `node test/note.js <file>`.
- `window.claude` exists only when the game runs as a claude.ai artifact. Everywhere else the season is in localStorage only. The two do not sync: "Back up or move this season" on the Game tab carries it over as text.
- `sw.js` always starts the stored copy, then looks for a new one and stores it only when every file has arrived. `app.js` reloads the page for it at the menu, never in a game. So a file the game needs must be named in `index.html` (`src` or `href`), or it is missing offline.
- A click on the result counts only if the finger came down after the result was there (`endT` in `main.js`): the tap that skips the last replay would press its button.
- `viewport-fit=cover` is set by `app.js`, only from the home screen: in the Claude app a page that has it is drawn under the top bar. Anything at an edge of the screen needs `env(safe-area-inset-*)`.

## The look of the screens

All of it is in the one block of styles in `index.html`, with its few colours at the top as variables. New screens and buttons use what is there:

- The ground is ice (`--ice`), the words dark blue (`--ink`). Red (`--red`) is for the one thing that goes ahead (`.big`) and the Shoot button, blue (`--blue`) for the next in line (`.blue`), white with a dark edge for the rest (`.row button`, `.ghost`). Yellow (`--kick`) only for what is lit: the clock, a Shoot button that has been pressed, and on the ice the spot under whoever of the person's team has the puck. What lies over the game itself is puck black (`--puck`).
- What is chosen is a black puck in a groove (`.seg`, `.tac`, the tabs). `HockeyLook.slide()` lets it slide there: `at()` before the change, `slide()` after it.
- A club's own colours are never the ground behind a screen: darkened for white words, those of yellow and black clubs were brown. They are cloth: sweaters (`HockeyLook.sweater()`), the stripes along the top of a sheet, the head of the season, the goal banner, the cells of the scoreboard. `HockeyLook.wear()` sets them as `--club` and `--foe`, each with `-ink` for words and `2` for the stripe, and takes the darker shade where the number on the sweater could not be read. The other team wears white, as on the ice.
- The name on the front page is a drawing (`h1` in `index.html`): the letters are outlines of the heavy slanted cut of the condensed font, so it looks the same offline and before the fonts have arrived. Both words are in one red, and two blue sticks lie under them with the puck between their blades, as at a faceoff. That ties them together, so that "Off!" never stands by itself like a switch. The links inside the drawing are in single quotes, as the `sw.js` of versions before 26 Dec 2026, which phones still run at their first update, takes every `href="..."` of the page for a file to keep.
- Titles and large buttons are in the heavy slanted cut of the condensed font, numbers and text upright.
- A new screen rises a little and one wet gleam runs across it, as behind the ice machine. Whatever moves is over in half a second and never lies between a finger and a button: taps count from the first moment.

## Decided

- Shots on goal are always on screen, under the score. The strip below it says "Delayed icing"; that the offending team cannot change is not mentioned.
- The adverts on boards and ice are made up, in English, believable and a little funny. Never a real company, nor a name or mark that looks like one.
- Whoever has the puck, or is getting the pass, stands by number and name in the corner at the bottom left, the person's men on black, the others in their club's colours, as on the scoreboard, so that they are somebody and not just a colour. Theirs goes away while the puck is under it or near (`covers()` in `main.js`).
- The result shows how the goals came (`summary()` in `main.js`), above the statistics, with times that count up from the start of the period, as on real score sheets, and in the time of a real game: every period has twenty minutes there, whatever its length, 19:59 is the latest, and an overtime with a shootout after it has five. The clock during the game shows what is really left. Between the goals, paler and without a score, stand the penalties and the penalty shots that did not go in (`M.calls`, whose `team` is not turned either); a power play goal has a black PP beside the name, one into an empty net EN, a scored penalty shot says so. On top stand the three stars (`stars()` in `main.js`): points, the winners first at the same number, and a goalie for his saves if he let in two or fewer. They are only shown, and count for nothing. Only that part scrolls, the buttons stay in reach.
- The goal banner shows goals and assists in this game, and season totals in a season game. Of a goal off the iron it says "In off the post" or "In off the bar" instead of the corner; the picture beside it shows which.
- Sticks, shots, skates, boards and post hits are real recordings, picked by ear: synthesised ones sounded silly. Several takes of each, never the same twice running. `data/sounds/cut.py` says where they come from; source recordings that are not public stay out of the repository. Do not use NHL broadcasts, or fetch from Freesound (its robots.txt bars Claude). Sticks meeting (`clash`) are two of the recorded taps close together, pokes and tips (`knock`) one tap. Saves and bodies are still synthesised: no recording yet.
- A puck on the iron rings the louder the harder it was. If it goes in, the ping comes first and alone: the house is quiet for 0.4 s, then it cheers, and the horn comes after 0.8 s instead of 0.35.
- The front page shows the next game of whatever is chosen in its groove, ready to start with one tap: of the season with both sweaters, of the career with the three teams who ask for one, or a quick game with its opponent and periods. It opens on the season or the career, whichever was up last; a quick game changes nothing about that, and is what somebody finds who has begun neither. The other games are a row of buttons below, the rest are words. Everything on it is at most two taps away.
  - Nothing below the groove moves when something else is chosen: all of it is in `#hero`, which has one height. The settings lie in the same place
  - It covers at most two thirds of an upright phone, and behind it the two teams of the season's next game play. So nothing more goes on it without something else leaving
  - The clock of those who ask for a game in the career stands still there, and for half a second after they come up a tap on them does not count, as it costs money
- The one line of instructions is on the front page with the quick game, where somebody new lands. The rest is in "How to play", on the front page and in the pause screen. Its picture of where to tap the net follows the tap zones in `main.js`.
- Sounds are not a choice, only on or off. Synthesised sticks and skates remain for when the recordings cannot load.
- Notes from play are written in the pause screen, never during play. Words that were begun and left keep the moment they were begun at.

## Tests

- `rink.js`, `icepic.js`, `hud.js`, `play.js`, `replay.js`, `season.js`, `shop.js`, `score.js`, `cloud.js`, `dumppic.js`: pictures of the rink, the strip, replays, the season's screens
- `test/note.js`: moments kept for notes play again the same. `test/note.js page [3d]` (Playwright): the note screen. `test/note.js <file>`: shows the notes in a text somebody has copied out, as strips of pictures
- `test/trial.js <folder>`: puts the game into a folder, to be published as "Hoki Off! trial"
- `screens.js [folder] [WxH ...]`: every screen on three phones, photographed and measured: fits, buttons a finger can hit, words that stand out by 4.5 to 1, taps that count at once, every club's colours. `ONLY=menus`, `season`, `career` or `play` for a part, which can run side by side, `SCALE=2` for sharp pictures, `GAME=<folder>` for another copy of the game. Of the front page also that nothing moves from one choice to the other, and of the career every club there is. Run it after any change to a screen
- `front.js`: the front page: what it opens on, one tap to the next game, everything else in two, the settings of a season, a career's opponents and their money, a season that arrives late from the store
- `watch.js <seed> [from=] [to=] [step=] [size=] [career=] [gear=]`: a game as the person sees it, the whole screen moment by moment in sheets of pictures, played by a bot that taps the screen. The same seed is the same game, wherever the pictures begin. `career=0` to `2`: a game of the career in that league. `idle`: nobody touches the phone. For looking at a game without a phone
- `whole.js <games> <first seed> [size=] [len=] [wide=]`: whole games on the page, not drawn and so quick: how long a game really takes and what the time goes to (7.5 minutes on 25 Dec 2026, 6 of them play), how long the person waits for the puck, which teammates and best passes are off the screen or under a button, and that every goal replay shows its goal. `play3d.js taps` says less about teammates off the screen, as nobody passes in its games
- `drills.js page`: practice and its result, see `play.md`
- `summary.js`: the scoring summary on the result: ten goals on small phones, overtime, a shootout, a season game, both phones of a game between two people, a real game
- `update.js <folder of an older copy>`: a phone with a season, a career, settings and notes from an older version (a worktree of `main`, say) gets this one: everything is still there, also offline and from the home screen, and texts copied out before still open. Run it before releasing anything that touches saving, `sw.js` or a key in the store. Needs `openssl`
- `final.js`: pausing or going to the background just after the final whistle shows the result, and a season game counts
- `app.js`: over https in a subfolder, as on GitHub Pages: offline, updates, half an update, carrying a season across, and the insets of an iPhone. Needs `openssl`
- `sound.js <seconds>`: the recordings load, sit at the right level and vary
- `mine.js rules` (Node only): when the spot lights up: for a puck taken, picked up loose, won at a faceoff or won back after an own dump, not for a pass. `mine.js [how many] [first seed] [them] [at=<seed>:<seconds>]`: who has just won the puck: crowds in front of the net from just before until a second after, in 3D or `classic`. `GAME=<folder>` as above
