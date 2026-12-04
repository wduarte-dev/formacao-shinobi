"""Rasteira (L): sem a anim 'trip', segura o 1º quadro do derrubado no ar; o derrubado (D) reinicia a anim e deita no chão."""
from functools import partial
from pathlib import Path
from tempfile import mkdtemp
from threading import Thread

from playwright.sync_api import sync_playwright

from prova import Quiet, ROOT, Server


with Server(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch()
    page = browser.new_page(service_workers='block', viewport={'width': 1152, 'height': 648})
    origin = f'http://127.0.0.1:{server.server_port}'
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin + '/')
               else route.fulfill(status=200, body=''))
    page.goto(origin + '/index.html')
    try:
        page.evaluate("""() => { run=()=>{}; loadSfx=()=>{}; autoLite=()=>{}; lite=false; speed=1;
          placed=[{id:'yugami',row:1,depth:0},{id:'keshin',row:2,depth:0}]; startBattle2(); }""")
        page.wait_for_timeout(1500)
        r = page.evaluate("""async () => {
          const out={}, y=U.p[0], k=U.p[1], a=U.e[0];
          await knock(y,'L',true); await sleep(900);
          out.l_segura_quadro0=y.an==='knockdown'&&y.pin===true&&y.frame===0&&y.off.y<0;
          await knock(y,'D',true); await sleep(1200);
          out.d_toca_deitado=y.an==='knockdown'&&!y.pin&&y.frame>0;
          out.sem_trip=!an_of(y).trip;
          await knock(k,'L',true); await sleep(500);
          out.outros_tambem=k.an==='knockdown'&&k.pin===true&&k.off.y<0;
          y.off.y=0; setBattleOff?.();
          return out; }""".replace("setBattleOff?.();", ""))
        falhou = [n for n, v in r.items() if not v]
        assert not falhou, f'falhou: {falhou} ({r})'
        assert not errors, errors
        print('rasteira ok:', ', '.join(r))
    except Exception:
        out = Path(mkdtemp(prefix='shinobi-rasteira-')) / 'falha.png'
        page.screenshot(path=str(out))
        print(f'Captura da falha em {out}')
        raise
    finally:
        browser.close()
        server.shutdown()
