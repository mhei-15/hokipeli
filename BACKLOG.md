# Backlog

The top item of "Next" is done first. Items are goals, not instructions: how to get there is up to whoever takes one. A, B and C are the levels in `WORKING-ALONE.md`. Numbers are from 25 Dec 2026.

## Being worked on

Nobody. Last round: 19.

How this works is in `WORKING-ALONE.md`. With no round running it says: Nobody, and the number of the last round.

## Next

1. **A penalty shot (B, gameplay).** Agreed by the owner. Somebody alone with the goalie who is brought down from behind gets a penalty shot, played like an attempt in the shootout, by the person as shooter or as goalie, instead of a power play. No new control, about ten seconds long, and rare: once in several games.
   - New are the foul from behind on a breakaway, the referee pointing to centre ice, and the way back into the game: after a goal a faceoff at centre ice, after a miss one in the zone where the shot was.
   - It uses the shootout as it is (`solo.js`, `shootout.js`): its scoring and its yellow ring are settled. It needs breakaways switched on; without them the foul stays an ordinary penalty.
   - Left out at first in games against a friend, where nobody plays the goalie.
   - Done when: it comes about once in three to six games for both teams together, both ways can be played upright and sideways, clock, penalties and score are right afterwards, a goal shows in the scoring summary, replays still come out the same (`test/copy.js`, `test/same.js`), and goals for and against on Normal and Hard are within 0.2 of what they were.
2. **Off the post and in (B, gameplay, issue #2).** The most satisfying goals: a one-timer across the ice off the post and in with a loud ping, a snapshot off the crossbar and down into the net. Now a puck that hits a post always comes back out (`engine.js`, where a shot reaches the goal line), and off the crossbar it goes in only from a strip 0.05 ft high.
   - A puck that hits the inside of a post or the underside of the bar can go in, by where and at what angle it hits. The outside and the front still send it away.
   - The ping belongs to it: at the moment of the hit, louder for a harder shot, and heard before the horn and the crowd. The recordings of the post are there already (`js/samples.js`). A session cannot judge the sound: say in the report what to listen for.
   - The replay should show the hit.
   - Done when: `test/where.js` counts goals in off the post and off the bar, they are seen now and then but stay special, goals for and against on Normal and Hard are within 0.2 of what they were, and replays and two phones still work out the same (`test/copy.js`, `test/same.js`, `test/two.js`).
3. **Passes as good as the passer's position (B, gameplay).** `pass()` in `engine.js` sets the speed by distance alone, and the aim by skill, chemistry and pressure. Which way the man faces and where his stick is count for nothing, so a hard, exact pass can go straight behind his back.
   - A pass from an awkward position is softer and less exact, for both teams alike. It still leaves at once: a tap must not feel late. The computer's carriers take it into account when they choose.
   - Before: a third of the computer's passes go behind the passer's back, more than 120 degrees from where his chest points, and a teammate has 87% of them in the end, against 92% of those to the front (`test/habits.js`, 30 games between two computers).
   - Done when: passes on the forehand to somebody in front are as good as now, awkward ones clearly are not, it is fair between two people (`test/two.js`), and goals for and against on Normal and Hard are within 0.2 of what they were, or the difference is in the report.
4. **Posture by itself (B, gameplay).** Agreed: the button goes, and every team, the person's too, plays by the score and the clock. See "Posture" under "Decisions already made" in `CLAUDE.md`.
   - Now `HockeyAI.read()` does it for the computer's teams only, and in jumps; `X.push` knows only 0, 1 and 2. The change has to come gradually.
   - Goes with it: the button, its `stance` tap in play and over the line, and its part of "How to play". A club's own tactic in the season ("How you start games") stays as the lean it starts from.
   - Done when: no team that is behind sits back at the end, a level game sees small changes and no pattern, two phones still work out the same game (`test/two.js`, `test/same.js`), late goals for and against are measured, and a lead is still worth having.
   - Before: a goal or two behind in the last 30 s, with the puck at the other team, the computer has nobody within 15 ft of it 22% of the time, and 12% of the time its nearest man is over 9 ft away and not coming nearer. An ordinary person's team: 14% and 16% (`test/critic.js`, 48 games; the person's team is seldom behind, so its numbers are rough).
5. **The 3D goalie as good as the skaters (B).** Close up his shoulders and chest are one smooth dome, his arms are tubes without folds, and he looks stiff beside the skaters. While an attack comes at him he does not move at all for half a second and more (`test/film3d.js save goalie`): a real one shifts, follows the puck with his head and settles deeper as it comes near.
   - Done when: he stands up to photographs as the skaters do (`test/looks.js close`), at the size `cover()` takes him to be (`test/solo3d.js goalie`).
6. **Somebody on the man in the slot (B).** The rule is that the nearest defender steps out to him. With the puck there and the defence at home, nobody is within 8 ft of him 32% of the time, and the nearest checker is typically 6.5 ft away (`test/shape.js`, 20 games). A man down it is the same: an opponent without the puck in the slot has nobody within 7 ft 34% of the time (`test/critic.js`).
   - Done when: that is clearly rarer, and goals for and against on Normal and Hard are within 0.2 of what they were.
7. **Different faces (B).** Every skater in 3D has the same one. A handful of faces, with beards and skin tones, fixed for each player.
8. **Jerseys that move (B).** Cloth that swings a little with turns, stops and hits, if it costs no more than about a twentieth of a frame.
9. **A replay from behind the net (B).** Now and then, for goals where that angle shows more than the side.

## To be checked, then fixed if real (A)

- The season has faults that a review found in the first version of the career, where they are fixed. A season pasted as text is checked more since round 12, and a damaged one no longer keeps the game from opening, but it is not built anew from what belongs in one, as `open()` in `climb.js` does: one made on purpose could still run a script. And when players are renamed, the tap on the next name is swallowed (`load()` and `rename()` in `office.js`).
- The front page cuts the name of the man a task is about when it is long and the phone narrow ("By Hietikko-L…"); his whole name is on the page of the career.
- `test/climb-bot.js hard`, 180 games on 26 Dec 2026, won more often than reckoned against the two harder steps (62% and 33%, 46 and 18 reckoned), while 298 games against teams of the Liiga and the NHL about as good or better, half of them with the old clubs, half with new ones, went as reckoned. Chance, or are the two hard steps too easy in beer league? Round 19 measured beer league again with loose teams on both sides (896 games) and reckons it a little easier now (`even` 1.05), so ask it again before doing anything. It wants 400 games or more.
- A star of a weak Liiga team who waits for an answer while all the gear is bought says "Your team: 84 to 83". He should no longer ask.
- The stars of the NHL: most sweater numbers and the hands they shoot with are from memory, and no goalie of Montreal, Anaheim or Winnipeg was considered, for want of numbers. Some lines are a few games behind (`data/nhl.txt` says which). A session with access to nhl.com could check all 96 at once.
- `test/friend.js`, "a pass goes to the man who was tapped" on a mobile line, fails now and then, on `main` before round 11 too: about 95 of 100 taps find their man, and with few passes in a run that is below its limit. Too few passes, or a real fault?
- At the start of a shootout "You shoot" lies over the shooter's legs and can hardly be read, above two more lines of tips.
- At a faceoff the score and the faceoff window cover most of the 3D screen behind the net, so that it reads as clutter.
- `test/play3d.js taps` can fail by a hair, as 4% of teammates are off the screen at the usual camera angle instead of 2%, since passes go forward through the middle. It goes with 7 under "Found by the critic".
- A defenceman or the man at the net sometimes stands in his own goalie or the other team's: skaters now make way for each other (`HockeyAI.apart()`), but not for goalies, and `test/crowd.js` counts skaters only. How often?
- About once in a player-minute a knee snaps as the leg swings back, mostly in crossovers. Does it show in slow motion? The place to look is the limit on the foot in `pose()` (`z * 4`).
- In the classic look a tap on a teammate finds him 80 times out of 92 in `test/turn.js classic 5`, which fails there, and did before round 7. A crowd at one spot, or a real fault?
- In goal replays on an upright phone the lower part of the screen is plain black under the crowd while the puck is near the boards on the camera's side: 27% to 37% of the picture all through one of three replays, 10% at the start of another. The hall ends there. More rows of spectators, or the camera tilted a little higher?
- The gear of the career is seen only on the ice. A picture of each step in the shop, and the person's own rink behind the front page when the career is up, would show what has been bought at the moment it is bought (B, small).
- The coach of the career is only heard of in the shop. Somebody behind the bench who fits him, from the goalie’s big sister to a chess computer in a tie, would show him (B, small).
- 3D that stays black or hangs without an error is not noticed: the start counts as a good one as soon as the page is left. Nobody has reported it. There is no switch back to classic any more, so it matters more than before.

## Needs a decision (C)

- **Classic graphics out for good (issue #5).** Second step, after 3D for everybody (released in round 7, 25 Dec 2026) has been played for a while: take the classic drawing out of the code, and tell phones where 3D fails that they cannot play. 3D borrows from it (`View`, `HockeySide`, `HockeyShotCam`, the marks on the ice), so find out first what can go. To be asked again then, as it shuts those phones out.
- **Real recordings of saves and body checks.** They are still synthesised. Sessions can neither fetch nor judge them: recordings have to be supplied and picked by ear.
- **A fight, as a game inside the game.** An idea in the spirit of Face Off!, which had fights: once in several games, after a big hit, two men drop their gloves. The picture goes to them for five to ten seconds, and taps left and right punch and block. Both go to the box, so it changes no score, but the winner's team skates a little harder for a while. Suggested: yes, but only after the penalty shot, as both need the same way out of play and back. It can be switched off, and is left out against a friend.
- **Trades between clubs.** Suggested: later. It is a large feature for the season, while the game on the ice still gains more from the same time.
- **Own pictures for clubs.** Not decided.

## Not now

- Shots after Laine, Matthews and Bedard: dropped by the owner
- Playing from the side view

## Found by the critic

Rounds 5, 10 and 15, on 25 Dec 2026. Most in the way of the vision first. `test/critic.js` and `test/habits.js` lay a game beside `VISION.md` in numbers, `test/watch.js` shows a game as the person sees it, `test/whole.js` what a whole game's time goes to and what is off the screen, `test/goalseen.js` what is seen of a celebration.

Round 10 measured 1 and 2 again, with fewer games (32 on Normal, 12 between two computers), and both are still there: with a man more 1.9 to 2.4 s at a time in their zone, about 2 passes there in a whole game, one through the seam every five or six games; and alone with the goalie a pass back about once in 5 or 6 games. 3 was not measured again. 4 to 6 were new then, and so was the penalty shot, now under "Next".

Round 15 found two more, 7 and 8. They have the last numbers only so that the others keep theirs: 7 belongs at the top, as it is in the way of the passing and looks like a small change. 1, 2, 5 and 6 were measured again and are still there: with a man more 2.4 to 2.7 s at a time in their zone and a pass through the seam once in six or seven games; back from alone with the goalie once in 4 games for each of two computers and once in 6 for the computer on Normal; 23% of dumps won back (92 games, 17% in round 10); killers out for 42 s and more in one penalty of ten. Good as it is: a game takes 7.5 minutes from the first faceoff to the result, 6 of them play (36 games), the person has the puck for 46% of the play and the longest wait for it is typically 14 s, and all 127 goal replays of those games showed their goal.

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
5. **Dump it in, and nobody gets there (B, gameplay).** The vision says dump it into the corner and chase it. One in four to six comes back to the team that dumped it (17% in round 10, 23% in round 15, for the computer on Normal and between two computers), nearly half go straight to a skater of the other team, the rest to their goalie. A second and a half after the dump the nearest forward is 52 ft from the puck, the nearest opponent 42 ft, and when their man has it the nearest checker is typically 9 to 11 ft away, so he turns and passes in peace (`test/habits.js`, 70 games). `test/dump.js`, which counts a little differently, says 21%; it was over a quarter once.
   - The forwards do go: two or three of them are over the line or on their way. They start too late, or the puck goes where they are not. Find out which first.
   - Done when: about one in three is won back, their man has somebody on him within a second when he gets it first, icings stay about 3 a game (`test/ice.js`), a held dump still does not come back out, and goals for and against on Normal and Hard are within 0.2 of what they were.
6. **Penalty killers are never relieved (B, gameplay).** Win the puck, clear it, change, says the vision. In play nobody of either team changes while somebody is in the box (`even` in `change()`, `engine.js`): in 96 games not one change. Killers clear the puck about once a game and then stay out there. The same four do the whole penalty, and as it lasts only 25 s that is often all right: their shift is typically 25 to 28 s at its end. But one in ten has been out for 42 to 53 s by then (`test/habits.js`).
   - Done when: after a clear that goes all the way down, killers who have been out for long change, one or two at a time as at even strength; no goal comes of a change that was caught halfway; and power plays still score about 20% to 25% (`test/pp.js`).

7. **The best pass goes to somebody who cannot be seen (B).** Passing is the best part of the game, but on an upright phone (390 by 720) the camera leaves teammates out at the sides. Of the passes an ordinary person's bot chooses, 11% through the middle and 6% in their zone go to a man who is off the screen (36 games, `test/whole.js`). While the person has the puck between the blue lines, 0.43 men level with him or further up are out of sight on average, a third of them open. They are only just outside, by 8% of the width of the screen. `test/play3d.js taps` finds 96% on the screen, but nobody passes in its games.
   - Tried: a camera that sees 74 ft across instead of 67 brings it down to about a third (4% and 1%, 12 games), 82 ft ends it. Men are drawn 9% and 18% smaller then, which is the price: at 74 ft look at pictures first, and whether taps still find their man.
   - Other ways: more width only between the blue lines, where it is needed most; the picture further over to where the teammates are, not only to the puck; or a mark at the edge with the number of whoever is just outside, which can be tapped. Together with 3, as both move the same camera.
   - Lesser, but the same matter: with the puck in the middle a teammate lies under the Shoot button about 5% of the time, where a tap on him is a dump.
   - Done when: at most one pass in thirty goes to somebody unseen in any zone, a man is not noticeably smaller, taps still find their man (`test/play3d.js taps`), and the camera moves so slowly that nobody notices.
8. **The defencemen never shoot (B, gameplay).** The vision wants the puck round the outside until a shooting lane opens. When one opens at the point, nothing comes of it: of 1153 shots by computers 23 were by defencemen, 2%, and of 208 goals they scored 4 (`test/habits.js`, 30 games between two computers, 50 on Normal). In real hockey it is roughly a quarter of the shots and a good tenth of the goals (from memory, not looked up). The chance is there: a team's defencemen have the puck in their zone for 1 to 1.7 s a game with nobody within 9 ft and nobody in the lane. So little is tipped in front of the net either, once in three games, and only one goal in six to ten comes off a rebound. Long shots do happen, about two a game from over 45 ft, but by forwards on their way in, who had better go on.
   - The place to look is `decide()`. With room and an open lane at the point a shot is worth about 0.035 there, 0.07 with a man in front of the net, but carrying on 0.08 to 0.09 and the best choice 0.11 (374 such moments, two of them shots). Merely having the puck in their zone counts for a lot, shots from beyond about 37 ft of the goal line get a deduction on purpose unless the lane is open and a man is in front, and a rebound counts for nothing. And a man is in front of the net only about one time in ten, so that comes first: without him a shot from the point is seldom a good idea.
   - It changes the same choices as "Passes as good as the passer's position" and 1 here, and helps power plays along: best right after them, or together with 1.
   - Done when: defencemen take about one shot in six to one in four, mostly with a lane and somebody at the net, tips and rebounds are seen now and then, forwards shoot less from the blue line, and goals for and against on Normal and Hard are within 0.2 of what they were.

## Waiting to be tried

Nothing.
