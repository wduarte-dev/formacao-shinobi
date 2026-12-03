"""Regressões dos status novos (Selamento, Cegueira, Sono) e do Resistiu. Uso: python3 tools/test_status.py"""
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
      sleep=async()=>{}; gate=async()=>{}; speed=2;
      const a=U.p[0], t=U.e[0];
      // Resistiu: com sorte máxima (0.99) o status pega; com 0 resiste sempre
      const atk={name:'T',target:'front',mult:.1,status:{seal:3,blind:2,sleep:2}};
      pick=()=>t;
      Math.random=()=>.99; await doSkill(a,atk,false);
      check(t.seal===3&&t.blind===2&&t.sleep===2,'status aplicados');
      Math.random=()=>0; clearStatus(t); await doSkill(a,atk,false);
      check(!t.seal&&!t.blind&&!t.sleep,'resistiu a tudo');
      check(resOf({id:'iwao'})===30&&resOf({id:'mayoi'})===10&&resOf({id:'utsushic'})===20,'tabela de resistência');
      // Sono acorda com dano físico, mas não com dano de DoT
      Math.random=()=>.99; t.sleep=2; hurt(t,5,'dot'); check(t.sleep===2,'DoT não acorda');
      hurt(t,5,''); check(t.sleep===0,'dano físico acorda');
      // morte limpa
      t.seal=t.blind=t.sleep=2; hurt(t,99999,''); check(!t.seal&&!t.blind&&!t.sleep,'morte limpa status');
      // ---- lote 2: Imobilidade, Confusão, Marca, Chamas, veneno acumulável ----
      const T=U.e[1]||U.e[0]; Math.random=()=>.99;
      const fresh=(u)=>{ u.hp=u.max; u.alive=true; clearStatus(u); u.dot=null; u.state=null; u.stunned=false; };
      fresh(t);
      // Marca: Defesa −30% (dano sobe) e Resistência −30% (RES 30 -> 21)
      const d0=damageRoll(100,t.def,1,1,1,1,1,.5); t.brand=2;
      check(damageRoll(100,t.brand>0?t.def*.7:t.def,1,1,1,1,1,.5)>d0,'marca reduz a defesa');
      t.res=30; Math.random=()=>.25; t.brand=0; const r0=tryStatus(t); t.brand=2; const r1=tryStatus(t);
      check(!r0&&r1,'marca derruba a resistência (25 resiste sem marca, passa com marca)'); t.brand=0;
      Math.random=()=>.99;
      // status novos pelo sk.status e limpeza na morte
      pick=()=>t; await doSkill(a,{name:'T2',target:'front',mult:.1,status:{immob:1,conf:2,brand:2,burn:3}},false);
      check(t.immob===1&&t.conf===2&&t.brand===2&&t.burn===3,'status novos aplicados');
      hurt(t,99999,''); check(!t.immob&&!t.conf&&!t.brand&&!t.burn,'morte limpa status novos');
      fresh(t);
      // Imobilidade: perde a ação e não persegue
      t.immob=1; check(!canChase(t,t.d.chase?.on||'D'),'imobilizado não persegue');
      let g=resolveVez(t), avisos=[], acoes=0; for(const c of g){ if(c.tipo==='aviso')avisos.push(c.texto); if(c.tipo==='acao')acoes++; }
      check(acoes===0&&avisos.includes('Imobilizado')&&!t.immob,'imobilizado perde a ação e o status expira');
      // Marca expira no início; Chamas esperam o encerramento da rodada inteira.
      fresh(t); t.shield=0; aplicaChamas(a,t,2); t.brand=1; const hpB=t.hp;
      round=1; resolveInicioRodada(); mostra(t);
      check(t.hp===hpB&&t.burn===2&&t.brand===0,'somente a Marca expira no começo da rodada');
      const fechamento=adianta(resolveFimRodada);
      check(t.hp===hpB-47&&t.burn===1,'Chamas tiram 35% do Dano Elemental do atacante no fim da rodada');
      check(t.v.hp===hpB,'a vista espera a marca da queimadura');
      tocaAte(fechamento.at(-1).n);
      check(t.v.hp===t.hp&&t.v.burn===1,'o tocador mostra dano e duração no fechamento');

      fresh(t); t.hp=1; aplicaChamas(a,t,1);
      resolveFimRodada();
      check(!t.alive&&!t.burn&&!t.burnDmg,'uma queimadura letal limpa o status');
      const ally=U.p[0], iwao=U.p[1]; fresh(ally); ally.hp=1; aplicaChamas(iwao,ally,2);
      resolveAcao(U.p[1]||ally,{name:'H',target:'allies',heal:2},false);
      check(ally.hp===1,'chamas bloqueiam a cura');
      const snapshot=capturaCombate();
      limpaChamas(ally);
      restauraCombate(snapshot);
      check(ally.burn===2&&ally.burnDmg===19,'a previsão e o retorno de rodada preservam a duração e o dano do tier 3');
      limpaChamas(ally);

      const healed=U.p[1];
      fresh(healed); healed.hp=1;
      ally.dot={el:'Fogo',dmg:20,rounds:2};
      healed.dot={el:'Veneno',dmg:20,rounds:2};
      mostra(ally); mostra(healed);
      const healTexts=[];
      const originalFl=fl;
      fl=(who,text,style,...args)=>{
        if(style==='heal')healTexts.push([who,text]);
        return originalFl(who,text,style,...args);
      };
      try{ await doSkill(healed,N.mizuha.jutsu,false); }finally{ fl=originalFl; }
      check(ally.hp===1&&healed.hp>1,'o fogo bloqueia a cura enquanto o veneno permite');
      check(ally.v.burn===2&&!ally.v.dot&&healed.v.dot&&!healed.v.burn,'HUD usa a indicação de Chamas para DoT de fogo');
      check(healTexts.length===1&&healTexts[0][0]===healed,'só quem recebe cura ganha texto de cura');
      const caster=mkUnit('kazan','e',0,0,0,1.5,{...N.kazan,danoElemental:200});
      const brasas=N.kazan.recast.dot;
      check(danoElementalOf({...a,d:{atk:a.d.atk}})===a.atk,'ficha legada herda Ataque');
      check(criaDot(caster,brasas,'Fogo',2).dmg===Math.round(300*brasas.mult), 'o fogo escala com o atributo da ficha e o multiplicador da unidade');
      check(criaDot(caster,brasas,'Veneno',2).dmg===Math.round(caster.atk*brasas.mult), 'veneno mantém o cálculo existente');
      const hpFogo=ally.hp=ally.max, hpVeneno=healed.hp=healed.max;
      ally.shield=healed.shield=0;
      resolveInicioRodada();
      check(ally.hp===hpFogo&&healed.hp===hpVeneno-20,'só o DoT de veneno é aplicado na abertura');
      const hitsAntes={...hitsR}, ladoAntes=curSide;
      resolveFimRodada();
      check(ally.hp===hpFogo-20&&ally.dot?.rounds===1&&healed.hp===hpVeneno-20,'só o DoT de fogo é aplicado no fechamento');
      check(hitsR.p===hitsAntes.p&&hitsR.e===hitsAntes.e&&curSide===ladoAntes,'DoT não altera hits ou a prioridade do último lado a agir');
      resolveFimRodada();
      check(!ally.dot&&!duracaoChamas(ally),'a cura volta a ser permitida quando o fogo expira');
      ally.dot=null; healed.dot=null;
      // Confusão: comum de alvo único acerta aliado; jutsu e perseguição bloqueados
      fresh(a); a.conf=2; check(!canChase(a,'D'),'confuso não persegue');
      const mate=U.p[1]; fresh(mate); const R=resolveGolpe(a,{name:'N',target:'front',mult:.5,cause:'D',hits:[0]},false);
      hitsR={p:0,e:0}; curSide=a.side; const R2=resolveGolpe(a,{name:'N',target:'front',mult:.5,hits:[0]},false);
      check(R.main===mate&&!R.ko&&mate.state===null,'confuso ataca aliado, sem estado');
      check(hitsR[a.side]===0,'golpe em aliado não soma no contador de hits');
      // veneno acumulável: 1→4 níveis, teto 4, dano = base × níveis
      const b1={dmg:10,rounds:3,el:'Veneno'}; let dt=stackDot(null,b1,4);
      check(dt.lv===1&&dt.dmg===10,'1º nível'); dt=stackDot(dt,b1,4); check(dt.lv===2&&dt.dmg===20,'2º nível');
      dt=stackDot(dt,b1,4); dt=stackDot(dt,b1,4); dt=stackDot(dt,b1,4); check(dt.lv===4&&dt.dmg===40,'teto de 4 níveis');
    }""")
    assert not errors, errors
    browser.close()
    print("erros: " + (", ".join(errors) if errors else "nenhum"))
