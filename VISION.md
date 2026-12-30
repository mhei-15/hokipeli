# Vision

What the game is trying to become. `CLAUDE.md` and the files in `docs/` say how it is and what has been decided, `BACKLOG.md` what comes next. This page is for choosing between things: what to work on, and which way to go when a detail is open. It decides nothing that they have already settled, and gives nobody leave to release more than `WORKING-ALONE.md` allows.

## The game in a few sentences

Ice hockey for the phone that is easy to pick up: few controls, and a game is over in 5 to 10 minutes at most, so that one always fits in. The person decides when to pass and when to shoot. Everything else the players do by themselves, so the game stands or falls with how believably they do it.

The person doesn't control the players' movements, for two reasons:

1. To keep the controls simple for a touchscreen.
2. To remove the ability for the person to have the players make unrealistic movements or decisions.

The best feeling in it: taking the other team's defence apart with crisp passing, and scoring.

The worst: a player or a whole team doing something no hockey player would.

## What goes for every change

- **Passing comes first.** The eyes belong on the players, and the thumbs where one passes. Whatever draws either away from there is wrong, however good it feels at first: the swipe to shoot was fun, and after 10 to 15 games one was staring at the net instead of looking for the pass, and too slow with the thumb from one place to the other.
- **A good passing play is rewarded, and never an automatic goal.**
- **Mistakes are human.** The computer's players, the goalies and one's own teammates make mistakes a good passer can use: a stride too far, a moment too late. The better the team, the rarer. Never ridiculous ones, and never none at all.
- **Differences show.** A faster man gets past a slower one, a better goalie stops more, for both teams alike.
- **Fun before realism**, where the two are in each other's way. But what happens has to make sense: a joke or a rule nobody could explain is worse than a dull one.
- **Players have a brain.** They find things out by playing: explain as little as can be.
- **Casual.** Held upright, with two thumbs, on the sofa. Depth is welcome where it shows in the play by itself, not where it has to be learned or managed.

## What makes it hockey

### Everywhere

- Players play their positions: left wing, centre, right wing, left and right defence.
- The puck goes forward, towards the other end. Passes back or through the middle are risky, and across the front of the own net most of all.
- The score and the clock show in how a team plays: in front it gets more careful as the end comes nearer, behind it takes more risks.

### In the own zone

- The first thing is to get the puck out, above all when stuck there on tired legs: out, and then a line change.

### Through the middle

- With a lane, skate it in. Without one, dump it into the corner and chase it.

### In their zone

- The puck goes round the outside until a shooting lane opens.
- Forwards cycle it low to open up a big chance in the slot.

### Power play

- Set up in the zone, then move the puck until a good chance is there: a pass through the seam to a one-timer, a pass to the back door, or a shot from the slot.

### A man short

- Hold a formation that keeps shots away from the dangerous places and blocks one-timers.
- The aim is to use up the penalty. Win the puck, clear it, change.

### Never

- All five backing off, with nobody after the puck, a goal behind with ten seconds left
- Passing back on a breakaway, or throwing the puck into the corner

## The fun on top

The tactics are real, the big moments may be larger than life. The model is the 1989 game Face Off!, with its small games inside the game. There already: the breakaway camera, the faceoff window with its flick, playing the goalie in the shootout, hard hits.

More in this spirit is welcome, for example over-the-top hits and dekes. Good ideas for new ones are wanted: they go to "Needs a decision" in the backlog, as a new mode or control is always asked first. They must not make the game harder to pick up, or much longer.

### A game that was just right

The first game against an NHL team in the career, played by the owner on 26 Dec 2026 and called honestly great: 3-2 in overtime, 8 shots to 12, a minute and a half in the end of the weaker team and a minute in the other. A lead late in the third to protect, a penalty shot saved, a penalty, and the other team level on the power play with seconds left. In overtime big chances against, then the puck carried down the ice, one pass after the other, and a one-timer into the top corner.

What made it: few goals, every one of them earned, the stronger team pressing and still beatable, the lead never safe, and the best play of the game rewarded. Changes to gameplay should make more games like this one. Whoever makes defending, passing or the computer stronger looks at the career's NHL games too (`test/climb-bot.js`), not only at Normal and Hard: they are about right as they are.

## The career

The model is Death Rally from 1996: begin with nothing, earn money, buy something better, and feel at once that it is better.

- **Every upgrade is seen or felt in the game**, if only a little: faster skaters, harder and more exact shots, more saves, passing plays that come off better, cooler gear, a larger rink. One that nobody can see or feel is useless, and nobody will spend money on it. A number that goes up on a page is not enough.
- **Choices are real.** Whatever one can choose between has a reason of its own to take it, such as home or away.
- **Breaking the game** now and then, by finding something that pays better than it should, is some of the best fun there is. Rare and earned, it stays. What beats the computer every time does not.
- What happens is not to feel scripted.

## How it looks

In this order:

1. **A steady 60 frames a second** on an iPhone from 2023.
2. **Players who move believably.** This is where the work goes.
3. Rink, spectators and everything else around the game.

What believable means:

- **Skating:** forward strides, crossovers, hockey stops, skating backwards and crossovers backwards. The body obeys physics: a deep knee bend, leaning forward, and the power coming from legs that push back into the ice.
- **Stickhandling:** dribbling at speed, shielding the puck from defenders with the body, and keeping it on the forehand when possible, where the strongest play is.
- **Shooting:** wrist shots, snapshots, slap shots and one-timers. He leans on the stick, pushes with the lower hand and pulls with the upper one, the shaft bends, and the puck is whipped away.
- **Never:** shooting with his back to the net, or arms and legs bent as none can bend.

## What feels most wrong today

As of 30 Dec 2026, from what the owner has reported while playing. Take a line out once no new report of it has come for some days after the fix.

- One-timers: the shooter twists as nobody can, and the puck leaves without touching his stick.
- Goalies: too perfect at most shots, and then a puck goes straight through one.
- Defending: when the other team passes around, there is nothing to do but watch. What the person could do there is open, and being talked over.
