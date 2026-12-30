# Bodies and motion

How skaters and goalies move and look: `body.js`, `guard()` and `ready()` in `render.js`, `CLIPS` in `engine.js`, `js/3d/model.js`. What is only drawn in 3D is in `3d.md`.

## How the code works

- How a goalie waits is `ready()` in `render.js`, the `r` of `guard()`: tall while the puck is far away, lower as it comes near, weight, eyes, a look round whoever screens him, still while a shot is drawn. It goes by the clock of the match, is kept in the view and never in the match, and only the 3D goalie shows it, but for `sad` (after a goal against him, 0 to 1), which every view draws. All but `sad` fades out in a save and when he is down, where `cover()` counts on his place.
- `HockeyBody.pose()` (skaters) and `View.guard()` (goalies) work out the poses for both views, so a change shows in both. The same goes for `View.cage()` (shape of the net and where the puck pushes it), `gear()` (each player's stick and tape), `yoke()` and `trapper()`. Each view gives `Painter` a `lens()`: a projection and the way to the camera, for the light.
- `pose()` reads the match but never changes it. Bodies are in feet on a man of six feet; `q.bx`, `q.by` and `q.ft` are in feet on the rink, because blade and puck must meet. Everything moves on damped springs (`ease`, `turn`, `chase`) with a top speed: a target may jump, the body does not.
- Limits in `pose()`, because real play switches between tasks far more often than a posed test: all of it is worked out in the frame of the hips (`F`), shoulders turn on them by 0.95 rad at most (1.2 in a shot), the blade stays in the reach of `natural()`, never behind his back, and the lower hand is on the stick or off it, never in between for long. `solve()` finds the joints for a camera; elbows swing round the arm at a limited speed. New motions go through these limits, not around them.
- A skate on the ice points the way it moves over the ice (`f[2]` in `pose()`), so a new leg motion needs only a path for the foot; the toes turn out by themselves. `test/glide.js` measures how well they grip.
- In a shot the blade follows the puck while it is drawn back and the clip from about 0.1 s before the release, so stick and puck stay together although each finds its own way there. A backswing goes round him on his forehand side. When the pass comes sooner or later than expected, the clock of a one-timer jumps; `pose()` catches up (`q.late`) instead of skipping.
- With the puck and `p.eyes` (a power play that is set up, `play.md`) hips and chest come apart in the engine already: the hips up to 45 degrees off the line he skates along, less at speed, the chest further. `pose()` needs nothing special for it, as a skate points the way it moves; his head looks at his mates, not where he is going. `test/film3d.js blue ice short=1`
- Without the puck, set up in their zone, the engine turns him the same way for a pass (`p.open`, `play.md`), he keeps both hands on the stick even backwards, and hips and picture agree when he hits it: the engine's hips turn faster than any man, the drawn ones (`F`) are about 0.12 s behind them in a fast turn. `test/ready.js` measures the two against each other, `test/film3d.js ready about short=2` shows it
- An elbow never points up beside the head (`hang()` in `solve()`): an arm that reaches back bends out to the side.
- A pass has no wind-up in the engine, so `pose()` keeps its own memory of it (`q.act`) and plays sweep, weight shift and follow-through after the puck has gone. The same for a pass taken (`q.gotT`).
- `CLIPS` in `engine.js` holds the shots, keyed from film: `snap` (wrist shot), `drive` (wrist shot from the strong side), `quick` (snapshot), `one` (one-timer), `slap`. The comment above it says what a key holds, `AT` where each part starts in it. The engine uses only the turn of chest and hips and, during the wind-up, the place of the blade, which carries the puck; the rest is for `pose()`. `snap`, `drive` and `quick` have the same length and let the puck go from about the same place (within a quarter of a foot), so which one it is makes no difference to scoring: keep it so, and rerun `balance` after touching those columns. `poke`, `pass` and `rim` (getting down at the boards for a dumped puck: `a` is the way to the boards, `x`, `y` the place at them) are clips too, without keys, and a poke has no direction `a`.

## Decided

- Everyone tapes his stick his own way, after pictures of real jobs: `HockeyView.gear()` has the seven kinds.
- After a goal the scorer peels off with his arms up and the others skate to him. A high goal knocks the water bottle off the net.
- Shots are keyed from slow-motion video, and new ones should be too. `test/shots.js` puts the game's beside it from the same side:
  - wrist shot: puck dragged behind the hip, weight on the stick-side leg, other skate tucked up behind, stick wrapped round the far side. For shots on the move from the middle and the off side, and all breakaways
  - wrist shot from the strong side: puck far out on the forehand, a long push off the stick-side leg until it trails straight behind on its toe, stick out at the target
  - snapshot: from further out than 36 ft or straight after getting the puck, but not from the point with time for a slap shot: there a person's tap is the plain wrist shot, which a held finger turns into one. Puck back behind the skates, a lunge on the other leg with the back knee near the ice, the stick cut short in front of the chest
  - slap shot: in the backswing the top hand stays down at the hip, the lower arm goes straight back at the height of the shoulder and the blade over the head. At the puck the top hand is at the chin and the weight over the front skate, and the stick ends up pointing at the target, never round his back
  - pass: the hands lead, then down over it on bent knees, the lower arm straight at the man, the top hand in to the ribs, the blade low and held out a moment. The puck leaves at once, so all of this is follow-through
  - taking a pass: the blade reaches out to meet the puck and comes back with it, never waits beside the skates
  - one-timer: the same backswing, a long step at the target, the puck hit back between the skates while the back knee goes down
- Skating is after film too:
  - the stride: sitting low with the chest well forward, more so in the first steps; each push goes out and back until the leg is straight; the hips ride over the skate that glides; shoulders turn against the legs and the arms swing with them (push with the right leg, right arm forward), one hand off the stick in a sprint away from the puck, less of all this with the puck (`drive` in `pose()`)
  - turns: the whole man leans into them, up to 35 degrees, skates outside and hips inside, the shoulders nearly level (`bank` in `pose()`). In real play a third of the time somebody is turning hard, so this shows more than any shot
  - crossovers: the outer skate steps over well in front, the inner one pushes away underneath
  - a hard turn without a stride: sitting low on both edges, the inner skate ahead (`tg`)
  - hard stop: hips and skates across, the chest still the way he came, skates out in front and the weight hung back behind them, one hand off the stick, and snow from both blades up to the waist (`hb`)
- Players have real proportions, measured from video: the head about a seventh of the height and low between wide shoulders, bulky pants, a deep knee bend. No oversized heads, no stiff motions. They stand as in photographs: hips behind the heels, trunk bent about 45 degrees, shoulders over the toes, shins tipped forward about 25 degrees and the boot with them. Hips straight over the skates look like sitting on a chair and leaning back. Shafts are thin.
- Somebody with tired legs hangs over his stick, glides more between two strides and holds his head lower, and once the play has stopped he bends right down (`tired` and `sag` in `pose()`, `heavy()` in `engine.js`). Not at a faceoff, where he is bent as far as he can be. `test/film3d.js tired spent`
- A goalie never stands like a statue while an attack comes at him: he comes down out of a tall stance, shifts his weight and follows the puck with his head, which stays level when he shuffles. Only when a shot is drawn is he still. After a goal against him he is on his knees with his head down until play goes on, six seconds at most.
- Goalies crouch with the chest over the knees, knees in and skates wide, the pads flaring out. They are drawn no wider than about what `cover()` in `solo.js` stops.

## Tests, Node only

- `test/hips.js [folder] [first seed]`: do the hips drop or bob in real play. Run it after any change to legs or hips: `stride.js` skates dead straight and shows none of that
- `test/goalie.js <games> <first seed>`: how the 3D goalie moves while he waits: how often he stands like a statue with the puck carried at him (82% of half seconds before 26 Dec 2026, about 5% since), how high his head is by how far the puck is, how much it bobs, how fast his joints go while he waits (not in a save), and how low he is after a goal

## Tests with Playwright

Those without "3D" in their description are in the classic look, by `test/classic.js`.

- `limbs.js`: joints through real play: how often and in what situation one goes where none can, or too fast. `film.js <what> <seed>`: strips of real play following one man (pass, receive, shot, turn, stop, back). Look at these and not only at `moves.js`: flailing limbs in real play did not show in posed scenes
- `tape.js`: the seven tape jobs close up in 3D. `pants.js`: the legs through a stride, from four sides
- `film3d.js <what> <seed>`: the same strips in 3D, `stride`, `start` and `carry` too, as the person sees them and from close beside the man; also for a save, a goalie, one on his way to a loose puck, one who has let a goal in, hits (`save`, `goalie`, `out`, `beaten`, `low` for one at a pass out from down low, `hitter`, `down`, `tied` for somebody whose stick is tied up, `rim` for a man at the boards who stops a dumped puck and `knock` for one it gets by, both not in every game, so try a few seeds, `lane` for a defenceman backing off in front of a rush up the middle, and `two hold` for somebody who loses the puck to two men). The first thing to look at when judging how somebody moves. `GAME=<folder>` in front shows another copy of the game (a worktree of `main`, say) at the same moments, to lay before and after side by side
- `stride.js [speed]`: a start and a whole stride at full speed close up in 3D, from three sides, with the angles of the knees: the pushing one should get past 150 degrees, the other one stay near 90
- `falls.js [yaw] [pitch] [kinds]`: each way of falling moment by moment in 3D. `hits3d.js [how many] [seed] [all]`: strips of real hits as the person sees them
- `moves.js <names>`: every motion step by step from both cameras (stride, start, turn, stop, back, pass, backhand, carry, snap, quick, drive, slap, held, idle). `glide.js`: sideways slip of planted skates (about 0.8 ft/s) and how smoothly hips move
- `wrist.js`: the wrist shot step by step, from above and from the side
- `looks.js [close|goalie]`: the 3D skater standing, ready, carrying and at speed, and the goalie, from several sides, to lay beside photographs; `goalie`: only him, waiting and in every save, from six sides
- `shots.js [name[:yaw[:pitch]] ...]`: `cross` (crossovers), `tight` (a gliding turn), `stop`, `pass`, `back` (a backhand pass), `take` (taking one), `slap`, `one`, `quick`, `drive`, `snap` close up in 3D at fourteen moments, from any side, to lay beside film of real ones
