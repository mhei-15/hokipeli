# ReelSeason

One club of the Liiga through its real season, with the third period of each of its games played by the person: would they do better with me? `reel.js` (plain, runs in Node), `reel-ui.js` (the page, the line to liiga.fi, what is kept), `taken.js` (the match and a third that was begun, shared with `lastnight.md`), `game.reel` in `main.js`.

The name is written ReelSeason, the real season and a highlight reel in one word.

## How the code works

- Two addresses of liiga.fi, which let any page read them: the schedule with every game of the regular season (`LIST`), and one game with its goals (`GAME`). Nobody has promised them, so they are asked seldom (`due()`): the schedule every ten minutes while any game goes on and four times a day otherwise, the club's own game from 80 minutes after its start every two minutes, until two periods are over. And at once when the club's next game should have begun. Only while somebody looks at the front page or the page of the club (`here()`), never during any game, and for nobody who has not opened ReelSeason.
- Nothing in the answers is taken on trust: `read()` and `one()` give null for whatever is not as expected, and the last good answer stays. A schedule with a single odd line in it is not taken at all, as a table with one game missing would be wrong without anybody seeing it. Names go through `esc()`.
- During a game (seen on 29 Dec 2026, in the breaks of four games): `started` is true in both answers, `gameTime` stands at 1200 or 2400 in a break and `currentPeriod` at the period just over, and all five `periods` are listed from the start. The second break came 99 minutes after the start or sooner.
- Among `goalEvents` stand penalty shots that were no goal: their kind ends in a nought (`VT0`, `RL0`), or nobody has scored. With that rule the goals of all 300 games played until 29 Dec 2026 add up to the score, period by period.
- `one()` returns nothing about what came after two periods, so the end cannot slip onto a page from there. The schedule on the phone does hold the end: whatever is shown goes by `look()`, whose `hide` is the game to leave out, of the table as well.
- `look()` says which game it is about and what about it: `on`, `ready`, `half`, `done`, `real`. Everything on the page and the lamp on the front page go by that.
- The save is `kaukalo.reel` (`v: 1`): the season, the club, up to when games stay as they were (`past`), games nobody gets a second go at with another club (`shut`), and one's own results by the number of the game, each with its two clubs. Should a game come back under another number, its result goes along (`claim()`), and so does a third that was begun. Apart from it, as either can be done without: the last answer (`kaukalo.reel.games`) and a third period that was begun (`kaukalo.reel.now`).
- A third period that was begun is the whole match as `freeze()` of the notes makes it (37 KB, 1 ms), kept at every whistle, goal and horn, and when the page is hidden or closed. It goes on in the pause screen from the very same moment, dice included, a shootout with its marks. After an update of the game, or without room for it, it goes on with the score, the goals and the clock from centre ice, a shootout with its marks. So before it goes on the version of the game has to be known (`look()`).
- Open in two windows, the one that began or went on last has it (`who`): what the other still plays counts for nothing. Whatever is saved is read again just before (`sync()`).
- That the next game has begun takes the word of liiga.fi, not only the clock of the phone: it may begin late, or be put off that evening. Then `past` is raised for good (`shut()`), so the game before it cannot come back.
- An answer never writes the page anew under a finger (`fresh()`), and what is wrong with the line stands below the clubs, not above them.
- The match is an ordinary one of 5-minute periods, whose period, score and clock are set before the first step (`third()`). Its `real` is for whoever shows the clock, on the strip and over the ice in 3D: `real()` in `reel.js` makes the time of a real game of it. The match itself goes by its own clock. The real goals are no part of it: `before()` puts them in front of the match's own in the scoring summary, the goal banner and the three stars.
- The season of the address (`SEASON`) and the line-ups (`liiga.js`) belong together: both have to be changed for the next one.

## Decided

- Any of the 17 clubs, from its real place in the table on that day. Games that were over by then stay as they were.
- The third is there once two real periods are over, and until the club's next game begins. After that the real result stands, without a word about it, also for a third that was begun and left. No streaks, nothing to catch up on. The last game of the season waits for a week.
- How the real game ended is not told before one has played, not by the table either: it lacks that game until then, for both clubs.
- One go at each game. Closing the page neither loses it nor gives another, nor does picking the club again.
- Afterwards both results stand side by side. One's own takes the real one's place in the table for both clubs, with the points of the Liiga. Real and own are only compared over games that are over on both sides.
- The clock runs in the time of a real game and counts up, as in the Liiga: from 0:00 to 20:00, four times as fast, and in overtime to 5:00, there as fast as it is played. A penalty has its two minutes on the strip, in overtime too, so that one that is not over at the end of the third goes on where it was.
- Five minutes, five against five from the centre dot. Tried with three, only 23% were won from a goal behind, with five 35% (120 games on Normal). Level: overtime and a shootout. The others always play on Normal.
- Without a line, or with an answer the game cannot read, the page says so and shows the last one with its time. Everything else goes on. Inside claude.ai liiga.fi cannot be reached, and it says that too.
- Numbers and names from liiga.fi only, never its logos, pictures or clips.
- The season of one's own (`season.md`) has made room for it: it is at the bottom of the page of the club. Whoever had one saved is told once.

## Tests

- `reelseason.js rules` (Node): reading, broken answers, the table against the one of liiga.fi, which game waits, moved and skipped games, how often is asked, the match. The answers are in `test/liiga.json`, so no test needs the net
- `reelseason.js page [flow|clock|before|closed|shootout|skipped|line|old|once|windows|update|solo|odd|quiet]` (Playwright): from choosing a club to both results in the table, closed at any moment, no second go, two windows, an update in the middle, no line, a season from before. A part takes half a minute at most; three or four at a time, with a comma between them, as `check.js all` does
- `reelseason.js now`: asks the real liiga.fi whether it still answers as expected. Run it when something about it seems wrong, not as a habit
- `screens.js` with `ONLY=reel`: every state of its page on three phones; the lamp on the front page is in `ONLY=menus`
