# Backlog

DRAFT. The top item of "Next" is done first. Items are goals, not instructions: how to get there is up to whoever takes one. A, B and C are the levels in `WORKING-ALONE.md`. Numbers are from 25 Dec 2026.

## Next

1. **Notes from play (B).** A "Note" button in the pause screen: type a few words, and the last seconds of play are kept with them. All notes are copied out together.
   - Why: "the goalie looked odd here" is then enough, with no need to describe the moment.
   - What is there: goal replays already keep copies of the match and the taps since. One copy comes to about 12,000 characters as text, so a few notes fit in one paste. Those copies are only made while replays are on; notes should work without.
   - Done when: a note pasted into a session plays the same moment again, in both looks, and a test shows it.
2. **Strips of real play in 3D (A, tests only).** `test/film.js` follows a man through real play, but only in the classic look. `hits3d.js` does it in 3D for hits alone.
   - Done when: the same strips (pass, receive, shot, turn, stop, back) come out in 3D. The critic needs them.
3. **No contortions in shots (B).** `test/limbs.js` finds the trunk turned more than 60 degrees on the hips in 3.7% of all frames of a shot, 122 at worst, and elbows or hands too fast in 12%.
   - First find out which of these can be seen and which are only the measurement.
   - Done when: what can be seen is gone, shots still look like the film they were keyed from, and scoring has not moved.
4. **The 3D goalie as good as the skaters (B).** Close up his shoulders and chest are one smooth dome, his arms are tubes without folds, and he looks stiff beside the skaters.
   - Done when: he stands up to photographs as the skaters do (`test/looks.js close`), at the size `cover()` takes him to be (`test/solo3d.js goalie`).
5. **Somebody on the man in the slot (B).** The rule is that the nearest defender steps out to him. With the puck there and the defence at home, nobody is within 8 ft of him 32% of the time, and the nearest checker is typically 6.5 ft away (`test/shape.js`, 20 games).
   - Done when: that is clearly rarer, and goals for and against on Normal and Hard are within 0.2 of what they were.
6. **Different faces (B).** Every skater in 3D has the same one. A handful of faces, with beards and skin tones, fixed for each player.
7. **Jerseys that move (B).** Cloth that swings a little with turns, stops and hits, if it costs no more than about a twentieth of a frame.
8. **A replay from behind the net (B).** Now and then, for goals where that angle shows more than the side.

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

Nothing yet.
