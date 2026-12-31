# A page to listen to the sounds on

The owner picks the sounds of the game by ear here, before anything in the game changes. A stretch of a real game (26 s, two computers) goes round with its picture, and each kind of sound can be switched while it runs. The game does not load a file from this folder, but `../pack.py` takes the clips that were picked out of `clips/` into `js/samples.js`.

**Picked on 31 Dec 2026, and in the game since:** crowd `nhl`, stick handling `dry`, skating `push`, passes `dry`, post `low`, boards `game` (hard pucks keep the old one), view `tv`; shots and body checks `today`. These ways are "Today" now and out of `sets.js`. The published page is still the one they were picked on, with the game's sounds of before: publish it again before anything new is to be picked, and take the old picks out of its database then, as their ids mean nothing any more.

- The page is the private artifact "Hoki Off! sounds", slug `f88b0934-2421-4957-bee0-b324b7618d4a`. What was picked is in its collection `picks` (`db_list`): a document for each kind (`crowd`, `stick`, `skate`, `pass`, `shot`, `post`, `boards`, `hit`), `pick` is the id of a way in `sets.js`, `today`, or `none` for "none of the new ones"; an empty one was taken back. `view` is `now` or `ice` (`tv` until it was picked), `note` is text.
- `node data/sounds/listen/build.js <folder>` puts it together, with the game's own files as they are now. Then `publish_files` to that slug with the live `base_version`. The first time after a change to the engine it looks for a new stretch, which takes half a minute, and writes its game into `seed.txt`.
- `sets.js` is the list of what can be chosen. To add clips, a film of the owner's for one: put `<name>0.mp3`, `<name>1.mp3` and so on into `clips/`, and a line into `sets.js`.
- `mix.js` is `js/audio.js` with the other ways of each kind added, the switches, and the view `ice`. When something is picked, how it is played is there to be taken over, with the `loud`, `gain` and `wet` of each way in `sets.js`. How the picked ones are played is in `js/audio.js` itself: `hands()`, `push()`, `stirs()`, `TV`.
- The loudest moment of every way is as loud to the ear as today's of its kind, give or take some 2 dB, by the stretch of play (`node test/listen.js levels`; `gain` in `sets.js`), as the louder of two always sounds better. `node test/listen.js wav=<folder>` writes everything as files.

- Tried in Chromium only (31 Dec 2026): Safari's engine could not be had in the session. What it uses of Web Audio Safari has had since 14.1, and its scripts are read by Safari's JavaScript (Bun).

## Where the clips come from

All in the public domain (Public Domain Mark), radio aporee on archive.org, fetched on 31 Dec 2026. `cut.py` has every time.

| Recording | What it is | What was cut from it |
|---|---|---|
| [aporee_59425_68262](https://archive.org/details/aporee_59425_68262) | An NHL arena, a school final, first period | `bednhl`, `oohmore` |
| [aporee_59425_68193](https://archive.org/details/aporee_59425_68193) | The same arena, the winner in overtime at 3:58 | `bedover`, `roarwin` |
| [aporee_59425_68194](https://archive.org/details/aporee_59425_68194) | The same, another overtime, goal at 11:35 | `oohnhl`, `roarover` |
| [aporee_59425_68263](https://archive.org/details/aporee_59425_68263) | The same, the last ten minutes of the final | `oohlast` |
| [aporee_59425_68196](https://archive.org/details/aporee_59425_68196) | The same, a warm-up: some 350 sharp hits | `shotwarm` |
| [aporee_70980_82774](https://archive.org/details/aporee_70980_82774) | A game in a small rink, Alytus | `passaly`, `shotaly`, `boardaly`, `boardlow`, `hitaly`, `stridealy`, `stopaly` |
| [aporee_69827_81305](https://archive.org/details/aporee_69827_81305) | A practice in Fukuoka, very quiet, some 380 hits. Its page says that football was being practised there as well, so a hit may be a ball | `tapfuk`, `passfuk` |
| [aporee_74711_87416](https://archive.org/details/aporee_74711_87416) | A small rink with people in it, Daugavpils | `bedsmall`, `oohsmall`, `roarsmall` |
| [aporee_65229_75327](https://archive.org/details/aporee_65229_75327) | The practice in East York the game already uses | `posteast` |

`postlow` is the owner's own post from `../clips`, a fourth lower.

Nobody has listened to them. They were chosen by measurement and by looking at the spectrum, where music and announcers show as stripes:

- What each hit really was is a guess from how it looks: a tap, a pass and a shot are told apart by how loud and how low they are. `posteast` (28.5 s into the practice) is something steel, with nothing below 1 kHz and a ring of over a second at 1260, 2126 and 3095 Hz. Nothing else in the nine new recordings rings like that, so there is no other post in them.
- `bedsmall` has voices in it, near enough to be made out as such. `bedover` has shouts. They come round every 21 to 23 s.
- Left out for music: 68193 before 1:30, 2:15 to 2:37; 68194 1:44 to 2:50, 7:45 to 8:10, 9:40 to 10:50; 68196 0:00 to 0:24, 1:32 to 3:33, 5:00 to 7:12; 87416 0:05 to 0:09, 0:20 to 0:48, 2:18 to 2:35, 3:16 to the end. Announcers: 68194 from 14:30, 68192 nearly throughout.
- A save by itself was not found in any of them.
