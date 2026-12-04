"""Regressão do Iwao remasterizado: Forte sincronizado com o contato do soco, derrubado só com poses deitadas,
profundidade da Muralha e limpeza ao sair da luta no meio do jutsu."""
from functools import partial
from pathlib import Path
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
    page.click('#sTitle')
    r = page.evaluate("""async () => {
      const check=(v,m)=>{ if(!v)throw Error(m); };
      run=()=>{}; loadSfx=()=>{}; await kitLoad();
      // 1) atlas: Iwao fora do LOCK, derrubado só com poses deitadas (dano 24: linha 4 = quadros 18-23; 0-1 são as poses no ar)
      check(!LOCK.iwao,'Iwao deve estar fora do LOCK');
      const a=an_of({id:'iwao'});
      check(a.trip&&a.entrada&&a.hop&&a.seals&&a.jutsu&&a.chase,'faltam anims do Iwao remasterizado');
      const kd=a.knockdown[7]; check(kd&&Math.min(...kd)>=20,'o derrubado não pode usar as poses no ar do sheet de dano: '+kd);
      // 2) Forte: o dano cai no contato do soco (pose 14 de 20 = 67%), não aos 50% do default
      check(JSON.stringify(N.iwao.strong.hits)==='[0.67]','Punho de Pedra precisa de hits [.67]: '+JSON.stringify(N.iwao.strong.hits));
      await preloadFx(['iwao','kaen']);
      placed=[{id:'iwao',row:1,depth:1}];
      FOES[foeIx]={...FOES[foeIx],team:[['kaen',1,1]],mult:1}; startBattle2(); round=1; speed=1; Math.random=()=>.5;
      const u=U.p[0], t=U.e[0]; let t0=0, tHit=0;
      const o=TELA.dano; TELA.dano=e=>{ if(e.t===t&&!tHit)tHit=performance.now(); return o(e); };
      const oa=setAnim; setAnim=(x,n,...r)=>{ if(x===u&&n==='atk3'&&!t0)t0=performance.now(); return oa(x,n,...r); };
      curSide='p'; await doSkill(u,u.d.strong,false); setAnim=oa; TELA.dano=o;
      const contato=.67*animMs(u,'atk3'), medido=tHit-t0;
      check(t0&&tHit&&Math.abs(medido-contato)<140,'dano do Forte fora do contato: '+Math.round(medido)+' ms vs '+Math.round(contato)+' ms');
      // 3) Muralha: um Gigante só + uma laje por aliado; sair da luta no meio limpa tudo
      placed=[{id:'iwao',row:1,depth:1},{id:'kaen',row:0,depth:0},{id:'mizuha',row:2,depth:0}];
      await preloadFx(['mizuha']); startBattle2(); round=1; speed=1;
      const iw=U.p[0], quando=()=>document.querySelectorAll('.gg').length;
      const poses=[];
      setAnim=(unit,pose,...args)=>{ if(unit===iw)poses.push(pose); return oa(unit,pose,...args); };
      const abort=doSkill(iw,iw.d.jutsu,true).then(()=>false,e=>{ if(e!==ABORT)throw e; return true; });
      const limite=performance.now()+9000;
      while(!quando()&&performance.now()<limite) await new Promise(requestAnimationFrame);
      check(quando()===1,'a Muralha deve mostrar UM Gigante, achei '+quando());
      check(poses.join(',')==='cast,atk2','a Muralha deve sair do selo direto para o jutsu: '+poses);
      const camada=Number(getComputedStyle(document.querySelector('.gg')).zIndex);
      const [iwao,kaen,mizuha]=U.p;
      check(kaen.z<camada&&iwao.z<camada&&camada<mizuha.z,
        'o Gigante cobre as casas de trás e fica atrás da Mizuha');
      const lajes=[...document.querySelectorAll('.iwao-laje')];
      check(lajes.length===U.p.length,'uma laje por aliado vivo, achei '+lajes.length);
      const camadasLaje=lajes.map(el=>Number(getComputedStyle(el).zIndex));
      check(camadasLaje.every((z,i)=>z===U.p[i].z-1),'cada laje fica logo atrás de seu ninja');
      const camadas=[camada,...camadasLaje,...U.p.map(u=>u.z)];
      check(new Set(camadas).size===camadas.length,'Gigante, lajes e ninjas têm camadas próprias');
      setAnim=oa;
      check(U.p.every(u=>u.v.shield>0),'a Muralha aplica escudo ao time no contato');
      setPaused(true); leave('sMap');
      check(!document.querySelector('.gg,.iwao-laje'),'a saída remove os sprites da Muralha');
      startBattle2();
      check(await abort,'o jutsu não foi cancelado');
      await new Promise(r=>setTimeout(r,80));
      check(!document.querySelector('.gg,.iwao-laje'),'sprites da Muralha sobraram na próxima luta');

      FOES[foeIx].team=[['kaen',1,2],['iwao',1,1],['mizuha',1,0]];
      startBattle2();
      const [fundo,meio,frente]=U.e;
      gigante(U.e);
      const espelhado=document.querySelector('.gg');
      const camadaEspelhada=Number(getComputedStyle(espelhado).zIndex);
      check(fundo.z<meio.z&&meio.z<camadaEspelhada&&camadaEspelhada<frente.z,
        'no lado inimigo, a profundidade desempata ninjas na mesma altura');
      check(espelhado.style.transform==='scaleX(-1)','o Gigante do inimigo mantém o espelhamento');
      return {medido:Math.round(medido), contato:Math.round(contato)};
    }""")
    assert not errors, errors
    browser.close()
    server.shutdown()

print(f"Iwao: Forte no contato ({r['medido']} ms de {r['contato']} ms), derrubado deitado, profundidade da Muralha nos dois lados e limpeza ao abortar.")
