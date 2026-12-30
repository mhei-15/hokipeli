# The season of one's own

Until 29 Dec 2026 it was on the front page. Now ReelSeason is there (`reelseason.md`), and this one at the bottom of its page. Its periods are 2 minutes and the others play on Normal, whatever is chosen for a quick game.

Clubs, schedule, market, awards, careers and records of players, saving: `league.js`, `liiga.js`, `office.js`.

## How the code works

- Changing the save format means raising `v` and handling old saves.
- A player's `g`, `a`, `gp` (and a goalie's `w`, `ga`, `so`) count the whole season. `rs` is a copy of them taken when the regular season ends, so `halves()` can tell it from the playoffs. `book()` writes the season into `p.log` and the records (`S.rec`) as soon as there is a champion; the counters go back to nothing with the next schedule.
- `L.def()` leaves `log` and `rs` out of the players it gives to a match: goal replays copy the whole match every second.
- The artifact's database takes 256 KB a document, and the whole season is one. `test/career.js` watches the size (about 125 KB after twenty years, 160 after sixty).

## Decided

- Awards have plain names of our own, not those of the real league's trophies. Six are handed out when the regular season ends, one for the playoffs. The player of the season is a skater: points, and how well his club did. Goalies are measured by goals against per game; there is no save percentage, because so few shots are taken in these short games that it would look wrong. One exception, and no more than that: on the Team page of the career the goalie has his, where the others have goals and assists. It is typically 70% to 80%.
- Careers and records start with the person's first season in the game (or the one in which an older save was opened; the next one if its playoffs had begun, as those saves mix the two): the real players' real careers are not included, and the career page says so.
- In simulated games the better shooters and passers score more, and defencemen get assists. When every surname is taken, new players get an initial as well.

## Tests

- `test/league.js`, `market.js`: season rules and twenty years of clubs
- `test/career.js <leagues> <years>`: awards, careers and records add up, old saves come along, how big a save gets
- `awards.js`: the Awards tab, a player's career, and that everything fits a small phone
