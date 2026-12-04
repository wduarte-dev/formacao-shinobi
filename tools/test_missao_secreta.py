"""Missão lateral do Yugami + secreta: gatilho (vencer com até 3 ninjas), save, mapa, boss com bônus, Vulto e liberação do Yugami."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1152, "height": 648})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    page.wait_for_timeout(800)
    r = page.evaluate("""async () => {
      const out={};
      // 1. disponibilidade: sem nada, só a missão 1; lateral após 2 vencidas; secreta só depois de revelada
      unlocked=0; secret=false; dev=false; sideDone=[];
      out.a=[0,1,2,3,4,5,6].map(foeAvail);
      unlocked=2; out.b=[5,6].map(foeAvail);
      secret=true; out.c=foeAvail(6);
      secret=false; dev=true; out.dev=foeAvail(6); dev=false;
      // 2. Yugami trancado até vencer a secreta; save ida e volta
      own=[]; out.lockY=!have('yugami');
      unlocked=2; sideDone=[5]; secret=true; save(); const s=readSave(); out.save=[s.unlocked,s.sideDone,s.secret];
      // save antigo (sem os campos novos) continua válido
      out.legado=normalizeSave({schema:1,placed:[],unlocked:3},false).secret===false&&normalizeSave({unlocked:99},false).unlocked===LIN-1;
      out.sideInvalido=normalizeSave({sideDone:[0,5,99,'x']},false).sideDone;
      // 3. boss: bônus de vida/dano só do Yugami da secreta; Vultos com o mult da missão
      placed=[{id:'kaen',row:0,depth:0},{id:'iwao',row:1,depth:0}]; foeIx=6; startBattle2();
      const y=U.e.find(u=>u.id==='yugami'), v=U.e.filter(u=>u.id==='vulto');
      out.boss=[y.max===Math.round(N.yugami.hp*3.5), Math.abs(y.atk-N.yugami.atk*1.25)<1e-6, v.length, v[0].max===N.vulto.hp];
      // lateral: Yugami normal (sem bônus)
      foeIx=5; startBattle2(); const y2=U.e.find(u=>u.id==='yugami'); out.lateral=[y2.max===Math.round(N.yugami.hp*1.05), U.e.length];
      return out; }""")
    print(r)
    assert r['a'] == [True, False, False, False, False, False, False], r['a']
    assert r['b'] == [True, False] and r['c'] is True and r['dev'] is True, r
    assert r['lockY'] and r['save'] == [2, [5], True] and r['legado'] and r['sideInvalido'] == [5], r
    assert r['boss'] == [True, True, 2, True] and r['lateral'] == [True, 4], r
    # 4. fluxo de vitória (a luta acaba sozinha: inimigos zerados). Sem save novo, uma vitória por cenário.
    def vence(foe, n):
        page.reload(); page.wait_for_timeout(600); page.set_default_timeout(60000)
        page.evaluate("""([foe,n]) => {
          const ids=['kaen','iwao','mizuha','raiden'].slice(0,n);
          unlocked=2; secret=false; sideDone=[]; own=[]; dev=false; save();
          placed=ids.map((id,i)=>({id,row:i%3,depth:i>2?1:0})); foeIx=foe; startBattle2(); speed=16;
          for(const u of U.e){u.alive=false; u.hp=0;} }""", [foe, n])
        page.wait_for_selector('#resWin:not(.hide)', timeout=60000)
        return page.evaluate("()=>({secret,own:[...own],sideDone:[...sideDone],unlocked,txt:$('ovQ').textContent})")
    a = vence(5, 3); print('lateral com 3:', a)
    assert a['secret'] is True and a['sideDone'] == [5] and a['unlocked'] == 2 and 'secreta' in a['txt'], a
    b = vence(5, 4); print('lateral com 4:', b)
    assert b['secret'] is False and b['sideDone'] == [5] and 'secreta' not in b['txt'], b
    c = vence(6, 2); print('secreta:', c)
    assert c['own'] == ['yugami'] and c['sideDone'] == [6] and 'Yugami desbloqueado' in c['txt'], c
    browser.close(); server.shutdown()
    assert not errors, errors
    print("Missão secreta: disponibilidade, save, boss e Vulto conferidos e fluxo de vitória conferidos.")
