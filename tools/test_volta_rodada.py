"""Confere o replay da rodada anterior pelo atalho R do Modo dev."""
import functools
from threading import Thread

from playwright.sync_api import sync_playwright

from prova import Quiet, ROOT, Server


def batalha(page, origin, voltar):
    page.goto(origin + '/index.html')
    page.evaluate('()=>{dev=true; provaStart({rounds:4});}')
    if voltar:
        page.wait_for_function('round===3 && historicoRodadas[2]', timeout=60000)
        token = page.evaluate('token')
        page.keyboard.press('r')
        assert page.evaluate('token') == token + 1
        assert page.evaluate('historicoRodadas.length') == 2
    page.wait_for_selector('#resWin:not(.hide)', timeout=75000)
    return page.evaluate('()=>({digital:provaDigital(), eventos:provaEvs})')


def main():
    with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch()
        page = browser.new_page(service_workers='block')
        origin = f'http://127.0.0.1:{server.server_port}'
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/')
                   else r.fulfill(status=200, body=''))
        referencia = batalha(page, origin, False)
        replay = batalha(page, origin, True)
        assert replay == referencia
        assert not replay['digital']['copia']
        assert not errors, errors
        browser.close()
        server.shutdown()
    print(f"Voltar rodada reproduziu {len(replay['eventos'])} eventos, hash {replay['digital']['hash']}.")


if __name__ == '__main__':
    main()
