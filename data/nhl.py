# Turns the numbers of the NHL's stars (nhl.txt) into the ratings of the career (js/nhl.js), as build.py does for the Liiga: 1 is an average player there.
import json, os, zlib
D = os.path.dirname(os.path.abspath(__file__)) + '/'; h = lambda s, k: (zlib.crc32((s + k).encode()) % 1000) / 1000 - 0.5
# how he is good: speed, hands, passing, shot, defence, on top of how good he is
FEEL = {'Playmaker': [0.012, 0.03, 0.045, -0.02, -0.03], 'Shooter': [0.01, 0.01, -0.015, 0.05, -0.03], 'Mover': [0.012, 0.02, 0.04, 0.015, -0.005], 'Stopper': [-0.01, -0.02, -0.01, 0, 0.04]}
out = {}; share = {}
for l in open(D + 'nhl.txt'):
    l = l.strip()
    if not l or l[0] == '#': continue
    if l[0] == '@': t, games, points, _ = l[1:].split(' ', 3); T = out.setdefault(t, []); share[t] = int(points) / int(games); continue
    n, first, last, pos, hand, gp, a, b = l.split(); gp, a, b = int(gp), int(a), int(b)
    if pos == 'G': style, r = 'Goalie', [1, 1, 1, 1, 1.15 + ((a + 350 * 0.892) / (a + b + 350) - 0.892) * 1.5]
    else:
        p = (a + b + 2.4) / (gp + 6) + (0.3 if pos == 'D' else 0); good = 1.175 + (p - 1) * 0.06
        style = ('Mover' if p > 0.8 else 'Stopper') if pos == 'D' else 'Shooter' if a / (a + b) > 0.42 else 'Playmaker'
        r = [good + f + h(last + first, str(i)) * 0.02 for i, f in enumerate(FEEL[style])]; w = [1, 0.7, 1, 0.6, 1.7] if pos == 'D' else [1, 1, 1, 1, 0.6]
        off = good - sum(x * y for x, y in zip(r, w)) / sum(w); r = [x + off for x in r]
    T.append([int(n), last, first, pos, style, int(hand == 'L')] + [round(x, 3) for x in r])
for T in out.values(): # two of the same name in a team get the first one with it, as in the Liiga
    n = [p[1] for p in T]
    for p in T: p[1] = p[2] + ' ' + p[1] if n.count(p[1]) > 1 else p[1]
js = '// The three best players of each NHL team in the career. Each: number, name, first name, position, style, shoots left, [speed, hands, passing, shot, defence].\n// Who they are is from this season\'s public scoring numbers, December 2026 (data/nhl.txt says which and from where); the skill numbers are this game\'s own estimates from them.\n// NHLTable: the 32 teams in the order of the standings after the games of 23 December 2026, by the share of points won.\n// Built by data/nhl.py. Do not edit by hand.\n(typeof window !== \'undefined\' ? window : globalThis).NHLStars = {\n' + ',\n'.join(json.dumps(c) + ': [\n' + ',\n'.join('  ' + json.dumps(p, ensure_ascii=False) for p in T) + ']' for c, T in out.items()) + '\n};\n(typeof window !== \'undefined\' ? window : globalThis).NHLTable = \'' + ' '.join(sorted(out, key=lambda c: -share[c])) + '\'.split(\' \');\n'
open(D + '../js/nhl.js', 'w').write(js); print(len(out), 'teams', sum(map(len, out.values())), 'players')
