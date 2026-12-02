"""Regressões do Plano geral (Onda 7): relançar genérico, requiresPlan e breakAll. Uso: python3 tools/test_plano_geral.py"""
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
      run=()=>{}; loadSfx=()=>{}; placed=[{id:'mayoi',row:0,depth:0},{id:'iwao',row:1,depth:0}]; startBattle2(); round=1;
      sleep=async()=>{}; gate=async()=>{}; speed=2; Math.random=()=>.5;
      const m=U.p[0], ally=U.p[1], foe=U.e[0];
      // 1) Plano: um por vez; o novo substitui o ativo
      setField(m,3); const f1=fieldA; setField(ally,2); check(fieldA!==f1&&fieldA.owner===ally,'Plano novo substitui o ativo'); clearField();
      // 2) requiresPlan: só arma com Plano ativo; se o Plano acaba, estorna e libera de novo
      const ult={name:'Ult',cost:30,cd:0,target:'all',mult:1,requiresPlan:true};
      chakra.p=100; m.cd=0;
      check(!canPrepareJutsu(m,ult),'sem Plano não arma o ultimate');
      setField(ally,3); check(canPrepareJutsu(m,ult),'com Plano arma');
      check(prepareJutsu(m,ult)&&chakra.p===70,'armou e pagou'); clearField();
      check(!m.armedSkill&&chakra.p===100,'Plano acabou: ultimate estornado');
      // 3) relançar genérico (não estacionário): encerra o Plano do dono e dispara o golpe do recast
      m.d={...m.d,recast:{name:'Estouro',cost:20,cd:2,target:'all',mult:.5,cause:'D'}};
      setField(m,3); check(availableJutsu(m)===m.d.recast,'dono vê o relançamento');
      const hp0=foe.hp; const R=resolveGolpe(m,m.d.recast,true);
      check(fieldA===null,'relançar encerra o Plano'); check(foe.hp<hp0,'e causa dano');
      // 4) breakAll: quebra Plano e dispersa escudo e aura dos dois lados
      setField(ally,3); ally.shield=50; ally.shM=50; ally.shR=2; foe.shield=40; foe.power={dmg:.3,end:9};
      resolveGolpe(m,{name:'Quebra',target:'front',mult:.1,breakAll:true},true);
      check(fieldA===null&&!ally.shield&&!foe.shield&&!foe.power,'breakAll quebra Plano, escudos e buffs dos dois lados');
      // 5) dispel simples não mexe em escudo (comportamento antigo)
      setField(ally,3); foe.shield=40;
      resolveGolpe(m,{name:'Tufão',target:'front',mult:.1,dispel:true},true);
      check(fieldA===null&&foe.shield>0,'dispel simples só quebra o campo');
      // 6) mesmo dono lança de novo (sem recast): renova a duração, mesma cena
      clearField(); setField(ally,3); const fRef=fieldA; fieldA.rounds=1; setField(ally,3);
      check(fieldA===fRef&&fieldA.rounds===3,'relançar sem recast renova o Plano');
      // 7) Plano automático: autoRounds lança sozinho no começo da rodada, sem chakra nem recarga
      clearField(); const jm=m.d.jutsu; m.d={...m.d,jutsu:{...jm,autoRounds:[1,5]}};
      m.alive=true; chakra.p=0; m.cd=0; round=0; resolveInicioRodada(); const c1=chakra.p;
      check(fieldA?.owner===m&&m.cd===0,'rodada 1: Plano automático do Mayoi');
      clearField(); round=1; resolveInicioRodada(); check(!fieldA,'rodada 2: não lança'); round=4; resolveInicioRodada(); check(fieldA?.owner===m,'rodada 5: lança de novo');
    }""")
    assert not errors, errors
    browser.close()
    print("Plano geral: substituição, requiresPlan, relançar genérico e breakAll conferidos. erros: " + (", ".join(errors) if errors else "nenhum"))
