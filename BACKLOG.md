# Backlog

The top item of "Next" is done first. Items are goals, not instructions: how to get there is up to whoever takes one. A, B and C are the levels in `WORKING-ALONE.md`. Numbers are from 25 Dec 2026.

## Being worked on

Round 13: the career, second step (stars, wages, debt, retired numbers). Branch `claude/round-13`, entered 25 Dec 2026, 20:32 UTC. Last round: 12.

How this works is in `WORKING-ALONE.md`. With no round running it says: Nobody, and the number of the last round.

## Next

1. **After a game of the career: see what you won (B, issue #7).** What the owner missed most when playing the first version. The report (`report` in `js/climb-ui.js`) says prize, tickets and points in a list, and it is all there at once.
   - Points: the total counts up, and then the person's team moves on the ladder: it is seen climbing past the teams it overtakes, or sinking as others go by, with the place changing. The teams just above and below are in the picture. When nothing moves, the gap to the next place shows.
   - Money: what the game brought is added to the total in the same way, item by item (prize, tickets, and what goes out), and the total counts up or down to what it is now.
   - The money total is central to the career, so it is large and always in the same place on every screen of the career, not in small print under the name. Something bought is seen going off it.
   - In the look of the screens (`CLAUDE.md`). An exception to "over in half a second", for this one moment: about two to three seconds in all, one thing after another. The first tap anywhere brings it to its end, the next one goes on, and no button waits for it. With "reduce motion" on the phone it stands still. The numbers come from the save, which is written before anything moves: closing the page in the middle loses nothing.
   - Small sounds may go with it, off when sound is off. A session cannot judge them: say in the report what to listen for.
   - Second wish of the owner, on the screen before a game: every opponent shows by a colour whether he is easy or hard for the person's team as it is now, not by his league. It goes by the chance to win, worked out from both ratings (`C.mine()`, `C.theirs()`, and what real games gave in `test/climb-bot.js`), in about four steps from easy to very hard, and changes as soon as better gear is bought. A word stands with the colour, as not everybody can tell colours apart. The same on the front page, where the three teams ask for a game, and before the game for the title. The colours must not be taken for the red and blue of the buttons.
   - Done when: a win that overtakes several teams, one that overtakes nobody, a loss with others going by, a loss of money and the title each look right on a small phone and on one lying on its side (`test/screens.js`, `test/climbplay.js`), with strips of pictures in the report; and each step of difficulty can be read at a glance and fits what a bot wins against such a team.
2. **The career, second step: stars, wages, debt, retired numbers (B, issue #7).** Number 2 of "Order of work" in the plan.
   - Stars of the NHL, decided by the owner: the three best players of each of the eight NHL teams in the career, by their real names, 24 in all. Best by this season's public scoring numbers, a goalie by his own, and from those numbers the game's own estimate of their ratings, as was done for the Liiga. Look up who plays where today, and write down source and date beside the data. They play for their own teams until they join the person's; the rest of those teams stay made up. No pictures, logos or marks. Stars of the Liiga can be signed as well.
   - The first step is released (round 11): `js/climb.js` has the rules and all numbers in tables at the top, `js/climb-ui.js` the screens, `test/climb.js` plays careers by the thousand. Whoever owns all the gear is rated 83, the champions 90, so there is room above for stars. Money has no use once everything is bought: wages can change that. New fields of a save have to go through `open()`.
   - What the owner says after playing the first version by hand comes first: prices, payouts and points are quick to change.
   - Done when: the simulated careers of the first step still finish as they should, going broke never ends a career, and older careers open with nothing lost.
3. **The career: a loan shark, and goals to play for (B, issue #7).** Ideas of the owner after Death Rally. Agreed, so do not ask again.
   - Goals to play for: a game can come with an extra task that pays more money, for example a shutout or a win by three. It is seen on the opponent before the game is chosen, with what it pays, so that it is part of the choice; it can be looked up in the pause screen; and the result says whether it was met, as an amount of its own that is counted up like the others. More of the kind, all of them things the match already knows: a goal on the power play, the first goal of the game, a certain player scores, a win without going to overtime. Never one that asks for bad hockey. Not every game has one, the harder the task the more it pays, and what it is comes from `S.seed` like all chance in a career.
   - The other way round, also a wish of the owner: a humiliating game costs extra, for example losing by five or more, or not scoring at all. It costs money, as an amount of its own on the result that is counted down like the others are counted up, and more people stay away from the next game. The rules are always the same and can be read before a game, not drawn like the tasks. It costs less the stronger the opponent is, as losing goes by what people expected already (`mood()`), or nobody would dare to take a hard game. It never takes more than there is.
   - The loan shark: he lends money whenever the person asks, against a premium that is said beforehand in plain numbers: so much now, so much back, in so many games. It is a gamble for somebody who wants better gear or a trip to a hard game sooner. He is a character with a few dry lines, funny rather than threatening, and a drawn or written one, no real person.
   - He is something else than the sausage company of the second step: that one steps in by itself when wages cannot be paid, he is a choice. Never both at once, and the screen always says who is owed what.
   - Whoever does not pay in time loses something that hurts but can be won back, such as the dearest piece of gear or a star. Nobody can fail for good, as before.
   - Best after "After a game of the career: see what you won", whose counting it uses. New fields of a save go through `open()`.
   - Done when: in simulated careers (`test/climb.js`) careful people, gamblers and wasteful ones still finish in roughly 30 to 60 games, those who borrow wisely a little sooner and those who always borrow later; the tasks make up a noticeable but not the larger part of what is earned; none is met by accident nearly always or nearly never; humiliations happen now and then to everybody and end nobody's career, and weak players do not sink because of them; and older careers open with nothing lost.
4. **The career, third step: gear that can be seen, and the stadium that grows (B, issue #7).** Number 3 of "Order of work" in the plan. It must cost no more than about a twentieth of a frame.
5. **The career, fourth step: the coach (B, gameplay, issue #7).** Number 4 of "Order of work" in the plan. A bad coach means slower reactions, looser marking and messy line changes, never stupid decisions. Without a career nothing changes: every other game must come out the same as before.
6. **A penalty shot (B, gameplay).** Agreed by the owner. Somebody alone with the goalie who is brought down from behind gets a penalty shot, played like an attempt in the shootout, by the person as shooter or as goalie, instead of a power play. No new control, about ten seconds long, and rare: once in several games.
   - New are the foul from behind on a breakaway, the referee pointing to centre ice, and the way back into the game: after a goal a faceoff at centre ice, after a miss one in the zone where the shot was.
   - It uses the shootout as it is (`solo.js`, `shootout.js`): its scoring and its yellow ring are settled. It needs breakaways switched on; without them the foul stays an ordinary penalty.
   - Left out at first in games against a friend, where nobody plays the goalie.
   - Done when: it comes about once in three to six games for both teams together, both ways can be played upright and sideways, clock, penalties and score are right afterwards, a goal shows in the scoring summary, replays still come out the same (`test/copy.js`, `test/same.js`), and goals for and against on Normal and Hard are within 0.2 of what they were.
7. **Off the post and in (B, gameplay, issue #2).** The most satisfying goals: a one-timer across the ice off the post and in with a loud ping, a snapshot off the crossbar and down into the net. Now a puck that hits a post always comes back out (`engine.js`, where a shot reaches the goal line), and off the crossbar it goes in only from a strip 0.05 ft high.
   - A puck that hits the inside of a post or the underside of the bar can go in, by where and at what angle it hits. The outside and the front still send it away.
   - The ping belongs to it: at the moment of the hit, louder for a harder shot, and heard before the horn and the crowd. The recordings of the post are there already (`js/samples.js`). A session cannot judge the sound: say in the report what to listen for.
   - The replay should show the hit.
   - Done when: `test/where.js` counts goals in off the post and off the bar, they are seen now and then but stay special, goals for and against on Normal and Hard are within 0.2 of what they were, and replays and two phones still work out the same (`test/copy.js`, `test/same.js`, `test/two.js`).
8. **Passes as good as the passer's position (B, gameplay).** `pass()` in `engine.js` sets the speed by distance alone, and the aim by skill, chemistry and pressure. Which way the man faces and where his stick is count for nothing, so a hard, exact pass can go straight behind his back.
   - A pass from an awkward position is softer and less exact, for both teams alike. It still leaves at once: a tap must not feel late. The computer's carriers take it into account when they choose.
   - Done when: passes on the forehand to somebody in front are as good as now, awkward ones clearly are not, it is fair between two people (`test/two.js`), and goals for and against on Normal and Hard are within 0.2 of what they were, or the difference is in the report.
9. **Posture by itself (B, gameplay).** Agreed: the button goes, and every team, the person's too, plays by the score and the clock. See "Posture" under "Decisions already made" in `CLAUDE.md`.
   - Now `HockeyAI.read()` does it for the computer's teams only, and in jumps; `X.push` knows only 0, 1 and 2. The change has to come gradually.
   - Goes with it: the button, its `stance` tap in play and over the line, and its part of "How to play". A club's own tactic in the season ("How you start games") stays as the lean it starts from.
   - Done when: no team that is behind sits back at the end, a level game sees small changes and no pattern, two phones still work out the same game (`test/two.js`, `test/same.js`), late goals for and against are measured, and a lead is still worth having.
   - Before: a goal or two behind in the last 30 s, with the puck at the other team, the computer has nobody within 15 ft of it 22% of the time, and 12% of the time its nearest man is over 9 ft away and not coming nearer. An ordinary person's team: 14% and 16% (`test/critic.js`, 48 games; the person's team is seldom behind, so its numbers are rough).
10. **The 3D goalie as good as the skaters (B).** Close up his shoulders and chest are one smooth dome, his arms are tubes without folds, and he looks stiff beside the skaters. While an attack comes at him he does not move at all for half a second and more (`test/film3d.js save goalie`): a real one shifts, follows the puck with his head and settles deeper as it comes near.
   - Done when: he stands up to photographs as the skaters do (`test/looks.js close`), at the size `cover()` takes him to be (`test/solo3d.js goalie`).
11. **Somebody on the man in the slot (B).** The rule is that the nearest defender steps out to him. With the puck there and the defence at home, nobody is within 8 ft of him 32% of the time, and the nearest checker is typically 6.5 ft away (`test/shape.js`, 20 games). A man down it is the same: an opponent without the puck in the slot has nobody within 7 ft 34% of the time (`test/critic.js`).
   - Done when: that is clearly rarer, and goals for and against on Normal and Hard are within 0.2 of what they were.
12. **Different faces (B).** Every skater in 3D has the same one. A handful of faces, with beards and skin tones, fixed for each player.
13. **Jerseys that move (B).** Cloth that swings a little with turns, stops and hits, if it costs no more than about a twentieth of a frame.
14. **A replay from behind the net (B).** Now and then, for goals where that angle shows more than the side.

## To be checked, then fixed if real (A)

- The season has faults that a review found in the first version of the career, where they are fixed. A season pasted as text is checked more since round 12, and a damaged one no longer keeps the game from opening, but it is not built anew from what belongs in one, as `open()` in `climb.js` does: one made on purpose could still run a script. And when players are renamed, the tap on the next name is swallowed (`load()` and `rename()` in `office.js`).
- `test/friend.js`, "a pass goes to the man who was tapped" on a mobile line, fails now and then, on `main` before round 11 too: about 95 of 100 taps find their man, and with few passes in a run that is below its limit. Too few passes, or a real fault?
- At the start of a shootout "You shoot" lies over the shooter's legs and can hardly be read, above two more lines of tips.
- At a faceoff the score and the faceoff window cover most of the 3D screen behind the net, so that it reads as clutter.
- Since passes go forward through the middle, a few more teammates are off the screen in 3D: 4% instead of 2% at the usual camera angle (`test/play3d.js taps`, which fails by a hair). To be looked at together with the next change to how the team spreads out.
- A defenceman or the man at the net sometimes stands in his own goalie or the other team's: skaters now make way for each other (`HockeyAI.apart()`), but not for goalies, and `test/crowd.js` counts skaters only. How often?
- About once in a player-minute a knee snaps as the leg swings back, mostly in crossovers. Does it show in slow motion? The place to look is the limit on the foot in `pose()` (`z * 4`).
- In the classic look a tap on a teammate finds him 80 times out of 92 in `test/turn.js classic 5`, which fails there, and did before round 7. A crowd at one spot, or a real fault?
- 3D that stays black or hangs without an error is not noticed: the start counts as a good one as soon as the page is left. Nobody has reported it. There is no switch back to classic any more, so it matters more than before.

## Needs a decision (C)

- **Classic graphics out for good (issue #5).** Second step, after 3D for everybody (released in round 7, 25 Dec 2026) has been played for a while: take the classic drawing out of the code, and tell phones where 3D fails that they cannot play. 3D borrows from it (`View`, `HockeySide`, `HockeyShotCam`, the marks on the ice), so find out first what can go. To be asked again then, as it shuts those phones out.
- **Real recordings of saves and body checks.** They are still synthesised. Sessions can neither fetch nor judge them: recordings have to be supplied and picked by ear.
- **Trades between clubs.** Suggested: later. It is a large feature for the season, while the game on the ice still gains more from the same time.
- **Own pictures for clubs.** Not decided.

## Not now

- Shots after Laine, Matthews and Bedard: dropped by the owner
- Playing from the side view

## Found by the critic

Rounds 5 and 10, on 25 Dec 2026. Most in the way of the vision first. `test/critic.js` and `test/habits.js` lay a game beside `VISION.md` in numbers, `test/goalseen.js` shows what is seen of a celebration.

Round 10 measured 1 and 2 again, with fewer games (32 on Normal, 12 between two computers), and both are still there: with a man more 1.9 to 2.4 s at a time in their zone, about 2 passes there in a whole game, one through the seam every five or six games; and alone with the goalie a pass back about once in 5 or 6 games. 3 was not measured again. 4 to 6 are new, and so is the penalty shot, now under "Next".

1. **Power plays never get going (B, gameplay).** The vision wants the puck moved until a pass through the seam, to the back door or into the slot is there. The computer keeps it in their zone for 1.4 to 1.9 s at a time (median) with a man more, makes about 1.7 passes in there in a whole game, and about one through the seam every five to ten games. Half of these stays end with a pass that is lost, most of the others with a shot. At even strength it is little better: 2.4 s at a time, one pass, and a stay over 8 s once in two to five games (`test/critic.js`, 42 games on Normal, 14 between two computers).
   - Best after "Passes as good as the passer's position", which changes the same choices.
   - Done when: on a power play it stays clearly longer and passes clearly more before it shoots, seam and back door passes are seen most games, and power plays still score about 20% to 25% (`test/pp.js`).
2. **Alone with the goalie, and he passes back (B, gameplay).** The vision says never. The breakaway camera covers men who are away from further out. In the zone a carrier whom nobody can catch any more (`c.alone`) still weighs passes like any other, and gives the puck back to somebody further from the net: once in 3 games for each of two computers, once in 7 for the computer on Normal. A typical one: the winger alone at the circle drops it to the centre ten feet behind him. A pass across to a man who is as free is right and stays (`SHOW=1 node test/critic.js 12 1000 ai` lists them all).
   - Done when: none go back, and goals against on Normal and Hard are within 0.2 of what they were.
3. **An attack uses a fifth of the screen (B).** In 3D on an upright phone, with the puck deep in their zone, all ten skaters stand between 33% and 54% of the way down the screen. The lower 40% holds 4% of them: it is empty ice (6 games, usual camera). There the passing is hardest to see and to tap, though it is the best part of the game.
   - Moving in is no way out, as teammates at the sides leave the screen. To be tried: the camera looks down more steeply while the puck is in there, which spreads the zone out over the height, and sets the net lower. Pictures of two or three angles first.
   - Done when: an attack takes up at least a third of the height, no more teammates are off the screen than now, taps still find their man (`test/play3d.js taps`), and the camera moves so slowly that nobody notices.

4. **The goal nobody sees (B).** Scoring is the best feeling the vision knows, but the celebration cannot be seen. The banner covers the middle 33% to 40% of an upright phone, below it is empty ice, and the players are left with a narrow strip above it, where a man is about 5% of the height of the screen. The scorer and those who skate to him end up right on the upper edge of the banner: over the first three seconds 2.3 of the five are seen whole, and after three seconds one, the others cut off or gone (`test/goalseen.js`, 5 goals; picture in `lab/goal.jpg`).
   - To be tried: after a goal the camera glides in on the scorer and the men around him, while the banner is low and lies at the bottom, over the ice nobody is on. When the other team scores it can stay as it is. No slow motion, as live play has none, and the replay comes when it does now.
   - Done when: the scorer is seen whole from one second after the goal until the replay, at least twice as tall as now, with most of his mates; goals, assists and where it went in can still be read; and it holds upright and sideways, on breakaways and in the shootout.
5. **Dump it in, and nobody gets there (B, gameplay).** The vision says dump it into the corner and chase it. One in six comes back to the team that dumped it (17%, for the computer on Normal and between two computers), nearly half go straight to a skater of the other team, the rest to their goalie. A second and a half after the dump the nearest forward is 52 ft from the puck, the nearest opponent 42 ft, and when their man has it the nearest checker is typically 9 to 11 ft away, so he turns and passes in peace (`test/habits.js`, 70 games). `test/dump.js`, which counts a little differently, says 21%; it was over a quarter once.
   - The forwards do go: two or three of them are over the line or on their way. They start too late, or the puck goes where they are not. Find out which first.
   - Done when: about one in three is won back, their man has somebody on him within a second when he gets it first, icings stay about 3 a game (`test/ice.js`), a held dump still does not come back out, and goals for and against on Normal and Hard are within 0.2 of what they were.
6. **Penalty killers are never relieved (B, gameplay).** Win the puck, clear it, change, says the vision. In play nobody of either team changes while somebody is in the box (`even` in `change()`, `engine.js`): in 96 games not one change. Killers clear the puck about once a game and then stay out there. The same four do the whole penalty, and as it lasts only 25 s that is often all right: their shift is typically 25 to 28 s at its end. But one in ten has been out for 42 to 53 s by then (`test/habits.js`).
   - Done when: after a clear that goes all the way down, killers who have been out for long change, one or two at a time as at even strength; no goal comes of a change that was caught halfway; and power plays still score about 20% to 25% (`test/pp.js`).

## Waiting to be tried

Nothing.
