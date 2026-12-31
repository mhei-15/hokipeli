"""Cuts the new sounds for the page to listen on out of recordings in the public domain (Public Domain Mark, radio aporee / archive.org): README.md says which.
Usage: python3 cut.py <folder with the recordings, under the names of SRC> [set ...]   -> clips/<set><n>.mp3. Needs numpy and ffmpeg.
Times were picked by measurement and by looking at the spectrum (sharp rise, no voice, no music), never by ear."""
import glob, os, subprocess, sys
import numpy as np
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__)); OLD = os.path.join(HERE, '..', 'clips')
SRC = {'east': 'aporee_65229_75327', 'alytus': 'aporee_70980_82774', 'fukuoka': 'aporee_69827_81305', 'latvia': 'aporee_74711_87416',
       'warm': 'aporee_59425_68196', 'over': 'aporee_59425_68194', 'win': 'aporee_59425_68193', 'first': 'aporee_59425_68262', 'last': 'aporee_59425_68263'}
# hits: set -> (recording, highpass Hz, seconds, [times])
HITS = {
    'tapfuk': ('fukuoka', 350, 0.13, [40.98, 21.66, 213.82, 96.83, 253.57, 120.89, 252.82, 73.63]),
    'passfuk': ('fukuoka', 200, 0.3, [74.95, 136.59, 147.64, 87.21, 86.87]),
    'passaly': ('alytus', 200, 0.34, [146.37, 193.22, 51.68, 187.61, 144.37]),
    'shotwarm': ('warm', 120, 0.6, [27.81, 226.01, 370.71, 43.50, 354.87, 192.12]),
    'shotaly': ('alytus', 110, 0.4, [9.88, 211.55, 186.49, 33.54, 105.67]),
    'boardaly': ('alytus', 60, 0.8, [175.44, 125.20, 127.11]),
    'boardlow': ('alytus', 50, 0.55, [37.69, 138.30, 230.48, 101.71]),
    'hitaly': ('alytus', 50, 0.9, [97.03, 17.57]),
    'posteast': ('east', 700, 1.5, [28.50]),
}
# scrapes: set -> (recording, highpass Hz, [(from, to)])
SCRAPES = {
    'stridealy': ('alytus', 1200, [(9.22, 9.45), (68.02, 68.22), (123.54, 123.75), (209.12, 209.33), (65.54, 65.80), (110.58, 110.84)]),
    'stopaly': ('alytus', 1100, [(170.66, 171.14), (79.98, 80.30), (132.36, 132.68), (115.96, 116.30)]),
}
# crowds: set -> (recording, highpass Hz, loops?, [(from, to)]). A loop is as long as said, and what comes after it is laid over its beginning
CROWD = {
    'bednhl': ('first', 70, True, [(122.0, 144.0)]), 'bedover': ('win', 70, True, [(90.5, 111.5)]), 'bedsmall': ('latvia', 90, True, [(109.5, 132.0)]),
    'oohnhl': ('over', 90, False, [(203.9, 208.6), (318.6, 323.0)]), 'oohmore': ('first', 90, False, [(375.3, 378.6)]), 'oohlast': ('last', 90, False, [(17.3, 21.2)]),
    'oohsmall': ('latvia', 200, False, [(63.9, 68.0), (167.0, 169.2)]),
    'roarover': ('over', 80, False, [(695.0, 709.0)]), 'roarwin': ('win', 80, False, [(238.4, 252.0)]), 'roarsmall': ('latvia', 260, False, [(193.1, 195.9), (0.1, 4.7)]),
}
def full(y, most=4.5):
    """A single sharp peak leaves the rest of a hit too quiet to be brought to the level of the others: rounds it off until the peak is so many times the loudest 50 ms"""
    y = y / abs(y).max(); w = int(.05 * SR)
    while abs(y).max() > most * np.sqrt(np.convolve(y ** 2, np.ones(w) / w)[:len(y)].max()): y = np.tanh(y * 1.15); y /= abs(y).max()
    return y
def load(folder, k, ch=1):
    f = [p for p in glob.glob(os.path.join(folder, SRC[k] + '.*')) if not p.endswith('.json')][0]
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ar', str(SR), '-ac', str(ch), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(float).reshape(-1, ch)
def highpass(x, f):
    n = len(x); X = np.fft.rfft(x, axis=0); q = np.fft.rfftfreq(n, 1 / SR); g = (q / f) ** 4 / (1 + (q / f) ** 4); return np.fft.irfft(X * (g if x.ndim == 1 else g[:, None]), n, axis=0)
def clean(x, a, b, floor=0.08, much=2.0, quiet=None):
    """Turns down whatever was sounding just before (quiet: from, to), leaves the hit"""
    n, h = 1024, 256; w = np.sqrt(np.hanning(n + 1)[:-1]); s = x[a - n:b + n]; p, e = quiet or (a - int(.22 * SR), a - 300); pre = x[p:e]
    noise = np.mean([abs(np.fft.rfft(pre[i:i + n] * w)) ** 2 for i in range(0, len(pre) - n, h)], 0); noise = np.convolve(noise, np.ones(5) / 5, 'same'); o = np.zeros(len(s)); G = None
    for i in range(0, len(s) - n, h):
        F = np.fft.rfft(s[i:i + n] * w); g = np.maximum(floor, 1 - much * noise / (abs(F) ** 2 + 1e-12)); g = np.convolve(g, np.ones(7) / 7, 'same'); G = g if G is None else np.maximum(g, G * 0.45); o[i:i + n] += np.fft.irfft(F * np.minimum(1, G)) * w / 2 # lets go gently, or it twitters
    return o[n:n + b - a]
def write(name, y, rate='112k'):
    y = np.asarray(y); ch = 1 if y.ndim == 1 else y.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-map_metadata', '-1', '-b:a', rate, os.path.join(HERE, 'clips', name + '.mp3')], input=y.astype(np.float32).tobytes(), check=True)
def main(folder, only):
    os.makedirs(os.path.join(HERE, 'clips'), exist_ok=True); X = {}; want = lambda k: not only or k in only
    get = lambda k: X.setdefault(k, load(folder, k)[:, 0])
    for name, (f, hp, ln, at) in HITS.items():
        if not want(name): continue
        x = get(f)
        for i, t in enumerate(at):
            c = int(t * SR); z = highpass(x[c - 9000:c + 9000], 900); e = np.abs(np.diff(z[9000 - 1500:9000 + 1500])); j = int(np.argmax(e > .3 * e.max())); a = c - 1500 + j - int(.003 * SR); b = a + int(ln * SR)
            y = highpass(clean(x, a, b), hp); n = len(y); y *= np.minimum(1, np.arange(n) / (.0015 * SR)) * np.clip((n - np.arange(n)) / (.55 * n), 0, 1) ** 1.4; write(f'{name}{i}', full(y) * .95)
    for name, (f, hp, L) in SCRAPES.items():
        if not want(name): continue
        x = get(f)
        for i, (t, u) in enumerate(L):
            a, b = int(t * SR), int(u * SR); y = highpass(clean(x, a, b, .05, 2.2, (a - int(.45 * SR), a - 500)), hp); n = len(y); r = int(.3 * n); y *= np.minimum(1, np.arange(n) / r) ** 1.2 * np.clip((n - np.arange(n)) / (.45 * n), 0, 1); y = np.tanh(y / (np.percentile(abs(y), 99.5) + 1e-9)); write(f'{name}{i}', y * .8)
    for name, (f, hp, loop, L) in CROWD.items():
        if not want(name): continue
        x = load(folder, f, 2); m = int(1.5 * SR)
        for i, (t, u) in enumerate(L):
            a, b = int(t * SR), int(u * SR); p = min(a, 4000); y = highpass(x[a - p:b + (m if loop else 0) + 4000], hp)[p:-4000]
            if loop: # one knock or shout nearer than the rest is turned down, as it would come round again and again
                e = np.sqrt(np.convolve((y ** 2).mean(1), np.ones(2205) / 2205, 'same')); y = y * np.minimum(1, 1.35 * np.median(e) / (e + 1e-9))[:, None]
                q = np.linspace(0, 1, m)[:, None]; z = y[:-m].copy(); z[:m] = z[:m] * np.sqrt(q) + y[len(y) - m:] * np.sqrt(1 - q); y = z
                rms = np.sqrt(np.mean(y ** 2)); y = np.tanh(y * .1 / rms); y = np.concatenate([y[-4410:], y, y[:4410]]) # a tenth of a second more at both ends, for the page to cut: MP3 puts silence in front
            else:
                n = len(y); y = y * (np.minimum(1, np.arange(n) / (.04 * SR)) * np.clip((n - np.arange(n)) / (.45 * n), 0, 1) ** 1.2)[:, None]; e = np.sort(np.sqrt(np.convolve((y ** 2).mean(1), np.ones(4410) / 4410, 'same')))[-4410]; y = np.tanh(y * .22 / e)
            write(f'{name}{i}', y, '96k')
    if want('postlow'): # the owner's own post, a fourth lower. The page gives it more of the hall
        for i, k in enumerate((0, 3, 4)):
            b = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(OLD, f'post{k}.mp3'), '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout; x = np.frombuffer(b, np.float32).astype(float); x = x[int(np.argmax(abs(x) > .02)):]
            write(f'postlow{i}', np.interp(np.arange(0, len(x) - 1, .75), np.arange(len(x)), x) * .95 / abs(x).max())
if __name__ == '__main__': main(sys.argv[1], sys.argv[2:])
