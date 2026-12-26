# Turns the numbers of the NHL's players (nhl.txt) into the ratings of the career (js/nhl.js), as build.py does for the Liiga: 1 is an average player there.
import json, os, zlib
D = os.path.dirname(os.path.abspath(__file__)) + '/'; h = lambda s, k: (zlib.crc32((s + k).encode()) % 1000) / 1000 - 0.5
# how he is good: speed, hands, passing, shot, defence, on top of how good he is
FEEL = {'Playmaker': [0.012, 0.03, 0.045, -0.02, -0.03], 'Shooter': [0.01, 0.01, -0.015, 0.05, -0.03], 'Mover': [0.012, 0.02, 0.04, 0.015, -0.005], 'Stopper': [-0.01, -0.02, -0.01, 0, 0.04], 'Grinder': [0, -0.03, -0.025, -0.012, 0.055]}
GRIND = 0.4 # a forward with fewer points a game than this has other merits
out = {}; share = {}
for l in open(D + 'nhl.txt'):
    l = l.strip()
    if not l or l[0] == '#': continue
    if l[0] == '@': t, games, points, _ = l[1:].split(' ', 3); T = out.setdefault(t, []); share[t] = int(points) / int(games); continue
    at, n, first, last, pos, hand, gp, a, b = l.split(); last = last.replace('_', '\u00a0'); gp, a, b = int(gp), int(a.lstrip('~')), int(b.lstrip('~')) # a space that does not part: the sweaters show what stands after the last ordinary one
    if pos == 'G': style, r = 'Goalie', [1, 1, 1, 1, 1.15 + ((a + 350 * 0.892) / (a + b + 350) - 0.892) * 1.5]
    else:
        p = (a + b + 2.4) / (gp + 6) + (0.3 if pos == 'D' else 0); good = 1.175 + (p - 1) * 0.06
        style = ('Mover' if p > 0.8 else 'Stopper') if pos == 'D' else 'Grinder' if p < GRIND and len(T) > 2 else 'Shooter' if a / (a + b) > 0.42 else 'Playmaker'
        r = [good + f + h(last + first, str(i)) * 0.02 for i, f in enumerate(FEEL[style])]; w = [1, 0.7, 1, 0.6, 1.7] if pos == 'D' else [1, 1, 1, 1, 0.6]
        off = good - sum(x * y for x, y in zip(r, w)) / sum(w); r = [x + off for x in r]
    T.append([int(at), int(n), last, first, pos, style, int(hand == 'L')] + [round(x, 3) for x in r])
for t, T in out.items():
    assert sorted(p[0] for p in T) == list(range(1, 15)) and len(set(p[1] for p in T)) == 14, t # everybody has a place and a number of his own
    for p in T[3:]: assert p[0] > 11 or p[4] == 'WCWWCWDDDDG'[p[0] - 1], p # the three best may play out of their position
    for k, p in enumerate(T): # two of the same name in a team get the first one with it, as in the Liiga. One of the three best only beside another of them: saves know them by their names
        if [q[2] for q in (T[:3] if k < 3 else T)].count(p[2]) > 1: p.append(1)
    for p in T:
        if len(p) > 12: p.pop(); p[2] = p[3] + ' ' + p[2]
    kind = lambda n: next('F' if p[4] in 'CW' else p[4] for p in T if p[0] == n)
    for k in range(3): assert kind(T[k][0]) == kind(12 + k), (t, k) # a forward for a forward
js = '// Fourteen players of each NHL team in the career: the three best first, then the rest of two lines, two pairs and the goalie, and three who fill in when one of the best has left.\n// Each: place (1 to 3 the first line, 4 to 6 the second, 7 to 10 the pairs, 11 the goalie, 12 to 14 for the first, second and third of the best), number, name, first name, position, style, shoots left, [speed, hands, passing, shot, defence].\n// Who they are is from this season\'s public line-ups and scoring numbers, December 2026 (data/nhl.txt says which and from where); the skill numbers are this game\'s own estimates from them.\n// NHLTable: the 32 teams in the order of the standings after the games of 23 December 2026, by the share of points won.\n// Built by data/nhl.py. Do not edit by hand.\n(typeof window !== \'undefined\' ? window : globalThis).NHLRosters = {\n' + ',\n'.join(json.dumps(c) + ': [\n' + ',\n'.join('  ' + json.dumps(p, ensure_ascii=False) for p in T) + ']' for c, T in out.items()) + '\n};\n(typeof window !== \'undefined\' ? window : globalThis).NHLTable = \'' + ' '.join(sorted(out, key=lambda c: -share[c])) + '\'.split(\' \');\n'
open(D + '../js/nhl.js', 'w').write(js); print(len(out), 'teams', sum(map(len, out.values())), 'players')
