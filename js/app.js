// The game as an app on the home screen: the whole screen, and playing without a connection (sw.js). Does nothing inside claude.ai or from a file.
(function () {
'use strict';
// Only from the home screen: in the Claude app a page that asks for the whole screen is drawn under the top bar.
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) document.querySelector('meta[name=viewport]').content += ',viewport-fit=cover';
if (window.claude || location.protocol !== 'https:' || !navigator.serviceWorker) return;

const sw = navigator.serviceWorker, menu = document.getElementById('menu'); let fresh = false, asked = 0;
const swap = () => { if (fresh && !menu.hidden) location.reload(); };   // a new version never cuts into a game: it waits for the menu
const ask = async () => {
  if (Date.now() - asked < 60000) return; asked = Date.now(); const r = await sw.ready;
  r.active.postMessage({ fonts: performance.getEntriesByType('resource').map(x => x.name).filter(n => n.startsWith('https://fonts.')) });
};
sw.addEventListener('message', e => { if (e.data === 'new') { fresh = true; swap(); } });
new MutationObserver(swap).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
addEventListener('load', () => { sw.register('sw.js').then(() => document.fonts.ready).then(ask).catch(() => { }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) ask().catch(() => { }); });
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });   // asks the browser not to clear the season
})();
