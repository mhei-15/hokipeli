# Logos of one's own

The game brings no club logos along. Whoever wants them loads pictures of their own, one for each of the 17 clubs of the Liiga and the 32 of the NHL. `logos.js` (which file is whose, cutting, keeping, handing out), `logos-ui.js` (their page, behind "Club logos" on the front page).

## How the code works

- Whoever draws a club asks `HockeyLogos.of(def)` at that moment, by name and three letters. They are never put into a match, a `def`, a save, a note or a friend's game: only `render.js`, `hall.js`, `main.js`, `reel-ui.js` and their own page know of them (`test/logos.js friend` looks through the others). A club that was renamed, or the second KalPa against a friend, is somebody else and has none.
- They are in a database of their own (IndexedDB, `kaukalo.logos`), not in localStorage, which season, career and notes share. It is opened anew for every use, as an iPhone may drop the line to it while files are being picked. `keep()` writes all of them or none.
- Kept are small PNGs (384 px at most), never the file as it came: `make()` paints it onto a canvas first. An SVG is only ever looked at as a picture, where no script runs.
- `a` is the logo without its ground, `b` with it, where one was taken away, `on` which of the two is shown. `r` is the circle it fits into, for centre ice.
- `stamp()` goes into every key by which something is painted once (`crestKey`, the screens of `hall.js`), so what is up is painted again when a logo changes. `changed()` in `main.js` sees to it; they also arrive a moment after the page has opened.
- Nothing may need a newer Safari than the rest of the game: no lookbehind in a pattern, for one, or the whole file is missing.
- Safari clears what a page has kept after seven days of use without a visit. Games on the home screen count their own days, so there it does not happen (webkit.org, 2020; looked up on 29 Dec 2026).

## Decided

- The way to their page is on the front page, and nowhere else, so that somebody new finds out that there is such a thing.
- They stay on the phone, and are never sent anywhere. No real logo in the repository, in tests or in a picture for a report. Those that liiga.fi links to are not fetched or offered.
- They show beside the clubs and in the table of ReelSeason, on the scoreboard in place of the three letters (over the ice, between periods, and on the screens of the arena), on the result, and at centre ice in place of our own design. Wherever the club plays, in the career too. Not on sweaters. Without one everything is as it was, to the pixel.
- Each gets a white edge with a thin dark line round it, as on a sticker, so that it can be told from any ground.
- Files are matched by their names, else by the folder they lie in. Before anything is kept one sees all clubs with what was found; what fits none, or two, waits at the side. Of two files for one club the one with less else in its name wins, and the other waits too, or takes its place if it is damaged. One picture picked for one club is kept at once.
- The ground is whatever is white in two corners, or of one colour in three, else what most of the edge has: tightly cropped logos often touch the edge. So a square badge that is white on one side loses that side, which one sees at once and can put back. It is taken away from the edge inwards and never through a gap of a few pixels, so white inside a logo stays. It can be put back, for each club by itself.
- Loading a folder again changes only the clubs that are in it.

## Tests

- `logos.js rules` (Node): names, which of two files, cutting
- `logos.js [folder] [load|hand|room|play|ice|friend]` (Playwright): a folder with untidy names, one missing, one doubtful, one damaged, one of 10 MB and a text file; putting right what was found; no room; every place they show in; a friend's game. `GFX=0` for `ice` in the classic look. `GAME=<folder of an older copy>` with `plain`: the same pictures as there without any logo; for 3D in play compare `gear3d.js sum` in both copies
- Their page is in `screens.js` (`ONLY=reel`), and whether they outlast an update in `update.js`
