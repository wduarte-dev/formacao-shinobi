#!/usr/bin/env python3
"""Testa a sincronia do Dragão de Brasa do Kaen: hits (wall -> slam -> efeito),
Repelir (smash) imediato sem tempo morto e encadeamento da perseguição na ordem da regra."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from qa_retratos import QuietHandler

ROOT = Path(__file__).resolve().parents[1]


def main():
    errors = []
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=ROOT)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 1152, 'height': 648}, service_workers='block')
        origin = f'http://127.0.0.1:{server.server_port}'
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else r.fulfill(status=200, body=''))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(origin)
        page.click('#sTitle')

        res = page.evaluate("""async () => {
          dev = true;
          run = () => {};
          placed = [
            {id:'kaen', row:1, depth:0},
            {id:'raiden', row:0, depth:1},
            {id:'mizuha', row:2, depth:1},
            {id:'iwao', row:1, depth:2}
          ];
          foeIx = 0;
          await preloadFx([...placed.map(p=>p.id), ...FOES[0].team.map(t=>t[0])]);
          startBattle2();
          await kitLoad();
          const evs = [];
          const t0 = performance.now();
          const rec = (lbl, extra) => evs.push({ms: Math.round(performance.now() - t0), lbl, ...(extra||{})});
          // Evita depender de codec de vídeo no headless: simula o término rápido da cena
          const origPlay = kdPlayCine;
          kdPlayCine = async () => { rec('cine_start'); await sleep(150); rec('cine_end'); return true; };
          const origDano = TELA.dano;
          TELA.dano = (e) => { rec('dano', {t: e.t.id, d: e.d, cls: e.cls}); return origDano(e); };
          const origSmash = smash;
          smash = async (a, t, s) => { rec('smash_start', {a: a.id, t: t.id, s}); const r = await origSmash(a, t, s); rec('smash_end'); return r; };
          const origPasso = tocaPasso;
          tocaPasso = async (P, src) => { rec('chase_start', {c: P.c.id, t: P.t.id, on: P.c.d.chase.on, cause: P.cause}); const r = await origPasso(P, src); rec('chase_end', {c: P.c.id}); return r; };
          speed = 1;
          round = 1;
          chakra.p = 100;
          await doSkill(U.p[0], N.kaen.jutsu, true);
          rec('done');
          kdPlayCine = origPlay; TELA.dano = origDano; smash = origSmash; tocaPasso = origPasso;
          return evs;
        }""")

        assert not errors, errors
        jutsu_hits = [e for e in res if e['lbl'] == 'dano' and e['cls'] == 'big']
        smashes = [e for e in res if e['lbl'] == 'smash_start']
        chases = [e for e in res if e['lbl'] == 'chase_start']
        assert len(jutsu_hits) >= 4, f'Esperava >=4 hits do Dragão, veio {jutsu_hits}'
        assert smashes and smashes[0]['a'] == 'kaen' and smashes[0]['s'] == 'R', f'Smash inicial inválido: {smashes}'
        assert chases and chases[0]['on'] == 'R', f'Perseguição de Repelido não disparou: {chases}'

        last_hit_ms = jutsu_hits[-1]['ms']
        first_smash_ms = smashes[0]['ms']
        gap = first_smash_ms - last_hit_ms
        assert gap >= 0, f'Repelir aconteceu ANTES do último hit ({gap}ms): {res}'
        assert gap < 220, f'Tempo morto entre último hit e Repelir ({gap}ms > 220ms): {res}'
        assert chases[0]['ms'] >= first_smash_ms, f'Perseguição começou antes do Repelir: {res}'
        # Garante que a cadeia R -> V -> D seguiu na ordem correta da regra
        assert [c['on'] for c in chases[:2]] == ['R', 'V'], f'Ordem da perseguição errada: {chases}'

        browser.close()
        server.shutdown()

    print(f'Sincronia Kaen OK (gap slam->Repelir = {gap}ms, {len(jutsu_hits)} hits, {len(chases)} perseguições).')


if __name__ == '__main__':
    main()
