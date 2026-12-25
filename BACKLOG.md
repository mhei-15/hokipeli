# Backlog

The top item of "Next" is done first. Items are goals, not instructions: how to get there is up to whoever takes one. A, B and C are the levels in `WORKING-ALONE.md`. Numbers are from 25 Dec 2026.

## Being worked on

Round 3: A stride with power, on `claude/sharp-sagan-uyp4i7`, entered 25 Dec 2026 14:58 UTC.

How this works is in `WORKING-ALONE.md`. With no round running it says: Nobody. Last round: 3.

## Next

1. **A stride with power (B).** The stride looks neither dynamic nor powerful. `VISION.md` says what it should be: a deep knee bend, leaning forward, and legs that push back into the ice and drive him on.
   - Look first at strips of real play in 3D (`test/film3d.js`) beside film of real skaters, and say what is missing: length of the push, bend of the knee, the hips moving over it, the leg coming back, the arms.
   - Done when: a start and full speed plainly look stronger in strips of before and after, skates still grip the ice (`test/glide.js`) and joints stay within their limits (`test/limbs.js`).
2. **Off the post and in (B, gameplay, issue #2).** The most satisfying goals: a one-timer across the ice off the post and in with a loud ping, a snapshot off the crossbar and down into the net. Now a puck that hits a post always comes back out (`engine.js`, where a shot reaches the goal line), and off the crossbar it goes in only from a strip 0.05 ft high.
   - A puck that hits the inside of a post or the underside of the bar can go in, by where and at what angle it hits. The outside and the front still send it away.
   - The ping belongs to it: at the moment of the hit, louder for a harder shot, and heard before the horn and the crowd. The recordings of the post are there already (`js/samples.js`). A session cannot judge the sound: say in the report what to listen for.
   - The replay should show the hit.
   - Done when: `test/where.js` counts goals in off the post and off the bar, they are seen now and then but stay special, goals for and against on Normal and Hard are within 0.2 of what they were, and replays and two phones still work out the same (`test/copy.js`, `test/same.js`, `test/two.js`).
3. **Shots like the best shooters' (B, issue #3).** The models are Patrik Laine, Auston Matthews and Connor Bedard: their wrist shots from the off side and the strong side, their shots in other situations, and above all Laine's one-timers.
   - Look for references first: film or series of pictures of each. If none can be reached, ask for clips in the report, name the shots that are missing, and go on to the next item. Never key a shot from memory and call it his.
   - Compare with the clips there are (`CLIPS` in `engine.js`, `test/shots.js`) and with "Shots without contortions" below, which touches the same motions: it should have been tried first.
   - Motions only. The columns the engine uses stay as they are, or it becomes a change to gameplay. Whether some players should shoot in a way of their own is a question for the report.
   - Done when: strips of each shot lie beside the reference from the same side and plainly show the same shot, and joints stay within their limits (`test/limbs.js`).
4. **Passes as good as the passer's position (B, gameplay).** `pass()` in `engine.js` sets the speed by distance alone, and the aim by skill, chemistry and pressure. Which way the man faces and where his stick is count for nothing, so a hard, exact pass can go straight behind his back.
   - A pass from an awkward position is softer and less exact, for both teams alike. It still leaves at once: a tap must not feel late. The computer's carriers take it into account when they choose.
   - Done when: passes on the forehand to somebody in front are as good as now, awkward ones clearly are not, it is fair between two people (`test/two.js`), and goals for and against on Normal and Hard are within 0.2 of what they were, or the difference is in the report.
5. **Posture by itself (B, gameplay).** Agreed: the button goes, and every team, the person's too, plays by the score and the clock. See "Posture" under "Decisions already made" in `CLAUDE.md`.
   - Now `HockeyAI.read()` does it for the computer's teams only, and in jumps; `X.push` knows only 0, 1 and 2. The change has to come gradually.
   - Goes with it: the button, its `stance` tap in play and over the line, and its part of "How to play". A club's own tactic in the season ("How you start games") stays as the lean it starts from.
   - Done when: no team that is behind sits back at the end, a level game sees small changes and no pattern, two phones still work out the same game (`test/two.js`, `test/same.js`), late goals for and against are measured, and a lead is still worth having.
6. **The 3D goalie as good as the skaters (B).** Close up his shoulders and chest are one smooth dome, his arms are tubes without folds, and he looks stiff beside the skaters. While an attack comes at him he does not move at all for half a second and more (`test/film3d.js save goalie`): a real one shifts, follows the puck with his head and settles deeper as it comes near.
   - Done when: he stands up to photographs as the skaters do (`test/looks.js close`), at the size `cover()` takes him to be (`test/solo3d.js goalie`).
7. **Somebody on the man in the slot (B).** The rule is that the nearest defender steps out to him. With the puck there and the defence at home, nobody is within 8 ft of him 32% of the time, and the nearest checker is typically 6.5 ft away (`test/shape.js`, 20 games).
   - Done when: that is clearly rarer, and goals for and against on Normal and Hard are within 0.2 of what they were.
8. **Different faces (B).** Every skater in 3D has the same one. A handful of faces, with beards and skin tones, fixed for each player.
9. **Jerseys that move (B).** Cloth that swings a little with turns, stops and hits, if it costs no more than about a twentieth of a frame.
10. **A replay from behind the net (B).** Now and then, for goals where that angle shows more than the side.

## To be checked, then fixed if real (A)

- At the start of a shootout "You shoot" lies over the shooter's legs and can hardly be read, above two more lines of tips.
- At a faceoff the score and the faceoff window cover most of the 3D screen behind the net, so that it reads as clutter.
- Since passes go forward through the middle, a few more teammates are off the screen in 3D: 4% instead of 2% at the usual camera angle (`test/play3d.js taps`, which fails by a hair). To be looked at together with the next change to how the team spreads out.

## Needs a decision (C)

- **The front page.** It has three settings and eight buttons, and in 3D the game behind it shows only in the top sixth of an upright phone. Suggested: Season and Quick game large, the rest behind "More". Pictures of two or three layouts first.
- **Real recordings of saves and body checks.** They are still synthesised. Sessions can neither fetch nor judge them: recordings have to be supplied and picked by ear.
- **Trades between clubs.** Suggested: later. It is a large feature for the season, while the game on the ice still gains more from the same time.
- **Own pictures for clubs.** Not decided.

## Not now

- Playing from the side view

## Found by the critic

Nothing yet.

## Waiting to be tried

- **Shots without contortions.** The stick stays on the puck in the wind-up instead of jumping, one-timers no longer skip when the pass comes early, and no elbow points up beside the head.
   - To try: do shots and one-timers look right, above all in goal replays?
