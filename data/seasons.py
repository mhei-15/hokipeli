# Asks the NHL for the last three regular seasons of everybody in nhl.txt and writes them to seasons.txt, for nhl.py. Needs a line, and a folder for the answers: whatever is in it already is not asked for again.
# Careers that have begun since January 2027 go by what came out on the first of it: newer numbers need a file and a table of their own (docs/career.md).
#   python3 data/seasons.py <folder>
# With three at the end it does the same for the men who come in since round 122 (three.txt) and writes three-seasons.txt, without touching the others.
#   python3 data/seasons.py <folder> three
import json, os, re, sys, time, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
W = sys.argv[1]; THREE = sys.argv[2:] == ['three']; FROM = 'three.txt' if THREE else 'nhl.txt'; D = os.path.dirname(os.path.abspath(__file__)) + '/'; SITE = 'https://api-web.nhle.com/v1/'; YEARS = [20262027, 20252026, 20242025]; os.makedirs(W, exist_ok=True)
def get(what):
    f = W + '/' + what.replace('/', '_') + '.json'
    if not os.path.exists(f):
        for k in range(5):
            try: b = urllib.request.urlopen(urllib.request.Request(SITE + what, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read(); json.loads(b); break
            except Exception as e:
                if k == 4: raise
                time.sleep(2 + 3 * k)
        open(f, 'wb').write(b)
    return json.load(open(f))
plain = lambda s: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', s.replace('ø', 'o')).encode('ascii', 'ignore').decode().lower()); sec = lambda s: int(s.split(':')[0]) * 60 + int(s.split(':')[1])
T = {}
for l in open(D + FROM):
    if l[0] == '@': t = l[1:4]; T[t] = []
    elif l.strip() and l[0] != '#' and (l[0] == '+' or not THREE): T[t].append(l.split())
with ThreadPoolExecutor(4) as E:
    clubs = {(t, y): E.submit(get, f'club-stats/{t}/{y}/2') for y in YEARS for t in T}; clubs = {k: v.result() for k, v in clubs.items()}; who = []
    for t, A in T.items():
        c = clubs[t, YEARS[0]]; men = [(plain(p['firstName']['default']), plain(p['lastName']['default']), p.get('positionCode', 'G'), p['playerId']) for p in c['skaters'] + c['goalies']]
        for l in A: # by his name and whether he is a goalie, a defenceman or a forward; by both names where two have the last one
            B = [m for m in men if m[1] == plain(l[3]) and all((m[2] == k) == (l[4] == k) for k in 'GD')]; B = [m for m in B if m[0] == plain(l[2])] if len(B) > 1 else B; assert len(B) == 1, (t, l, B); who.append((t, l, B[0][3]))
    lands = list(E.map(lambda w: get(f'player/{w[2]}/landing'), who))
out = []; last = ''
for (t, l, i), P in zip(who, lands):
    if t != last: out.append('@' + t); last = t
    row = []
    for y in YEARS:
        A = [s for s in P['seasonTotals'] if s['season'] == y and s['gameTypeId'] == 2 and s['leagueAbbrev'] == 'NHL']; gp = sum(s['gamesPlayed'] for s in A) # one line for each club he has played for
        if l[4] == 'G': row += [gp, sum(s.get('shotsAgainst', 0) for s in A), sum(s.get('goalsAgainst', 0) for s in A)]
        else: row += [gp, sum(s['goals'] for s in A), sum(s['assists'] for s in A), round(sum(sec(s['avgToi']) * s['gamesPlayed'] for s in A) / gp) if gp else 0, sum(s.get('plusMinus', 0) for s in A)]
    out.append(f'{l[1]} {l[3]} {i} ' + ' '.join(map(str, row)))
avg = []
for y in YEARS: G = [g for t in T for g in clubs[t, y]['goalies']]; avg.append(f"{1 - sum(g['goalsAgainst'] for g in G) / sum(g['shotsAgainst'] for g in G):.4f}")
open(D + ('three-seasons.txt' if THREE else 'seasons.txt'), 'w').write(f'''# The regular seasons {', '.join(f'{str(y)[:4]}-{str(y)[6:]}' for y in YEARS)} of everybody in {'three.txt who comes in' if THREE else 'nhl.txt'}, from the NHL's own pages (api-web.nhle.com) on {time.strftime('%d %b %Y', time.gmtime()).lstrip('0')}. Written by data/seasons.py, do not edit by hand.
# number, last name, his number at the NHL, and for each of the three seasons, this one first: games, goals, assists, seconds on the ice a game, +/-; a goalie: games, shots at him, goals against
''' + ('' if THREE else f'''# The share of shots saved in the whole league, in each of the three:
= {' '.join(avg)}
''') + '\n'.join(out) + '\n'); print(len(who), 'men, saved in the league', avg)
