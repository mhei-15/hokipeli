// For tests of the classic look: Playwright as it is, but every page opens in classic, as on a phone where 3D fails. `const { chromium } = require('./classic')`.
// pages(p, v) does it for one page or context of a test that wants both: v 0 for classic, 1 for 3D.
// GFX=1 in front runs a test of the classic look in 3D instead
const pages = (p, v = +process.env.GFX || 0) => p.addInitScript(v => { new MutationObserver((_, o) => { const h = document.documentElement; if (h) { o.disconnect(); h.dataset.gfx = v; } }).observe(document, { childList: true }); }, v);
const { chromium } = require('playwright');
exports.pages = pages; exports.chromium = { launch: async o => { const b = await chromium.launch(o), page = b.newPage.bind(b), context = b.newContext.bind(b); b.newPage = async o => { const p = await page(o); await pages(p); return p; }; b.newContext = async o => { const c = await context(o); await pages(c); return c; }; return b; } };
