// The relay (relay/worker.js) on this computer, for tests: Bun, with stand-ins for what Cloudflare gives it. bun test/relay-local.js [port]
// Sleeping is played too: before every message the Game may be made anew, as Cloudflare does, so nothing it needs may be in its memory
const SLEEPY = process.env.SLEEPY !== '0', pairs = new WeakMap();
class End { constructor() { this.readyState = 1; this.tags = []; this.out = []; } serializeAttachment(v) { this.kept = JSON.stringify(v); } deserializeAttachment() { return this.kept === undefined ? null : JSON.parse(this.kept); } send(t) { if (this.readyState !== 1) throw new Error('closed'); this.real ? this.real.send(t) : this.out.push(['send', t]); } close(c, w) { if (!(c === 1000 || c >= 3000 && c < 5000)) throw new Error('close code ' + c); if (this.readyState !== 1) return; this.readyState = 2; this.real ? this.real.close(c, w) : this.out.push(['close', c, w]); } accept() { } }
globalThis.WebSocketPair = class { constructor() { this[0] = new End(); this[1] = new End(); pairs.set(this[0], this[1]); } };
globalThis.WebSocketRequestResponsePair = class { constructor(a, b) { this.a = a; this.b = b; } };
const Real = globalThis.Response; class Answer extends Real { constructor(b, o = {}) { const { webSocket, ...r } = o; super(b, webSocket ? { status: 200 } : r); this.webSocket = webSocket; } }

async function start(port = 0, env = {}) {
  globalThis.Response = Answer; const { default: worker, Game } = await import('../relay/worker.js'); const games = new Map(), origins = env.ORIGINS || 'https://mhei-15.github.io,http://localhost,null';
  const make = id => { const data = new Map(), socks = new Set(), ctx = { auto: null, alarm: null, socks, data, setWebSocketAutoResponse(p) { this.auto = p; }, acceptWebSocket(w, tags) { w.tags = tags; w.game = G; socks.add(w); }, getWebSockets(t) { return [...socks].filter(w => t === undefined || w.tags.includes(t)); }, getTags: w => w.tags,
      storage: { get: async k => structuredClone(data.get(k)), put: async (k, v) => { data.set(k, structuredClone(v)); }, delete: async k => data.delete(k), deleteAll: async () => data.clear(), setAlarm: async t => { ctx.alarm = t; }, deleteAlarm: async () => { ctx.alarm = null; } } };
    let it = new Game(ctx, {}), line = Promise.resolve(); const G = { ctx, sleep() { it = new Game(ctx, {}); }, call(f, ...a) { return line = line.then(() => { if (SLEEPY) G.sleep(); return it[f](...a); }); }, fetch: r => G.call('fetch', r) }; return G; };
  const E = { ORIGINS: origins, GAMES: { idFromName: n => n, get: n => { if (!games.has(n)) games.set(n, make(n)); return games.get(n); } } };
  const server = Bun.serve({ port, async fetch(req, srv) { const res = await worker.fetch(req, E); if (!res.webSocket) return res; if (srv.upgrade(req, { data: { end: pairs.get(res.webSocket) } })) return; return new Real('no', { status: 400 }); },
    websocket: {
      open(ws) { const e = ws.data.end; e.real = ws; for (const [f, ...a] of e.out.splice(0)) ws[f](...a); },
      message(ws, m) { const e = ws.data.end, G = e.game; if (!G) return; if (G.ctx.auto && m === G.ctx.auto.a) { ws.send(G.ctx.auto.b); return; } if (e.readyState === 1) G.call('webSocketMessage', e, m); },
      close(ws, code, why) { const e = ws.data.end; e.readyState = 3; if (e.game) { e.game.ctx.socks.delete(e); e.game.call('webSocketClose', e, code, why, true); } }
    } });
  return { url: 'ws://localhost:' + server.port, http: 'http://localhost:' + server.port, games, stop: () => server.stop(true) };
}
module.exports = { start };
if (require.main === module) start(+process.argv[2] || 8787).then(s => console.log('relay on ' + s.url));
