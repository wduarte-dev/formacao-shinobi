#!/usr/bin/env python3
"""Interpolação por fluxo óptico no terminal (substitui o Bitmapflow): DenseRLOF do OpenCV, mesmas configs.
Cria quadros intermediários entre as poses de um sheet em grade (fundo verde #00FF00) e remonta tudo numa grade.

  pip install opencv-contrib-python-headless scipy pillow numpy
  python3 tools/sprites/interp_flow.py sheet.png COLS ROWS [--n 20] [--loop] [--inb 1] [--mult 1.0] [--out-cols 5] [--gif 70] [--out saida.png]
  ex.: ataque (16 poses 4x4, cíclico):  interp_flow.py sprites_novos/MIZUHA_ATAQUE_aligned.png 4 4 --loop
       efeito (1 linha de 6, não cíclico): interp_flow.py tira.png 6 1

Config (as do Bitmapflow validadas em licoes-validadas.md): DenseRLOF, grid step 6, forward-backward 1, post processing ligado,
variational refinement desligado, 1 quadro intermediário. `--mult` escala o vetor de movimento (Bitmapflow "motion multiplier").
Método: fluxo A->B e B->A, cada um puxa seu quadro até o instante t, mistura em RGBA pré-multiplicado e corta o alfa em 0,5
(borda dura, pixel art continua pixel art). NUNCA altera o arquivo de entrada.
Saídas: <saida>.png (sheet, células iguais às da entrada) e, com --gif MS, <saida>.gif (prévia; o GIF NÃO vai pro repo)."""
import sys, os, argparse
import numpy as np, cv2
from PIL import Image


def keyed(rgb):
    """RGB (fundo verde) -> (BGR p/ fluxo, RGBA float pré-multiplicado)"""
    x = rgb.astype(np.int32)
    a = ((x[..., 1] - np.maximum(x[..., 0], x[..., 2])) < 38).astype(np.float32)
    pm = np.dstack([rgb.astype(np.float32) * a[..., None], a])
    return pm


def make_flow():
    f = cv2.optflow.DenseRLOFOpticalFlow_create()
    f.setGridStep((6, 6)); f.setForwardBackward(1.0); f.setUsePostProc(True); f.setUseVariationalRefinement(False)
    return f


def warp(pm, flow, t):
    h, w = flow.shape[:2]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return cv2.remap(pm, gx - flow[..., 0] * t, gy - flow[..., 1] * t, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def between(A, B, rf, t, mult):
    """quadro em t (0..1) entre A e B (RGB uint8, fundo verde)"""
    f01 = rf.calc(cv2.cvtColor(A, cv2.COLOR_RGB2BGR), cv2.cvtColor(B, cv2.COLOR_RGB2BGR), None) * mult
    f10 = rf.calc(cv2.cvtColor(B, cv2.COLOR_RGB2BGR), cv2.cvtColor(A, cv2.COLOR_RGB2BGR), None) * mult
    wa = warp(keyed(A), f01, t); wb = warp(keyed(B), f10, 1 - t)
    m = wa * (1 - t) + wb * t
    al = m[..., 3]; on = al > 0.5
    rgb = np.zeros_like(A, dtype=np.float32)
    rgb[on] = np.clip(m[..., :3][on] / al[on][:, None], 0, 255)
    out = np.empty_like(A); out[:] = (0, 255, 0); out[on] = rgb[on].astype(np.uint8)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet'); ap.add_argument('cols', type=int); ap.add_argument('rows', type=int)
    ap.add_argument('--n', type=int, help='quantas poses valem (default cols*rows)')
    ap.add_argument('--loop', action='store_true', help='cria também o intermediário do último pro primeiro (ciclos)')
    ap.add_argument('--inb', type=int, default=1, help='quadros intermediários entre cada par (default 1)')
    ap.add_argument('--mult', type=float, default=1.0)
    ap.add_argument('--out-cols', type=int); ap.add_argument('--gif', type=int, help='ms por quadro da prévia GIF')
    ap.add_argument('--out')
    a = ap.parse_args()
    im = np.array(Image.open(a.sheet).convert('RGB')); H, W = im.shape[:2]
    cw, ch = W // a.cols, H // a.rows; n = a.n or a.cols * a.rows
    poses = [im[(i // a.cols) * ch:(i // a.cols + 1) * ch, (i % a.cols) * cw:(i % a.cols + 1) * cw].copy() for i in range(n)]
    rf = make_flow(); out = []
    pairs = n if a.loop else n - 1
    for i in range(pairs):
        out.append(poses[i])
        for k in range(1, a.inb + 1):
            out.append(between(poses[i], poses[(i + 1) % n], rf, k / (a.inb + 1), a.mult))
    if not a.loop: out.append(poses[-1])
    oc = a.out_cols or a.cols; orow = -(-len(out) // oc)
    sh = np.empty((orow * ch, oc * cw, 3), np.uint8); sh[:] = (0, 255, 0)
    for i, f in enumerate(out): sh[(i // oc) * ch:(i // oc + 1) * ch, (i % oc) * cw:(i % oc + 1) * cw] = f
    base = a.out or os.path.splitext(a.sheet)[0] + '_flow'
    base = os.path.splitext(base)[0]
    Image.fromarray(sh).save(base + '.png')
    print(f'{n} poses -> {len(out)} quadros | célula {cw}x{ch} | grade {oc}x{orow} | {base}.png')
    print(f'BITMAPFLOW-equivalente: frame count {len(out)} | frames per row {oc} | {cw}x{ch}')
    if a.gif:
        fr = [Image.fromarray(f).quantize(256, dither=Image.Dither.NONE) for f in out]
        fr[0].save(base + '.gif', save_all=True, append_images=fr[1:], duration=a.gif, loop=0, disposal=1); print(base + '.gif (prévia)')


if __name__ == '__main__':
    main()
