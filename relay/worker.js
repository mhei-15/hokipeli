// The relay between two phones that play each other: passes on what one says to the other, word for word, and knows nothing about hockey.
// wss://.../game/CODE?key=...   key: a secret each phone makes up, so that it gets its own seat back after losing the line. &make=1: a new game, not one to join
// What the relay itself says begins with "!": !seat 0|1 (which one you are), !there and !gone (the other one), !left (the other one quit for good).
// A phone can say !bye to quit. "ping" is answered with "pong" without waking anything up.
const CODE = /^\/game\/([A-Z2-9]{6})$/, KEY = /^[\w-]{16,64}$/;
const TALK = 20000, RATE = 100;            // the longest message, and the most in a second from one phone. Both phones together normally send about 40
const LOOK = 10 * 60e3, OLD = 6 * 3600e3;  // how often a game is looked at, and when it ends whatever happens
const NO = { none: 4404, taken: 4409, full: 4403, replaced: 4408, old: 4410, fast: 4429, long: 4413 }; // why a line was closed, for the phone (js/net.js)

export default {
  async fetch(req, env) {
    const m = CODE.exec(new URL(req.url).pathname); if (!m) return new Response('Kaukalo relay is running.\n', { status: new URL(req.url).pathname === '/' ? 200 : 404 });
    if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('Only for the game.\n', { status: 426 });
    if (!(env.ORIGINS || '').split(',').map(s => s.trim()).includes(req.headers.get('Origin'))) return new Response('Not from here.\n', { status: 403 });
    return env.GAMES.get(env.GAMES.idFromName(m[1])).fetch(req);
  }
};

// One game. It may be put to sleep between two messages, so whatever has to last is in its storage or on the sockets (tag and attachment: the seat)
export class Game {
  constructor(ctx) { this.ctx = ctx; this.seen = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }

  async fetch(req) {
    const q = new URL(req.url).searchParams, key = q.get('key') || '', make = q.get('make') === '1', S = this.ctx.storage, [mine, theirs] = Object.values(new WebSocketPair()), answer = () => new Response(null, { status: 101, webSocket: mine });
    if (!KEY.test(key)) return new Response('No key.\n', { status: 400 });
    // a page cannot see why a connection was refused, but it can see why one was closed: so let it in first
    const no = why => { theirs.accept(); theirs.close(NO[why], why); return answer(); };
    const seats = await S.get('seats') || []; let seat = seats.indexOf(key);
    if (seat < 0) {
      if (!seats.length && !make) return no('none'); if (seats.length && make) return no('taken'); if (seats.length > 1) return no('full');
      seat = seats.push(key) - 1; await S.put('seats', seats); if (!seat) { await S.put('born', Date.now()); await S.setAlarm(Date.now() + LOOK); }
    }
    await S.delete('empty'); for (const w of this.at(seat)) this.close(w, NO.replaced, 'replaced'); // the same phone again, before the old line was found dead
    this.ctx.acceptWebSocket(theirs, [String(seat)]); theirs.serializeAttachment(seat); theirs.send('!seat ' + seat); const other = this.at(1 - seat); if (other.length) { theirs.send('!there'); this.tell(1 - seat, '!there'); }
    return answer();
  }

  at(seat) { return this.ctx.getWebSockets(String(seat)).filter(w => w.readyState === 1); }
  seat(ws) { return ws.deserializeAttachment(); }
  close(ws, code, why) { try { ws.close(code, why); } catch (e) { } }
  tell(seat, text) { for (const w of this.at(seat)) try { w.send(text); } catch (e) { } }

  async webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > TALK) { this.close(ws, NO.long, 'too long'); return; }
    const now = Date.now(), r = this.seen.get(ws) || { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } this.seen.set(ws, r); if (++r.n > RATE) { this.close(ws, NO.fast, 'too fast'); return; }
    const seat = this.seat(ws); if (text === '!bye') { this.tell(1 - seat, '!left'); await this.end(1000, 'over'); return; }
    if (text[0] !== '!') this.tell(1 - seat, text); // only the relay may say those
  }
  async webSocketClose(ws) { this.seen.delete(ws); this.lost(ws); this.close(ws, 1000, ''); }
  async webSocketError(ws) { this.seen.delete(ws); this.lost(ws); }
  lost(ws) { const seat = this.seat(ws); if (!this.at(seat).some(w => w !== ws)) this.tell(1 - seat, '!gone'); }

  async alarm() {
    // empty twice running: forgotten. Once can be two locked phones
    const S = this.ctx.storage, empty = !this.ctx.getWebSockets().some(w => w.readyState === 1); if (empty && await S.get('empty')) { await S.deleteAll(); return; } await S.put('empty', empty);
    if (Date.now() - (await S.get('born') || 0) > OLD) { await this.end(NO.old, 'old'); return; } await S.setAlarm(Date.now() + LOOK);
  }
  async end(code, why) { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); for (const w of this.ctx.getWebSockets()) this.close(w, code, why); }
}
