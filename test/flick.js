// For tests on the page (Playwright): a real finger that swipes from the Shoot button at a corner of the net on it, or with 0 and -1 straight up, between the legs. Says what lit up on the net, as [aim, high], or null.
// It all goes out at once, or a slow computer would draw a few pictures in between and the shot be gone. No times of its own: with those the browser takes the next tap of a test for no click
module.exports = async (p, aim, high) => {
  const C = p.__flick = p.__flick || await p.context().newCDPSession(p), at = await p.evaluate(() => { const m = id => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, a = m('shoot'); return [...a, m('ghost')[0] - a[0]]; });
  let [x, y] = at; const L = [], send = type => L.push(C.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] })); send('touchStart');
  for (let i = 0; i < 4; i++) { x += (aim ? at[2] + aim * 80 : 0) / 4; y -= (!aim || high > 0 ? 107 : 30) / 4; send('touchMove'); } await Promise.all(L); const lit = await p.evaluate(() => __k.net.mark && [__k.net.mark.aim, __k.net.mark.high]); await C.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); return lit;
};
