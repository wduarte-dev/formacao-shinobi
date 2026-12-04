#!/usr/bin/env python3
"""Gera js/kaen-golpes.js (KAEN_STRIKES) para o atlas do remaster do Kaen.

Lê os contatos de tools/sprites/config/kaen_remaster.json (seção "golpes"), mede a ponta da lâmina
no quadro de contato do atlas atual (pixel opaco mais à frente) e posiciona os clarões de fogo ali.
Substitui tools/sprites/kaen_golpes.py, que remonta o atlas a partir do lote antigo (não rodar mais).
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

from atlas_registry import AX, AY, CH, CW, registry

ROOT = Path(__file__).resolve().parents[2]


def ponta(alpha, row, frame, cols):
    """(x, y) da ponta da lâmina na célula: coluna opaca mais à direita, altura média nela."""
    r, c = row + frame // cols, frame % cols
    cell = alpha[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] > 40
    xs = np.where(cell.any(0))[0]
    x = int(xs.max())
    ys = np.where(cell[:, x])[0]
    return x, float(ys.mean())


def main():
    cfg = json.loads((ROOT / 'tools/sprites/config/kaen_remaster.json').read_text())['golpes']
    spec = registry((ROOT / 'js/sprites.js').read_text())['kaen']
    alpha = np.array(Image.open(ROOT / 'spr/kaen_atlas.png'))[:, :, 3]
    strikes = {}
    for move in ('atk1', 'atk3'):
        g = cfg[move]
        anim = spec.animations[g['anim']]
        seq = list(anim.sequence) or list(range(anim.frames))
        contacts = []
        for c in g['contatos']:
            q = c['quadro']
            assert 0 <= q < anim.frames, (move, q)
            assert seq.count(q) >= 1, f'{move}: quadro {q} fora da sequência'
            x, y = ponta(alpha, anim.row, q, spec.columns)
            tip = (x + anim.ox - AX, y - AY)   # ox: deslocamento da anim (corpo desenhado à esquerda e transladado no motor)
            effects = [dict(row=e['row'], frame=q, x=round(tip[0], 2), y=round(tip[1], 2), fps=e['fps'],
                            scale=round(e['esc'] * c.get('fx_esc', 1), 3), rotation=0, flipY=False, arc=False)
                       for e in cfg['efeitos']]
            contacts.append(dict(frame=q, stop=c['hitstop'], recoil=c['flinch'], squash=c.get('squash', False),
                                 textX=c.get('dano_dx', 0), textY=c.get('dano_dy', 0) * .65,
                                 textMs=round(c.get('dano_vida', .9) * 1000), effects=effects))
        strikes[move] = contacts
    data = ',\n'.join(f'  {name}: {json.dumps(cs, separators=(",", ":"))}' for name, cs in strikes.items())
    (ROOT / 'js/kaen-golpes.js').write_text(
        '// Gerado por tools/sprites/kaen_golpes_remaster.py a partir de config/kaen_remaster.json ("golpes").\n'
        f'const KAEN_STRIKES={{\n{data}\n}};\n')
    print(data)


if __name__ == '__main__':
    main()
