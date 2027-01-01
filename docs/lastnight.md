# Last night's NHL

Real games of the NHL, taken over with ten minutes left by whoever plays the team that lost. `night.js` (plain, runs in Node), `night-ui.js` (the page, asking, what is kept), `game.night` in `main.js`. What it shares with ReelSeason is in `taken.js`: the match that begins with a real score, and how one that was begun is kept.

## How the code works

- A night is one answer of the NHL (`/v1/score/<date>`), read through the proxy of the owner's NHL app, as the NHL lets no page read it (`SITE`). Nobody has promised either. It is asked for only while the page is open, never during a game, and a night that is over only once (`look()`): every half hour for three days as long as the recap of a game that was played or a game that was odd is missing, and every ten minutes while games still go on.
- A night has the date it began on in New York; the one shown is the day before that date there. Until its last game is over the one before stays, until 10 in the morning there at the latest. A night with nothing in it leads to the one before that had games (`prevDate`), eight days back at most. Without a line the last one that is known is shown, with its date.
- Nothing is taken on trust: `read()` gives null for what is no night, and `one()` leaves out a single game with anything odd in it, such as goals that do not add up to the result, step by step, and marks the night as `odd`; if no night can be read, the page says so. Here that is right, unlike in ReelSeason, as there is no table. Names go through `esc()`, and a recap is only taken as a path under `/video/`.
- `us()` is the team that lost, `lead()` by how much it was in front at the moment (`FROM`). `rank()` puts the best first, from nothing but the date and the games, so a night gives the same endings every time.
- The answer has no sweater numbers. `man()` finds a man among the fourteen in `nhl.js` by both his names; anybody else goes without a number (`num: ''`, `called()` in `main.js`), with his first letter if there is another one of that name. 75% of the scorers in the tests have one.
- `goals` holds only what came before the moment. The real end is on the phone too (`end`, `ot`), and only `both()` shows it.
- The save is `kaukalo.night` (`v: 1`): the teams the person follows, how many endings were played and won, the last 200 results by the number of the game, and `shut`, those begun and given up by following one of the two teams. Apart from it, as they can be done without: the nights (`kaukalo.night.games`) and the ending that was begun (`kaukalo.night.now`), with its game in it, so it can be finished after its night has gone.
- `M.real` is 2 here: the clock on the strip and over the ice runs down (`time()` and `shown()` in `reel.js`). How that clock runs, and penalties by it, is in `reelseason.md`. The scoring summary counts up, as score sheets do.
- The line-ups are those of `nhl.js`, December 2026. In the next season they are old, and more scorers go without a number until they are brought up to date.

- A store without room gives up the nights first (`spare()`). If that is not enough, what is known holds as long as the page is open (`loose` for the save, `unkept` for the ending that was begun), and `join()` brings the save together with the store's as soon as there is room.

## Decided

- The person always plays the team that lost, and is told so before. So "turned around" means what it says, and a goal behind, level and a lead to hold all come by themselves: 27, 19 and 7 of 90 real games, and two behind in 17 (16 to 29 Dec 2026). How it ended is not told before.
- One ending up front, and all others that were within two goals below it. A goal behind and level take turns there, two behind now and then, a lead only when nothing else is much good, as it is easy.
- The teams one follows are asked for once, before anything is asked of the NHL, and can be changed on the page. Their games are nowhere, and when nothing else is left the page says the same as for a night without any.
- One go at each. One that was begun waits until it is finished, however long, and until then no other can be begun. Whoever begins to follow one of its teams loses it, and is told so on that page. An ending that was never begun goes when the next night is there: nothing is lost by staying away, and nothing is counted.
- Ten minutes of a real game, 3:15 of play, as the last minute is played second by second, five against five from the centre dot, on Normal, with the clubs of the quick game, so any two are a good game. Level: overtime and a shootout, in the playoffs overtime until somebody scores.
- An ordinary person's bot wins 48% of the endings of the nights in the tests: 20% from two goals behind, 41% from one, 66% level, nearly all with a lead (2064 games, 31 Dec 2026). With a last minute of 15 s it was 45%, 14% from two goals behind: there is more play left now.
- Afterwards both ends stand side by side, with a link to the NHL's recap. Never its pictures, clips or logos.
- No light on the front page, no streaks, nothing to keep up with.

## Tests

- `lastnight.js rules` (Node): reading, broken answers, every close game of the nights in `test/nhl.json` against the raw list of goals, which night, how often is asked, the save, the match
- `lastnight.js bot [times] [first seed]` (Node): how often an ordinary person wins them. A minute or two for each time through
- `lastnight.js page [flow|closed|two|windows|level|follow|line|full]` (Playwright): from the teams to both ends, closed at any moment, two windows, overtime, a shootout, the playoffs, a followed team on no page, no line, late, Christmas, summer, damaged saves, a store without room
- `lastnight.js now`: asks for the real last night once. Run it when something seems wrong, not as a habit
- `screens.js` with `ONLY=night`: every state of its page
