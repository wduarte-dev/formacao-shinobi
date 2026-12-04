"""Regressões dos pares no jogo, da abertura e do Choque no laboratório."""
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
    # A missão real usa as iniciativas do elenco sem intervenção do Campo de Provas.
    page.evaluate("""() => {
      loadSfx=()=>{}; sleep=async()=>{}; intro=async()=>{};
      placed=[{id:'kaen',row:0,depth:0}]; FOES[0].team=[['iwao',0,0]]; autoP=true;
      window.primeiros=[];
      doSkill=async u=>{primeiros[round-1]??=u.id;};
      startBattle2();
    }""")
    page.wait_for_function("round>=6", timeout=20000)
    assert page.evaluate("primeiros.slice(0,6)") == ["kaen"] * 6
    assert page.locator('#initiative').count() == 0
    # Formação: entrada só depois dos pulsos
    page.reload(); page.wait_for_timeout(800)
    d = page.evaluate("""() => { placed=[{id:'kaen',row:0,depth:0},{id:'iwao',row:1,depth:0},{id:'mizuha',row:2,depth:0},{id:'raiden',row:0,depth:1}];
      show('sForm'); const a=document.getAnimations().filter(x=>x.id==='formation-entry'); return a.map(x=>x.effect.getTiming().delay); }""")
    print("delays entrada:", d)
    assert d and min(d) >= 2000, d
    # Empate entre as iniciativas de Raiden e Keshin em um par.
    page.reload()
    page.evaluate("""() => {
      window.choques=0;
      const tocar=tocaChoque;
      tocaChoque=(...args)=>{choques++; return tocar(...args);};
      provaStart({rounds:1, ai:0, p:[
        {id:'raiden',row:0,depth:0,hp:2},
        {id:'iwao',row:0,depth:1,patch:{iniciativa:120}},
        {id:'fuuka',row:1,depth:1}],
        e:[{id:'keshin',row:0,depth:0,hp:2},
           {id:'poko',row:0,depth:1,patch:{iniciativa:110}}]});
    }""")
    page.wait_for_selector('#resWin:not(.hide)', timeout=45000)
    choque = page.evaluate("""()=>({choques,
      hp:provaEvs.filter(e=>e.cls==='choque').map(e=>e.hp), copia:provaCopia()})""")
    assert choque == {'choques': 1, 'hp': [0, 0], 'copia': []}, choque
    # Jutsu tem prioridade sobre a iniciativa (03/12/2026): JUTSU+JUTSU = os dois soltam; JUTSU+NADA = quem tem jutsu age primeiro
    for ai, esperado in ((1, [['p', 1], ['e', 1]]), (0, [['p', 1], ['e', 0]])):
        page.reload()
        page.evaluate("""ai => {
          window.choques=0; const tocar=tocaChoque; tocaChoque=(...a)=>{choques++; return tocar(...a);};
          kaenDragonJutsu=async R=>{};   // só a regra: sem a cena em vídeo
          provaStart({rounds:1, ai, chakra:{p:100,e:100}, p:[{id:'kaen',row:0,depth:0,mult:9}], e:[{id:'kaen',row:0,depth:0,mult:9}]});
        }""", ai)
        page.wait_for_selector('#resWin:not(.hide)', timeout=45000)
        r = page.evaluate("()=>({choques, acoes:provaEvs.filter(e=>e.k==='acao').map(e=>[e.u[0], e.j])})")
        print("empate com jutsu, ai", ai, r)
        assert r == {'choques': 0, 'acoes': esperado}, r
    browser.close(); server.shutdown()
    assert not errors, errors
print("Iniciativa nas missões, entrada, Choque e prioridade do jutsu conferidos.")
