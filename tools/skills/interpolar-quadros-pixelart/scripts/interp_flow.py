#!/usr/bin/env python3
"""Interpolação de quadros por fluxo óptico no terminal (substitui o Bitmapflow, mais leve e melhor em pixel art).
Cria quadros intermediários entre as poses de um sheet em grade (fundo verde #00FF00) e remonta tudo numa grade.

  pip install opencv-contrib-python-headless scipy pillow numpy
  python3 tools/sprites/interp_flow.py sheet.png COLS ROWS [--loop] [--fx] [--gif 35] [--out saida.png]
  ex.: ataque (16 poses 4x4, cíclico):   interp_flow.py sprites_novos/MIZUHA_ATAQUE_aligned.png 4 4 --loop --gif 35
       efeito (1 linha de 6):            interp_flow.py tira.png 6 1 --fx --gif 60

COMO FUNCIONA (v3, escolhido por benchmark com resposta certa: tira-se a pose do meio, interpola entre as vizinhas e compara):
  1. Fluxo DIS (OpenCV) nos dois sentidos, suavizado por mediana. O RLOF do Bitmapflow foi o PIOR dos fluxos testados
     (RLOF, DIS, DeepFlow, TV-L1, RAFT); DIS empata com o RAFT (rede neural) e é ~25x mais rápido sem precisar de PyTorch.
  2. Projeção DIRETA dos pixels de A e de B até o instante t, cada pixel inteiro (nada de misturar cor: pixel art continua
     pixel art). Pixel com fluxo mais confiável (menor erro ida-e-volta) fica na frente.
  3. Silhueta no meio do caminho: (1-t)*A + t*B >= 0,5, suavizada (corpo muda de forma de verdade, sem braço fantasma).
     Cor de cada pixel: da fonte com fluxo mais confiável ali; buraco é preenchido pelo vizinho mais perto.
  4. CONTORNO: a borda da silhueta final volta a ter o contorno escuro de 1 px (antes ele sumia e voltava = "tremendo").
  5. Pedaços soltos pequenos saem (personagem; no --fx ficam, gota é gota).
  6. PORTEIRO: projeta A inteira até B e mede o maior pedaço que não bate. Se passar de --gate (% do corpo; padrão 5),
     o fluxo não deu conta (braço que atravessa o corpo, tranco do dano) e o intermediário vira a pose mais perto segurada,
     em vez de um quadro picotado. Os segurados aparecem no relatório. No --fx o porteiro fica desligado.
Key do verde = o mesmo do pipeline do jogo (`key_hard` + despill). NUNCA altera o arquivo de entrada.
Saídas: <saida>.png (sheet, células iguais às da entrada) e, com --gif MS, <saida>.gif (prévia: o GIF é mandado no chat pra aprovação, não commitar)."""
import sys, os, argparse
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    from shinobi_atlas import key_hard, despill          # key do pipeline do jogo (Formação Shinobi)
except ImportError:                                     # fora do repo (skill avulsa): key simples equivalente
    def key_hard(a, cfg):
        k = a[..., 1] - np.maximum(a[..., 0], a[..., 2])
        return ndi.binary_opening(k < cfg.get('key_t', 38), structure=np.ones((2, 2)))

    def despill(rgb):
        out = rgb.copy(); out[..., 1] = np.minimum(out[..., 1], np.maximum(out[..., 0], out[..., 2])); return out


def keyed(rgb):
    f = rgb.astype(np.float32)
    return despill(f).astype(np.uint8), key_hard(f, {})


_raft = None


def flow(A, B, kind):
    if kind == 'dis':
        d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        f = d.calc(cv2.cvtColor(A, cv2.COLOR_RGB2GRAY), cv2.cvtColor(B, cv2.COLOR_RGB2GRAY), None)
    elif kind == 'rlof':   # o do Bitmapflow, só pra comparação
        r = cv2.optflow.DenseRLOFOpticalFlow_create(); r.setGridStep((6, 6)); r.setForwardBackward(1.0)
        r.setUsePostProc(True); r.setUseVariationalRefinement(False)
        f = r.calc(cv2.cvtColor(A, cv2.COLOR_RGB2BGR), cv2.cvtColor(B, cv2.COLOR_RGB2BGR), None)
    else:                  # raft: opcional, precisa de torch+torchvision; não ganhou do DIS no benchmark
        global _raft
        import torch
        from torchvision.models.optical_flow import raft_large, Raft_Large_Weights
        if _raft is None: _raft = raft_large(weights=Raft_Large_Weights.DEFAULT).eval()
        h, w = A.shape[:2]; H, W = -(-h // 8) * 8, -(-w // 8) * 8
        T = lambda x: torch.from_numpy(cv2.resize(x, (W, H), interpolation=cv2.INTER_NEAREST)).permute(2, 0, 1)[None].float() / 127.5 - 1
        with torch.no_grad(): f = _raft(T(A), T(B))[-1][0].permute(1, 2, 0).numpy()
        f = cv2.resize(f, (w, h)); f[..., 0] *= w / W; f[..., 1] *= h / H
    return np.dstack([cv2.medianBlur(np.ascontiguousarray(f[..., k], np.float32), 5) for k in (0, 1)])


def fb_err(f01, f10):
    h, w = f01.shape[:2]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    back = cv2.remap(f10, gx + f01[..., 0], gy + f01[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return np.hypot(*(f01 + back).transpose(2, 0, 1))


def splat(img, mask, fl, t, err):
    h, w = mask.shape
    ys, xs = np.nonzero(mask)
    qx = np.rint(xs + fl[ys, xs, 0] * t).astype(int); qy = np.rint(ys + fl[ys, xs, 1] * t).astype(int)
    ok = (qx >= 0) & (qx < w) & (qy >= 0) & (qy < h)
    o = np.argsort(-err[ys, xs][ok])
    qx, qy, ys, xs = qx[ok][o], qy[ok][o], ys[ok][o], xs[ok][o]
    out = np.zeros_like(img); m = np.zeros((h, w), bool); e = np.full((h, w), 1e9, np.float32)
    out[qy, qx] = img[ys, xs]; m[qy, qx] = True; e[qy, qx] = err[ys, xs]
    cl = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0
    new = cl & ~m
    if new.any():
        _, (iy, ix) = ndi.distance_transform_edt(~m, return_indices=True)
        out[new] = out[iy[new], ix[new]]; e[new] = e[iy[new], ix[new]]; m = cl
    return out, m, e


def outline_color(rgb, mask):
    ring = mask & ~ndi.binary_erosion(mask)
    c = rgb[ring]
    if not len(c): return None
    lum = c.astype(int).sum(1)
    v, n = np.unique(c[lum <= np.percentile(lum, 30)], axis=0, return_counts=True)
    return v[n.argmax()]


def mismatch(ra, ma, mb, fl):
    """% do corpo no maior pedaço que não bate quando A inteira é projetada até B (fluxo que não deu conta)"""
    _, w, _ = splat(ra, ma, fl, 1.0, np.zeros(ma.shape, np.float32))
    x = ndi.binary_opening(w ^ mb, iterations=2); lab, n = ndi.label(x)
    return (ndi.sum(x, lab, range(1, n + 1)).max() if n else 0) / max(ma.sum(), 1) * 100


class Pair:
    def __init__(s, A, B, kind, mult, fx):
        s.A, s.B, s.fx = A, B, fx
        s.f01 = flow(A, B, kind) * mult; s.f10 = flow(B, A, kind) * mult
        (s.ra, s.ma), (s.rb, s.mb) = keyed(A), keyed(B)
        s.ea = fb_err(s.f01, s.f10); s.eb = fb_err(s.f10, s.f01)
        s.miss = 0.0 if fx else max(mismatch(s.ra, s.ma, s.mb, s.f01), mismatch(s.rb, s.mb, s.ma, s.f10))

    def at(s, t):
        wa, wma, eA = splat(s.ra, s.ma, s.f01, t, s.ea); wb, wmb, eB = splat(s.rb, s.mb, s.f10, 1 - t, s.eb)
        soft = cv2.GaussianBlur((1 - t) * wma.astype(np.float32) + t * wmb.astype(np.float32), (0, 0), 2.0 if s.fx else 1.5)
        S = soft >= 0.5
        pa = eA + (0 if t <= 0.5 else 0.5); pb = eB + (0.5 if t <= 0.5 else 0)
        useA = wma & (~wmb | (pa <= pb)); useB = wmb & ~useA
        col = np.zeros_like(s.A); have = useA | useB
        col[useA] = wa[useA]; col[useB] = wb[useB]
        miss = S & ~have
        if miss.any() and have.any():
            _, (iy, ix) = ndi.distance_transform_edt(~have, return_indices=True)
            col[miss] = col[iy[miss], ix[miss]]
        if not s.fx:
            lab, n = ndi.label(S, structure=np.ones((3, 3)))
            if n: S &= np.isin(lab, 1 + np.nonzero(ndi.sum(S, lab, range(1, n + 1)) >= 30)[0])
        oc = outline_color(s.ra if t <= 0.5 else s.rb, s.ma if t <= 0.5 else s.mb)
        if oc is not None:
            ring = S & ~ndi.binary_erosion(S)
            fix = ring & (col.astype(int).sum(-1) > int(oc.astype(int).sum()) + 90)
            col[fix] = oc
        out = np.empty_like(s.A); out[:] = (0, 255, 0); out[S] = col[S]
        return out


def interpolate(poses, loop=False, fx=False, gate=5.0, kind='dis', inb=1, mult=1.0):
    """poses (lista de RGB uint8, fundo verde) -> (quadros com os intermediários, lista dos pares segurados pelo porteiro)"""
    n = len(poses); out, held = [], []
    for i in range(n if loop else n - 1):
        j = (i + 1) % n; out.append(poses[i])
        p = Pair(poses[i], poses[j], kind, mult, fx)
        hold = gate and p.miss > gate
        if hold: held.append(f'{i + 1}>{j + 1} ({p.miss:.1f}%)')
        for k in range(1, inb + 1):
            t = k / (inb + 1)
            out.append((poses[i] if t <= 0.5 else poses[j]).copy() if hold else p.at(t))
    if not loop: out.append(poses[-1])
    return out, held


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet'); ap.add_argument('cols', type=int); ap.add_argument('rows', type=int)
    ap.add_argument('--n', type=int, help='quantas poses valem (default cols*rows)')
    ap.add_argument('--loop', action='store_true', help='cria também o intermediário do último pro primeiro (ciclos)')
    ap.add_argument('--fx', action='store_true', help='efeito: sem porteiro e sem limpar gotas soltas')
    ap.add_argument('--inb', type=int, default=1, help='quadros intermediários entre cada par (default 1)')
    ap.add_argument('--gate', type=float, default=5.0, help='%% do corpo que pode não bater antes de segurar a pose (0 = desliga)')
    ap.add_argument('--flow', choices=['dis', 'rlof', 'raft'], default='dis')
    ap.add_argument('--mult', type=float, default=1.0)
    ap.add_argument('--out-cols', type=int); ap.add_argument('--gif', type=int, help='ms por quadro da prévia GIF')
    ap.add_argument('--out')
    a = ap.parse_args()
    im = np.array(Image.open(a.sheet).convert('RGB')); H, W = im.shape[:2]
    cw, ch = W // a.cols, H // a.rows; n = a.n or a.cols * a.rows
    poses = [im[(i // a.cols) * ch:(i // a.cols + 1) * ch, (i % a.cols) * cw:(i % a.cols + 1) * cw].copy() for i in range(n)]
    out, held = interpolate(poses, a.loop, a.fx, a.gate, a.flow, a.inb, a.mult)
    oc = a.out_cols or a.cols; orow = -(-len(out) // oc)
    sh = np.empty((orow * ch, oc * cw, 3), np.uint8); sh[:] = (0, 255, 0)
    for i, f in enumerate(out): sh[(i // oc) * ch:(i // oc + 1) * ch, (i % oc) * cw:(i % oc + 1) * cw] = f
    base = os.path.splitext(a.out or os.path.splitext(a.sheet)[0] + '_flow')[0]
    Image.fromarray(sh).save(base + '.png')
    print(f'{n} poses -> {len(out)} quadros | célula {cw}x{ch} | grade {oc}x{orow} | {base}.png')
    print('pose segurada (fluxo não deu conta): ' + (', '.join(held) if held else 'nenhuma'))
    if a.gif:
        fr = [Image.fromarray(f).quantize(256, dither=Image.Dither.NONE) for f in out]
        fr[0].save(base + '.gif', save_all=True, append_images=fr[1:], duration=a.gif, loop=0, disposal=1); print(base + '.gif (prévia)')


if __name__ == '__main__':
    main()
