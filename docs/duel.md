# One against one

Breakaways, penalty shots and the shootout: `solo.js`, `shootout.js`, `shotcam.js`, `duel` and `brk` in `main.js`.

## How the code works

- `M.solo` is there while somebody is alone with a goalie (`p` shooter, `g` goalie, `me` the person shoots). Then `drive()` skates the shooter instead of `HockeyAI`, `track()` moves the goalie, and the person's taps are `fire`, `cut` and `stop`. In a game that needs `solos: true`; without it the engine plays exactly as before, which is how most tests run it.
- The breakaway camera (`brk` in `main.js`): `cam.follow(s, dt, snap, u)` with `u` from 0 (exactly the top-down view, `high()`) to 1 (down on the ice, `low()`). In between, the man and the net move evenly on the screen and the camera is worked out from that. `melt()` lays the last picture over the change from one way of drawing to the other.
- Target practice borrows this camera: a scene with `stand` in it says itself where it stands (`glide()`, see `play.md`).
- A penalty shot is an attempt of the shootout inside a match: `clear()` says who has only the goalie left to beat, `chased()` lets a beaten man hook him down, `hauled()` makes a foul from behind on him a penalty shot, `award()` sets it up, `attempt()` steps it (the shootout's own `step()` calls the same), `done()` ends it and `settled()` puts the match back in order. `M.free` is there from the foul to the next faceoff: `a` who takes it, `team`, `by`, `kind`. `M.phase` is '' in play and `ready`, `go`, `after` during an attempt, in a match as in the shootout; whatever asks for `M.state === 'play'` and means play has to ask for `!M.phase` too. The clock and the box stand still, each `T.sk` has one man, no tap passes. The goalie is the shootout's for that long (`level()`), not the sharper one of breakaways.
- `HAUL` in `solo.js` is how often: 0.5 times a second with a man within 6 ft behind him, which on 26 Dec 2026 was one penalty shot in 4.8 games for both teams together (360 games, Normal and Hard; 43% went in).
- The shootout is `duel` in `main.js`; `M` is the `Shootout` while it lasts. After a tied game `duel.base` is that game, and its winner gets one more goal there.
- Practice with three shots each is the same `Shootout` with `rounds: 3, all: true`: `over` asks whether everybody has shot, not whether it is decided, and `win` stays -1 when it is level (`shotsOver()` in `main.js`).
- Saves one against one are geometry, not dice: `cover()` says what of the goalie is where the puck passes him, and its measures are those of the drawn goalie. Change one and the other has to follow. The dice are only in how exactly people aim and when they react (`LV`, by level).

## Decided

- The shootout's scoring on Normal and its yellow ring are settled: keep those numbers when changing `solo.js`. Approaches are wide, shootout goals get replays, and breakaways in real games use the same camera, gliding in and out.
- Breakaways use the Shot Cam both ways, about one in two games for both teams together since nobody gets in behind the defencemen (one a game for the person and two against before). Their goalie is a little sharper there than in the shootout (`level(n, true)`), or goals would go up by one a game. It can be switched off in the pause screen.
- Whoever is brought down from behind with only the goalie left to beat gets a penalty shot instead of a power play, taken by himself: from past centre, with every opponent behind him, breakaway camera or not. Rare, once in three to six games. The referee nearer to it points to centre ice, then it is an attempt as in the shootout, with the same goalie and the same taps and no Shoot button. After a goal play goes on at centre ice, otherwise in that zone. A save on one is always shown again and does not count towards the three. It needs breakaways switched on, and is left out between two people, where nobody plays the goalie: there, and in every other place, such a foul is an ordinary penalty.

## Tests

- `test/shootout.js <attempts> [level]`: the shootout's rules, and how often bots score from different places and with different reactions. On 23 Dec 2026 on Normal: a well-aimed shot from 14-20 ft about 50-60%, from 32 ft about 15%, from the wing 50% back the way he came and 35% on across. A goalie who does nothing lets in about 60%, one who reacts in 0.6 s about 40%
- `SOLO=1 test/balance.js 15 1 42 <first seed>`: with breakaways, a few of them side by side. On 23 Dec 2026 about 2.6 goals for and 1.4 against (60 games)
- `brk.js [upright|sideways]`: breakaways in a real game: strips of the camera's way down and back, taps, a goal and its replay, the switch, and a tied game going to a shootout
- `tied.js`: a season game decided by a shootout: the table, the save, nobody's goals counted, none in the playoffs
- `duel.js <seed>`: the shootout on an upright phone and on its side: taps, both cameras, pause, the end, and a normal game afterwards
