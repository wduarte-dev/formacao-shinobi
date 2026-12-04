#!/usr/bin/env python3
"""Benchmark com RESPOSTA CERTA da interpolação (interp_flow.py): de cada trio de poses (P[i-1], P[i], P[i+1]) interpola o
meio entre as vizinhas e compara com a P[i] real. Serve pra testar qualquer ideia nova no interp_flow SEM depender do olho.
  python3 tools/sprites/bench_interp.py sheet.png COLS ROWS [--fx] [--flow dis|rlof|raft]
Métricas (menor = melhor): sil = 1-IoU da silhueta | cin = erro de cor onde as duas têm pixel (0-255) |
cont = diferença na fração de borda com contorno escuro (o "tremor" do contorno) | frag = pixels soltos (<25 px) fora."""
import sys, os, argparse
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import interp_flow as I


def ring_dark(rgb, m):
    ring = m & ~ndi.binary_erosion(m)
    return (rgb[ring].astype(int).sum(1) < 200).mean() if ring.any() else 0


def score(out, gt):
    ro, mo = I.keyed(out); rg, mg = I.keyed(gt)
    sil = 1 - (mo & mg).sum() / max((mo | mg).sum(), 1)
    both = mo & mg
    cin = np.abs(ro[both].astype(float) - rg[both].astype(float)).mean() if both.any() else 255
    lab, n = ndi.label(mo, structure=np.ones((3, 3)))
    frag = sum(s for s in (ndi.sum(mo, lab, range(1, n + 1)) if n else []) if s < 25)
    return sil, cin, abs(ring_dark(ro, mo) - ring_dark(rg, mg)) * 100, frag


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('sheet'); ap.add_argument('cols', type=int); ap.add_argument('rows', type=int)
    ap.add_argument('--fx', action='store_true'); ap.add_argument('--flow', default='dis', choices=['dis', 'rlof', 'raft'])
    a = ap.parse_args()
    im = np.array(Image.open(a.sheet).convert('RGB')); H, W = im.shape[:2]; cw, ch = W // a.cols, H // a.rows
    P = [im[(i // a.cols) * ch:(i // a.cols + 1) * ch, (i % a.cols) * cw:(i % a.cols + 1) * cw].copy() for i in range(a.cols * a.rows)]
    s = [score(I.Pair(P[i - 1], P[i + 1], a.flow, 1.0, a.fx).at(0.5), P[i]) for i in range(1, len(P) - 1)]
    m = np.mean(s, 0)
    print(f'{os.path.basename(a.sheet)} flow={a.flow}: sil {m[0]:.4f} | cin {m[1]:.2f} | cont {m[2]:.2f} | frag {m[3]:.1f}  ({len(s)} trios)')


if __name__ == '__main__':
    main()
