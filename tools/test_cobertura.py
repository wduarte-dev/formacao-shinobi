#!/usr/bin/env python3
"""Teste global de cobertura de tela: varre cenários, Planos, cortinas, overlays, cut-in,
vídeos cinematográficos (#kdv/.stage-cover) e tela de carregamento em várias proporções,
falhando se qualquer cena deixar borda/fundo vazando no palco 1152x648 ou nas laterais."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import mkdtemp
from threading import Thread

from playwright.sync_api import sync_playwright

from qa_retratos import QuietHandler

ROOT = Path(__file__).resolve().parents[1]

VIEWPORTS = [
    ('16_9', 1152, 648),
    ('phone_20_9', 932, 430),
    ('wide_1366', 1366, 640),
    ('ultra_1920', 1920, 720),
    ('ipad_4_3', 1024, 768),
    ('portrait', 390, 844),
]

CHECK_RECT_JS = """(selector) => {
  const el = document.querySelector(selector);
  if (!el) return {ok: false, reason: 'elemento ausente: ' + selector};
  const r = el.getBoundingClientRect();
  const s = $('stage').getBoundingClientRect();
  const cs = getComputedStyle(el);
  if (cs.display === 'none') return {ok: false, reason: 'oculto: ' + selector};
  // Deve cobrir 100% do palco 1152x648 E 100% da largura visível do viewport (laterais estendidas)
  const wantLeft = Math.min(0, s.left);
  const wantRight = Math.max(innerWidth, s.right);
  const wantTop = s.top;
  const wantBottom = s.bottom;
  const tol = 1.5;
  const coversX = r.left <= wantLeft + tol && r.right >= wantRight - tol;
  const coversY = r.top <= wantTop + tol && r.bottom >= wantBottom - tol;
  return {
    ok: coversX && coversY,
    coversX, coversY,
    rect: {l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1)},
    want: {l: +wantLeft.toFixed(1), t: +wantTop.toFixed(1), r: +wantRight.toFixed(1), b: +wantBottom.toFixed(1)},
    objectFit: cs.objectFit,
  };
}"""

CHECK_CUT_JS = """() => {
  const el = $('cut');
  const r = el.getBoundingClientRect();
  const s = $('stage').getBoundingClientRect();
  const wantLeft = Math.min(0, s.left);
  const wantRight = Math.max(innerWidth, s.right);
  const tol = 2;
  return {
    ok: r.left <= wantLeft + tol && r.right >= wantRight - tol,
    rect: {l: +r.left.toFixed(1), r: +r.right.toFixed(1)},
    want: {l: +wantLeft.toFixed(1), r: +wantRight.toFixed(1)},
  };
}"""


def assert_covers(page, selector, label, vp_name):
    res = page.evaluate(CHECK_RECT_JS, selector)
    assert res['ok'], f'[{vp_name}] {label} ({selector}) não cobriu a tela/palco: {res}'


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', type=Path)
    args = ap.parse_args()
    out = args.out or Path(mkdtemp(prefix='shinobi-cobertura-'))
    out.mkdir(parents=True, exist_ok=True)
    errors = []

    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=ROOT)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 932, 'height': 430}, service_workers='block')
        origin = f'http://127.0.0.1:{server.server_port}'
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else r.fulfill(status=200, body=''))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(origin)
        page.click('#sTitle')

        # Monta uma luta parada para varrer todas as cenas de tela cheia
        page.evaluate("""async () => {
          dev = true;
          run = () => {};
          placed = [{id:'kaen', row:1, depth:0}, {id:'kazan', row:0, depth:1}, {id:'mayoi', row:2, depth:1}];
          foeIx = 0;
          await preloadFx(['kaen', 'kazan', 'mayoi', ...FOES[0].team.map(t => t[0])]);
          startBattle2();
          await kdVideoLoad();
        }""")
        page.wait_for_function("() => $('bbg').classList.contains('ext')", timeout=8000)

        for vp_name, vw, vh in VIEWPORTS:
            page.set_viewport_size({'width': vw, 'height': vh})
            page.evaluate('fitStage()')
            page.wait_for_timeout(80)

            # 1. Fundo de batalha + overlays permanentes (#bbg, #dimv, #flash, #fog, #planCurtain)
            for sel, lbl in [
                ('#bbg', 'Fundo missão'),
                ('#dimv', 'Escurecer cena'),
                ('#flash', 'Flash'),
                ('#fog', 'Névoa'),
                ('#planCurtain', 'Cortina de Plano'),
            ]:
                assert_covers(page, sel, lbl, vp_name)

            # 2. Planos (Forja e Noite de Névoa) — normal e com shake extremo (25px)
            for theme in ('forge', 'mist'):
                page.evaluate(f"() => showFieldScene('{theme}')")
                page.wait_for_function("() => $('planBg').classList.contains('on') && $('planBg').classList.contains('ext')", timeout=5000)
                assert_covers(page, '#planBg', f'Plano {theme}', vp_name)
                if vp_name in ('phone_20_9', 'ultra_1920') and theme == 'forge':
                    page.screenshot(path=out / f'plano_{theme}_{vp_name}.png')
                # Simula tremor máximo do motor (shake(2.05) ≈ 25px)
                page.evaluate("() => { $('cam').style.translate = '-26px 0px'; }")
                assert_covers(page, '#planBg', f'Plano {theme} (shake -26px)', vp_name)
                page.evaluate("() => { $('cam').style.translate = '26px 0px'; }")
                assert_covers(page, '#planBg', f'Plano {theme} (shake +26px)', vp_name)
                page.evaluate("() => { $('cam').style.translate = ''; }")
            page.evaluate("() => showFieldScene(null)")

            # 3. Cut-in de jutsu (#cut)
            page.evaluate("() => { const c=$('cut'); c.style.opacity='1'; c.style.translate='0 0'; }")
            cut_res = page.evaluate(CHECK_CUT_JS)
            assert cut_res['ok'], f'[{vp_name}] Cut-in #cut não cobriu largura: {cut_res}'
            page.evaluate("() => { const c=$('cut'); c.style.opacity=''; c.style.translate=''; }")

            # 4. Vídeo cinematográfico do Kaen (#kdv) — lado jogador e espelhado (inimigo)
            for mir in (False, True):
                page.evaluate(f"""() => {{
                  const v = kdVid;
                  if (!v.isConnected) $('stage').appendChild(v);
                  v.classList.toggle('mir', {'true' if mir else 'false'});
                  v.style.display = 'block';
                  v.currentTime = 2.0;
                }}""")
                page.wait_for_timeout(120)
                assert_covers(page, '#kdv', f'Vídeo Kaen (mir={mir})', vp_name)
                fit = page.evaluate("() => getComputedStyle(kdVid).objectFit")
                assert fit == 'cover', f'[{vp_name}] #kdv object-fit deve ser cover, achou {fit}'
                if vp_name in ('phone_20_9', 'ultra_1920', 'ipad_4_3') and not mir:
                    page.screenshot(path=out / f'kdv_{vp_name}.png')
            page.evaluate("() => { kdVid.style.display = 'none'; }")

            # 5. Tela de carregamento (#loading: #ldBg, .ldDim, .ldGround)
            page.evaluate("() => { $('loading').classList.remove('hide'); bgExt($('ldBg'), 'bg/sakura.png'); }")
            page.wait_for_function("() => $('ldBg').classList.contains('ext')", timeout=5000)
            for sel, lbl in [('#ldBg', 'Loading bg'), ('.ldDim', 'Loading dim')]:
                assert_covers(page, sel, lbl, vp_name)
            page.evaluate("() => { $('loading').classList.add('hide'); }")

        assert not errors, f'Erros no console: {errors}'
        browser.close()
        server.shutdown()

    print(f'Cobertura global OK ({len(VIEWPORTS)} proporções x todas as cenas). Prints em {out}')


if __name__ == '__main__':
    main()
