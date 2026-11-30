#!/usr/bin/env python3
"""Interpolação por fluxo óptico no terminal (substitui o Bitmapflow): DenseRLOF do OpenCV, mesmas configs.
Cria quadros intermediários entre as poses de um sheet em grade (fundo verde #00FF00) e remonta tudo numa grade.

  pip install opencv-contrib-python-headless scipy pillow numpy
  python3 tools/sprites/interp_flow.py sheet.png COLS ROWS [--n 20] [--loop] [--inb 1] [--mult 1.0] [--out-cols 5] [--gif 70] [--out saida.png]
  ex.: ataque (16 poses 4x4, cíclico):  interp_flow.py sprites_novos/MIZUHA_ATAQUE_aligned.png 4 4 --loop
       efeito (1 linha de 6, não cíclico): interp_flow.py tira.png 6 1

Config (as do Bitmapflow validadas em licoes-validadas.md): DenseRLOF, grid step 6, forward-backward 1, post processing ligado,
variational refinement desligado, 1 quadro intermediário. `--mult` escala o vetor de movimento (Bitmapflow "motion multiplier").
Método: fluxo A->B e B->A, cada um puxa seu quadro até o instante t por PROJEÇÃO DIRETA dos pixels (SEM misturar cores, o contorno de
1 px não vira meio-tom nem some) e as máscaras só valem onde os dois quadros concordam (a até 2 px) (pixel art continua pixel art; key = o do pipeline, `key_hard`). NUNCA altera o arquivo de entrada.
Saídas: <saida>.png (sheet, células iguais às da entrada) e, com --gif MS, <saida>.gif (prévia; o GIF NÃO vai pro repo)."""
import sys, os, argparse
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi


sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shinobi_atlas import key_hard, despill


def keyed(rgb):
    """RGB (fundo verde) -> (rgb sem respingo verde, máscara dura) com o MESMO key do pipeline do jogo"""
    f = rgb.astype(np.float32)
    return despill(f).astype(np.uint8), key_hard(f, {})


def make_flow():
    f = cv2.optflow.DenseRLOFOpticalFlow_create()
    f.setGridStep((6, 6)); f.setForwardBackward(1.0); f.setUsePostProc(True); f.setUseVariationalRefinement(False)
    return f


def splat(img, mask, flow, t):
    """projeção DIRETA: cada pixel do quadro vai inteiro pro ponto p + t*fluxo(p) (nada de misturar cor; um braço que anda
    muito chega onde deve, coisa que puxar pelo fluxo no destino não faz). Buracos de 1 px são fechados pelo vizinho mais perto."""
    h, w = mask.shape
    ys, xs = np.nonzero(mask)
    qx = np.rint(xs + flow[ys, xs, 0] * t).astype(int); qy = np.rint(ys + flow[ys, xs, 1] * t).astype(int)
    ok = (qx >= 0) & (qx < w) & (qy >= 0) & (qy < h)
    # ordem: quem anda menos escreve por último (fica na frente)
    mag = np.hypot(flow[ys, xs, 0], flow[ys, xs, 1])[ok]; o = np.argsort(-mag)
    qx, qy, ys, xs = qx[ok][o], qy[ok][o], ys[ok][o], xs[ok][o]
    out = np.zeros_like(img); m = np.zeros((h, w), bool)
    out[qy, qx] = img[ys, xs]; m[qy, qx] = True
    cl = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0
    new = cl & ~m
    if new.any():
        _, (iy, ix) = ndi.distance_transform_edt(~m, return_indices=True)
        out[new] = out[iy[new], ix[new]]; m = cl
    return out, m


def between(A, B, rf, t, mult):
    """quadro em t (0..1) entre A e B (RGB uint8, fundo verde), sem misturar cores (contorno de 1 px intacto).
    Pixel de um quadro só entra se o OUTRO tem pixel a até 2 px (some o braço fantasma); onde os dois valem, vale o quadro mais perto de t."""
    f01 = rf.calc(cv2.cvtColor(A, cv2.COLOR_RGB2BGR), cv2.cvtColor(B, cv2.COLOR_RGB2BGR), None) * mult
    f10 = rf.calc(cv2.cvtColor(B, cv2.COLOR_RGB2BGR), cv2.cvtColor(A, cv2.COLOR_RGB2BGR), None) * mult
    f01, f10 = (np.dstack([cv2.medianBlur(f[..., k], 5) for k in (0, 1)]) for f in (f01, f10))   # tira estilhaço do fluxo
    (ra, ma), (rb, mb) = keyed(A), keyed(B)
    wa, wma = splat(ra, ma, f01, t); wb, wmb = splat(rb, mb, f10, 1 - t)
    k = np.ones((5, 5), np.uint8)
    va = wma & (cv2.dilate(wmb.astype(np.uint8), k) > 0); vb = wmb & (cv2.dilate(wma.astype(np.uint8), k) > 0)
    first, second = ((wa, va), (wb, vb)) if t <= 0.5 else ((wb, vb), (wa, va))
    out = np.empty_like(A); out[:] = (0, 255, 0)
    only2 = second[1] & ~first[1]
    out[only2] = second[0][only2]
    out[first[1]] = first[0][first[1]]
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
