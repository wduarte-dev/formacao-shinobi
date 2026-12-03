"""Gravador do Laboratório no navegador: grava com mouse/teclado de verdade e confere a cena.
Uso: python3 tools/lab/test_gravador.py [--print pasta]   (sai com erro se algo falhar)"""
import json
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
pasta_print = Path(sys.argv[sys.argv.index("--print") + 1]) if "--print" in sys.argv else None


class Silencioso(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def para_tela(page, x, y):
    """coordenada do palco (1152x648) -> pixel da página"""
    r = page.evaluate("(()=>{const b=document.getElementById('palco').getBoundingClientRect();return [b.left,b.top,b.width,b.height]})()")
    return r[0] + x * r[2] / 1152, r[1] + y * r[3] / 648


falhas = []
def confere(cond, msg):
    if not cond:
        falhas.append(msg)


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Silencioso, directory=root)) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1600, "height": 900})
    erros = []
    page.on("pageerror", lambda e: erros.append(str(e)))
    page.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    page.goto(f"http://127.0.0.1:{server.server_port}/tools/lab/gravador.html")
    page.wait_for_function("window.LAB && [...document.querySelectorAll('#quadros canvas')].length>0")
    page.wait_for_timeout(600)

    ini = page.evaluate("LAB.V.cena.atores.map(a=>a.id+':'+a.ninja).join(',')")
    confere(ini == "p11:raiden,p00:vulto,p20:vulto,p12:vulto,e10:vulto,e01:vulto,e21:vulto,e12:vulto", "palco padrão errado: " + ini)
    confere(page.evaluate("LAB.V.armado") == "p11", "Raiden não começou escolhido")

    # escolhe o Raiden clicando nele
    rx, ry = page.evaluate("(()=>{const e=LAB.estado('p11',0);return [e.x,e.y]})()")
    page.mouse.click(*para_tela(page, rx, ry - 50))
    confere(page.evaluate("LAB.V.armado") == "p11", "clique não escolheu o Raiden")

    # 1ª tomada: hop até o inimigo da frente, troca de anim, pausa, quadro segurado + reposiciona (salto), contato
    page.keyboard.press("r")
    ex, ey = page.evaluate("(()=>{const e=LAB.estado('e10',0);return [e.x,e.y]})()")
    page.mouse.move(*para_tela(page, rx, ry - 50))
    page.mouse.down()
    page.keyboard.down("Shift")              # Shift = pulo: o arco vira altura, o chão (sombra) não muda
    for i in range(1, 21):
        k = i / 20
        page.mouse.move(*para_tela(page, rx + (ex - 70 - rx) * k, ry - 50 - 120 * (1 - (2 * k - 1) ** 2)))
        page.wait_for_timeout(25)
    page.keyboard.up("Shift")
    page.mouse.up()
    page.keyboard.press("2")                 # 2ª anim da lista (golpe)
    page.wait_for_timeout(250)
    page.keyboard.press(" ")                 # pausa SEM sair da gravação
    t_pausa = page.evaluate("LAB.V.t")
    page.keyboard.press("ArrowRight")        # segura um quadro
    page.mouse.move(*para_tela(page, ex - 60, ey - 50)); page.mouse.down()
    page.mouse.move(*para_tela(page, ex - 40, ey - 50)); page.mouse.up()
    page.wait_for_timeout(200)
    confere(abs(page.evaluate("LAB.V.t") - t_pausa) < 0.01, "o tempo andou com a gravação pausada")
    page.keyboard.press(" ")                 # continua
    page.wait_for_timeout(200)
    page.keyboard.press("c")
    page.wait_for_timeout(150)
    page.keyboard.press("r")

    c = page.evaluate("LAB.V.cena")
    tr = c["trilhas"].get("p11", [])
    confere(len(tr) > 20, f"poucas amostras gravadas ({len(tr)})")
    confere(any(s.get("salto") for s in tr), "reposicionar na pausa não virou salto")
    confere(any(s["modo"] == "quadro" for s in tr), "quadro segurado não foi gravado")
    confere(len({s["anim"] for s in tr}) >= 2, "troca de animação não foi gravada")
    confere(any(m["tipo"] == "contato" and m["ator"] == "p11" for m in c["marcas"]), "marca de contato faltando")
    confere(len(c["tomadas"]) == 1, "tomada não registrada")
    confere(all(tr[i]["t"] <= tr[i + 1]["t"] for i in range(len(tr) - 1)), "amostras fora de ordem")
    pulo = [x for x in tr if x.get("h", 0) > 0]
    confere(max((x["h"] for x in pulo), default=0) > 80, "Shift+arrastar não virou altura")
    confere(all(abs(x["y"] - ry) < 0.5 for x in pulo), "no pulo o chão (y) mudou; devia mudar só a altura")
    confere(tr[-1]["x"] > rx + 200, f"o Raiden não andou até o inimigo (x final {tr[-1]['x']:.0f})")
    confere(page.evaluate("LAB.M.valida(LAB.V.cena).length") == 0, "cena gravada não passa no valida")

    # 2ª camada: o Vulto da frente voa enquanto a trilha do Raiden toca
    page.evaluate("LAB.V.armado='e10'; LAB.V.t=%f" % (t_pausa,))
    page.keyboard.press("r")
    page.mouse.move(*para_tela(page, ex, ey - 50)); page.mouse.down()
    for i in range(1, 11):
        page.mouse.move(*para_tela(page, ex + 15 * i, ey - 50 - 12 * i)); page.wait_for_timeout(25)
    page.mouse.up(); page.keyboard.press("r")
    c = page.evaluate("LAB.V.cena")
    confere(len(c["trilhas"].get("e10", [])) > 5, "camada do Vulto não gravou")
    confere(len(c["trilhas"]["p11"]) == len(tr), "gravar o Vulto mexeu na trilha do Raiden")

    # reprodução determinística: a mesma cena dá o mesmo estado em qualquer t, inclusive depois de exportar/importar
    estados = "JSON.stringify([0,100,333,t_,t_+50,900,5000].map(t=>[LAB.estado('p11',t),LAB.estado('e10',t)]))".replace("t_", str(t_pausa))
    a1 = page.evaluate(estados)
    page.evaluate("LAB.abre(JSON.parse(JSON.stringify(LAB.V.cena)))")
    confere(page.evaluate(estados) == a1, "reabrir a cena mudou a reprodução")

    # punch-in: regravar um pedaço do Raiden não apaga o resto
    antes = page.evaluate("LAB.V.cena.trilhas.p11.length")
    page.evaluate("LAB.V.armado='p11'; LAB.V.t=100")
    page.keyboard.press("r"); page.wait_for_timeout(120); page.keyboard.press("r")
    depois = page.evaluate("LAB.V.cena.trilhas.p11")
    confere(len(depois) > 0 and depois[-1]["t"] == tr[-1]["t"], "punch-in apagou o fim da trilha")
    page.keyboard.press("Control+z")
    confere(page.evaluate("LAB.V.cena.trilhas.p11.length") == antes, "Ctrl+Z não desfez a regravação")

    # lock: com ele ligado, escolher anim SEGURA o quadro; desfazer/refazer funcionam GRAVANDO
    page.evaluate("LAB.V.armado='p11'; LAB.V.t=2500")
    page.keyboard.press("r")
    pose0 = page.evaluate("({...LAB.V.rec.pose})")
    page.keyboard.press("l")
    confere(page.evaluate("LAB.V.lock") is True, "L não ligou o lock")
    page.keyboard.press("3")
    p1 = page.evaluate("({...LAB.V.rec.pose})")
    confere(p1["modo"] == "quadro" and p1["f"] == 0 and p1["anim"] == "strong", f"lock não segurou o quadro: {p1}")
    page.keyboard.press("ArrowRight")
    confere(page.evaluate("LAB.V.rec.pose.f") == 1, "seta não avançou o quadro segurado")
    page.keyboard.press("Control+z")
    confere(page.evaluate("LAB.V.rec.pose.f") == 0, "Ctrl+Z gravando não desfez o quadro")
    page.keyboard.press("Control+z")
    p2 = page.evaluate("({...LAB.V.rec.pose})")
    confere(p2["anim"] == pose0["anim"] and p2["f"] == pose0["f"], f"Ctrl+Z gravando não desfez a animação: {p2}")
    page.keyboard.press("Control+y")
    confere(page.evaluate("LAB.V.rec.pose.anim") == "strong", "Ctrl+Y gravando não refez a animação")
    page.keyboard.press("l")                                  # desliga NO MEIO da gravação
    page.keyboard.press("2")
    confere(page.evaluate("LAB.V.rec.pose.modo") == "anim", "com o lock desligado a anim devia rodar sozinha")
    x0 = page.evaluate("LAB.V.rec.pose.x")
    px, py = para_tela(page, x0, page.evaluate("LAB.V.rec.pose.y") - 50)
    page.mouse.move(px, py); page.mouse.down(); page.mouse.move(px + 60, py); page.mouse.move(px + 120, py); page.mouse.up()
    confere(page.evaluate("LAB.V.rec.pose.x") > x0 + 50, "arrasto gravando não andou")
    page.keyboard.press("Control+z")
    confere(abs(page.evaluate("LAB.V.rec.pose.x") - x0) < 0.5, "Ctrl+Z não desfez o arrasto inteiro")
    page.keyboard.press("r")
    page.keyboard.press("Control+z")                          # fora da gravação volta a desfazer a cena
    confere(page.evaluate("LAB.V.rec") is None, "ficou gravando")

    # ver sprite: janelinha toca a anim escolhida, não grava nada
    antes = page.evaluate("JSON.stringify(LAB.V.cena.trilhas)")
    page.keyboard.press("v")
    page.wait_for_timeout(350)
    confere(page.evaluate("document.getElementById('prevBox').hidden") is False, "janelinha não abriu")
    pix = page.evaluate("(()=>{const c=document.getElementById('prev'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>120)n++;return n})()")
    confere(pix > 200, f"janelinha vazia ({pix} pixels claros)")
    page.keyboard.press("v")
    confere(page.evaluate("document.getElementById('prevBox').hidden") is True, "janelinha não fechou")
    confere(page.evaluate("JSON.stringify(LAB.V.cena.trilhas)") == antes, "visualizar mexeu nas trilhas")

    # ficha: mostra o que o ninja escolhido persegue e causa, lido do jogo
    page.evaluate("LAB.V.armado='p11'; LAB.painelFicha()")
    ficha = page.evaluate("document.getElementById('ficha').innerText")
    for esperado in ("Gancho Relâmpago", "R (Repelido)", "V (Voo)", "Lâmina Trovão"):
        confere(esperado in ficha, f"ficha do Raiden sem '{esperado}'")
    page.evaluate("LAB.V.armado='p00'; LAB.painelFicha()")
    confere("Vulto" in page.evaluate("document.getElementById('ficha').innerText"), "ficha do Vulto vazia")
    page.evaluate("LAB.V.armado='p11'; LAB.painelFicha()")

    if pasta_print:
        pasta_print.mkdir(parents=True, exist_ok=True)
        page.evaluate("LAB.V.armado='p11'; LAB.V.t=%f" % (t_pausa - 150,))
        page.wait_for_timeout(300)
        page.screenshot(path=str(pasta_print / "gravador.png"))
        (pasta_print / "cena_teste.json").write_text(json.dumps(page.evaluate("LAB.V.cena"), ensure_ascii=False, indent=1), encoding="utf-8")

    confere(not erros, "erros no console: " + " | ".join(erros[:5]))
    browser.close()

if falhas:
    print("test_gravador: FALHOU\n - " + "\n - ".join(falhas))
    sys.exit(1)
print("test_gravador: ok")
