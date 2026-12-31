// What can be chosen on the page, by kind of sound. The first way of each is always the one of the game today, and is not named here.
// A new one: put its clips into clips/ (<name>0.mp3, <name>1.mp3 ...) and add a line. id is what a pick is kept under: never use one again for something else.
//   say    in a few words, what is different
//   clips  [name, how many], or 'today' for the recordings the game has. loud: how loud its loudest 50 ms are, as in recorded() in js/audio.js
//   how    how they are played (js in mix.js), if not as in the game
//   gain   louder or softer than that, so that to the ear it is as loud as today's (node test/listen.js levels)
//   src    which recording, for README.md and for whoever builds the winner into the game
window.HockeySets = {
  crowd: { name: 'Crowd', ways: [
    { id: 'nhl', say: 'An NHL arena, calm. It reacts to chances', gain: 0.8, bed: ['bednhl', 22], ooh: [['oohnhl', 2], ['oohmore', 1], ['oohlast', 1]], roar: [['roarover', 1]], src: 'aporee_59425_68262, _68194, _68263' },
    { id: 'tense', say: 'The same arena in overtime, restless', gain: 0.72, bed: ['bedover', 21], ooh: [['oohlast', 1], ['oohmore', 1], ['oohnhl', 2]], roar: [['roarwin', 1]], src: 'aporee_59425_68193, _68194, _68262, _68263' },
    { id: 'small', say: 'A small rink. You can make out voices', gain: 1.05, bed: ['bedsmall', 22.5], ooh: [['oohsmall', 2]], roar: [['roarsmall', 2]], src: 'aporee_74711_87416' }] },
  stick: { name: 'Stick handling', ways: [
    { id: 'hands', say: 'Today’s taps, uneven like real hands', clips: 'today', loud: 0.1, how: 'hands', src: 'js/samples.js' },
    { id: 'dry', say: 'New taps, drier, uneven like real hands', clips: ['tapfuk', 8], loud: 0.1, how: 'hands', src: 'aporee_69827_81305' },
    { id: 'few', say: 'New taps, only when he really moves the puck', clips: ['tapfuk', 8], loud: 0.12, how: 'few', src: 'aporee_69827_81305' }] },
  skate: { name: 'Skating', ways: [
    { id: 'push', say: 'Today’s strides. Hard pushes stand out, soft ones fade', clips: 'today', loud: 0.28, how: 'push', src: 'js/samples.js' },
    { id: 'rink', say: 'Skates recorded in a rink, during a game', clips: ['stridealy', 6], stop: ['stopaly', 4], loud: 0.25, gain: 0.68, how: 'push', src: 'aporee_70980_82774' },
    { id: 'hush', say: 'No single strides, only a rush that swells, and the stops', clips: 'today', loud: 0.28, gain: 1.15, how: 'hush', src: 'js/samples.js' }] },
  pass: { name: 'Passes', next: true, ways: [
    { id: 'dry', say: 'Short and dry, from a quiet practice', clips: ['passfuk', 5], loud: 0.15, gain: 1.4, src: 'aporee_69827_81305' },
    { id: 'game', say: 'From a game in a small rink', clips: ['passaly', 5], loud: 0.15, gain: 1.15, src: 'aporee_70980_82774' }] },
  shot: { name: 'Shots', next: true, ways: [
    { id: 'arena', say: 'A sharp crack, from the warm-up in an NHL arena', clips: ['shotwarm', 6], loud: 0.25, wet: 0.5, src: 'aporee_59425_68196' },
    { id: 'game', say: 'A shorter, fuller knock, from a game in a small rink', clips: ['shotaly', 5], loud: 0.25, src: 'aporee_70980_82774' }] },
  post: { name: 'Post', next: true, ways: [
    { id: 'steel', say: 'Something steel at a practice that rings for over a second', clips: ['posteast', 1], loud: 0.36, gain: 0.63, wet: 0.4, src: 'aporee_65229_75327' },
    { id: 'low', say: 'Today’s post, lower, with more of the hall', clips: ['postlow', 3], loud: 0.36, gain: 0.75, wet: 1.6, src: 'clips/post0, 3, 4' }] },
  boards: { name: 'Boards', next: true, ways: [
    { id: 'game', say: 'A hard bang, from a game in a small rink', clips: ['boardaly', 3], loud: 0.36, gain: 1.9, wet: 0.5, src: 'aporee_70980_82774' },
    { id: 'low', say: 'A dull thud, from the same game', clips: ['boardlow', 4], loud: 0.36, gain: 2.1, wet: 0.6, src: 'aporee_70980_82774' }] },
  hit: { name: 'Body checks', next: true, ways: [
    { id: 'game', say: 'The two heaviest knocks of a real game', clips: ['hitaly', 2], loud: 0.52, gain: 1.1, wet: 0.5, src: 'aporee_70980_82774' }] }
};
