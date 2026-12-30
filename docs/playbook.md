# The playbook

What real teams do on a power play and in a settled attack, and what the game has made of it. Both parts are built (`js/plays.js`): the power play since 29 Dec 2026, even strength since 30 Dec 2026. How the plays fit into the rest of the game is in `play.md`.

Everything here is told in words of our own. "(s)" behind a source: only a summary by a search engine was seen, not the page, so numbers from there are rough. Feet and seconds are the game's own: no source gives runs in either.

## What matters in all of them

- A shape and a few habits everybody shares, no long scripts. Units that have to think are slow. [Han, automatics](https://jhanhky.substack.com/p/good-vs-bad-pp-in-zone-automatics)
- The puck goes on within about two seconds (same page). Bruce Cassidy speaks of six to eight seconds until a shot goes to the net, and wants men to leave their places about three times in ten. [SinBin](https://sinbin.vegas/cassidy-details-game-plan-hed-like-to-see-on-vgk-power-play/) (s), [SinBin](https://sinbin.vegas/cassidy-wants-more-player-movement-on-power-play-also-considering-a-different-look-with-top-unit/) (s)
- Somebody goes somewhere to take a defender with him, and somebody else uses the hole. The hole is mostly the point of it, not the runner.
- Timing comes before shape: does the second man move before the first, with him, or after him? [Han, timing](https://jhanhky.substack.com/p/timing-shape-811)
- Whoever goes to the back door must not be there early, or he is covered, nor late, or the lane is gone. [Habits](https://habitshockey.substack.com/p/cutter-gauthier-weak-side-awareness) (s)
- What scores is the puck going from one side to the other. Shots after a pass across the middle go in several times as often as shots the goalie has seen all the way. [Valiquette, the Royal Road](https://cdn1.sportngin.com/attachments/document/0137/7547/The_Royal_Road_-_Scoring.pdf). On power plays such one-timers were 4% of the attempts and 15% of the goals. [Hockey Graphs](https://hockey-graphs.com/2016/04/25/how-can-we-quantify-power-play-performance-in-formation/) (s)
- So the big chance is rare. A playbook that brings it off each time would look wrong: most plays end in an ordinary shot, or with the puck back where it was.

## Power play: what the game has

These six run five on four, and five on three for a person's men. While one is on, a man at the point with free ice still goes in (`walk()` in `ai.js`). The shape is the umbrella: one at the point, one on each flank, one in the slot, one at the net. "Near" is the side of the puck. Each play is set off by a pass, and by nothing else unless somebody has had the puck for about two seconds.

| Play | Set off by | Who goes where | Endings | Way out |
|---|---|---|---|---|
| **fade** | the puck comes to a flank from the point, the net or the other side | the far flank slides down to the back post while everybody looks at the puck, the net man draws his man to the near post | across to the back post; the slot, if they go down with him | the point, who has moved over to the empty side |
| **low** | the puck comes to a flank from the point; its second half whenever somebody gets it low | the net man slips out beside the net and gets the puck. As it goes down there, the slot man comes to meet the pass out and the far flank goes to the far post | out to the slot, first time; across to the far post; he takes it to the net himself | back up to the flank |
| **go** | a flank gives the puck to the point or down low; the point has had it for a while | whoever has passed cuts behind them to the net. The slot man steps out to the side he has left. With the puck on the other flank the net man offers himself down there, and the runner is at the far post | the runner at the net; the slot man out on the side; from the far flank down low and across to the runner | the point |
| **swing** | the puck comes to a flank, and the man in the slot is covered | the slot man goes down beside the net with whoever has him, the far flank comes into the room he has left | the far post; the flank now in the slot; the slot man low | the point |
| **weak** | the puck comes to a flank from low, the slot or the other side; a flank has had it for a while | the slot man draws his man up and out, and the far flank slides in above the man at the far post: two against one | either of the two | the point |
| **middle** | the puck comes to the man in the slot | everybody comes at him: that leaves both sides of the net | far flank at the post; near flank; his own shot | the point |

Where they come from:

- fade: Han on a St. Louis goal, where the low defender had to go with the runner and the pass went into the room above him. [Han, Bolduc](https://jhanhky.substack.com/p/zach-bolducs-high-end-skill)
- low: the commonest inside play of the NHL, run by Vegas and Calgary on either side. [Han, the best power play](https://jhanhky.substack.com/p/the-nhls-best-powerplay-right-now), and with the pass across to the far flank in [Sound of Hockey on Seattle](https://soundofhockey.com/2022/04/27/kraken-coach-dave-hakstols-scheme-and-philosophies-the-power-play-part-9/). When to slide off the post: [5 easy steps](https://members.thecoachessite.com/article/5-easy-steps-to-kick-start-your-power-play)
- go: Mark Orlecki's "back door" and "low release" plays, where the passer drifts to the net while they look at the puck. [Options within the 1-3-1](https://members.thecoachessite.com/article/powerplay-options-within-the-1-3-1)
- swing: the two inside men change places, as Eberle and Wennberg did (Sound of Hockey, as above), with the far flank in the hole instead of the net man
- weak: two men on one side of the ice against the last defender, from the staggered far side of Carolina's power play. [Hockey Think Tank](https://thehockeythinktank.com/how-power-play-goals-are-scored-in-the-nhl/) (s)
- middle: the first look after each pass is the man in the slot (Cassidy). [SinBin](https://sinbin.vegas/dissecting-bruce-cassidys-power-play-system-and-philosophies-in-zone/) (s). With a man at each side of the net the last defender has two to mind. [Against the diamond](https://members.thecoachessite.com/video/pp-option-vs-diamond-formation-pk-3-high)

### Power play: not built

- **Push and pull.** Flank and point pass back and forth until the high defenders lean that way, then the point takes it on the move and lays it to the far flank, who comes down with speed. [The Hockey News on the 1-3-1](https://thehockeynews.com/news/latest-news/how-nhl-teams-make-the-best-use-of-the-1-3-1-power-play)
- **Two screens and a point shot**, the far flank to the back post for the rebound (Orlecki, as above).
- **Behind the net and out the other side**, with the shooter coming down the middle while the puck is back there. [Sporting Tribune](https://www.thesportingtribune.com/2026/12/21/anaheim-ducks-edmonton-oilers-power-play-devon-levi) (s)

### How they are defended

- A box keeps its forwards on the high men and its defencemen in the slot. It gives away the man in the slot and the pass between its two lines. A diamond gives away the slot and has one man for the net and the back post. A triangle with one man chasing gives away the outside. [Han, penalty kill shapes](https://jhanhky.substack.com/p/pk-structures-diamonds-arent-forever)
- What closes the back door: the far defender sinks as the puck goes down, and when a defenceman goes out to the corner a forward drops to his side of the net. [Sound of Hockey, the penalty kill](https://soundofhockey.com/2022/04/22/kraken-coach-dave-hakstols-scheme-and-philosophies-the-penalty-kill-part-8/)
- If back doors ever become too easy, that is the lever: let the far defender sink sooner. The runs of the attack should stay.

## Even strength: what the game has

Five on five and set up in there, for both teams alike. Another five parts: the point (the defenceman on the side of the puck), the back (the other one), the wall (whoever is at the boards on the side of the puck), the low man (beside the net or behind it) and the high man, the third forward. The puck is on the right in the table, "far" is the empty side. The spots come from a map of where a mate would be open: the boards on the side of the puck all the way down, the far post with the puck low, and the far circle.

| Play | Set off by | Who goes where | Endings | Way out |
|---|---|---|---|---|
| **cycle** | the puck comes to the wall | the low man goes in behind him, the high man to the far circle. Once it is low: whoever sent it down loops into the slot, the high man goes to the far post and the point comes down the boards | the slot; the pass across | up the wall |
| **cut** | the puck comes to the wall | the high man comes close, for the bump into the middle, the low man stays below | the slot | down low, the point |
| **up** | the puck comes to the point | the low man in front of the goalie, one at the boards for the pass straight back down, the high man in the far circle | the far circle; the net; the shot from the point | the boards, across to the back |
| **down** | the same, not with a lead to protect | the high man takes the net, and the low one stays in the corner | the net | the same |
| **door** | the puck comes to the wall or down low, not with a lead to protect | the back goes down to the far post, and the high man is back at the line for him in the same moment | the far post | the wall, the point |
| **round** | the puck comes down low | one up the wall, one at the far post, whichever side he comes out on | the far post | the wall |
| **wide** | the puck comes to the slot | one to the far post, one out to the near side, and they come at him | the far post; his own shot | the point |

cycle is 1 below, cut 2, up and down 3, door 4, and round what is left of 5: a pass to a man cannot go round behind the net, so he carries it there himself. Whoever has just passed goes back to where his part is at home, unless the play has something else for him.

### What it comes from

Three forwards in a triangle, two defencemen high, and whoever has the puck has at least two passes. [Five man unit](https://cdn1.sportngin.com/attachments/document/dfc7-2294372/Creating_Offense_5_man_unit_Oct_20.pdf) ("unit" below)

**The rule above all of them:** somebody always owns the high slot, above the puck, and never are three forwards below it. When a defenceman leaves the line, the high forward takes his place as he leaves, not afterwards; if one goes, the other stays. (unit; [the high man](https://avshockey.com/day-8-high-f3-protects-our-attack) (s)) That is what keeps a lost puck from being a rush against.

1. **The cycle.** The man on the wall skates up with his checker outside him and bumps the puck back into the corner, where a mate 10 to 15 ft behind picks it up on the move. He himself loops into the slot. Endings: the slot; the new man walks to the net when his checker was drawn high; up to the point. [Sound of Hockey, owning possession](https://soundofhockey.com/2026/03/31/tactics-101-owning-possession-through-the-cycle), [USA Hockey, cycling](https://cdn1.sportngin.com/attachments/document/e629-2943554/Cycling.pdf)
2. **Cut back.** He turns sharply back up the wall while his checker is still going down. Endings: to the middle; low to the mate, now two against one; the point. (unit)
3. **Low, high, low.** Up to the defenceman when they have fallen in round the net, and straight back down when they come out: each time somebody is late. The man at the net leaves to fetch it, another takes the net. [Low to high](https://members.thecoachessite.com/article/why-the-best-offenses-use-the-low-to-high-cycle)
4. **The far defenceman to the back door.** With the puck below the hash marks on the other side and the far winger looking at it, he goes down behind his back. Endings: the pass to the far post; the rebound; the high slot, if they sink with him. If the pass does not come he goes back at once. (unit; [Han, man or zone](https://jhanhky.substack.com/p/man-on-man-vs-zone-defense-5e1))
5. **Round the back to the empty side.** Nothing at the top of the circle: the puck goes round behind the net, the man at the net fetches it and comes out on the far side, and whoever sent it gets lost and attacks the high slot late. (unit; [3v2 cycle](https://members.thecoachessite.com/article/3v2-neoteric-cycle))
6. **Scissors on the wall.** Forward up on the inside, defenceman down on the outside, and the puck changes hands or does not. The forward is now the defenceman. (unit)
7. **Give and go with the defenceman through the middle.** He passes and goes, the forward covers for him, and if nothing comes of it he circles on and becomes the other defenceman. (unit; [constant movement](https://members.thecoachessite.com/article/constant-player-puck-movement-in-the-offensive-zone))
8. **From behind the net, with a runner from high.** One man on each dot, moving, and the high one down the middle. [From behind the net](https://members.thecoachessite.com/article/net-automatic-unlock-scoring-potential-from-behind-the-net)
9. **Low triangle, just after the puck was won.** The corner to behind the net and at once to a man driving to the front. All three are low: only right after winning it. [Sound of Hockey, offensive zone plays](https://soundofhockey.com/2022/03/30/kraken-coach-dave-hakstols-scheme-and-philosophies-offensive-zone-plays-part-7/)

6 to 9 are not built. Rules that hold for all of them: two always stay above the puck; whoever fills in starts together with the runner; the door and down not with a lead to protect.
