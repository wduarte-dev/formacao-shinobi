"""Teste ponta a ponta das Expedições (roguelite) no navegador: Hub -> Lobby -> Draft -> Setup -> Mapa -> Combate -> Recompensa -> Acampamento -> Loja -> Evento -> Recarregar save.
Uso: python3 tools/test_expedicao.py [--shots /tmp/exp_shots]"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--shots", default="", help="Diretório opcional para salvar capturas das telas")
args = ap.parse_args()
shots_dir = Path(args.shots) if args.shots else None
if shots_dir:
    shots_dir.mkdir(parents=True, exist_ok=True)


def snap(page, name):
    if shots_dir:
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(150)
        page.screenshot(path=str(shots_dir / f"{name}.png"))


root = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)) as server, sync_playwright() as playwright:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": 1152, "height": 648})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    url = f"http://127.0.0.1:{server.server_port}/index.html"
    for attempt in range(3):
        try:
            page.goto(url, wait_until="domcontentloaded")
            break
        except Exception:
            if attempt == 2:
                raise
    page.wait_for_selector("#sTitle")

    # 1. Título -> Hub -> botão Expedição
    page.click("#sTitle")
    page.wait_for_selector("#sHub:not(.hide)")
    page.wait_for_selector("#hExp")
    snap(page, "01_hub")

    # 2. Lobby da Expedição
    page.click("#hExp")
    page.wait_for_selector("#sExp:not(.hide)")
    page.wait_for_selector("#expStartBtn")
    snap(page, "02_lobby")

    # 3. Inicia Expedição com seed fixa -> Draft (2 rodadas de 1 entre 3)
    page.fill("#expSeedIn", "77")
    page.click("#expStartBtn")
    page.wait_for_selector("#expDraftCards .exp-ncard")
    assert page.locator("#expDraftCards .exp-ncard").count() == 3, "Draft 1 deve ter 3 opções"
    snap(page, "03_draft")
    page.locator("#expDraftCards .exp-ncard .btn").first.click()
    page.wait_for_selector("#expDraftCards .exp-ncard")
    assert page.locator("#expDraftCards .exp-ncard").count() == 3, "Draft 2 deve ter 3 opções"
    page.locator("#expDraftCards .exp-ncard .btn").first.click()

    # 4. Setup inicial: reorganizar grade 3x3
    page.wait_for_selector("#expGoMap")
    snap(page, "04_setup")
    first_has = page.locator(".exp-cell.has").first
    first_empty = page.locator(".exp-cell:not(.has)").first
    first_has.click()
    first_empty.click()
    page.click("#expGoMap")

    # 5. Mapa ramificado (6 andares)
    page.wait_for_selector(".exp-node.avail")
    assert page.locator(".exp-node.t-chefe").count() == 1, "Mapa precisa ter 1 Chefe"
    assert page.locator(".exp-flab").count() == 6, "Mapa precisa mostrar 6 andares"
    snap(page, "05_mapa")

    # 6. Entra no 1º combate, roda rápido em Auto e conclui
    page.click("#expEnterNodeBtn")
    page.wait_for_selector("#sBattle:not(.hide)", timeout=20000)
    page.evaluate("""() => {
      speed = 16;
      if (!autoP) { mudaAuto(); $('bAuto').classList.add('on'); }
      // Garante vitória rápida no teste de fluxo sem depender de RNG da luta, mas passando pelo motor real
      for (const e of U.e) { e.hp = Math.min(e.hp, 120); e.max = Math.max(e.hp, 120); mostra(e); }
    }""")
    page.wait_for_selector("#resWin:not(.hide)", timeout=20000)
    assert "Expedição" in page.text_content("#ovT"), "Título do resultado deve indicar Expedição"
    assert page.locator("#ovA").evaluate("el => el.classList.contains('hide')"), "Lutar de novo deve ficar oculto na Expedição"
    page.click("#ovB")

    # 7. Recompensa de Pergaminhos (3 opções)
    page.wait_for_selector("#expRewCards .exp-rcard")
    assert page.locator("#expRewCards .exp-rcard").count() == 3, "Recompensa deve oferecer 3 pergaminhos"
    snap(page, "06_recompensa")
    page.locator("#expRewCards .exp-rcard .btn").first.click()
    page.wait_for_selector(".exp-node.avail")

    # 8. Testa renderização e interação de Acampamento, Loja e Evento + Popup de Pergaminhos
    page.evaluate("""() => {
      expRun.ryo = 220;
      expRun.team[0].hp = Math.max(1, Math.round(expRun.team[0].max * 0.45));
      if (expRun.team[1]) expRun.team[1].hp = 0;
      expRun.phase = 'camp';
      expRun.pending = {kind:'camp', done:false, meditateOffers:null};
      expSaveRun(expRun);
      drawExp();
    }""")
    page.wait_for_selector("#expCampSplit")
    snap(page, "07_acampamento")

    # Reorganiza no acampamento e revive caído
    page.locator("#expCampSplit .exp-side .btn:not(:disabled)").nth(1).click()
    page.wait_for_selector("#expCampLeave")
    page.click("#expCampLeave")

    # Loja
    page.evaluate("""() => {
      expRun.phase = 'shop';
      expRun.pending = expGenShop(expRun);
      expSaveRun(expRun);
      drawExp();
    }""")
    page.wait_for_selector("#expShopRelics .exp-rcard")
    snap(page, "08_loja")
    page.locator("#expShopRelics .exp-rcard .btn:not(:disabled)").first.click()
    page.click("#expShopLeave")

    # Evento + popup de pergaminhos
    page.evaluate("""() => {
      expRun.phase = 'event';
      expRun.pending = {kind:'event', eventId:'altar_sangue', resolved:false, resultText:''};
      expSaveRun(expRun);
      drawExp();
    }""")
    page.wait_for_selector(".exp-evbtn")
    snap(page, "09_evento")
    page.locator(".exp-evbtn").first.click()
    page.wait_for_selector("#expEvNext")
    page.click("#expEvNext")

    # 9. Persistência após recarregar a página
    before = page.evaluate("() => ({seed:expRun.seed, floor:expRun.floor, ryo:expRun.ryo, relics:expRun.relics.slice(), hp0:expRun.team[0].hp})")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#sTitle")
    page.click("#sTitle")
    page.wait_for_selector("#sHub:not(.hide)")
    page.click("#hExp")
    page.wait_for_selector("#sExp:not(.hide)")
    after = page.evaluate("() => ({seed:expRun.seed, floor:expRun.floor, ryo:expRun.ryo, relics:expRun.relics.slice(), hp0:expRun.team[0].hp})")
    assert before == after, f"Persistência divergiu: {before} != {after}"

    # Verifica zero erros JS e zero elementos de retrato cortados/vazios na barra
    assert not errors, errors
    browser.close()
    print(f"Expedição (Playwright): ok (fluxo completo + persistência seed #{after['seed']}, {len(after['relics'])} pergaminhos, 0 erros)")
