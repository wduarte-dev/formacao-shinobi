"""Resumo legível de uma cena do Gravador do Laboratório (JSON exportado por tools/lab/gravador.html).
Uso: python3 tools/lab/resumo.py lab_cena.json [--tol 6]
Mostra por ator: trechos de animação (o que tocou, de quando a quando, quadro segurado ou anim correndo),
pontos-chave do trajeto (Ramer-Douglas-Peucker no espaço x,y; o tempo de cada ponto é mantido), cortes (salto) e marcas.
É o que o Claude lê pra fazer o ajuste fino, em vez das amostras cruas."""
import json
import math
import sys

FORMATO = "formacao-shinobi/lab-gravador"


def rdp(pts, tol):
    """Ramer-Douglas-Peucker na posição VISTA (x, y-h): mantém os pontos que se afastam mais que `tol` px da reta entre as pontas."""
    if len(pts) < 3:
        return pts
    (x0, y0), (x1, y1) = pts[0][1:3], pts[-1][1:3]
    dx, dy = x1 - x0, y1 - y0
    norma = math.hypot(dx, dy) or 1.0
    pior, idx = -1.0, 0
    for i in range(1, len(pts) - 1):
        x, y = pts[i][1:3]
        d = abs(dy * x - dx * y + x1 * y0 - y1 * x0) / norma if (dx or dy) else math.hypot(x - x0, y - y0)
        if d > pior:
            pior, idx = d, i
    if pior <= tol:
        return [pts[0], pts[-1]]
    return rdp(pts[: idx + 1], tol)[:-1] + rdp(pts[idx:], tol)


def trechos_de_anim(tr):
    out, i = [], 0
    while i < len(tr):
        j = i
        while j + 1 < len(tr) and tr[j + 1]["anim"] == tr[i]["anim"] and tr[j + 1]["modo"] == tr[i]["modo"] \
                and (tr[i]["modo"] != "quadro" or tr[j + 1]["f"] == tr[i]["f"]):
            j += 1
        s = tr[i]
        quadros = sorted({x["f"] for x in tr[i:j + 1]})
        desc = f"quadro {s['f']} segurado" if s["modo"] == "quadro" else f"anim correndo (quadros {quadros[0]}–{quadros[-1]})"
        out.append((s["t"], tr[j]["t"], s["anim"], desc, s.get("flip")))
        i = j + 1
    return out


def resume(cena, tol=6.0):
    if cena.get("formato") != FORMATO:
        raise SystemExit("não é uma cena do gravador")
    linhas = [f"Cena: {cena.get('nome') or '(sem nome)'} · jogo {cena.get('jogoVersao')} · cenário {cena.get('bg')} · "
              f"{len(cena.get('tomadas', []))} tomada(s)"]
    atores = {a["id"]: a for a in cena["atores"]}
    linhas.append("Elenco: " + ", ".join(f"{a['ninja']}[{a['id']}] em ({a['x']:.0f},{a['y']:.0f})" for a in cena["atores"]))
    for aid, tr in cena["trilhas"].items():
        a = atores[aid]
        linhas.append(f"\n== {a['ninja']} [{aid}] ({'teu lado' if a['lado'] == 'p' else 'inimigo'}) · {len(tr)} amostras · "
                      f"{tr[0]['t']:.0f}–{tr[-1]['t']:.0f} ms")
        linhas.append("Animação:")
        for t0, t1, anim, desc, flip in trechos_de_anim(tr):
            linhas.append(f"  {t0:7.0f}–{t1:7.0f} ms  {anim}: {desc}{' (virado)' if flip != (a['lado'] == 'e') else ''}")
        linhas.append(f"Trajeto (pontos-chave, tolerância {tol:g} px; chão = pé/sombra no palco 1152x648, ar = altura do pulo):")
        pedacos, atual = [], []
        for s in tr:
            if s.get("salto") and atual:
                pedacos.append(atual)
                atual = []
            atual.append((s["t"], s["x"], s["y"] - s.get("h", 0), s["y"], s.get("h", 0)))
        if atual:
            pedacos.append(atual)
        for n, p in enumerate(pedacos):
            if n:
                linhas.append(f"  -- corte (reposicionado com a gravação pausada) em {p[0][0]:.0f} ms")
            chave = rdp(p, tol)
            for k, (t, x, yv, y, h) in enumerate(chave):
                vel = ""
                if k:
                    t0, x0, yv0, y0, h0 = chave[k - 1]
                    dt = (t - t0) / 1000 or 1e-9
                    vel = f"  ({math.hypot(x - x0, yv - yv0) / dt:.0f} px/s, Δx {x - x0:+.0f} Δchão {y - y0:+.0f} Δar {h - h0:+.0f})"
                linhas.append(f"  {t:7.0f} ms  chão ({x:6.1f}, {y:6.1f})  ar {h:5.1f}{vel}")
    if cena.get("marcas"):
        linhas.append("\nMarcas:")
        for m in cena["marcas"]:
            a = atores.get(m["ator"], {"ninja": "?"})
            linhas.append(f"  {m['t']:7.0f} ms  {m['tipo']} · {a['ninja']}[{m['ator']}]{(' · ' + m['texto']) if m.get('texto') else ''}")
    if cena.get("tomadas"):
        linhas.append("\nTomadas (ordem em que foram gravadas):")
        for tk in cena["tomadas"]:
            linhas.append(f"  #{tk['n']} {atores.get(tk['ator'], {'ninja': '?'})['ninja']}[{tk['ator']}] "
                          f"{tk['t0']:.0f}–{tk['t1']:.0f} ms · velocidade {tk['velRec']}× · {tk['amostras']} amostras")
    return "\n".join(linhas)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    tol = float(sys.argv[sys.argv.index("--tol") + 1]) if "--tol" in sys.argv else 6.0
    with open(sys.argv[1], encoding="utf-8") as f:
        print(resume(json.load(f), tol))
