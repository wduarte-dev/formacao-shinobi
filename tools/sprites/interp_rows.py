#!/usr/bin/env python3
"""Interpola os sheets ANTIGOS de um ninja (várias animações em linhas, células vazias, rótulo no topo) animação por animação:
acha as poses sozinho (align_sheet), alinha cada linha, interpola (interp_flow) e grava um sheet + um GIF por animação.

  python3 tools/sprites/interp_rows.py keshin  [--only idle,attack,...] [--out pasta] [--gif]
  python3 tools/sprites/interp_rows.py utsushi
Os nomes das linhas vêm de tools/sprites/config/<ninja>.json (ordem das animações de cada sheet); linhas de rótulo (1 pose) no topo
são descartadas. Padrão: só o que o jogo usa de verdade (o resto é código/reaproveitado pela política de reaproveitamento).
Alinhamento: idle = pés (cada pose); resto = torso com chão global. Só o idle fecha em ciclo."""
import sys, os, json, argparse
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import align_sheet as al
import interp_flow as I

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = {'keshin': lambda f: f'{ROOT}/tools/sprites/src/keshin/{f}',
       'utsushi': lambda f: f'{ROOT}/sprites_usados/ninjas_integrados/{f}'}
USED = {'keshin': 'idle attack attackB attackC strong seals jutsu hurt chase1 chase2 chase3'.split(),
        'utsushi': 'idle attack attackB attackC strong seals jutsu hurt'.split()}   # chase fora: o vento desenhado atravessa a célula vizinha, a detecção de poses erra
CELL = 320
PINGPONG_IDLE = ('keshin', 'utsushi')   # o idle antigo deles vai e volta (pingpong): não fecha em ciclo
# sheets que a config não cobre ou que a detecção automática erra (efeito do vento no meio do sprite): grade manual (colunas, linhas, altura do rótulo)
EXTRA = {'utsushi': [{'file': 'UTSUSHI_A2.png', 'anims': ['strong', 'guard', 'hurt', 'dodge']}]}
GRID = {'UTSUSHI_CH.png': (6, 3, 28)}


GREEN = np.array((0, 255, 0), np.uint8)


def clean_label(A, lh=None):
    """pinta de verde a faixa do rótulo no topo (texto branco sobre faixa escura): senão ela vira 'fundo' no alinhamento"""
    A = A.copy(); H = A.shape[0]
    if lh is None:
        ge = A.astype(int)[..., 1] - np.maximum(A[..., 0], A[..., 2]).astype(int)
        rowfg = (ge < 38).sum(1) > A.shape[1] * 0.02
        end = 0
        if rowfg[0]:
            while end < H and rowfg[end]: end += 1
            if end > 0.06 * H: end = 0         # alto demais: é pose, não rótulo
        lh = end + 2 if end else 0
    A[:lh] = GREEN
    return A


def find(nin, f):
    for cand in (f, f.replace('.png', '.jpg')):
        p = SRC[nin](cand)
        if os.path.exists(p): return p
    return None


def fx_sheet(a, out):
    """sheet D: cada linha é um efeito; recorta cada quadro justo, centra na célula 288x192 (ou encosta no chão se a base não muda)"""
    path = find(a.ninja, 'D.png' if a.ninja != 'utsushi' else 'UTSUSHI_D.png')
    if not path: raise SystemExit('sheet D não encontrado')
    A = clean_label(np.array(Image.open(path).convert('RGB'))); rows = al.auto_boxes(A)
    while len(rows[0]) <= 1: rows = rows[1:]
    CW, CH = 288, 192
    for r, row in enumerate(rows, 1):
        crops = []
        for (x0, x1, y0, y1) in row:
            sub = A[y0:y1, x0:x1]; m = al.fg_mask(sub); ys, xs = np.nonzero(m)
            if not len(ys): continue
            crops.append(sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
        if len(crops) < 2: continue
        sc = min(1.0, (CW - 6) / max(c.shape[1] for c in crops), (CH - 6) / max(c.shape[0] for c in crops))
        crops = [np.array(Image.fromarray(c).resize((max(1, round(c.shape[1] * sc)), max(1, round(c.shape[0] * sc))), Image.NEAREST)) for c in crops]
        ground = False
        poses = []
        for c in crops:
            cell = np.empty((CH, CW, 3), np.uint8); cell[:] = (0, 255, 0)
            y = (CH - c.shape[0]) // 2 if not ground else CH - 14 - c.shape[0]
            cell[y:y + c.shape[0], (CW - c.shape[1]) // 2:(CW - c.shape[1]) // 2 + c.shape[1]] = c; poses.append(cell)
        frames, _ = I.interpolate(poses, fx=True, gate=0)
        sh_img = np.empty((-(-len(frames) // 6) * CH, 6 * CW, 3), np.uint8); sh_img[:] = (0, 255, 0)
        for i, f in enumerate(frames): sh_img[(i // 6) * CH:(i // 6 + 1) * CH, (i % 6) * CW:(i % 6 + 1) * CW] = f
        base = f'{out}/{a.ninja.upper()}_D{r}_flow'
        Image.fromarray(sh_img).save(base + '.png')
        if a.gif:
            fr = [Image.fromarray(f).quantize(256, dither=Image.Dither.NONE) for f in frames]
            fr[0].save(base + '.gif', save_all=True, append_images=fr[1:], duration=60, loop=0, disposal=1)
        print(f'{a.ninja} efeito {r}: {len(crops)} -> {len(frames)} quadros', flush=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('ninja', choices=list(SRC))
    ap.add_argument('--only'); ap.add_argument('--out'); ap.add_argument('--fx', action='store_true', help='processa o sheet de EFEITOS (D): cada linha é um efeito'); ap.add_argument('--gate', type=float, default=12.0, help='sheets antigos têm passo grande entre poses: porteiro mais folgado que o do interp_flow (5)'); ap.add_argument('--gif', action='store_true')
    a = ap.parse_args()
    only = a.only.split(',') if a.only else USED[a.ninja]
    out = a.out or f'{ROOT}/sprites_novos/flow_{a.ninja}'; os.makedirs(out, exist_ok=True)
    if a.fx: return fx_sheet(a, out)
    cfg = json.load(open(f'{ROOT}/tools/sprites/config/{a.ninja}.json'))
    for sh in cfg['sheets'] + EXTRA.get(a.ninja, []):
        names = [x if isinstance(x, str) else x['name'] for x in sh['anims']]
        if not any(n in only for n in names): continue
        path = find(a.ninja, sh['file'])
        if not path: print('falta', sh['file']); continue
        A = clean_label(np.array(Image.open(path).convert('RGB')), GRID[sh['file']][2] if sh['file'] in GRID else None)
        if sh['file'] in GRID:
            gc, gr, lh = GRID[sh['file']]; rows = [[(x0, x1, y0 + lh, y1 + lh) for (x0, x1, y0, y1) in r] for r in al.grid_boxes(A.shape[1], A.shape[0] - lh, gc, gr)]
        else: rows = al.auto_boxes(A)
        while len(rows) > len(names) and len(rows[0]) <= 1: rows = rows[1:]
        if len(rows) != len(names): print(f'{sh["file"]}: {len(rows)} linhas achadas, {len(names)} nomes: pulei'); continue
        for name, row in zip(names, rows):
            if name not in only: continue
            anchor, ground = ('feet', 'each') if name == 'idle' else ('torso', 'global')
            img, info = al.align(A, [row], cell=CELL, anchor=anchor, ground=ground)
            n = len(row); poses = [img[:, i * CELL:(i + 1) * CELL].copy() for i in range(n)]
            frames, held = I.interpolate(poses, loop=(name == 'idle' and a.ninja not in PINGPONG_IDLE), gate=a.gate)
            oc = 8; orow = -(-len(frames) // oc)
            sh_img = np.empty((orow * CELL, oc * CELL, 3), np.uint8); sh_img[:] = (0, 255, 0)
            for i, f in enumerate(frames): sh_img[(i // oc) * CELL:(i // oc + 1) * CELL, (i % oc) * CELL:(i % oc + 1) * CELL] = f
            base = f'{out}/{a.ninja.upper()}_{name}_flow'
            Image.fromarray(sh_img).save(base + '.png')
            if a.gif:
                fr = [Image.fromarray(f).quantize(256, dither=Image.Dither.NONE) for f in frames]
                fr[0].save(base + '.gif', save_all=True, append_images=fr[1:], duration=45, loop=0, disposal=1)
            print(f'{a.ninja} {name}: {n} poses -> {len(frames)} quadros | seguradas: {", ".join(held) or "nenhuma"}', flush=True)


if __name__ == '__main__':
    main()
