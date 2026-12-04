#!/usr/bin/env python3
"""Gigante de Pedra do Iwao (efeito próprio, 16 quadros 4x4: 0-4 emerge, 5-9 guarda, 10-15 desfaz) -> spr/iwao_gigante.webp + medidas pro motor.
Entrada: sheet alinhado por `align_sheet.py IWAO_GIGANTE_16.png 4 4 --cell 320` (tools/sprites/src/iwao_remaster/). O quadro 5 (de pé) fica com a altura HEIGHT px
(1,7x o Iwao já com size 1.10) e todos os quadros usam a MESMA escala e o MESMO chão. Rode: python3 tools/sprites/gigante_build.py"""
import os, sys, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shinobi_atlas import key_hard, despill
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'tools/sprites/src/iwao_remaster/IWAO_GIGANTE_16_aligned.png')
OUT = os.path.join(ROOT, 'spr/iwao_gigante.webp')
CELL, COLS, ROWS, STAND = 320, 4, 4, 5
HEIGHT = 219        # px do Gigante de pé no jogo (Iwao 117 x 1.10 x 1,7)
im = np.array(Image.open(SRC).convert('RGB')).astype(np.float32)
cells = []
for i in range(COLS * ROWS):
    r, c = divmod(i, COLS); a = im[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL]
    m = key_hard(a, {}); rgb = despill(a).astype(np.uint8)
    cells.append((rgb, m))
def bbox(m):
    ys, xs = np.nonzero(m); return xs.min(), xs.max(), ys.min(), ys.max()
x0, x1, y0, y1 = bbox(cells[STAND][1]); H0 = y1 - y0 + 1; s = HEIGHT / H0
ground = y1                                   # linha do chão (sola do quadro de pé), igual em todos
allx0 = min(bbox(m)[0] for _, m in cells if m.any()); allx1 = max(bbox(m)[1] for _, m in cells if m.any())
ally0 = min(bbox(m)[2] for _, m in cells if m.any())
cx = (x0 + x1) / 2                            # centro do corpo de pé = âncora x
padl = int(cx - allx0) + 6; padr = int(allx1 - cx) + 6; top = ground - ally0 + 6
CW = int(round((padl + padr) * s)); CHH = int(round((top + 4) * s))
AX = int(round(padl * s)); AY = int(round(top * s))
atlas = Image.new('RGBA', (CW * COLS, CHH * ROWS), (0, 0, 0, 0))
for i, (rgb, m) in enumerate(cells):
    rgba = Image.fromarray(np.dstack([rgb, (m * 255).astype(np.uint8)]), 'RGBA')
    box = (int(cx - padl), int(ground - top), int(cx + padr), int(ground + 4))
    tile = Image.new('RGBA', (box[2] - box[0], box[3] - box[1]), (0, 0, 0, 0)); tile.paste(rgba, (-box[0], -box[1]))
    tile = tile.resize((CW, CHH), Image.LANCZOS)
    a = np.array(tile); a[..., 3] = np.where(a[..., 3] > 110, 255, 0); a[a[..., 3] == 0] = 0
    r, c = divmod(i, COLS); atlas.paste(Image.fromarray(a, 'RGBA'), (c * CW, r * CHH))
atlas.save(OUT, lossless=True, quality=100, method=6)
print(json.dumps(dict(cw=CW, ch=CHH, ax=AX, ay=AY, cols=COLS, n=COLS * ROWS, scale=round(s, 3), W=CW * COLS, H=CHH * ROWS)))
