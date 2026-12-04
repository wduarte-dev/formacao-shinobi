#!/usr/bin/env python3
"""Prepara os sheets do remaster do Yugami (capuz = `yugami`, solto = `yugamir`) pro `remaster_integra.py`.

  python3 tools/sprites/yugami_prepara.py            # tudo (leva uns minutos)
  python3 tools/sprites/yugami_prepara.py --so novas # só as folhas novas (Entrada, Básico, Perseguição)
  python3 tools/sprites/yugami_prepara.py --so antigas

Saída: sprites_novos/flow_yugami/ e sprites_novos/flow_yugamir/ (células 400 = antigas, 560 = novas).

Lições (30/11/2026):
- Isolar cada pose por COMPONENTE CONECTADO (a peça vai pra célula do centro dela): o corte rígido por célula deixa a sola da bota da linha de
  cima vazar na de baixo (tracinho de 5 px).
- A faixa do rótulo é fixa (44 px na Entrada, 29 px no resto); a detecção automática confunde a capa escura com o rótulo.
- `align_sheet --cell 560`: a queda da Entrada estoura a célula de 400 e corta a capa.
- Depois do flow, remover componentes soltos < 80 px (farelo do fluxo).
- Antigas: o atlas atual (192x160, pé em x=96,y=150) vira sheet 2x numa célula 400 com o pé em y=372 (já alinhado, não precisa de align_sheet).
"""
import os, sys, subprocess, argparse, math
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SP = os.path.join(ROOT, 'tools', 'sprites')
GREEN = (0, 255, 0)

# anims ANTIGAS que passam pelo flow (linha do atlas, nº de quadros), tiradas do V2 de js/sprites.js antes do remaster
ANTIGAS = {
    'yugami':  {'idle': (0, 6), 'strong': (4, 7), 'seals': (8, 6), 'jutsu': (9, 7)},
    'yugamir': {'idle': (0, 6), 'strong': (4, 7), 'seals': (8, 6), 'jutsu': (9, 7)},
}
# folhas NOVAS: nome -> (arquivo, colunas, linhas, faixa do rótulo, interpola?)
NOVAS = {
    'yugami':  {'entrada': ('YUGAMI_ENTRADA.png', 3, 2, 44, False), 'attack': ('YUGAMI_BASICO.png', 4, 3, 29, True),
                'chase': ('YUGAMI_PERSEGUICAO.png', 4, 4, 29, True)},
    'yugamir': {'entrada': ('YUGAMI_SOLTO_ENTRADA.png', 3, 2, 44, False), 'attack': ('YUGAMI_SOLTO_BASICO.png', 4, 3, 29, True),
                'chase': ('YUGAMI_SOLTO_PERSEGUICAO.png', 4, 4, 29, True)},
}


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: print(r.stdout[-800:], r.stderr[-800:]); sys.exit(1)
    return r.stdout


def limpa_farelo(path, cols, cell, minimo=80):
    arr = np.array(Image.open(path).convert('RGB')); H = arr.shape[0]; n = 0
    for i in range((H // cell) * cols):
        y0, x0 = (i // cols) * cell, (i % cols) * cell
        c = arr[y0:y0 + cell, x0:x0 + cell]
        m = ~((c[:, :, 1] > 200) & (c[:, :, 0] < 80) & (c[:, :, 2] < 80))
        lab, k = ndi.label(m, structure=np.ones((3, 3)))
        for j in range(1, k + 1):
            sel = lab == j
            if sel.sum() < minimo: c[sel] = GREEN; n += 1
    Image.fromarray(arr).save(path); return n


def isola(src, cols, rows, lab_h, out, pad=40):
    im = np.array(Image.open(src).convert('RGB')).astype(int); H, W, _ = im.shape
    m = ~((im[:, :, 1] > 200) & (im[:, :, 0] < 80) & (im[:, :, 2] < 80)); m[:lab_h] = False
    lab, k = ndi.label(ndi.binary_dilation(m, iterations=3), structure=np.ones((3, 3)))
    cw, ch = W / cols, (H - lab_h) / rows; cwp, chp = int(cw) + 2 * pad, int(ch) + 2 * pad
    o = np.zeros((chp * rows, cwp * cols, 3), dtype=np.uint8); o[:] = GREEN
    for j, s in enumerate(ndi.find_objects(lab), 1):
        ys, xs = np.where((lab[s] == j) & m[s])
        if len(ys) < 8: continue
        ys, xs = ys + s[0].start, xs + s[1].start
        r = min(rows - 1, max(0, int((ys.mean() - lab_h) // ch))); c = min(cols - 1, max(0, int(xs.mean() // cw)))
        o[ys + r * chp + pad - (lab_h + round(r * ch)), xs + c * cwp + pad - round(c * cw)] = im[ys, xs]
    Image.fromarray(o).save(out)


def novas(atlas, outdir):
    for nome, (arq, cols, rows, lab_h, interp) in NOVAS[atlas].items():
        iso = os.path.join(outdir, f'{nome}_iso.png')
        isola(os.path.join(ROOT, 'sprites_novos', arq), cols, rows, lab_h, iso)
        run([sys.executable, os.path.join(SP, 'align_sheet.py'), iso, str(cols), str(rows), '--anchor', 'feet', '--ground', 'global', '--cell', '560'])
        ali = iso.replace('.png', '_aligned.png')
        if interp:
            base = os.path.join(outdir, f'{atlas}_{nome}_flow')
            print(run([sys.executable, os.path.join(SP, 'interp_flow.py'), ali, str(cols), str(rows), '--out', base]).strip().splitlines()[-2:])
            print('  farelo removido:', limpa_farelo(base + '.png', cols, 560))
        else:
            os.replace(ali, os.path.join(outdir, f'{atlas}_{nome}_aligned.png'))
        for f in (iso, ali):
            if os.path.exists(f): os.remove(f)


def antigas(atlas, outdir):
    at = Image.open(os.path.join(ROOT, 'spr', f'{atlas}_atlas.png')).convert('RGBA')
    for nome, (linha, n) in ANTIGAS[atlas].items():
        cols = 4; rows = math.ceil(n / cols); cell = 400
        sh = Image.new('RGB', (cols * cell, rows * cell), GREEN)
        for i in range(n):
            f = at.crop((i * 192, linha * 160, i * 192 + 192, linha * 160 + 160)).resize((384, 320), Image.NEAREST)
            bg = Image.new('RGBA', f.size, GREEN + (255,)); bg.alpha_composite(f)
            sh.paste(bg.convert('RGB'), ((i % cols) * cell + 8, (i // cols) * cell + 72))
        src = os.path.join(outdir, f'{atlas}_{nome}_src.png'); sh.save(src)
        base = os.path.join(outdir, f'{atlas}_{nome}_flow')
        print(run([sys.executable, os.path.join(SP, 'interp_flow.py'), src, str(cols), str(rows), '--n', str(n), '--out', base]).strip().splitlines()[-2:])
        print('  farelo removido:', limpa_farelo(base + '.png', cols, cell)); os.remove(src)


# lotes do Yugami COM CAPUZ (a arte antiga do atlas `yugami` estava sem capuz em 9 anims). Só entram as que o motor realmente toca
# (padrão 30/11: derrota = entrada invertida, vitória só pra `stationary`, buff é efeito do kit): linha -> (anim, quadros, interpola?)
LOTES_CAPUZ = {
    'B1': ('YUGAMI_CAPUZ_B1.png', 28, [('seals', 6, True), ('jutsu', 7, True), None]),   # None = linha não usada (buff)
    'B2': ('YUGAMI_CAPUZ_B2.png', 28, [('stun', 4, False), None, None]),                # vitória e derrota não são usadas
    'C':  ('YUGAMI_CAPUZ_C.png', 28, [('knockback', 8, False), ('launched', 8, False), ('knockdown', 8, False)]),
}


def lotes_capuz(outdir):
    W = 560
    for lote, (arq, lab_h, linhas) in LOTES_CAPUZ.items():
        iso = os.path.join(outdir, f'{lote}_iso.png')
        isola(os.path.join(ROOT, 'sprites_novos', arq), 8, 3, lab_h, iso)
        run([sys.executable, os.path.join(SP, 'align_sheet.py'), iso, '8', '3', '--anchor', 'feet', '--ground', 'global', '--cell', str(W)])
        ali = iso.replace('.png', '_aligned.png'); im = Image.open(ali).convert('RGB')
        for r, item in enumerate(linhas):
            if not item: continue
            nome, n, interp = item
            cols = 4; rows = math.ceil(n / cols)
            sh = Image.new('RGB', (cols * W, rows * W), GREEN)
            for i in range(n): sh.paste(im.crop((i * W, r * W, i * W + W, r * W + W)), ((i % cols) * W, (i // cols) * W))
            base = os.path.join(outdir, f'yugami_{nome}_flow'); sh.save(base + '.png')
            if interp:
                print(run([sys.executable, os.path.join(SP, 'interp_flow.py'), base + '.png', str(cols), str(rows), '--n', str(n), '--out', base]).strip().splitlines()[-2:])
                print('  farelo removido:', limpa_farelo(base + '.png', cols, W))
        os.remove(iso); os.remove(ali)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--so', choices=['novas', 'antigas', 'capuz']); a = ap.parse_args()
    if a.so == 'capuz':
        lotes_capuz(os.path.join(ROOT, 'sprites_novos', 'flow_yugami')); print('pronto'); sys.exit()
    for atlas in ('yugami', 'yugamir'):
        out = os.path.join(ROOT, 'sprites_novos', f'flow_{atlas}'); os.makedirs(out, exist_ok=True)
        if a.so != 'antigas': print('==', atlas, 'novas'); novas(atlas, out)
        if a.so != 'novas': print('==', atlas, 'antigas'); antigas(atlas, out)
    print('pronto')
