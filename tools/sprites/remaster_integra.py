#!/usr/bin/env python3
"""Integração do remaster por CONFIG (generaliza kaen_integra.py): monta o atlas 192x160 de um ninja a partir dos sheets alinhados/interpolados
e reescreve a linha dele em js/sprites.js (V2).

  python3 tools/sprites/remaster_integra.py tools/sprites/config/<ninja>_remaster.json [--dry]

Config (JSON):
  ninja         id (mizuha, keshin, utsushi)
  target_mass   massa-alvo do corpo na pose de luta, em px do atlas (raiz da área opaca):
                "kaen*0.92" (massa do Kaen vezes fator) | "old" (a que o ninja já tinha no atlas atual: não muda o tamanho) | número
  anims         nome -> {src, cols, cell, fps, loop, pp, ground, stance?, seq?, frames?}
                  src     sheet (grade de células iguais, fundo verde); os quadros vão até a última célula não vazia
                  stance  quadro de pose de luta usado pra medir a massa (padrão 0; -1 = último)
                  ground  g = base do 1º quadro | m = maior base | f = base de cada quadro (entrada/queda)
                  frames  lista de índices a usar (padrão todos); seq = ordem de reprodução (V2 6º campo)
  alias         nome -> {of, seq?, fps, loop, pp}  (reaproveita a linha de outra anim, escolhendo os quadros por seq: guard=idle[0], hurt=dano, knockback...; não gasta espaço no atlas)
  xstretch      (opcional) estica só a largura em torno do eixo dos pés: 1.06 = +6% (corpo mais encorpado sem mudar a altura)
  fix_magenta   true (no config ou na anim): remove mancha magenta/roxa do corpo (resíduo de efeito da IA)
  same_scale    nome de outra anim JÁ lida acima: usa a mesma escala dela (clipes de vídeo da mesma câmera; não depende da pose do quadro 0)
  ref           {anim, frame}: escala por referência a outra anim já feita (pulo, que não tem pose de luta): escala dela × massa do quadro equivalente / massa do quadro 0 daqui
  keep_seq      (opcional) nome -> lista de quadros (seq) pras anims do keep_old: corta/reordena sem regerar a arte
  keep_old      nomes de anims que NÃO foram refeitas: copia as células do atlas atual (linha/quadros do V2 atual)
Ao gravar, registra o ninja no motor (`register`: HOP_SPRITE, AURA_KIT, ENTRY_GROUND_STEP, fora do LOCK). Tudo que sai do atlas novo mantém a âncora do motor (pé em x=96, y=150) e escala por MASSA, igual ao Kaen. Nunca encosta na borda
(se encostar, avisa). Regrava spr/<ninja>_atlas.png (16 colunas) e a linha V2 do ninja."""
import sys, os, json, re, math, argparse
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shinobi_atlas import key_hard, despill
from atlas_registry import AX, AY, CH, CW

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
COLS = 16


def keyed(rgb):
    f = rgb.astype(np.float32)
    return despill(f).astype(np.uint8), key_hard(f, {})


def fix_magenta(rgb, m):
    """tira mancha roxa/rosa (resíduo de efeito que a IA desenhou no corpo, ex.: ombro da Mizuha no ataque): pixel de matiz magenta vira a cor do vizinho mais perto que não é mancha"""
    import cv2
    from scipy import ndimage as ndi
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    bad = m & (hsv[..., 0] >= 135) & (hsv[..., 0] <= 179) & (hsv[..., 1] > 18) & (hsv[..., 2] > 70)
    if not bad.any(): return rgb
    good = m & ~bad
    _, (iy, ix) = ndi.distance_transform_edt(~good, return_indices=True)
    out = rgb.copy(); out[bad] = rgb[iy[bad], ix[bad]]
    return out


def load_cells(src, cols, cell, fixmag=False):
    """-> lista de (rgb, mask) até a última célula não vazia"""
    im = np.array(Image.open(os.path.join(ROOT, src)).convert('RGB')); H, W = im.shape[:2]
    rows = H // cell; out = []
    for i in range(rows * cols):
        c = im[(i // cols) * cell:(i // cols + 1) * cell, (i % cols) * cell:(i % cols + 1) * cell]
        if c.shape[0] != cell or c.shape[1] != cell: break
        rgb, m = keyed(c)
        if fixmag: rgb = fix_magenta(rgb, m)
        out.append((rgb, m))
    while out and out[-1][1].sum() < 50: out.pop()
    return out


def mass(m): return float(m.sum()) ** .5


def alpha_mass(img): return float((np.array(img)[..., 3] > 0).sum()) ** .5


def old_atlas_cells(ninja, v2line):
    """lê o atlas atual do ninja e devolve {anim: [Image 192x160...]} segundo o V2 atual"""
    a = Image.open(os.path.join(ROOT, f'spr/{ninja}_atlas.png')).convert('RGBA')
    cols = a.width // CW
    res = {}
    for n, (row, fr) in v2line.items():
        res[n] = [a.crop(((i % cols) * CW, (row + i // cols) * CH, (i % cols + 1) * CW, (row + i // cols + 1) * CH)) for i in range(fr)]
    return res


def parse_v2(text, ninja):
    m = re.search(rf"^ {ninja}:\{{(.*?)\n", text, re.M)
    line = m.group(1)
    anims = {}
    for n, row, fr in re.findall(r'(\w+):\[(\d+),(\d+),', re.search(r'a:\{(.*)\}\},?$', line).group(1)):
        anims[n] = (int(row), int(fr))
    return anims, line


def register(cfg):
    """liga o ninja nas listas do motor (idempotente): HOP_SPRITE, AURA_KIT, ENTRY_GROUND_STEP (js/sprites.js) e tira do LOCK (js/data.js).
    Config 'register': {hop_sprite, aura_kit, entry_step (n), unlock}. Padrão do remaster: tudo ligado, entry_step 3."""
    n = cfg['ninja']; r = cfg.get('register', {'hop_sprite': True, 'aura_kit': True, 'entry_step': 3, 'unlock': True})
    sp_path, da_path = os.path.join(ROOT, 'js/sprites.js'), os.path.join(ROOT, 'js/data.js')
    sp = open(sp_path, encoding='utf8').read(); da = open(da_path, encoding='utf8').read()
    def add(text, name):
        m = re.search(rf"(const {name}=new Set\(\[)([^\]]*)(\]\))", text)
        if not m or f"'{n}'" in m.group(2): return text
        return text[:m.start(2)] + (m.group(2) + ',' if m.group(2) else '') + f"'{n}'" + text[m.end(2):]
    if r.get('hop_sprite'): sp = add(sp, 'HOP_SPRITE')
    if r.get('aura_kit'): sp = add(sp, 'AURA_KIT')
    m = re.search(r"const ENTRY_GROUND_STEP=\{([^}]*)\}", sp)
    if r.get('entry_step') and m and f'{n}:' not in m.group(1): sp = sp[:m.end(1)] + f",{n}:{r['entry_step']}" + sp[m.end(1):]
    if r.get('unlock'): da = re.sub(rf"(const LOCK=\{{[^}}]*?)\b{n}:\d+,?", r"\1", da, count=1)
    open(sp_path, 'w', encoding='utf8').write(sp); open(da_path, 'w', encoding='utf8').write(da)
    print('registrado no motor: HOP_SPRITE/AURA_KIT/ENTRY_GROUND_STEP/LOCK (idempotente)')


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('config'); ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    cfg = json.load(open(a.config)); ninja = cfg['ninja']
    sp = open(os.path.join(ROOT, 'js/sprites.js'), encoding='utf8').read()
    old_anims, old_line = parse_v2(sp, ninja)
    old = old_atlas_cells(ninja, old_anims)
    # massa-alvo
    tm = cfg['target_mass']
    if isinstance(tm, str) and tm.startswith('kaen'):
        k = Image.open(os.path.join(ROOT, 'spr/kaen_atlas.png')).convert('RGBA')
        kr = int(re.search(r'kaen:\{hd.*?attack:\[(\d+),', sp).group(1))
        ref = alpha_mass(k.crop((0, kr * CH, CW, (kr + 1) * CH)))
        target = ref * float(tm.split('*')[1]) if '*' in tm else ref
    elif tm == 'old':
        target = alpha_mass(old['idle'][0])
    else: target = float(tm)
    print(f'{ninja}: massa-alvo {target:.1f} px (atlas)')

    done = {}        # nome -> (escala, células lidas): pra anims que se escalam por referência
    frames = {}      # nome -> [Image 192x160]
    meta = {}        # nome -> (fps, loop, pp, seq)
    for name, c in cfg['anims'].items():
        cells = load_cells(c['src'], c['cols'], c['cell'], c.get('fix_magenta', cfg.get('fix_magenta', False)))
        idx = c.get('frames') or list(range(len(cells)))
        st = c.get('stance', 0); st = len(cells) - 1 if st == -1 else st
        if 'same_scale' in c: scale = done[c['same_scale']][0]   # vídeo: mesma câmera = mesma escala em px do clipe de referência (idle), mesmo sem pose de luta no clipe
        elif 'ref' in c:   # sem pose de luta no sheet (ex.: pulo): escala = escala de OUTRA anim × massa da pose equivalente dela / massa da pose daqui
            ra, rf = c['ref']['anim'], c['ref']['frame']
            scale = done[ra][0] * mass(done[ra][1][rf][1]) / mass(cells[st][1])
        else: scale = target / mass(cells[st][1])
        done[name] = (scale, cells)
        gmode = c.get('ground', 'g')
        bottoms = [int(np.nonzero(m.any(1))[0].max()) + 1 for _, m in cells]
        ground = {'g': bottoms[idx[0]], 'm': max(bottoms[i] for i in idx)}.get(gmode)
        out = []
        for p in idx:
            rgb, m = cells[p]
            ys, xs = np.nonzero(m)
            ax = c['cell'] // 2; sh = c.get('shift', 0)   # shift: corpo deslocado sh px pra esquerda na célula (arma esticada pra frente); o V2 leva ox=sh e o motor devolve
            gy = bottoms[p] if gmode == 'f' else ground
            rgba = Image.fromarray(np.dstack([rgb, (m * 255).astype(np.uint8)]), 'RGBA')
            sx = scale * cfg.get('xstretch', 1.0)   # esticar só no X (corpo mais encorpado), em torno do eixo dos pés
            fr = rgba.transform((CW, CH), Image.Transform.AFFINE, (1 / sx, 0, ax - (AX - sh) / sx, 0, 1 / scale, gy - AY / scale), Image.Resampling.NEAREST)
            bb = fr.getbbox()
            if bb is None or min(bb[0], bb[1], CW - bb[2], CH - bb[3]) < 1:
                print(f'  AVISO {name} quadro {p}: encosta na borda da célula {bb}')
            out.append(fr)
        frames[name] = out; meta[name] = (c.get('fps', 12), c.get('loop', 0), c.get('pp', 0), c.get('seq'), c.get('shift', 0))
        print(f'  {name}: {len(out)} quadros, escala {scale:.3f}, chão {gmode}')
    # keep_old: se há xstretch, as anims antigas copiadas esticam igual (senão a pose "pula" de largura entre idle e guard). O estado grava quanto
    # já foi aplicado nessas células (o atlas atual é a fonte), pra rodar de novo não acumular.
    stp = a.config.replace('.json', '.state.json'); state = json.load(open(stp)) if os.path.exists(stp) else {}
    ratio = cfg.get('xstretch', 1.0) / state.get('keep_old_xstretch', 1.0)
    for name in cfg.get('keep_old', []):
        if abs(ratio - 1) > 1e-6:
            old[name] = [f.transform((CW, CH), Image.Transform.AFFINE, (1 / ratio, 0, AX - AX / ratio, 0, 1, 0), Image.Resampling.NEAREST) for f in old[name]]
        frames[name] = old[name]; r = re.search(rf'{name}:\[\d+,\d+,(\d+),(\d+),(\d+)', old_line)
        meta[name] = (int(r.group(1)), int(r.group(2)), int(r.group(3)), cfg.get('keep_seq', {}).get(name), 0)   # keep_seq: ordem dos quadros de uma anim mantida (ex.: cortar quadros ruins)
    # layout: cada anim refeita numa linha própria, 16 colunas. ALIAS não gasta quadro: aponta pra linha da anim de origem e escolhe os quadros por seq
    rows, r = {}, 0
    for name, fs in frames.items():
        rows[name] = r; r += math.ceil(len(fs) / COLS)
    atlas = Image.new('RGBA', (COLS * CW, r * CH))
    for name, fs in frames.items():
        for i, fr in enumerate(fs): atlas.paste(fr, ((i % COLS) * CW, (rows[name] + i // COLS) * CH))
    parts = []
    for name, fs in frames.items():
        fps, loop, pp, seq, ox = meta[name]
        s = f'{name}:[{rows[name]},{len(fs)},{fps},{loop},{pp}' + ((f',{json.dumps(seq, separators=(",", ":"))}' if seq else (',null' if ox else '')) + (f',{ox}' if ox else '')) + ']'
        parts.append(s)
    for name, c in cfg.get('alias', {}).items():
        o = c['of']; seq = c.get('seq')
        parts.append(f'{name}:[{rows[o]},{len(frames[o])},{c.get("fps", 10)},{c.get("loop", 0)},{c.get("pp", 0)}' + (f',{json.dumps(seq, separators=(",", ":"))}' if seq else '') + ']')
    hd = re.search(r'hd:\[[\d,]+\]', old_line).group(0)
    newline = f" {ninja}:{{{hd},W:{COLS * CW},H:{r * CH},a:{{" + ','.join(parts) + '}},\n'
    print(f'atlas {atlas.size} ({r} linhas)')
    if a.dry: print(newline); return
    atlas.save(os.path.join(ROOT, f'spr/{ninja}_atlas.png'))
    if cfg.get('keep_old'): json.dump({'keep_old_xstretch': cfg.get('xstretch', 1.0)}, open(stp, 'w'))
    new = re.sub(rf"^ {ninja}:\{{hd.*?\n", lambda m: newline, sp, count=1, flags=re.M)
    open(os.path.join(ROOT, 'js/sprites.js'), 'w', encoding='utf8').write(new)
    print('V2 atualizado'); register(cfg)   # por último: o V2 acima reescreve js/sprites.js inteiro


if __name__ == '__main__':
    main()
