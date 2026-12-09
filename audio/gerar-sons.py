"""MarzRPG: gera música e som ambiente ORIGINAIS por cena (100% sintetizados, sem amostras).
Uso: python3 gen.py OUT_DIR
Cada arquivo é um loop sem emenda de LOOP segundos, estéreo, MP3.
"""
import sys, os, subprocess
import numpy as np
from scipy import signal

SR = 32000
LOOP = 64.0
XF = 4.0  # segundos de sobreposição para emendar o loop
N = int(SR * (LOOP + XF))
rng = np.random.default_rng(7)
t = np.arange(N) / SR

# ───────── utilidades ─────────
def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, 'high', fs=SR, output='sos'), x)
def white(n=N):
    return rng.standard_normal(n)
def brown(n=N):
    b = np.cumsum(rng.standard_normal(n)); b = hp(b, 20); return b / (np.abs(b).max() + 1e-9)
def lfo(rate, phase=0.0, lo=0.0, hi=1.0):
    return lo + (hi - lo) * (0.5 + 0.5 * np.sin(2 * np.pi * rate * t + phase))
def smooth_rand(rate, n=N):
    """ruído lento entre 0 e 1 (rajadas de vento etc.)"""
    k = max(2, int(n / SR * rate) + 3)
    pts = rng.random(k)
    x = np.interp(np.linspace(0, k - 1, n), np.arange(k), pts)
    return lp(x, rate * 2 + 0.05, 1)
def reverb(x, secs=2.0, mix=0.3, tone=4000):
    n = int(SR * secs)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.9 / secs)
    ir = lp(ir, tone); ir /= np.sqrt((ir ** 2).sum())
    wet = signal.fftconvolve(x, ir)[: len(x)]
    return x * (1 - mix) + wet * mix * 1.2
def stereo(l, r=None):
    return np.stack([l, l if r is None else r])
def place(buf, ev, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N: return
    e = ev[: N - i] * gain
    buf[0, i:i + len(e)] += e * np.sqrt(0.5 * (1 - pan))
    buf[1, i:i + len(e)] += e * np.sqrt(0.5 * (1 + pan))
def poisson(rate, start=0.0, end=None):
    end = LOOP + XF if end is None else end
    out, x = [], start
    while True:
        x += rng.exponential(1 / rate)
        if x >= end - 1.5: return out
        out.append(x)
def env(n, a, d):
    e = np.ones(n); ai = max(1, int(a * SR)); e[:ai] = np.linspace(0, 1, ai)
    return e * np.exp(-np.arange(n) / SR / max(d, 1e-4))

# ───────── sons de ambiente ─────────
def wind(strength=1.0, gust=0.08, lo=150, hi=900):
    out = np.zeros((2, N))
    for ch in range(2):
        b = brown()
        g = smooth_rand(gust) ** 1.5
        x = bp(b, lo, hi) * (0.25 + g)
        x += bp(white(), 600, 2200) * 0.04 * g ** 2  # assobio
        out[ch] = x
    return out * strength
def crickets(rate=1.0, f=4600):
    out = np.zeros((2, N))
    for _ in range(3):
        f0 = f * rng.uniform(.9, 1.1); pan = rng.uniform(-.8, .8)
        for at in poisson(1.3 * rate):
            n = int(SR * .18); tt = np.arange(n) / SR
            ch = np.sin(2 * np.pi * f0 * tt) * (np.sin(2 * np.pi * 38 * tt) > 0) * np.hanning(n)
            place(out, ch, at, .12, pan)
    return out
def fire(amount=1.0):
    base = stereo(lp(brown(), 400) * .35, lp(brown(), 400) * .35)
    out = base.copy()
    for at in poisson(9 * amount):
        n = int(SR * rng.uniform(.004, .03))
        c = hp(white(n), rng.uniform(1500, 5000)) * env(n, .0005, .005)
        place(out, c, at, rng.uniform(.2, 1.0) ** 2 * .9, rng.uniform(-.5, .5))
    return out * amount
def drips(rate=.5, wet=.6):
    out = np.zeros((2, N))
    for at in poisson(rate):
        n = int(SR * .12); tt = np.arange(n) / SR
        f0 = rng.uniform(700, 1500)
        f = f0 * (1 + 2.5 * tt / .12)
        d = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .001, .025)
        place(out, d, at, rng.uniform(.25, .6), rng.uniform(-.7, .7))
    return np.stack([reverb(out[0], 3.0, wet, 3000), reverb(out[1], 3.1, wet, 3000)])
def birds(rate=.4):
    out = np.zeros((2, N))
    for at in poisson(rate):
        pan = rng.uniform(-.8, .8); f0 = rng.uniform(2200, 4200)
        for k in range(rng.integers(2, 6)):
            n = int(SR * rng.uniform(.05, .12)); tt = np.arange(n) / SR
            sweep = f0 * (1 + rng.uniform(-.35, .35) * tt / tt[-1])
            c = np.sin(2 * np.pi * np.cumsum(sweep) / SR) * np.hanning(n)
            place(out, c, at + k * rng.uniform(.09, .16), .08, pan)
    return out
def frogs(rate=.6):
    out = np.zeros((2, N))
    for at in poisson(rate):
        pan = rng.uniform(-.9, .9); f0 = rng.uniform(180, 320)
        for k in range(rng.integers(1, 4)):
            n = int(SR * .22); tt = np.arange(n) / SR
            c = signal.sawtooth(2 * np.pi * f0 * tt) * (0.5 + 0.5 * np.sin(2 * np.pi * 22 * tt)) * np.hanning(n)
            place(out, bp(c, 200, 1400), at + k * .3, .07, pan)
    return out
def water(amount=1.0):
    out = np.zeros((2, N))
    for ch in range(2):
        sw = smooth_rand(.25) ** 2
        out[ch] = (lp(brown(), 600) * .5 + bp(white(), 700, 3000) * .03 * sw) * (0.3 + sw)
    return out * amount
def clock(period=1.0, gain=.12):
    out = np.zeros((2, N)); k = 0
    for at in np.arange(.3, LOOP + XF - 1, period):
        n = int(SR * .03)
        c = bp(white(n), 1800 if k % 2 else 2400, 5000) * env(n, .0003, .004)
        place(out, c, at, gain, .35); k += 1
    return np.stack([reverb(out[0], 1.2, .4), reverb(out[1], 1.2, .4)])
def murmur(amount=1.0):
    out = np.zeros((2, N))
    for ch in range(2):
        x = np.zeros(N)
        for v in range(6):
            syl = smooth_rand(4.5 + v * .4) ** 3
            x += bp(white(), rng.uniform(250, 400), rng.uniform(900, 1500)) * syl
        out[ch] = x * .12
    return np.stack([reverb(out[0], 1.6, .5), reverb(out[1], 1.7, .5)]) * amount
def clinks(rate=.35):
    out = np.zeros((2, N))
    for at in poisson(rate):
        n = int(SR * .4); tt = np.arange(n) / SR; f0 = rng.uniform(2500, 4200)
        c = sum(np.sin(2 * np.pi * f0 * m * tt) / m for m in (1, 2.76, 5.4)) * env(n, .0005, .06)
        place(out, c, at, .05, rng.uniform(-.7, .7))
    return out
def pages(rate=.06):
    out = np.zeros((2, N))
    for at in poisson(rate):
        n = int(SR * .5)
        c = bp(white(n), 2000, 7000) * np.hanning(n) * smooth_rand(30, n)
        place(out, c, at, .12, rng.uniform(-.5, .5))
    return out
def drone(f=55, amount=1.0, beat=.07):
    x = sum(np.sin(2 * np.pi * f * m * t + rng.uniform(0, 6)) * a for m, a in ((1, 1), (1.5, .4), (2, .3), (3, .1)))
    y = sum(np.sin(2 * np.pi * (f + beat) * m * t + rng.uniform(0, 6)) * a for m, a in ((1, 1), (1.5, .4), (2, .3), (3, .1)))
    sw = lfo(1 / 16, 0, .5, 1)
    return stereo(x * sw, y * sw) * .12 * amount
def owl():
    out = np.zeros((2, N))
    for at in poisson(.05):
        for k, (d, f0) in enumerate(((.35, 420), (.6, 400))):
            n = int(SR * d); tt = np.arange(n) / SR
            c = np.sin(2 * np.pi * f0 * tt + 3 * np.sin(2 * np.pi * 6 * tt)) * np.hanning(n)
            place(out, c, at + k * .5, .05, -.6)
    return np.stack([reverb(out[0], 2.5, .5), reverb(out[1], 2.5, .5)])
def leaves(amount=1.0):
    out = np.zeros((2, N))
    for ch in range(2):
        g = smooth_rand(.15) ** 2
        out[ch] = hp(white(), 3000) * .03 * g * (rng.random(N) < .5)
    return lp(out, 9000) * amount

AMB = {
    1: lambda: wind(.8) + crickets(.6) + owl(),
    2: lambda: fire(.8) + murmur(1) + clinks(),
    3: lambda: stereo(lp(brown(), 200) * .12) + clock(1.0, .08) + fire(.35) + pages(),
    4: lambda: birds(.5) + drips(.35, .4) + stereo(bp(white(), 5000, 9000) * .004) + leaves(.6),
    5: lambda: drips(.6, .7) + wind(.45, .05, 60, 300) + drone(41, .4, .05),
    6: lambda: wind(.9, .06) + crickets(1.0, 5200) + leaves(.5),
    7: lambda: wind(1.3, .12, 200, 1300) + clock(1.0, .06),
    8: lambda: water(1.0) + frogs(.7) + wind(.4, .05) + crickets(.4, 3900),
    9: lambda: wind(1.0, .1, 90, 600) + leaves(1.0) + drone(36.7, .8, .09),
    10: lambda: fire(.7) + drone(43.65, 1.0, .12) + wind(.5, .05, 80, 400),
}

# ───────── música ─────────
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def hz(midi): return 440 * 2 ** ((midi - 69) / 12)
def pluck(f, dur=3.0, bright=1.0):
    n = int(SR * dur); tt = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * m * tt) * (bright / m ** 1.6) * np.exp(-tt * (1.2 + m * .9)) for m in range(1, 8))
    a = int(SR * .004); x[:a] *= np.linspace(0, 1, a)
    return x
def bell(f, dur=5.0):
    n = int(SR * dur); tt = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * r * tt) * a * np.exp(-tt * d) for r, a, d in ((1, 1, .8), (2.76, .5, 1.6), (5.4, .25, 3), (8.9, .1, 5))) * .5
def pad(freqs, dur, warm=1200):
    n = int(SR * dur); tt = np.arange(n) / SR
    x = np.zeros(n)
    for f in freqs:
        for det in (-.12, 0, .12):
            x += signal.sawtooth(2 * np.pi * f * (1 + det / 100) * tt + rng.uniform(0, 6)) * .3
    x = lp(x, warm)
    e = np.minimum(1, np.minimum(tt / 1.5, (dur - tt) / 1.5)).clip(0)
    return x * e / len(freqs)
def tom(f=70):
    n = int(SR * .8); tt = np.arange(n) / SR
    fr = f * (1 + 1.5 * np.exp(-tt * 18))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-tt * 6)

# modos: (tônica midi, intervalos da escala, acordes em graus, bpm, estilo)
SCALE = {'dorian': [0, 2, 3, 5, 7, 9, 10], 'aeolian': [0, 2, 3, 5, 7, 8, 10], 'lydian': [0, 2, 4, 6, 7, 9, 11],
         'phrygian': [0, 1, 3, 5, 7, 8, 10], 'mixo': [0, 2, 4, 5, 7, 9, 10]}
def deg(root, mode, d):
    s = SCALE[mode]; return root + s[d % 7] + 12 * (d // 7)
MUS = {
    # cena: (raiz, modo, progressão em graus, estilo)
    1: (50, 'dorian', [0, 6, 3, 4], 'harpa'),        # D dórico, mistério suave
    2: (53, 'lydian', [0, 1, 4, 0], 'alaude'),       # F lídio, acolhedor
    3: (50, 'aeolian', [0, 5, 2, 6], 'harpa'),       # D eólio, estudo
    4: (55, 'mixo', [0, 6, 3, 0], 'alaude'),         # G mixolídio, verde e vivo
    5: (45, 'phrygian', [0, 1, 0, 6], 'sombrio'),    # A frígio, catacumbas
    6: (48, 'aeolian', [0, 5, 6, 4], 'tenso'),       # C eólio, confronto
    7: (52, 'dorian', [0, 3, 6, 4], 'sinos'),        # E dórico, céu e estrelas
    8: (47, 'aeolian', [0, 5, 3, 4], 'sombrio'),     # B eólio, lago negro
    9: (45, 'phrygian', [0, 1, 6, 0], 'tenso'),      # A frígio, chefe
    10: (43, 'aeolian', [0, 5, 1, 4], 'ritual'),     # G eólio, ritual
}
def music(scene):
    root, mode, prog, style = MUS[scene]
    out = np.zeros((2, N))
    bar = LOOP / 16  # 16 compassos de 4 s => 60 bpm
    beat = bar / 4
    for b in range(17):  # +1 para cobrir a emenda
        d = prog[b % 4]; at = b * bar
        chord = [deg(root - 12, mode, d), deg(root - 12, mode, d + 2), deg(root - 12, mode, d + 4)]
        warm = 700 if style in ('sombrio', 'ritual', 'tenso') else 1400
        p = pad([hz(m) for m in chord] + [hz(chord[0] - 12)], bar + 1.5, warm)
        place(out, p, at, .55 if style != 'harpa' else .4, rng.uniform(-.2, .2))
        if style in ('harpa', 'alaude'):
            pat = [0, 2, 4, 7, 9, 7, 4, 2] if style == 'harpa' else [0, 4, 2, 4, 7, 4, 2, 4]
            for k, step in enumerate(pat):
                if style == 'alaude' and rng.random() < .2: continue
                m = deg(root, mode, d + step)
                place(out, pluck(hz(m), 2.5, .8 if style == 'alaude' else 1.0), at + k * beat / 2, .16, (k % 4 - 1.5) / 3)
            if b % 2 == 1:  # melodia esparsa
                m = deg(root + 12, mode, int(rng.choice([0, 2, 4, 5, 6])) + d)
                place(out, pluck(hz(m), 3.5, 1.2), at + beat * rng.choice([1, 2]), .1, .3)
        elif style == 'sinos':
            for k in range(3):
                m = deg(root + 12, mode, d + int(rng.choice([0, 2, 4, 7])))
                place(out, bell(hz(m)), at + k * beat * 1.3 + rng.uniform(0, .2), .12, rng.uniform(-.6, .6))
        elif style == 'sombrio':
            if b % 2 == 0:
                place(out, bell(hz(deg(root, mode, d + int(rng.choice([0, 4, 6])))), 6), at + beat, .1, rng.uniform(-.6, .6))
            place(out, pluck(hz(deg(root - 12, mode, d)), 3.5, .6), at, .18, 0)
        elif style == 'tenso':
            for k in range(8):
                m = deg(root - 12, mode, d + (0 if k % 2 == 0 else 4))
                place(out, pluck(hz(m), .6, .9), at + k * beat / 2, .14, -.2 if k % 2 else .2)
            for k in (0, 1.5, 2):
                place(out, tom(65), at + k * beat, .35, 0)
        elif style == 'ritual':
            for k in (0, 2):
                place(out, tom(52), at + k * beat, .45, 0)
            place(out, tom(78), at + 3.5 * beat, .2, .3)
            if b % 2 == 0:
                place(out, bell(hz(deg(root + 12, mode, d)), 7), at + beat, .08, -.4)
    return np.stack([reverb(out[0], 3.5, .45, 3500), reverb(out[1], 3.7, .45, 3500)])

# ───────── emenda e exportação ─────────
def seamless(x):
    L, X = int(SR * LOOP), int(SR * XF)
    y = x[:, :L].copy()
    fade = np.linspace(0, np.pi / 2, X)
    y[:, :X] = x[:, :X] * np.sin(fade) + x[:, L:L + X] * np.cos(fade)
    return y
def export(x, path, rms_db):
    x = seamless(x)
    x = x - x.mean(axis=1, keepdims=True)
    rms = np.sqrt((x ** 2).mean()); x *= 10 ** (rms_db / 20) / (rms + 1e-9)
    pk = np.abs(x).max()
    if pk > .89: x *= .89 / pk
    pcm = (x.T * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', '64k', path], input=pcm, check=True)

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    only = sys.argv[2:] or [str(i) for i in range(1, 11)]
    for s in map(int, only):
        rng = np.random.default_rng(100 + s)
        export(AMB[s](), f'{out}/ambiente-{s}.mp3', -26)
        rng = np.random.default_rng(200 + s)
        export(music(s), f'{out}/musica-{s}.mp3', -22)
        print('cena', s, 'ok', flush=True)
