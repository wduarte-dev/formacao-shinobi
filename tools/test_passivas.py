"""Regressões das passivas data-driven (Onda 8): vidaBaixa, escudoInicio, curaAntes (+ ordem de remoção), esquiva (inclusive de perseguição), limite de 2. Uso: python3 tools/test_passivas.py"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)) as server, sync_playwright() as playwright:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = playwright.chromium.launch()
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    page.evaluate("""async () => {
      const check=(ok,d)=>{if(!ok)throw Error(d);};
      run=()=>{}; loadSfx=()=>{}; placed=[{id:'kaen',row:0,depth:0},{id:'iwao',row:1,depth:0}]; startBattle2(); round=1;
      sleep=async()=>{}; gate=async()=>{}; speed=2; Math.random=()=>.5;
      const a=U.p[0], b=U.p[1], foe=U.e[0];
      const dado=(u,passives)=>{ u.d={...u.d,passives}; };
      // limite de 2 passivas
      dado(a,[{tipo:'vidaBaixa',atk:.5,def:.4},{tipo:'esquiva',pct:10},{tipo:'escudoInicio',pct:.5}]);
      check(passivesOf(a).length===2&&!pas(a,'escudoInicio'),'só 2 passivas valem');
      // vidaBaixa: linear na vida perdida
      a.hp=a.max; check(atkOf(a)===a.atk&&defOf(a)===a.def,'vida cheia: sem bônus');
      a.hp=0; check(Math.abs(atkOf(a)-a.atk*1.5)<1e-6&&Math.abs(defOf(a)-a.def*1.4)<1e-6,'vida zero: +50% atk, +40% def');
      a.hp=a.max/2; check(Math.abs(atkOf(a)-a.atk*1.25)<1e-6,'meia vida: metade do bônus');
      a.hp=a.max;
      // esquiva extra entra no dodgeOf
      const base=dodgeOf(foe); dado(foe,[{tipo:'esquiva',pct:20}]); check(dodgeOf(foe)===base+20,'esquiva extra soma');
      // esquiva de perseguição: pct 100 + perseguicao desvia o elo inteiro
      dado(foe,[{tipo:'esquiva',pct:100,perseguicao:true}]);
      b.d={...b.d,chase:{name:'X',on:'D',cause:'R',mult:.7}}; foe.state='D'; b.chaseUsed=false; const hpF=foe.hp;
      const steps=resolveChain('p',foe,0);
      check(steps.length&&steps[0].connected===false&&foe.hp===hpF,'elo desviado: sem dano e não conecta');
      foe.state=null; dado(foe,[]);
      // escudoInicio na rodada 1
      dado(b,[{tipo:'escudoInicio',pct:.25,rounds:2}]); b.shield=0; round=0; resolveInicioRodada();
      const inicial=Math.round(b.max*.25);
      check(b.shield===inicial,'escudo inicial de 25% da vida');
      hurt(b,20,'atk');
      resolveAcao(b,b.d.jutsu,true);
      const muralha=Math.round(b.atk*b.d.jutsu.shield);
      check(b.shield===inicial-20&&a.shield===muralha,'a Muralha preserva o escudo maior e protege outro aliado');
      for(let i=0;i<3;i++)resolveInicioRodada();
      check(b.shield===inicial-20&&a.shield===muralha,'escudos de passiva e jutsu sobrevivem à passagem de rodadas');
      const hpAntes=a.hp;
      hurt(a,muralha+10,'atk');
      check(a.shield===0&&a.hp===hpAntes-10,'o escudo termina quando o dano consome todo o saldo');
      // ordem de remoção da cura
      const t=U.e[0]; clearStatus(t); t.dot={dmg:1,rounds:2}; t.seal=2; t.burn=2; t.brand=2; t.immob=1;
      check(cleanse(t,1)===1&&!t.immob&&t.seal>0,'1º a sair: imobilidade');
      cleanse(t,2); check(!t.seal&&!t.burn&&t.dot&&t.brand>0,'depois selamento e chamas (veneno e marca ficam)');
      cleanse(t,9); check(!t.dot&&!t.brand,'o resto sai por último');
      // curaAntes: 2x por rodada no menor %, não cura quem está em Chamas, dispersa status
      dado(a,[{tipo:'curaAntes',mult:.5,vezes:2,limpa:1}]); round=3;
      b.hp=1; b.burn=2; b.stunned=false;
      const ate=g=>{ for(const c of g){ if(c.tipo==='acao')break; } };
      ate(resolveVez(a)); check(b.hp===1,'Chamas bloqueiam a cura da passiva');
      b.burn=0; b.seal=2; a.curaR=null; a.hp=a.max/2;
      ate(resolveVez(a)); check(b.hp>1&&b.seal===0,'curou e dispersou status');
      const hpDepois=b.hp; b.hp=1; a.stunned=false; ate(resolveVez(a)); check(b.hp===1,'limite de 2 curas por rodada (já gastou 2)');
    }""")
    assert not errors, errors
    browser.close()
    print("Passivas: limite de 2, vidaBaixa, escudoInicio, curaAntes, esquiva (inclusive de perseguição) e ordem de remoção conferidos. erros: " + (", ".join(errors) if errors else "nenhum"))
