"""RNG com semente: com ?seed=N a mesma luta se repete; sem seed segue sorte normal. Uso: python3 tools/test_semente.py"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import Error as PlaywrightError, sync_playwright

root = Path(__file__).resolve().parents[1]
JS = """async () => {
  run=()=>{}; loadSfx=()=>{}; placed=[{id:'kaen',row:0,depth:0},{id:'iwao',row:1,depth:0}]; startBattle2(); round=1;
  const seq=[0,0,0,0,0,0].map(()=>battleRandom());
  startBattle2(); const seq2=[0,0,0,0,0,0].map(()=>battleRandom());
  return {seed:SEED_URL, seq, seq2};
}"""
with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)) as server, sync_playwright() as playwright:
    Thread(target=server.serve_forever, daemon=True).start()
    errors = []
    base = f"http://127.0.0.1:{server.server_port}/index.html"
    out = []
    for q in ("?seed=123", "?seed=123", "?seed=456", ""):
        for tentativa in range(5):   # o Chromium headless às vezes cai no goto ("Page crashed", instabilidade do ambiente): repete só nesse caso; asserção que falha não repete
            browser = playwright.chromium.launch()   # um navegador por caso
            try:
                page = browser.new_page()
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(base + q)
                out.append(page.evaluate(JS))
                break
            except PlaywrightError as erro:
                if "crash" not in str(erro).lower() and "closed" not in str(erro).lower():
                    raise
            finally:
                browser.close()
        else:
            raise SystemExit("Chromium caiu 5 vezes seguidas")
    a, b, c, d = out
    assert a["seed"] == 123 and d["seed"] is None, out
    assert a["seq"] == a["seq2"] == b["seq"], "mesma semente repete a luta (inclusive entre cargas)"
    assert a["seq"] != c["seq"], "semente diferente muda a luta"
    assert d["seq"] != d["seq2"], "sem seed continua aleatório"
    assert not errors, errors
    print("Semente: mesma semente repete, outra muda, sem seed segue aleatório. erros: nenhum")
