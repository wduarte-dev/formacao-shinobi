#!/usr/bin/env python3
"""Prepara os sheets do Vulto (personagem secundário reaproveitável) a partir dos 6 vídeos em sprites_novos/*_vulto.mp4.

  python3 tools/sprites/vulto_prepara.py            # gera tools/sprites/src/vulto/VULTO_<anim>.png (+ _aligned.png) e imprime os índices úteis

O gerador de vídeo ignora "sem efeitos": põe o rótulo "VULTO - STYLE" no canto, faíscas no torso (hit/launch), poeira nos pés e riscos de
velocidade. Limpeza (`limpa`): tudo que é BRANCO/CREME (min(rgb)>=140) e NÃO é cercado pelo corpo vira verde. A máscara do rosto (off-white)
fica protegida porque a vizinhança dela é corpo (capuz/máscara escura); poeira, riscos e faíscas têm vizinhança de fundo. Os quadros com a
faísca SOBRE o torso (hit 3-7, launch 0-13) são pulados em vez de limpos (a faísca cobre o corpo).
"""
import os, sys, subprocess
import numpy as np, cv2
from scipy import ndimage as ndi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'sprites_novos'); OUT = os.path.join(ROOT, 'tools', 'sprites', 'src', 'vulto')
G = np.array([0, 255, 0], np.uint8)

def le(path):
    c = cv2.VideoCapture(path); F = []
    while True:
        ok, f = c.read()
        if not ok: break
        F.append(f[..., ::-1].copy())
    return F

def fg(rgb):
    x = rgb.astype(int); m = (x[..., 1] - np.maximum(x[..., 0], x[..., 2])) < 38
    m = ndi.binary_opening(m, structure=np.ones((2, 2)))
    lab, n = ndi.label(m, structure=np.ones((3, 3)))
    if n > 1:
        sz = ndi.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s > 80])
    return m

def limpa(rgb, pes=False):
    """Devolve (rgb limpo, máscara do corpo). Rótulo e efeitos brancos soltos viram verde."""
    rgb = rgb.copy(); rgb[:50, :215] = G                      # rótulo "VULTO - STYLE"
    m = fg(rgb); x = rgb.astype(int)
    branco = m & (x.min(-1) >= 140) & ((x.max(-1) - x.min(-1)) < 45)   # poeira creme/cinza (média 209,199,182); a capa cinza e as faixas bege são protegidas pelo anel de corpo
    lab, n = ndi.label(branco, structure=np.ones((3, 3)))
    yy_, _ = np.where(corpo_ := (m & ~branco)); y0c, y1c = (yy_.min(), yy_.max()) if len(yy_) else (0, 1)
    corpo = m & ~branco; kill = np.zeros_like(m)
    for i in range(1, n + 1):
        c = lab == i; anel = ndi.binary_dilation(c, iterations=3) & ~c
        if not anel.any(): continue
        ys_, xs_ = np.where(c); alt, lar = np.ptp(ys_) + 1, np.ptp(xs_) + 1
        fino = max(alt, lar) / max(1, min(alt, lar)) > 4 and c.sum() < 2500             # risco de velocidade
        frac = (corpo & anel).sum() / anel.sum()
        pe = pes and ys_.mean() > y0c + .72 * (y1c - y0c) and frac < .78                   # poeira na faixa dos pés (só hit/launch); faixa da canela é cercada de corpo e fica
        if fino or pe or frac < .55: kill |= c   # cercado de fundo = efeito; cercado de corpo = máscara do rosto
    kill = ndi.binary_dilation(kill, iterations=2) & m & ~(corpo & ~ndi.binary_dilation(kill, iterations=0))
    rgb[ndi.binary_dilation(branco & kill, iterations=2)] = G
    m = fg(rgb); lab, n = ndi.label(m, structure=np.ones((3, 3)))   # respingo solto (< 0,5% do maior pedaço) sai
    if n > 1:
        sz = ndi.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i, a in enumerate(sz) if a >= .005 * sz.max()])
    return rgb, m

def folha(nome, frames, F, cols, cell_pad=24, chao='each', anchor='feet', pes=False):
    """Recorta os quadros escolhidos numa janela quadrada comum (união das caixas) e grava o sheet; alinha os pés com o align_sheet."""
    L = [limpa(F[i], pes) for i in frames]; al = np.any([m for _, m in L], 0); ys, xs = np.where(al)
    cx, cy = (xs.min() + xs.max()) // 2, (ys.min() + ys.max()) // 2
    S = int(max(xs.max() - xs.min(), ys.max() - ys.min()) + 2 * cell_pad); S += (-S) % 40
    H, W = al.shape; x0, y0 = cx - S // 2, cy - S // 2; cells = []
    for rgb, m in L:
        r16 = rgb.astype(np.int16); rgb[..., 1] = np.minimum(r16[..., 1], np.maximum(r16[..., 0], r16[..., 2]) + 6).astype(np.uint8)   # despill
        out = np.zeros((S, S, 3), np.uint8); out[:] = G
        sx0, sy0, sx1, sy1 = max(x0, 0), max(y0, 0), min(x0 + S, W), min(y0 + S, H)
        out[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = np.where(m[sy0:sy1, sx0:sx1, None], rgb[sy0:sy1, sx0:sx1], G).astype(np.uint8); cells.append(out)
    cols = min(cols, len(cells)); rows = (len(cells) + cols - 1) // cols
    sh = np.zeros((rows * S, cols * S, 3), np.uint8); sh[:] = G
    for k, cl in enumerate(cells): r, q = divmod(k, cols); sh[r * S:(r + 1) * S, q * S:(q + 1) * S] = cl
    p = os.path.join(OUT, f'VULTO_{nome}.png'); cv2.imwrite(p, sh[..., ::-1])
    cellf = S + 2 * 40
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'sprites', 'align_sheet.py'), p, str(cols), str(rows), '--cell', str(cellf),
                    '--anchor', anchor, '--ground', chao], check=True, stdout=subprocess.DEVNULL)
    print(f'{nome}: {len(cells)} quadros, janela {S}, célula alinhada {cellf}, cols {cols}')
    return cellf, cols

def iou(a, b): return (a & b).sum() / max(1, (a | b).sum())

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    V = {k: le(os.path.join(SRC, f)) for k, f in dict(idle='idle_vulto.mp4', entrada='entrada_vulto.mp4', basico='básico_vulto.mp4',
                                                       hit='hit_vulto.mp4', launch='launch_vulto.mp4', fall='fall_vulto.mp4').items()}
    # idle: o ciclo não fecha no quadro 0, então acha o MELHOR PAR (a, b) com pelo menos 48 quadros entre eles (capa igual nos dois pontos)
    Mi = {i: fg(V['idle'][i]) for i in range(0, 240, 2)}
    for m in Mi.values(): m[:50, :215] = False
    par = max(((iou(Mi[a], Mi[b]), a, b) for a in Mi for b in Mi if b - a >= 48), key=lambda t: t[0])
    print('idle: melhor par', par[1], par[2], 'iou', round(par[0], 3))
    idle = list(range(par[1], par[2], 3)); folha('idle', idle, V['idle'], 8)
    # entrada: do 1º quadro com o corpo inteiro dentro do vídeo até assentar (64), passo 2
    e0 = next(i for i in range(5, 40) if not fg(V['entrada'][i])[:3, 215:].any())
    print('entrada começa em', e0); folha('entrada', list(range(e0, 65, 2)), V['entrada'], 8, chao='each')
    # básico: guarda → soco → volta (14..66), passo 2 (2x o tempo real: pré-golpe e golpe aceleram, regra do dono)
    bas = list(range(14, 67, 2)); ext = [np.where(fg(V['basico'][i]))[1].max() for i in bas]
    print('básico: contato (maior alcance) no índice', int(np.argmax(ext)), 'de', len(bas)); folha('basico', bas, V['basico'], 8, chao='global')
    # hit: pula a faísca no torso (3-7); poeira dos pés sai na limpeza
    hit = [i for i in range(12, 41, 2) if i not in (26,)]   # 26 ainda tem poeira
    folha('hit', hit, V['hit'], 8, pes=True)
    # launched: depois da faísca no torso (14+), até o pico
    la = list(range(14, 62, 3)); folha('launch', la, V['launch'], 8, chao='global', anchor='torso', pes=True)
    # derrubado: só as poses JÁ deitadas (lição do Iwao: o motor faz a queda)
    fa = [72, 76, 80, 84, 88, 92, 95]; folha('fall', fa, V['fall'], 8, chao='global', anchor='torso')
