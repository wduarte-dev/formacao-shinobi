#!/usr/bin/env python3
"""Página de aprovação de um ninja: beta_test/char/<ninja>/<ninja>.html (vai pro GitHub Pages; não faz parte do jogo).
Mostra cada animação do atlas REAL (spr/<ninja>_atlas.png, no fps e no deslocamento ox do motor), marca NOVA/ANTIGA (config remaster) e, se existir
beta_test/char/<ninja>/gfx/*.mp4, os efeitos sobre fundo escuro (mix-blend screen). Botões Aprovado / Mudar por item (localStorage) + 'copiar resumo' pra colar no chat.
Uso: python3 tools/char_page.py kaen"""
import json, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R / 'tools/sprites'))
from atlas_registry import registry
ninja = sys.argv[1] if len(sys.argv) > 1 else 'kaen'
spec = registry((R / 'js/sprites.js').read_text())[ninja]
cfgp = R / f'tools/sprites/config/{ninja}_remaster.json'
cfg = json.loads(cfgp.read_text()) if cfgp.exists() else {}
novas = set(cfg.get('anims', {})) | set(cfg.get('alias', {}))
nota = {'dano': 'base do dano/guarda/repelido', 'voo': 'base do lançado', 'derrubado': 'base do derrubado', 'strong': 'forte sem fogo (fogo = GFX abaixo)'}
anims = []
for n, a in spec.animations.items():
    seq = list(a.sequence) or list(range(a.frames))
    anims.append(dict(n=n, row=a.row, col=a.col, fps=a.fps, loop=a.loop, pp=a.pingpong, seq=seq, ox=a.ox, st='novo' if n in novas else 'antigo', nota=nota.get(n, ('derivada' if n in cfg.get('alias', {}) else ''))))
anims.sort(key=lambda x: (x['st'] != 'novo', x['n']))
d = R / f'beta_test/char/{ninja}'; gfx = sorted(p.name for p in (d / 'gfx').glob('*.mp4')) if (d / 'gfx').exists() else []
html = """<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>__N__ — aprovação (beta)</title>
<style>:root{--bg:#1d2420;--card:#27302b;--tx:#eee;--mut:#9aa8a0;--ok:#5fd17a;--old:#e0a040;--bad:#e5533d}
body{margin:0;background:var(--bg);color:var(--tx);font:15px system-ui,sans-serif;padding:16px}h1{margin:0 0 4px;font-size:22px}h2{margin:22px 0 8px;font-size:17px}p{color:var(--mut);margin:4px 0 14px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.c{background:var(--card);border-radius:10px;padding:10px;border-top:4px solid var(--old)}.c.novo{border-color:var(--ok)}
canvas,video{width:100%;background:#3a463e;border-radius:6px;display:block}canvas{image-rendering:pixelated}video{background:#0b0b0b;mix-blend-mode:screen;aspect-ratio:16/9}.v{background:#0b0b0b;border-radius:6px}
b{display:block;margin-top:6px}small{color:var(--mut);display:block}.t{font-size:12px;font-weight:700}.novo .t{color:var(--ok)}.antigo .t{color:var(--old)}
.bt{display:flex;gap:6px;margin-top:8px}.bt button{flex:1;padding:7px;border:0;border-radius:6px;background:#3a463e;color:var(--tx);font:inherit;cursor:pointer}.bt .on.a{background:var(--ok);color:#102}.bt .on.m{background:var(--bad)}
#res{position:sticky;bottom:0;background:#101612;padding:10px;margin:16px -16px -16px;display:flex;gap:10px;align-items:center}#res button{padding:9px 14px;border:0;border-radius:6px;background:var(--ok);color:#102;font:inherit;font-weight:700;cursor:pointer}</style>
<h1>__N__ — aprovação</h1><p>__RESUMO__ Atlas real do jogo, cada animação no fps e na posição do motor. Marque Aprovado ou Mudar em cada item e toque em "copiar resumo".</p>
<div class="g" id="g"></div>__GFXSEC__
<div id="res"><button id="cp">copiar resumo</button><span id="st" style="color:var(--mut)"></span></div>
<script>
const NINJA='__NINJA__',A=__DATA__,GFX=__GFX__,CW=192,CH=160,COLS=__COLS__,img=new Image();img.src='../../../spr/'+NINJA+'_atlas.png';
let S={};try{S=JSON.parse(localStorage.getItem('apr_'+NINJA)||'{}')}catch(e){}
const save=()=>{try{localStorage.setItem('apr_'+NINJA,JSON.stringify(S))}catch(e){}};
function btns(key){const d=document.createElement('div');d.className='bt';d.innerHTML='<button class="a">Aprovado</button><button class="m">Mudar</button>';
const [a,m]=d.children,up=()=>{a.classList.toggle('on',S[key]==='ok');a.classList.toggle('a',true);m.classList.toggle('on',S[key]==='mudar');};
a.onclick=()=>{S[key]=S[key]==='ok'?'':'ok';save();up()};m.onclick=()=>{S[key]=S[key]==='mudar'?'':'mudar';save();up()};up();return d}
const g=document.getElementById('g'),cv=[];
for(const a of A){const d=document.createElement('div');d.className='c '+a.st;
d.innerHTML='<canvas width="'+CW+'" height="'+CH+'"></canvas><b>'+a.n+'</b><span class="t">'+(a.st=='novo'?'NOVA':'ANTIGA / PENDENTE')+'</span><small>'+a.nota+'</small><small>'+a.seq.length+' quadros · '+a.fps+' fps'+(a.loop?' · loop':'')+'</small>';
d.appendChild(btns('anim:'+a.n));g.appendChild(d);cv.push([a,d.querySelector('canvas').getContext('2d')]);}
const gg=document.getElementById('gg');
if(gg)for(const f of GFX){const d=document.createElement('div');d.className='c novo';d.innerHTML='<div class="v"><video src="gfx/'+f+'" autoplay loop muted playsinline></video></div><b>'+f.replace('.mp4','')+'</b><small>efeito (fundo preto = transparente)</small>';d.appendChild(btns('gfx:'+f));gg.appendChild(d)}
function frameOf(a,t){const n=a.seq.length;let i=Math.floor(t*a.fps/1000);if(a.pp&&n>1){const p=2*n-2;i%=p;if(i>=n)i=p-i}else i=a.loop?i%n:Math.min(i,n-1);return a.seq[i]}
function tick(t){for(const [a,c] of cv){const per=(a.seq.length/a.fps)*1000+900,f=frameOf(a,t%per);const cell=(a.col||0)+f,col=cell%COLS,row=a.row+Math.floor(cell/COLS);
c.clearRect(0,0,CW,CH);c.drawImage(img,col*CW,row*CH,CW,CH,a.ox,0,CW,CH)}requestAnimationFrame(tick)}
img.onload=()=>requestAnimationFrame(tick);
document.getElementById('cp').onclick=()=>{const l=[];for(const k in S)if(S[k])l.push(k+': '+S[k]);const tx=NINJA+' — aprovação:\\n'+(l.join('\\n')||'(nada marcado)');
(navigator.clipboard?navigator.clipboard.writeText(tx):Promise.reject()).then(()=>document.getElementById('st').textContent='copiado!',()=>{prompt('Copie:',tx)})};
</script></html>"""
novos = sum(a['st'] == 'novo' for a in anims)
gs = '<h2>Efeitos (GFX)</h2><div class="g" id="gg"></div>' if gfx else ''
html = (html.replace('__GFXSEC__', gs).replace('__N__', ninja.capitalize()).replace('__NINJA__', ninja).replace('__COLS__', str(spec.columns))
        .replace('__DATA__', json.dumps(anims, ensure_ascii=False)).replace('__GFX__', json.dumps(gfx)).replace('__RESUMO__', f'{novos} de {len(anims)} animações no estilo novo.'))
d.mkdir(parents=True, exist_ok=True); (d / f'{ninja}.html').write_text(html)
print(d / f'{ninja}.html', novos, '/', len(anims), 'gfx', len(gfx))
