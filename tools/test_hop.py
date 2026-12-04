"""Confere o pulo por código com atlas diferentes, pausa, modo leve e aborto."""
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
        page.evaluate("""() => {
          run=()=>{}; loadSfx=()=>{}; autoLite=()=>{}; lite=false; speed=.25;
          placed=[{id:'kaen',row:0,depth:0},{id:'mizuha',row:1,depth:0},{id:'kazan',row:2,depth:0}];
          startBattle2();
          window.hopEcos=0;
          const observer=new MutationObserver(log=>{
            for(const row of log)for(const el of row.addedNodes)
              if(el.classList?.contains('echo'))hopEcos++;
          });
          observer.observe($('units'),{childList:true});
          const [kaen,mizuha,kazan]=U.p;
          window.ida=[kaen,mizuha,kazan].map(u=>dashTo(u,U.e[0]));
          for(const u of [kaen,mizuha]){
            const [deslocamento,arco]=u.hopMotion;
            const esperada=HOP_SPRITE.has(u.id)&&an_of(u).hop?'hop':'idle';   // remaster: sprite de pulo (hop); Kaen e os antigos: idle + arco em código
            if(u.an!==esperada||deslocamento.effect.getTiming().duration!==760)
              throw Error('ida deve usar '+esperada+' e escalar com a velocidade');
            const quadros=arco.effect.getKeyframes();
            if(!quadros[0].transform.includes('0.93')||!quadros[3].transform.includes('translateY(-10px)'))
              throw Error('arco precisa de 10 px e squash de 7%');
          }
          if(kazan.hopMotion)throw Error('o Kazan é estacionário');
          setPaused(true);
        }""")
        page.wait_for_timeout(320)
        assert page.evaluate("U.p[0].hopMotion.every(a=>a.playState==='paused') && hopEcos===0")
        page.evaluate('()=>setPaused(false)')
        page.wait_for_function("()=>hopEcos===4")
        page.evaluate("""async () => {
          await Promise.all(ida);
          if(U.p.slice(0,2).some(u=>u.hopMotion))throw Error('a ida deve acabar no contato');
          await sleep(200);
          lite=true;
          home(U.p[1]);
          if(U.p[1].hopMotion[0].effect.getTiming().duration!==1000)
            throw Error('a volta deve usar 250 ms escalados');
        }""")
        page.wait_for_function("()=>hopEcos===5")
        page.evaluate('()=>startBattle2()')
        assert page.evaluate("!document.querySelector('.echo') && U.p.every(u=>!u.hopMotion)")
        assert not errors, errors
    except Exception:
        out = Path(mkdtemp(prefix='shinobi-hop-')) / 'falha.png'
        page.screenshot(path=str(out))
        print(f'Captura da falha em {out}')
        raise
    finally:
        browser.close()
        server.shutdown()
print('Pulo por código conferido com Kaen e Mizuha, pausa, modo leve e troca de luta.')
