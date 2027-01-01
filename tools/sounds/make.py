#!/usr/bin/env python3
# Make the game's sound files from code (docs/SOUND.md):  python3 tools/sounds/make.py [names...]
# Needs numpy, scipy (pip install numpy scipy) and ffmpeg. Writes public/sounds/made/<name>-<take>.mp3 and their
# lines in public/sounds/manifest.json; lines pointing elsewhere (real recordings) are never touched. The same code
# always makes the same sounds. With names, only those are remade.
import json, os, subprocess, sys, zlib
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from multiprocessing import Pool
import numpy as np
import dsp
from recipes import RECIPES

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SOUNDS = os.path.join(ROOT, 'public', 'sounds'); OUT = os.path.join(SOUNDS, 'made')
UNDER = {'ui-tap': .7, 'footstep': .55, 'monster-step': .7}   # gains sound.js already gives these names

def loudness(x):
    """The loudest quarter second, weighted roughly as ears do (less for the deep and the very high)."""
    y = dsp.hp(x.T, 90, 1).T + .6 * dsp.hp(x.T, 1500, 1).T
    p = (y ** 2).mean(1); w = np.ones(dsp.N(.25)) / dsp.N(.25)
    return 10 * np.log10(max(1e-9, np.convolve(p, w).max()))
def finish(x):
    if x.ndim == 1: x = x[:, None]
    x = dsp.hp(x.T, 25).T; x = x / np.abs(x).max()
    loud = np.abs(x).max(1); end = len(loud) - np.argmax(loud[::-1] > .0025)
    x = x[:end].copy()   # (never the start: scenes count on the moments inside)
    f = min(len(x) // 4, dsp.N(.05)); x[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
    x[:12] *= np.linspace(0, 1, 12)[:, None]
    return x * .87
def write(path, x, stereo, kbps=None):      # (a recipe may ask for fewer: deep rumbles need little)
    raw = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(dsp.SR), '-ac', str(x.shape[1]), '-i', '-', '-map_metadata', '-1',
                    '-c:a', 'libmp3lame', '-b:a', f"{kbps or (112 if stereo else 80)}k", path], input=raw, check=True)

def render(name):
    R = RECIPES[name]; takes = []
    for k in range(R['takes']):
        dsp.seed(zlib.crc32(f'{name}/{k}'.encode())); x = R['fn']()
        if not R['stereo'] and x.ndim == 2: x = x.mean(1)
        x = finish(x); takes.append((x, loudness(x)))
    # One gain for all takes: level them to the quietest first (they peak at -1.2 dB).
    q = min(l for _, l in takes); files = []; size = 0
    for k, (x, l) in enumerate(takes):
        f = f'{name}-{k + 1}.mp3'; write(os.path.join(OUT, f), x * 10 ** ((q - l) / 20), R['stereo'], R['kbps'])
        files.append(f'sounds/made/{f}'); size += os.path.getsize(os.path.join(OUT, f))
    return name, files, q, max(len(x) for x, _ in takes) / dsp.SR, size

def main():
    os.makedirs(OUT, exist_ok=True); mf = os.path.join(SOUNDS, 'manifest.json'); man = json.load(open(mf)); total = 0
    with Pool(min(4, os.cpu_count() or 1)) as pool: done = pool.map(render, sys.argv[1:] or list(RECIPES), chunksize=1)
    for name, files, q, secs, size in done:
        R = RECIPES[name]; total += size
        gain = min(10 ** ((R['level'] - q) / 20), 1.6) / UNDER.get(name, 1)
        print(f"{name:17s} {len(files)} takes  {secs:4.1f} s  loudness {q:6.1f}  gain {gain:.2f}")
        old = man.get(name); of = old if isinstance(old, list) else [old] if isinstance(old, str) else (old or {}).get('files', [])
        if any('/made/' not in f for f in of): print(f'  ({name} has a real recording: its line is left alone)'); continue
        man[name] = {'files': files, 'gain': round(gain, 2), 'vary': R['vary']}
    lines = [f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in man.items()]; open(mf, 'w').write('{\n' + ',\n'.join(lines) + '\n}\n'); print(f'{total / 1e6:.2f} MB')
if __name__ == '__main__': main()
