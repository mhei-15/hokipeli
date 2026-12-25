# Backlog

The top item of "Next" is done first. Items are goals, not instructions: how to get there is up to whoever takes one. A, B and C are the levels in `WORKING-ALONE.md`. Numbers are from 25 Dec 2026.

## Next

1. **No contortions in shots (B).** `test/limbs.js` finds the trunk turned more than 60 degrees on the hips in 3.7% of all frames of a shot, 122 at worst, and elbows or hands too fast in 12%.
   - First find out which of these can be seen and which are only the measurement.
   - Done when: what can be seen is gone, shots still look like the film they were keyed from, and scoring has not moved.
2. **A stride with power (B).** The stride looks neither dynamic nor powerful. `VISION.md` says what it should be: a deep knee bend, leaning forward, and legs that push back into the ice and drive him on.
   - Look first at strips of real play in 3D (`test/film3d.js`) beside film of real skaters, and say what is missing: length of the push, bend of the knee, the hips moving over it, the leg coming back, the arms.
   - Done when: a start and full speed plainly look stronger in strips of before and after, skates still grip the ice (`test/glide.js`) and joints stay within their limits (`test/limbs.js`).
3. **Passes as good as the passer's position (B, gameplay).** `pass()` in `engine.js` sets the speed by distance alone, and the aim by skill, chemistry and pressure. Which way the man faces and where his stick is count for nothing, so a hard, exact pass can go straight behind his back.
   - A pass from an awkward position is softer and less exact, for both teams alike. It still leaves at once: a tap must not feel late. The computer's carriers take it into account when they choose.
   - Done when: passes on the forehand to somebody in front are as good as now, awkward ones clearly are not, it is fair between two people (`test/two.js`), and goals for and against on Normal and Hard are within 0.2 of what they were, or the difference is in the report.
4. **Posture by itself (B, gameplay).** Agreed: the button goes, and every team, the person's too, plays by the score and the clock. See "Posture" under "Decisions already made" in `CLAUDE.md`.
   - Now `HockeyAI.read()` does it for the computer's teams only, and in jumps; `X.push` knows only 0, 1 and 2. The change has to come gradually.
   - Goes with it: the button, its `stance` tap in play and over the line, and its part of "How to play". A club's own tactic in the season ("How you start games") stays as the lean it starts from.
   - Done when: no team that is behind sits back at the end, a level game sees small changes and no pattern, two phones still work out the same game (`test/two.js`, `test/same.js`), late goals for and against are measured, and a lead is still worth having.
5. **The 3D goalie as good as the skaters (B).** Close up his shoulders and chest are one smooth dome, his arms are tubes without folds, and he looks stiff beside the skaters. While an attack comes at him he does not move at all for half a second and more (`test/film3d.js save goalie`): a real one shifts, follows the puck with his head and settles deeper as it comes near.
   - Done when: he stands up to photographs as the skaters do (`test/looks.js close`), at the size `cover()` takes him to be (`test/solo3d.js goalie`).
6. **Somebody on the man in the slot (B).** The rule is that the nearest defender steps out to him. With the puck there and the defence at home, nobody is within 8 ft of him 32% of the time, and the nearest checker is typically 6.5 ft away (`test/shape.js`, 20 games).
   - Done when: that is clearly rarer, and goals for and against on Normal and Hard are within 0.2 of what they were.
7. **Different faces (B).** Every skater in 3D has the same one. A handful of faces, with beards and skin tones, fixed for each player.
8. **Jerseys that move (B).** Cloth that swings a little with turns, stops and hits, if it costs no more than about a twentieth of a frame.
9. **A replay from behind the net (B).** Now and then, for goals where that angle shows more than the side.

## To be checked, then fixed if real (A)

- At the start of a shootout "You shoot" lies over the shooter's legs and can hardly be read, above two more lines of tips.
- At a faceoff the score and the faceoff window cover most of the 3D screen behind the net, so that it reads as clutter.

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

- **Notes from play.** Pause, "Write a note". The last seconds of play are kept with the words. On the trial page notes are sent by themselves, elsewhere "Copy notes" puts them on the clipboard.
   - To try: is the keyboard of an iPhone in the way of "Keep note"? Is the button easy to find?
