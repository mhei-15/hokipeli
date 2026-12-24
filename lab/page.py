#!/usr/bin/env python3
"""Makes play3d.html, the game in 3D, out of index.html, so that the two never drift apart. Run it after every change to index.html:
    python3 lab/page.py"""
import pathlib, re
here = pathlib.Path(__file__).resolve().parent.parent
s = (here / 'index.html').read_text()

def swap(a, b):
    global s
    assert s.count(a) == 1, a
    s = s.replace(a, b)

s = re.sub(r'<title>.*?</title>', '<title>Kaukalo 3D game</title>', s, count=1)
s = re.sub(r'<meta name="claude:search" content=".*?">', '<meta name="claude:search" content="A trial of the ice hockey game Kaukalo played in real 3D on a phone, seen from a camera high behind the person\'s team, in a dark arena with mirrored ice. The person only passes and shoots: tap a teammate to pass, tap the net or the Shoot button to shoot. Quick games, power play practice, 3D goal replays, and sliders for the angle of the camera.">', s, count=1)
s = re.sub(r'<(link rel="(manifest|icon|apple-touch-icon)"|meta name="apple-mobile-web-app[^"]*")[^>]*>\n', '', s)
swap('<script src="js/app.js"></script>\n', '')
swap('<script src="js/main.js"></script>', ''.join(f'<script src="lab/{f}.js"></script>\n' for f in ('model', 'gl', 'arena', 'scene', 'view3d')) + '<script src="js/main.js"></script>')
swap('aria-label="Hockey rink seen from above"', 'aria-label="Hockey rink seen from behind your team"')
s = re.sub(r'(<canvas id="rink")', r'<canvas id="ice3d" aria-hidden="true"></canvas>\n\1', s, count=1)
s = re.sub(r'(<button id="pause".*?</button>)', lambda m: m.group(1) + '''
<button id="look-b" aria-label="Camera angle" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M2 7h4l2-3h6l2 3h4v11H2z"/><circle cx="11" cy="12" r="3.4"/></svg></button>
<div id="look" hidden><label><span>Camera angle</span><output id="angle-v"></output><input id="angle" type="range" min="32" max="80" step="1"></label><label><span>Ice in view</span><output id="wide-v"></output><input id="wide" type="range" min="50" max="90" step="1"></label><p id="rate"></p><div><button id="look-0">Reset</button><button id="copy">Copy</button></div></div>
<textarea id="text" readonly hidden aria-label="The figures, to copy by hand"></textarea>''', s, count=1, flags=re.S)
s = s.replace('<section class="sheet" id="menu">', '<div id="wait"><p>Building the players</p><i><b id="part"></b></i></div>\n<section class="sheet" id="menu">', 1)
s = s.replace('</head>', '''<style>
#ice3d{position:fixed;inset:0;width:100%;height:100%;display:block}
.sheet{opacity:.999} /* fully opaque, Chromium leaves out the 3D picture behind it */
#look-b{position:fixed;top:54px;right:max(6px,env(safe-area-inset-right));width:44px;height:44px;border-radius:50%;background:#12161bcc;display:grid;place-items:center}
#look{position:fixed;top:104px;right:max(6px,env(safe-area-inset-right));width:min(280px,calc(100% - 12px));background:#12161bf2;border-radius:6px;padding:12px 14px}
#look label{display:grid;grid-template-columns:1fr auto;font-weight:700}#look input{grid-column:1/-1;width:100%;height:44px;margin:0;accent-color:var(--sky);touch-action:none}#look p{margin:0 0 10px;font-size:14px}#look div{display:flex;gap:8px}#look button{flex:1;min-height:44px;border-radius:5px;background:#ffffff24;font-weight:700}
#text{position:fixed;top:350px;left:12px;right:12px;height:210px;width:calc(100% - 24px);font:16px/1.4 "Sofia Sans",system-ui,sans-serif;background:#0b0e12;color:inherit;border:1px solid #556;border-radius:6px;padding:10px;user-select:text;-webkit-user-select:text}
#pause[hidden]~#look-b,#pause[hidden]~#look,#pause[hidden]~#text,.duel #look-b,.duel #look{display:none!important}
#season,#duel,.opt:has(#brk),.opt:has(#tac){display:none}#play{min-height:58px;background:#fff!important;color:var(--maroon);font:800 32px/1 var(--big)!important}
#wait{position:fixed;left:0;right:0;top:18%;text-align:center;font-size:18px;pointer-events:none}#wait p{margin:0 0 10px}#wait i{display:block;width:180px;height:8px;margin:0 auto;border-radius:4px;background:#ffffff30;overflow:hidden}#wait b{display:block;height:100%;width:0;background:var(--sky)}
</style>
</head>''', 1)
(here / 'play3d.html').write_text(s)
