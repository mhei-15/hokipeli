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

- **Passing comes first.** The eyes belong on the players, and the thumbs where one passes.
- **A good passing play is rewarded, and never an automatic goal.**
- **Mistakes are human.** The computer's players, the goalies and one's own teammates make mistakes a good passer can use: a stride too far, a moment too late. The better the team, the rarer. Never ridiculous ones, but for beer league, where that is half the fun (see "What each league feels like"), and never none at all.
- **Differences show.** A faster man gets past a slower one, a better goalie stops more, for both teams alike.
- **Losing is part of it**, on Normal too, as in old games: one is disappointed now and then, knows why, and wants the next game. Nobody wins them all, not even somebody good. But the game never cheats, and no opponent gets better because one wins.
- **Fun before realism**, where the two are in each other's way. But what happens has to make sense: a joke or a rule nobody could explain is worse than a dull one.
- **Players have a brain.** They find things out by playing: explain as little as can be.
- **Casual.** Held upright, with two thumbs. Depth is welcome where it shows in the play by itself, not where it has to be learned or managed.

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

## The ways to play

- **The career** is the heart of the game, with a part of its own below.
- **ReelSeason and Last night's NHL** are the daily quests of this game: something new and exciting each day that doesn't take much time. A hockey fan plays the games of his own team and corrects the score where it didn't go their way. The real standings and results keep him following the real team.
- **A game against a friend** is there for when two people want a quick match, with as little in the way as can be.
- **The quick game** is the easiest way in: for whoever doesn't want to commit to a career, or just wants to see how the game plays.
- **Practice** gets to one thing at once: breakaways, passing, one-timers, aiming with the swipe. It is also where a change to the play is tried, without playing whole games until the situation comes up.
- **The season of one's own** is left over from the first versions. It stays, but no work goes into it for its own sake.

## The career

The model is Death Rally from 1996, for how hard it is, how one gets on, the upgrades and the rewards. It is an old game and follows other rules than games do now: begin with nothing, earn money, buy something better, and feel at once that it is better.

### How hard it is

- **Opponents are as good as they are.** They do not follow the person's strength. The person chooses: beer league, Liiga and NHL are the easy, medium and hard races, and in each of them some are weak and some strong. A weak team of a higher league makes it tempting to try one's luck.
- **Daring pays.** A win above one's own level brings far more than one easy win after the other.
- **Bad decisions hurt.** Games that are too hard, risks that backfire, or the dear upgrade with nothing left for a bad day can put somebody in a hole that is hard to get out of. Hard, not impossible: there is always a game in beer league to begin again with.

### What makes it good

- **Every upgrade is felt**, in the game or in the money: faster skaters, harder and more exact shots, more saves, passing plays that come off better, cooler gear, a larger rink. One that nobody can feel is useless, and nobody will spend money on it. A number that goes up on a page is not enough.
- **Choices are real.** Whatever one can choose between has a reason of its own to take it, such as home or away.
- **The ladder is alive.** The other teams play their own games, mostly in their own league and now and then across: Carolina against Lukko, KalPa against Jyskän Parsijat. One sees how those went, and how far apart the leagues are.
- What happens is not to feel scripted.

### The best moments

- The first win over a team of a higher league: the first time a Liiga team is beaten, and the first time an NHL team is.
- **Breaking the game** here and there. An NHL star joins the beer league team, and for a short while every game is won, until he leaves. Or beer leaguers try their luck against a much stronger Liiga team, score a lucky goal and hold on to a 1-0 win. Rare and earned, it stays. What beats the computer every time does not.
- Everything bought, and it shows: a huge arena full of people and gear that is a bit over the top. The players make the crispest passes, skate much faster than they used to, and shoot hard and exactly.
- **The title game**, against the All-Stars of a decade. They are what The Adversary is in Death Rally: the final yardstick, an overpowered boss who takes a lot of upgrades, and probably several NHL stars, to beat. Whoever beats them has completed the game, and the credits roll.
- **The dream team**, for whoever wants to carry on after the credits and see how overpowered a team can get: Crosby, McDavid and MacKinnon in one line, with Makar and Bouchard behind them, in the best gear there is, skating and passing every team to oblivion.

### What each league feels like

From beer league to the Liiga it is about skill. From the Liiga to the NHL it is about time and space, not just higher numbers.

**Beer league** is where it begins. The players are slow, know little about tactics, and their shots are now good, now bad.

- Now and then somebody does something silly: falls down all of a sudden, whiffs on a shot, or fires a sure goal into the outside of the net. It is always the body that fails and never the head: nobody decides something stupid. Opponents do it freely, the person's own men rarely, and less with every upgrade, until it is gone.
- Scores can swing wildly, because one team is far better, or because the other could only get six men together for a late game. Most games end like real ones, 3-2 or 4-1.
- Ringers play here now and then, far beyond everybody else in skating, stickhandling, shooting and reading the game: a friend of a friend, who happens to have played in the NHL, fills in on Friday at 23:00 because nobody else could make it.

**The Liiga** is professional: a whole team of ringers, who get paid for hockey and give their lives to it.

- They are far above anybody in beer league in stickhandling, shooting, skating, shielding the puck, one on one, tactics and reading the game. Everybody knows what to do in every situation, and reacts quickly.
- More passing around, also for a good breakout, and dump and chase when passing doesn't work. More hitting than in beer league. Larger arenas, with people who pay to watch.
- A beer league team is dominated here, by speed, passing, exact shots and hits. Very rarely it squeezes out a lucky win with few goals.

**The NHL** is the pinnacle, a supercharged Liiga: the best players in the world, elite in everything.

- Straight up the ice and extremely fast: a lot of dump and chase, less passing back and forth, a lot of hitting. An opponent is on you in a split second, so one has to decide extremely quickly. The pressure comes from the opponents and not from a faster game, and a quick pass is always a way out of it.
- A beer league team is crushed. Once the game is decided, the NHL team eases off: it passes, plays keep-away, and scores only the sure ones, off a passing play that leaves the net empty for a one-timer.
- A Liiga team is a bit behind in everything. Sometimes it holds on to the lead from a lucky bounce and wins by a goal.

## How it sounds

Sound is one of the most important things in making the game feel real. All of it should be as realistic as hockey can be.

- The most satisfying sound there is: the clack of a snapshot off a modern composite stick, and the loud ping as the puck goes in off the crossbar.
- Then skating, passing, stickhandling, slap shots, the puck against the boards, and the crowd: the atmosphere it makes, or the lack of one.

## How it looks

In this order:

1. **A steady 60 frames a second** on an iPhone from 2023.
2. **Players who move believably.** This is where the work goes.
3. Rink, spectators and everything else around the game.

**The camera** looks down from above, tilted a little, so that open passing lanes and chances to shoot are seen as well as can be. The play goes before atmosphere and looks there. The look of a TV broadcast is for replays, where one admires a well played goal or a big save. On breakaways and in the shootout the camera comes down onto the ice.

What believable means:

- **Skating:** stride and posture are those of real professionals: forward strides, crossovers, hockey stops, skating backwards and crossovers backwards. The body obeys physics: a deep knee bend, leaning forward, and the power coming from legs that push back into the ice. A silly stride or posture takes a lot away from the game.
- **Stickhandling:** dribbling at speed, shielding the puck from defenders with the body, and keeping it on the forehand when possible, where the strongest play is.
- **Shooting and passing:** the stick meets the puck, which never flies off by itself. Wrist shots, snapshots, slap shots and one-timers. He leans on the stick, pushes with the lower hand and pulls with the upper one, the shaft bends, and the puck is whipped away.
- **One-timers** are among the most satisfying goals there are, so they have to be believed. For an exact one he sees the pass coming, stands strong, and sees where he is shooting.
- **Goalies** save what hits them. No puck goes through a goalie, and none is stopped by an invisible force: where nothing of him is in the way, it goes in.
- **Never:** shooting with his back to the net, or anybody, goalies too, twisted as nobody can be without breaking a bone.

## What feels most wrong today

As of 31 Dec 2026, from what the owner has reported while playing. Take a line out once no new report of it has come for some days after the fix.

- One-timers: the shooter twists as nobody can, and the puck leaves without touching his stick. (Rebuilt on 30 Dec 2026, to be watched for some days.)
- Goalies follow the puck perfectly, even with players screening them or when it moves fast.
- Every now and then the puck goes straight through a goalie.
