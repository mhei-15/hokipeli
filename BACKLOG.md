# Backlog

The top item of "Next" is done first. Items are goals, not instructions: how to get there is up to whoever takes one. A, B and C are the levels in `WORKING-ALONE.md`. Numbers are from 25 Dec 2026.

## Being worked on

Round 9: "Menus with a style of their own" (item 2 of "Next"; item 1 is gameplay, and round 8 changed that less than three hours ago). Branch `claude/round-9`, entered 25 Dec 2026, 17:46 UTC.

How this works is in `WORKING-ALONE.md`. With no round running it says: Nobody, and the number of the last round.

## Next

1. **The career, first step: a climb that can be played (B, issue #7).** From a team of nobodies in beer league to beating the champions of the NHL, after the old Death Rally. The plan is the owner's comment in issue #7: read all of it first. The owner has agreed to it and wants it built straight after "Menus with a style of their own". That is the go-ahead the issue asks for: do not ask again whether to build it.
   - This step is number 1 of "Order of work" there: money, choosing games, the ladder, income from the crowd, and gear that only changes ratings. In the look of the new menus.
   - A mode of its own beside the season, with its own save. The season, its saves, quick games and games against a friend stay exactly as they are: two lines and the wider scale of ratings are for the career only.
   - Large: it may take several rounds. What is not yet a whole career, from the first game to the title, does not show on the menu. Write what is left back into this item.
   - Leave `engine.js` and `ai.js` alone as far as possible. Then it is no change to gameplay, and may start even if those were changed a short while ago.
   - What the plan leaves open for this step is for the session to choose, and to list in the report: prices, payouts, points and steps, all in one table. Check that none of the beer league names is a real team, and change those that are. The NHL teams have made-up players.
   - Done when: thousands of simulated careers show that a careful player, a gambler and a wasteful one all finish, in roughly 30 to 60 games, none of them stuck broke or rich too easily; a career survives closing the game, and the draw of opponents too; the tests of the season still pass; and everything fits a small phone.
2. **The career, second step: stars, wages, debt, retired numbers (B, issue #7).** Number 2 of "Order of work" in the plan. Which real stars of the NHL can be signed, and where their data comes from, is still open: build it with the stars of the Liiga, whose data is there, and put the question about the NHL under "Needs a decision".
   - Done when: the simulated careers of the first step still finish as they should, going broke never ends a career, and older careers open with nothing lost.
3. **The career, third step: gear that can be seen, and the stadium that grows (B, issue #7).** Number 3 of "Order of work" in the plan. It must cost no more than about a twentieth of a frame.
4. **The career, fourth step: the coach (B, gameplay, issue #7).** Number 4 of "Order of work" in the plan. A bad coach means slower reactions, looser marking and messy line changes, never stupid decisions. Without a career nothing changes: every other game must come out the same as before.
5. **Off the post and in (B, gameplay, issue #2).** The most satisfying goals: a one-timer across the ice off the post and in with a loud ping, a snapshot off the crossbar and down into the net. Now a puck that hits a post always comes back out (`engine.js`, where a shot reaches the goal line), and off the crossbar it goes in only from a strip 0.05 ft high.
   - A puck that hits the inside of a post or the underside of the bar can go in, by where and at what angle it hits. The outside and the front still send it away.
   - The ping belongs to it: at the moment of the hit, louder for a harder shot, and heard before the horn and the crowd. The recordings of the post are there already (`js/samples.js`). A session cannot judge the sound: say in the report what to listen for.
   - The replay should show the hit.
   - Done when: `test/where.js` counts goals in off the post and off the bar, they are seen now and then but stay special, goals for and against on Normal and Hard are within 0.2 of what they were, and replays and two phones still work out the same (`test/copy.js`, `test/same.js`, `test/two.js`).
6. **Menus with a style of their own (B, issue #6).** The owner finds some of the brown backgrounds horrible and the layout boring, and wants all of it reworked: colours, buttons, animations, transitions, feel, in a personal style with a hockey theme and hockey colours.
   - All screens, so that they read as one: menu, pause, "How to play", season and manager, result, "Play a friend", the strip and buttons in play. Large: first the colours, type and buttons everywhere, then one screen after another.
   - What is on the front page, and where, is a question of its own under "Needs a decision": pictures of two or three layouts belong to the first step.
   - Done when: no brown is left behind the screens, every screen uses the same few colours and buttons, transitions never hold up a tap, everything fits a small phone and one on its side (`test/awards.js`, `hud.js`, `season.js`), and text stands out from what is behind it by at least 4.5 to 1.
7. **Passes as good as the passer's position (B, gameplay).** `pass()` in `engine.js` sets the speed by distance alone, and the aim by skill, chemistry and pressure. Which way the man faces and where his stick is count for nothing, so a hard, exact pass can go straight behind his back.
   - A pass from an awkward position is softer and less exact, for both teams alike. It still leaves at once: a tap must not feel late. The computer's carriers take it into account when they choose.
   - Done when: passes on the forehand to somebody in front are as good as now, awkward ones clearly are not, it is fair between two people (`test/two.js`), and goals for and against on Normal and Hard are within 0.2 of what they were, or the difference is in the report.
8. **Posture by itself (B, gameplay).** Agreed: the button goes, and every team, the person's too, plays by the score and the clock. See "Posture" under "Decisions already made" in `CLAUDE.md`.
   - Now `HockeyAI.read()` does it for the computer's teams only, and in jumps; `X.push` knows only 0, 1 and 2. The change has to come gradually.
   - Goes with it: the button, its `stance` tap in play and over the line, and its part of "How to play". A club's own tactic in the season ("How you start games") stays as the lean it starts from.
   - Done when: no team that is behind sits back at the end, a level game sees small changes and no pattern, two phones still work out the same game (`test/two.js`, `test/same.js`), late goals for and against are measured, and a lead is still worth having.
   - Before: a goal or two behind in the last 30 s, with the puck at the other team, the computer has nobody within 15 ft of it 22% of the time, and 12% of the time its nearest man is over 9 ft away and not coming nearer. An ordinary person's team: 14% and 16% (`test/critic.js`, 48 games; the person's team is seldom behind, so its numbers are rough).
9. **The 3D goalie as good as the skaters (B).** Close up his shoulders and chest are one smooth dome, his arms are tubes without folds, and he looks stiff beside the skaters. While an attack comes at him he does not move at all for half a second and more (`test/film3d.js save goalie`): a real one shifts, follows the puck with his head and settles deeper as it comes near.
   - Done when: he stands up to photographs as the skaters do (`test/looks.js close`), at the size `cover()` takes him to be (`test/solo3d.js goalie`).
10. **Somebody on the man in the slot (B).** The rule is that the nearest defender steps out to him. With the puck there and the defence at home, nobody is within 8 ft of him 32% of the time, and the nearest checker is typically 6.5 ft away (`test/shape.js`, 20 games). A man down it is the same: an opponent without the puck in the slot has nobody within 7 ft 34% of the time (`test/critic.js`).
   - Done when: that is clearly rarer, and goals for and against on Normal and Hard are within 0.2 of what they were.
11. **Different faces (B).** Every skater in 3D has the same one. A handful of faces, with beards and skin tones, fixed for each player.
12. **Jerseys that move (B).** Cloth that swings a little with turns, stops and hits, if it costs no more than about a twentieth of a frame.
13. **A replay from behind the net (B).** Now and then, for goals where that angle shows more than the side.

## To be checked, then fixed if real (A)

- At the start of a shootout "You shoot" lies over the shooter's legs and can hardly be read, above two more lines of tips.
- At a faceoff the score and the faceoff window cover most of the 3D screen behind the net, so that it reads as clutter.
- Since passes go forward through the middle, a few more teammates are off the screen in 3D: 4% instead of 2% at the usual camera angle (`test/play3d.js taps`, which fails by a hair). To be looked at together with the next change to how the team spreads out.
- A defenceman or the man at the net sometimes stands in his own goalie or the other team's: skaters now make way for each other (`HockeyAI.apart()`), but not for goalies, and `test/crowd.js` counts skaters only. How often?
- About once in a player-minute a knee snaps as the leg swings back, mostly in crossovers. Does it show in slow motion? The place to look is the limit on the foot in `pose()` (`z * 4`).
- In the classic look a tap on a teammate finds him 80 times out of 92 in `test/turn.js classic 5`, which fails there, and did before round 7. A crowd at one spot, or a real fault?
- 3D that stays black or hangs without an error is not noticed: the start counts as a good one as soon as the page is left. Nobody has reported it. There is no switch back to classic any more, so it matters more than before.

## Needs a decision (C)

- **The front page.** It has two settings and eight buttons, and in 3D the game behind it shows only in the top sixth of an upright phone. Suggested: Season and Quick game large, the rest behind "More". Pictures of two or three layouts first.
- **Classic graphics out for good (issue #5).** Second step, after 3D for everybody (released in round 7, 25 Dec 2026) has been played for a while: take the classic drawing out of the code, and tell phones where 3D fails that they cannot play. 3D borrows from it (`View`, `HockeySide`, `HockeyShotCam`, the marks on the ice), so find out first what can go. To be asked again then, as it shuts those phones out.
- **Real recordings of saves and body checks.** They are still synthesised. Sessions can neither fetch nor judge them: recordings have to be supplied and picked by ear.
- **Trades between clubs.** Suggested: later. It is a large feature for the season, while the game on the ice still gains more from the same time.
- **Own pictures for clubs.** Not decided.

## Not now

- Shots after Laine, Matthews and Bedard: dropped by the owner
- Playing from the side view

## Found by the critic

Round 5, on 25 Dec 2026, with the new shots and stride. Most in the way of the vision first. `test/critic.js` lays a game beside `VISION.md` in numbers, `test/crowd.js` counts men who stand in each other.

1. **Power plays never get going (B, gameplay).** The vision wants the puck moved until a pass through the seam, to the back door or into the slot is there. The computer keeps it in their zone for 1.4 to 1.9 s at a time (median) with a man more, makes about 1.7 passes in there in a whole game, and about one through the seam every five to ten games. Half of these stays end with a pass that is lost, most of the others with a shot. At even strength it is little better: 2.4 s at a time, one pass, and a stay over 8 s once in two to five games (`test/critic.js`, 42 games on Normal, 14 between two computers).
   - Best after "Passes as good as the passer's position", which changes the same choices.
   - Done when: on a power play it stays clearly longer and passes clearly more before it shoots, seam and back door passes are seen most games, and power plays still score about 20% to 25% (`test/pp.js`).
2. **Alone with the goalie, and he passes back (B, gameplay).** The vision says never. The breakaway camera covers men who are away from further out. In the zone a carrier whom nobody can catch any more (`c.alone`) still weighs passes like any other, and gives the puck back to somebody further from the net: once in 3 games for each of two computers, once in 7 for the computer on Normal. A typical one: the winger alone at the circle drops it to the centre ten feet behind him. A pass across to a man who is as free is right and stays (`SHOW=1 node test/critic.js 12 1000 ai` lists them all).
   - Done when: none go back, and goals against on Normal and Hard are within 0.2 of what they were.
3. **An attack uses a fifth of the screen (B).** In 3D on an upright phone, with the puck deep in their zone, all ten skaters stand between 33% and 54% of the way down the screen. The lower 40% holds 4% of them: it is empty ice (6 games, usual camera). There the passing is hardest to see and to tap, though it is the best part of the game.
   - Moving in is no way out, as teammates at the sides leave the screen. To be tried: the camera looks down more steeply while the puck is in there, which spreads the zone out over the height, and sets the net lower. Pictures of two or three angles first.
   - Done when: an attack takes up at least a third of the height, no more teammates are off the screen than now, taps still find their man (`test/play3d.js taps`), and the camera moves so slowly that nobody notices.

## Waiting to be tried

Nothing.
