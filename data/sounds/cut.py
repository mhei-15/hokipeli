"""Cuts single hits and strides out of three recordings. Two are public domain (Public Domain Mark, radio aporee / archive.org):
  practice.wav  Ice hockey practice, East York, Canada   https://archive.org/details/aporee_65229_75327  (hockeypractice.wav)
  skates.wav    Skates close up, Petersburg, Alaska      https://archive.org/details/aporee_70983_82778  (STE079.wav)
The third is the owner's own video of someone shooting pucks on dryland tiles, not public: keep it out of the repository.
  dryland.wav   its sound, 48 kHz mono. The picture shows the releases; the three post hits ring at the same pitches (1324, 3808, 7078 Hz)
Usage: python3 cut.py <folder with the files>   -> clips/*.mp3 here. Needs numpy and ffmpeg.
Times were picked by measurement (sharp rise, little else going on), not by ear."""
import os, subprocess, sys
import numpy as np
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
# (name, file, highpass Hz, length s, peak, start times). New ones go last: the test page's saved picks count on the numbers
CUTS = [
    ('tap', 'practice', 250, 0.16, 0.7, [15.44, 41.19, 55.79, 104.62, 115.26, 128.28]),
    ('pass', 'practice', 180, 0.38, 0.9, [19.14, 49.53, 85.05, 116.65, 117.49, 122.08, 130.75]),
    ('shot', 'practice', 90, 0.5, 0.95, [23.21, 43.16, 65.12, 94.74]),
    ('boards', 'practice', 50, 0.9, 0.95, [31.85, 91.51, 112.12]),
    ('scrape', 'skates', 160, None, 0.85, [(3.02, 3.32), (7.80, 8.02), (18.52, 18.72), (33.82, 33.98), (46.05, 46.36)]),
    ('stride', 'skates', 160, None, 0.8, [(4.85, 5.24), (6.95, 7.35), (21.7, 22.0), (24.1, 24.4), (43.0, 43.25), (93.8, 94.1), (104.9, 105.25)]),
    ('glide', 'skates', 160, None, 0.6, [(29.0, 33.0)]),
    ('tap', 'dryland', 200, 0.17, 0.7, [1.74, 5.22, 11.74, 14.78, 21.57, 24.03, 27.67, 46.06]),
    ('shot', 'dryland', 90, 0.36, 0.95, [8.31, 10.73, 17.74, 20.40, 48.25]),
    ('shot', 'dryland', 90, 0.2, 0.95, [5.93, 15.17, 29.39]),   # short: the puck hits the post right after
    ('post', 'dryland', 150, 0.55, 0.95, [6.18, 15.39, 29.61]),
    ('post', 'dryland', 150, 0.165, 0.95, [15.39]), ('post', 'dryland', 150, 0.185, 0.95, [29.61]),   # the same two without the thud that follows
]
def load(p):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(float)
def highpass(x, f):
    X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X * (q / f) ** 4 / (1 + (q / f) ** 4), len(x))
def clean(x, a, b, around=False):
    """Turns down whatever was already sounding in the 0.2 s before the hit (voices, room), leaves the hit.
    around: measures the quiet moments within 1.5 s instead, for hits that follow closely on each other."""
    n, h = 1024, 256; w = np.sqrt(np.hanning(n + 1)[:-1]); s = x[a - n:b + n]; pre = x[a - int(.2 * SR):a - 256]
    noise = np.mean([abs(np.fft.rfft(pre[i:i + n] * w)) ** 2 for i in range(0, len(pre) - n, h)], 0)
    if around: near = x[max(0, a - int(1.5 * SR)):a + int(1.5 * SR)]; noise = 1.5 * np.percentile([abs(np.fft.rfft(near[i:i + n] * w)) ** 2 for i in range(0, len(near) - n, h)], 25, 0)
    o = np.zeros(len(s))
    for i in range(0, len(s) - n, h):
        F = np.fft.rfft(s[i:i + n] * w); g = np.maximum(0.12, 1 - 1.6 * noise / (abs(F) ** 2 + 1e-12)); g = np.convolve(g, np.ones(5) / 5, 'same'); o[i:i + n] += np.fft.irfft(F * g) * w / 2
    return o[n:n + b - a]
def main(src):
    out = os.path.join(HERE, 'clips'); os.makedirs(out, exist_ok=True); X = {k: load(os.path.join(src, k + '.wav')) for k in ('practice', 'skates', 'dryland')}; count = {}
    for name, f, hp, ln, peak, at in CUTS:
        x = X[f]
        for t in at:
            k = count.get(name, 0); count[name] = k + 1
            if ln:   # a hit: find its exact start near the time, keep 4 ms before it
                c = int(t * SR); e = np.abs(np.diff(x[c - 2200:c + 3500])); j = int(np.argmax(e > 0.35 * e.max())); a = c - 2200 + j - int(.004 * SR); y = highpass(clean(x, a, a + int(ln * SR), f == 'dryland'), hp)
                y *= np.minimum(1, np.arange(len(y)) / (.002 * SR)) * np.clip((len(y) - np.arange(len(y))) / (.6 * len(y)), 0, 1) ** 1.5
            else:
                a, b = (int(q * SR) for q in t); y = highpass(x[a - 4000:b + 4000], hp)[4000:-4000]
                if name == 'glide':  # crossfade the end into the start so that it loops
                    m = int(.3 * SR); q = np.linspace(0, 1, m); z = y[:-m].copy(); z[:m] = z[:m] * np.sqrt(q) + y[-m:] * np.sqrt(1 - q); y = z
                else:
                    r = int((.4 if name == 'stride' else .12) * len(y)); y *= np.minimum(1, np.arange(len(y)) / r) ** 1.3 * np.clip((len(y) - np.arange(len(y))) / (.35 * len(y)), 0, 1)
                y = np.tanh(y / (np.percentile(abs(y), 99.5) + 1e-9)) # evens out single loud cracks
            y = y / abs(y).max() * peak
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '128k', os.path.join(out, f'{name}{k}.mp3')], input=y.astype(np.float32).tobytes(), check=True)
if __name__ == '__main__': main(sys.argv[1])
