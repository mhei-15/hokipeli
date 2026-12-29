# Hoki Off!

A top-down ice hockey game for a phone. You only pass and shoot; every skater moves on their own using real positional play.
In ReelSeason you follow one of the 17 Liiga clubs through its real season, with results from liiga.fi, and play the third period of each of its games. There is also a season of your own with those clubs: line-ups, chemistry, tactics, a transfer market, playoffs, awards, careers and records.

For personal use only. Not for sale or commercial use (see "Data" below).

## Play it

https://mhei-15.github.io/hokipeli/ On an iPhone, open it in Safari and choose Share, Add to Home Screen: it then fills the screen and works without a connection.

## Run it

There is no build step. Open `index.html` in a browser, or serve the folder to try it on a phone in the same network:

    npm start        # http://localhost:8080

The season is saved in the browser (localStorage). "Back up or move this season" on the Game tab copies it as text, to paste in somewhere else. Inside claude.ai it is also saved to the artifact's database.

## Tests

The simulations need only Node:

    node test/balance.js 60 1    # goals per game for an ordinary player, 60 games on Normal (0 easy, 1 normal, 2 hard)
    node test/ice.js 40          # icings
    node test/stuck.js           # nobody freezes with the puck

The page tests open the game at phone size and need Playwright:

    npm install && npx playwright install chromium
    node test/rink.js            # pictures of the rink, in test/
    node test/season.js

Run them from the project folder. `CLAUDE.md` and the files in `docs/` say what each one checks.

## Data

- Line-ups and player numbers for 2026-27 were read from liiga.fi and EliteProspects. `data/*.txt` is the source and `data/build.py` turns it into `js/liiga.js`.
- `js/spots.js` holds average player positions measured from one game of the Stathletes Big Data Cup 2026 release. Only the averages are here, not the data. Not for commercial use without asking them.
- Club names and colours are used, but the game brings no club logos. Whoever wants them loads pictures of their own, which stay on the phone.
