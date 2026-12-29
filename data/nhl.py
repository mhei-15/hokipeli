# Turns the numbers of the NHL's players (nhl.txt) into the ratings of the career (js/nhl.js), as build.py does for the Liiga: 1 is an average player there.
import json, os, zlib
D = os.path.dirname(os.path.abspath(__file__)) + '/'; h = lambda s, k: (zlib.crc32((s + k).encode()) % 1000) / 1000 - 0.5
# how he is good: speed, hands, passing, shot, defence, on top of how good he is
FEEL = {'Playmaker': [0.012, 0.03, 0.045, -0.02, -0.03], 'Shooter': [0.01, 0.01, -0.015, 0.05, -0.03], 'Mover': [0.012, 0.02, 0.04, 0.015, -0.005], 'Stopper': [-0.01, -0.02, -0.01, 0, 0.04], 'Grinder': [0, -0.03, -0.025, -0.012, 0.055]}
GRIND = 0.4 # a forward with fewer points a game than this has other merits
# a skater, by his games, goals and assists. best: one of the three best of his team, who is never a grinder
def rate(at, last, first, pos, gp, a, b, best, style=None):
    p = (a + b + 2.4) / (gp + 6) + (0.3 if pos == 'D' else 0); good = 1.175 + (p - 1) * 0.06
    style = style or (('Mover' if p > 0.8 else 'Stopper') if pos == 'D' else 'Grinder' if p < GRIND and not best else 'Shooter' if a / (a + b) > 0.42 else 'Playmaker')
    r = [good + f + h(last + first, str(i)) * 0.02 for i, f in enumerate(FEEL[style])]; w = [1, 0.7, 1, 0.6, 1.7] if pos == 'D' else [1, 1, 1, 1, 0.6]
    off = good - sum(x * y for x, y in zip(r, w)) / sum(w); return style, [x + off for x in r]
out = {}; share = {}
for l in open(D + 'nhl.txt'):
    l = l.strip()
    if not l or l[0] == '#': continue
    if l[0] == '@': t, games, points, _ = l[1:].split(' ', 3); T = out.setdefault(t, []); share[t] = int(points) / int(games); continue
    at, n, first, last, pos, hand, gp, a, b = l.split(); last = last.replace('_', '\u00a0'); gp, a, b = int(gp), int(a.lstrip('~')), int(b.lstrip('~')) # a space that does not part: the sweaters show what stands after the last ordinary one
    if pos == 'G': style, r = 'Goalie', [1, 1, 1, 1, 1.15 + ((a + 350 * 0.892) / (a + b + 350) - 0.892) * 1.5]
    else:
        style, r = rate(at, last, first, pos, gp, a, b, len(T) < 3)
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
# The All-Stars of a decade, who play for the title in the career (allstars.txt): eleven each, by the best season of each in those years. How strong the whole team is stands in climb.js, so this only says who is better at what
eras = []; everybody = {p[3].replace('\u00a0', ' ') + ' ' + p[2].split(' ')[-1] for T in out.values() for p in T}
for l in open(D + 'allstars.txt'):
    l = l.strip()
    if not l or l[0] == '#': continue
    if l[0] == '@': T = []; eras.append(T); continue
    at, n, first, last, pos, hand, season, gp, a, b, *more = l.split(); first, last = first.replace('_', '\u00a0'), last.replace('_', '\u00a0'); at, gp, a, b = int(at), int(gp), int(a), int(b)
    assert first + ' ' + last not in everybody, last; everybody.add(first + ' ' + last) # nobody who still plays, and nobody in two of the teams
    if pos == 'G': style, r = 'Goalie', [1, 1, 1, 1, 1.175 + (a / (a + b) - float(more[0])) * 1.5]
    else: style, r = rate(at, last, first, pos, gp, a, b, True, *more)
    assert pos == 'WCWWCWDDDDG'[at - 1] or pos == 'C' and at < 7, last # a centre may play on the wing, as they do in such teams
    T.append([at, int(n), last, first, pos, style, int(hand == 'L')] + [round(x, 3) for x in r])
for T in eras:
    assert [p[0] for p in T] == list(range(1, 12)) and len(set(p[1] for p in T)) == 11, [p[1] for p in T]
    for p in T:
        if [q[2] for q in T].count(p[2]) > 1: p.append(1)
    for p in T:
        if len(p) > 12: p.pop(); p[2] = p[3] + ' ' + p[2]
js = '// Fourteen players of each NHL team in the career: the three best first, then the rest of two lines, two pairs and the goalie, and three who fill in when one of the best has left.\n// Each: place (1 to 3 the first line, 4 to 6 the second, 7 to 10 the pairs, 11 the goalie, 12 to 14 for the first, second and third of the best), number, name, first name, position, style, shoots left, [speed, hands, passing, shot, defence].\n// Who they are is from this season\'s public line-ups and scoring numbers, December 2026 (data/nhl.txt says which and from where); the skill numbers are this game\'s own estimates from them.\n// NHLTable: the 32 teams in the order of the standings after the games of 23 December 2026, by the share of points won.\n// Built by data/nhl.py. Do not edit by hand.\n(typeof window !== \'undefined\' ? window : globalThis).NHLRosters = {\n' + ',\n'.join(json.dumps(c) + ': [\n' + ',\n'.join('  ' + json.dumps(p, ensure_ascii=False) for p in T) + ']' for c, T in out.items()) + '\n};\n(typeof window !== \'undefined\' ? window : globalThis).NHLTable = \'' + ' '.join(sorted(out, key=lambda c: -share[c])) + '\'.split(\' \');\n// NHLStars: the All-Stars of the 1990s, the 2000s and the 2010s, eleven each, as they were in their best season of those years (data/allstars.txt). Each: as above.\n(typeof window !== \'undefined\' ? window : globalThis).NHLStars = [\n' + ',\n'.join('[\n' + ',\n'.join('  ' + json.dumps(p, ensure_ascii=False) for p in T) + ']' for T in eras) + '\n];\n'
open(D + '../js/nhl.js', 'w').write(js); print(len(out), 'teams', sum(map(len, out.values())), 'players')
