# Backlog

The top item of "Next" is done first. Items are goals, not instructions: how to get there is up to whoever takes one. A, B and C are the levels in `WORKING-ALONE.md`. Numbers are from 25 Dec 2026.

## Being worked on

Round 7: "3D for everybody" (issue #5, first step), on `claude/round-7`, since 25 Dec 2026 15:45 UTC. Gameplay rests this round: the engine and the AI were changed on `main` at 13:56 UTC.

How this works is in `WORKING-ALONE.md`. With no round running it says: Nobody, and the number of the last round.

## Next

1. **Men skate inside each other (B, gameplay).** The engine keeps two men 2.7 ft apart (`collide()`), but in 3D play they are drawn 1.75 times life size, about 3.5 ft across the shoulders. So whoever touches is drawn inside the other: teammates 40 s a game, about 30 times for half a second or longer, 6 times for over a second. With opponents counted too, somewhere on the ice 41% of the time (`test/crowd.js`, 20 games). To see it: `test/film3d.js shot 11`, two teammates as one body with two heads for over a second. Among teammates it is mostly the carrier with the forward who should be beside him, and two men coming back in the same lane.
   - Opponents belong close together at the puck, so teammates first: they steer clear of each other in time, rather than being pushed apart.
   - Done when: teammates are inside each other for less than a third of that time, nobody jerks aside (`test/jerk.js`), and goals for and against on Normal and Hard are within 0.2 of what they were.
2. **Off the post and in (B, gameplay, issue #2).** The most satisfying goals: a one-timer across the ice off the post and in with a loud ping, a snapshot off the crossbar and down into the net. Now a puck that hits a post always comes back out (`engine.js`, where a shot reaches the goal line), and off the crossbar it goes in only from a strip 0.05 ft high.
   - A puck that hits the inside of a post or the underside of the bar can go in, by where and at what angle it hits. The outside and the front still send it away.
   - The ping belongs to it: at the moment of the hit, louder for a harder shot, and heard before the horn and the crowd. The recordings of the post are there already (`js/samples.js`). A session cannot judge the sound: say in the report what to listen for.
   - The replay should show the hit.
   - Done when: `test/where.js` counts goals in off the post and off the bar, they are seen now and then but stay special, goals for and against on Normal and Hard are within 0.2 of what they were, and replays and two phones still work out the same (`test/copy.js`, `test/same.js`, `test/two.js`).
3. **3D for everybody (B, issue #5, first step).** Agreed: the game opens in 3D, and classic is only what a phone gets where 3D fails. This replaces the decision in `CLAUDE.md` that classic is the default, so change it there too.
   - The setting "Graphics" goes from the menu and the pause screen. Whoever had chosen classic, or never chose, gets 3D at the next start.
   - The way back stays: no WebGL 2, an error while 3D is made, or three starts that came to nothing (`tries`) give classic, by itself and without a question. A game that is running is not lost.
   - Classic can still be asked for from outside (`data-gfx`), for the tests.
   - Done when: `test/gfx.js` goes by the new rule, a season saved in classic opens in 3D with nothing lost, a phone without 3D plays a whole game in classic, and the first picture does not come noticeably later than now. How fast and how warm a phone runs has to be tried by hand: say so in the report.
4. **Menus with a style of their own (B, issue #6).** The owner finds some of the brown backgrounds horrible and the layout boring, and wants all of it reworked: colours, buttons, animations, transitions, feel, in a personal style with a hockey theme and hockey colours.
   - All screens, so that they read as one: menu, pause, "How to play", season and manager, result, "Play a friend", the strip and buttons in play. Large: first the colours, type and buttons everywhere, then one screen after another.
   - What is on the front page, and where, is a question of its own under "Needs a decision": pictures of two or three layouts belong to the first step.
   - Best after "3D for everybody", which takes a setting out of the same screens.
   - Done when: no brown is left behind the screens, every screen uses the same few colours and buttons, transitions never hold up a tap, everything fits a small phone and one on its side (`test/awards.js`, `hud.js`, `season.js`), and text stands out from what is behind it by at least 4.5 to 1.
5. **Shots like the best shooters' (B, issue #3).** The models are Patrik Laine, Auston Matthews and Connor Bedard: their wrist shots from the off side and the strong side, their shots in other situations, and above all Laine's one-timers.
   - Waits for clips (asked for in the report of round 6): a session can reach neither film nor pictures, only articles, which is not enough to key a shot from. Missing, each from the side and if possible slowed down: the wrist shot from the off side and from the strong side of Laine, Matthews and Bedard, the drag into the release of Matthews and Bedard, and Laine's one-timer from the left circle. Until they are there, go on to the next item. Never key a shot from memory and call it his.
   - Compare with the clips there are (`CLIPS` in `engine.js`, `test/shots.js`) and with "Shots without contortions" below, which touches the same motions: it should have been tried first.
   - Motions only. The columns the engine uses stay as they are, or it becomes a change to gameplay. Whether some players should shoot in a way of their own is a question for the report.
   - Done when: strips of each shot lie beside the reference from the same side and plainly show the same shot, and joints stay within their limits (`test/limbs.js`).
6. **Passes as good as the passer's position (B, gameplay).** `pass()` in `engine.js` sets the speed by distance alone, and the aim by skill, chemistry and pressure. Which way the man faces and where his stick is count for nothing, so a hard, exact pass can go straight behind his back.
   - A pass from an awkward position is softer and less exact, for both teams alike. It still leaves at once: a tap must not feel late. The computer's carriers take it into account when they choose.
   - Done when: passes on the forehand to somebody in front are as good as now, awkward ones clearly are not, it is fair between two people (`test/two.js`), and goals for and against on Normal and Hard are within 0.2 of what they were, or the difference is in the report.
7. **Posture by itself (B, gameplay).** Agreed: the button goes, and every team, the person's too, plays by the score and the clock. See "Posture" under "Decisions already made" in `CLAUDE.md`.
   - Now `HockeyAI.read()` does it for the computer's teams only, and in jumps; `X.push` knows only 0, 1 and 2. The change has to come gradually.
   - Goes with it: the button, its `stance` tap in play and over the line, and its part of "How to play". A club's own tactic in the season ("How you start games") stays as the lean it starts from.
   - Done when: no team that is behind sits back at the end, a level game sees small changes and no pattern, two phones still work out the same game (`test/two.js`, `test/same.js`), late goals for and against are measured, and a lead is still worth having.
   - Before: a goal or two behind in the last 30 s, with the puck at the other team, the computer has nobody within 15 ft of it 22% of the time, and 12% of the time its nearest man is over 9 ft away and not coming nearer. An ordinary person's team: 14% and 16% (`test/critic.js`, 48 games; the person's team is seldom behind, so its numbers are rough).
8. **The 3D goalie as good as the skaters (B).** Close up his shoulders and chest are one smooth dome, his arms are tubes without folds, and he looks stiff beside the skaters. While an attack comes at him he does not move at all for half a second and more (`test/film3d.js save goalie`): a real one shifts, follows the puck with his head and settles deeper as it comes near.
   - Done when: he stands up to photographs as the skaters do (`test/looks.js close`), at the size `cover()` takes him to be (`test/solo3d.js goalie`).
9. **Somebody on the man in the slot (B).** The rule is that the nearest defender steps out to him. With the puck there and the defence at home, nobody is within 8 ft of him 32% of the time, and the nearest checker is typically 6.5 ft away (`test/shape.js`, 20 games). A man down it is the same: an opponent without the puck in the slot has nobody within 7 ft 34% of the time (`test/critic.js`).
   - Done when: that is clearly rarer, and goals for and against on Normal and Hard are within 0.2 of what they were.
10. **Different faces (B).** Every skater in 3D has the same one. A handful of faces, with beards and skin tones, fixed for each player.
11. **Jerseys that move (B).** Cloth that swings a little with turns, stops and hits, if it costs no more than about a twentieth of a frame.
12. **A replay from behind the net (B).** Now and then, for goals where that angle shows more than the side.

## To be checked, then fixed if real (A)

- At the start of a shootout "You shoot" lies over the shooter's legs and can hardly be read, above two more lines of tips.
- At a faceoff the score and the faceoff window cover most of the 3D screen behind the net, so that it reads as clutter.
- Since passes go forward through the middle, a few more teammates are off the screen in 3D: 4% instead of 2% at the usual camera angle (`test/play3d.js taps`, which fails by a hair). To be looked at together with the next change to how the team spreads out.
- About once in a player-minute a knee snaps as the leg swings back, mostly in crossovers. Does it show in slow motion? The place to look is the limit on the foot in `pose()` (`z * 4`).

## Needs a decision (C)

- **The front page.** It has three settings and eight buttons, and in 3D the game behind it shows only in the top sixth of an upright phone. Suggested: Season and Quick game large, the rest behind "More". Pictures of two or three layouts first.
- **Classic graphics out for good (issue #5).** Second step, after "3D for everybody" under "Next" has been played for a while: take the classic drawing out of the code, and tell phones where 3D fails that they cannot play. 3D borrows from it (`View`, `HockeySide`, `HockeyShotCam`, the marks on the ice), so find out first what can go. To be asked again then, as it shuts those phones out.
- **Real recordings of saves and body checks.** They are still synthesised. Sessions can neither fetch nor judge them: recordings have to be supplied and picked by ear.
- **Trades between clubs.** Suggested: later. It is a large feature for the season, while the game on the ice still gains more from the same time.
- **Own pictures for clubs.** Not decided.

## Not now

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

- **How the goals came, after the game (issue #4).** The result shows each goal with its time, scorer, assists and the score after it, period by period, above the statistics. A shootout is one line. Only the list scrolls, the buttons stay where they are. Nothing in play has changed. The branch is `claude/round-6`.
   - To try: is it easy to read after a game with many goals, and is it right that the times count up from the start of the period, as on real score sheets, though the clock in play runs down?
   - Not seen by any test: Safari itself. Does the list scroll well there, and does its lower edge fade while there is more below?
