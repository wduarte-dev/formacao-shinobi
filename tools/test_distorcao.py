"""Distorção do Yugami (canvas): solto = contínua, com capuz = só picos, sem canvas sobrando, eco do pulo limpo, nova luta limpa."""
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
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'font' not in m.text.lower() else None)
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin + '/')
               else route.fulfill(status=200, body=''))
    page.goto(origin + '/index.html')
    try:
        page.evaluate("""() => { run=()=>{}; loadSfx=()=>{}; autoLite=()=>{}; lite=false; speed=1;
          placed=[{id:'yugami',row:1,depth:0},{id:'kaen',row:2,depth:0}]; startBattle2(); }""")
        page.wait_for_timeout(1500)
        r = page.evaluate("""async () => {
          const u=U.p[0], k=U.p[1]; const out={};
          out.capuz_sem_canvas=!u.glc && !u.spr.classList.contains('glw');
          out.kaen_sem_canvas=!k.glc;
          glBurst(u,2.4,500); await sleep(260);
          out.pico_cria=!!u.glc && u.spr.classList.contains('glw');
          out.pico_desenha=(()=>{const d=u.glc.getContext('2d').getImageData(0,0,u.glc.width,u.glc.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n>2000;})();
          await sleep(900);
          out.pico_some=!u.glc && !u.spr.classList.contains('glw');
          u.solto=true; setForm(u,true); await sleep(400);
          out.solto_cria=!!u.glc && u.spr.classList.contains('glw');
          out.solto_desenha=(()=>{const d=u.glc.getContext('2d').getImageData(0,0,u.glc.width,u.glc.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n>2000;})();
          setAnim(u,'atk1'); await sleep(100);
          out.golpe_solto_continua=!!u.glc;
          const c=u.spr.cloneNode(true); c.classList.remove('glw'); c.querySelector('.glc')?.remove();
          out.eco_limpo=!c.classList.contains('glw') && !c.querySelector('.glc');
          const alvo=U.e[0];
          warpHit(u,alvo); out.onda_solto_forte=WARPS.length===1&&WARPS[0].p===N.yugami.warp.solto; await sleep(150);
          out.onda_desenha=(()=>{const d=document.getElementById('warp').getContext('2d').getImageData(0,0,384,216).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n>1500;})();
          out.alvo_distorce=!!alvo.glc||!!alvo.glB;
          await sleep(900); out.onda_some=WARPS.length===0 && !document.getElementById('warp').dataset.on;
          out.kaen_sem_onda=(()=>{const n0=WARPS.length; warpHit(k,alvo); return WARPS.length===n0;})();
          u.solto=false; setForm(u,false); await sleep(300);
          warpHit(u,alvo); out.onda_capuz_fraca=WARPS.length===1&&WARPS[0].p===N.yugami.warp.capuz&&WARPS[0].p<N.yugami.warp.solto; await sleep(800);
          u.solto=false; setForm(u,false); await sleep(300);
          out.rehood_limpo=!u.glc && !u.spr.classList.contains('glw');
          u.solto=true; setForm(u,true); await sleep(200);
          startBattle2(); await sleep(1400);
          const n=U.p[0]; out.nova_luta=!document.querySelector('.glc') || n.glc===null || n.spr.contains(n.glc);
          return out;
        }""")
        falhou = [k for k, v in r.items() if not v]
        assert not falhou, f'falhou: {falhou} ({r})'
        assert not errors, errors
        print('distorção ok:', ', '.join(r))
    except Exception:
        out = Path(mkdtemp(prefix='shinobi-dist-')) / 'falha.png'
        page.screenshot(path=str(out))
        print(f'Captura da falha em {out}')
        raise
    finally:
        browser.close()
        server.shutdown()
