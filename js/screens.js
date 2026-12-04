// screens.js — telas: título, hub, formação, mapa, galeria
"use strict";
/* ================= TELAS ================= */
const SCR=['sTitle','sHub','sForm','sMap','sGal','sBattle','sAcad','sExp'];
function show(id){ const enteringFormation=id==='sForm'&&$('sForm').classList.contains('hide');
  if(drag){ drag=null; $('drag').classList.add('hide'); holdEnd(); }
  SCR.forEach(s=>$(s).classList.toggle('hide',s!==id)); ACT=[]; battleOn=false;
  if(id==='sHub')drawHub(); if(id==='sForm')drawForm(enteringFormation); if(id==='sAcad')drawAcad(); if(id==='sMap')drawMap(); if(id==='sGal')drawGal(); if(id==='sExp'&&typeof drawExp==='function')drawExp(); }
// celular mais largo que 16:9: o palco continua 1152x648 (layout intacto), mas o cenário se estende pras laterais com as pontas da
// própria imagem ESPELHADAS (emenda invisível, chão na mesma altura). Gera uma vez por imagem (canvas → blob) e guarda.
const BGX={}, BGX_ORDER=[], BGE=360;
function bgExt(el,src){ el.classList.remove('ext'); el.style.backgroundImage=`url(${src})`; el.dataset.bg=src;
  if(!BGX[src]){
    BGX_ORDER.push(src);
    while(BGX_ORDER.length>5){ const old=BGX_ORDER.find(k=>k!=='bg/sakura.png'&&k!==src); if(!old)break; BGX_ORDER.splice(BGX_ORDER.indexOf(old),1);
      const p=BGX[old]; delete BGX[old]; p?.then(u=>{ if(u&&u.startsWith('blob:'))URL.revokeObjectURL(u); }); }
    BGX[src]=new Promise(res=>{ const im=new Image(); im.onerror=()=>res(null);
      im.onload=()=>{ try{ const w=im.width, h=im.height, E=Math.round(BGE*w/1152), c=document.createElement('canvas'), x=c.getContext('2d'); c.width=w+2*E; c.height=h;
        x.drawImage(im,E,0); x.save(); x.translate(E,0); x.scale(-1,1); x.drawImage(im,0,0,E,h,0,0,E,h); x.restore();
        x.save(); x.translate(E+w,0); x.scale(-1,1); x.drawImage(im,w-E,0,E,h,-E,0,E,h); x.restore();
        c.toBlob(b=>{ c.width=c.height=0; res(b?URL.createObjectURL(b):null); }); }catch(e){ res(null); } };   // por file:// o canvas fica "sujo": segue sem estender
      im.src=src; });
  }
  return BGX[src].then(u=>{ if(u&&el.dataset.bg===src){ el.style.backgroundImage=`url(${u})`; el.classList.add('ext'); } }); }
document.querySelectorAll('.bgi').forEach(el=>{ const m=(el.getAttribute('style')||'').match(/url\(([^)]+)\)/); if(m)bgExt(el,m[1].replace(/["']/g,'')); });
// escala do palco + REGRA GLOBAL DE COBERTURA: calcula a sobra exata do viewport além do palco 1152x648
// para que todo fundo, plano, vídeo cinematográfico, cortina, cut-in e overlay preencha 100% da tela sem vazar bordas.
function fitStage(){ const full=document.fullscreenElement||document.webkitFullscreenElement||matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches||navigator.standalone;
  let w=innerWidth, h=innerHeight;
  if(full&&screen.width&&screen.height){ const land=w>=h; w=land?Math.max(screen.width,screen.height):Math.min(screen.width,screen.height); h=land?Math.min(screen.width,screen.height):Math.max(screen.width,screen.height); }
  const wrap=$('wrap');
  w-=Math.max(0,innerWidth-wrap.clientWidth); h-=Math.max(0,innerHeight-wrap.clientHeight);
  const s=Math.min(w/1152,h/648), stage=$('stage');
  const extraX=Math.max(0,Math.ceil((w/s-1152)/2)), extraY=Math.max(0,Math.ceil((h/s-648)/2));
  const safeX=extraX+36, safeY=extraY+36;   // +36 px cobre o maior shake do motor (shake(2.1) ≈ 26 px) sem revelar borda
  stage.style.setProperty('--vp-bleed-x',`${extraX+2}px`);
  stage.style.setProperty('--vp-bleed-y',`${extraY+2}px`);
  stage.style.setProperty('--bleed-x',`${safeX}px`);
  stage.style.setProperty('--bleed-y',`${safeY}px`);
  stage.style.setProperty('--field-bleed',`${Math.max(BGE,safeX)}px`);
  stage.style.setProperty('--plan-bleed',`${safeX}px`);
  stage.style.transform=`translate(-50%,-50%) scale(${s})`; }
let fitT=0;
addEventListener('resize',()=>{ cancelAnimationFrame(fitT); fitT=requestAnimationFrame(fitStage); }); document.addEventListener('fullscreenchange',fitStage); fitStage();
function stagePt(e){const r=$('stage').getBoundingClientRect(); return{x:(e.clientX-r.left)/r.width*1152,y:(e.clientY-r.top)/r.height*648};}
document.querySelectorAll('.petals').forEach(p=>{for(let i=0;i<22;i++){const d=document.createElement('i'); d.className='petal'; d.style.left=(Math.random()*1800-320)+'px'; d.style.animationDuration=(6+Math.random()*7)+'s'; d.style.animationDelay=(-Math.random()*12)+'s'; p.appendChild(d);}});
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{sfx.ui('cancela');show('sHub');});
$('sTitle').onclick=()=>{if(matchMedia('(pointer:coarse)').matches&&!STANDALONE)goFull(); initAudio(); sfx.ui('titulo'); show('sHub'); musMenu();};
$('sTitle').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('sTitle').click();$('hMap').focus();}};
$('hMap').onclick=()=>{sfx.ui('clique');show('sMap');}; $('hExp').onclick=()=>{sfx.ui('clique');show('sExp');}; $('hForm').onclick=()=>{sfx.ui('clique');show('sForm');}; $('hGal').onclick=()=>{sfx.ui('clique');show('sGal');};
$('hSnd').onclick=()=>{sndOn=!sndOn; $('hSnd').classList.toggle('on',sndOn); $('hSnd').setAttribute('aria-pressed',sndOn); sndApply(); sfx.arm();};
function liteUi(){document.body.classList.toggle('lite',lite); $('hLite').classList.toggle('on',lite);}
$('hLite').onclick=()=>{lite=!lite; save(); liteUi();}; liteUi();
function devUi(){$('hDev').classList.toggle('on',dev);}
$('hDev').onclick=()=>{dev=!dev; placed=placed.filter(p=>have(p.id)); save(); devUi(); sfx.arm(); if(!have(sel))sel='kaen'; drawHub();}; devUi();
// tela cheia: API padrão ou webkit (Safari antigo/Android velho), no documento inteiro, e trava em paisagem quando dá.
// iPhone não tem API de tela cheia pra página: aí mostra como instalar (PWA abre sem barra do navegador)
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
const STANDALONE=matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches||navigator.standalone;
function goFull(){ const d=document.documentElement, rq=d.requestFullscreen||d.webkitRequestFullscreen; if(!rq||fsEl())return false;
  try{ const r=rq.call(d,{navigationUI:'hide'}); const lk=()=>{try{screen.orientation.lock('landscape').catch(()=>{});}catch(_){}}; r&&r.then?r.then(lk).catch(()=>{}):lk(); }catch(_){ return false; } return true; }
function toggleFull(){ if(fsEl()){ (document.exitFullscreen||document.webkitExitFullscreen).call(document); return; }
  if(!goFull())$('instHelp').classList.remove('hide'); }
$('hFull').onclick=toggleFull; $('instOk').onclick=()=>$('instHelp').classList.add('hide');
if(STANDALONE)$('hFull').classList.add('hide');   // instalado como app: já abre em tela cheia

// posição dos pés de cada casa do tabuleiro (lado do jogador; o inimigo é espelhado)
function formCell(row,depth){const c=cell(row,depth); return{x:c.x,y:c.y-92};}   // Formação: mesmo grid, 92px acima (embaixo fica o painel de Combos)

/* ---- menu ---- */
function drawHub(){
  const h=$('hubTeam'); h.innerHTML='';
  placed.forEach((p,i)=>{ const x=640+i*120, y=556-(i%2)*26; actor(p.id,3,x,y,h);
    const n=document.createElement('div'); n.className='nameplate'; n.style.left=x+'px'; n.style.top=(y+12)+'px'; n.textContent=N[p.id].name; h.appendChild(n); });
  $('hubHint').textContent=placed.length?'':'Monte seu time na Formação (de 1 a 4 ninjas).';
}

/* ---- formação no campo ---- */
let drag=null;
// tabuleiro do arrasto: a Formação (time salvo) ou o Laboratório da Academia (time de teste); o arrasto não sabe qual é
const FORM_BOARD={list:()=>placed, cell:(r,d)=>formCell(r,d), redraw:()=>drawForm(), sc:3, tiles:'#fTiles .tile', save:true};
let BOARD=FORM_BOARD;
const FORMATION_PULSE_MS=2000;   // 2 pulsos de 1s (css --formation-pulse)
function slideIntoFormation(actorEl,slot,cell,index){
  const box=slot.querySelector('.por').getBoundingClientRect();
  const from=stagePt({clientX:box.left+box.width/2,clientY:box.top+box.height*.75});
  const origin=`translate(${from.x-cell.x}px,${from.y-cell.y}px) scale(.4)`;
  const animation=actorEl.animate([
    {transform:origin,opacity:0},
    {transform:origin,opacity:1,offset:.15,easing:'cubic-bezier(.22,.7,.3,1)'},
    {transform:'translate(0,0) scale(1)',opacity:1}
  ],{delay:FORMATION_PULSE_MS+150+index*75,duration:520,fill:'backwards'});   // só depois dos círculos pulsarem
  animation.id='formation-entry';
}
function drawForm(entering=false){ BOARD=FORM_BOARD;
  const T=$('fTiles'), Un=$('fUnits'); T.innerHTML=''; Un.innerHTML=''; ACT=[];
  T.classList.toggle('preview',entering);
  for(let row=0;row<3;row++)for(let depth=0;depth<3;depth++){ const c=formCell(row,depth), t=document.createElement('div'); t.className='tile'; t.style.left=c.x+'px'; t.style.top=c.y+'px'; t.dataset.rd=row+','+depth;
    t.dataset.house=formationCellNumber({row,depth}); enableKeyboardTile(t,row,depth); T.appendChild(t); }
  if(entering){ const lock=document.createElement('div'); lock.className='formation-entry-lock'; lock.style.animationDuration=(FORMATION_PULSE_MS+150+placed.length*75+520)+'ms'; lock.setAttribute('aria-hidden','true'); T.appendChild(lock); }
  const R=$('fRoster'), slots=new Map(); R.innerHTML='';
  IDS.forEach(id=>{ const p=placed.find(p=>p.id===id), b=document.createElement('button'); b.className='slot'+(id===sel?' sel':'')+(p?' used':'')+(have(id)?'':' lockd');
    const po=document.createElement('i'); po.className='por'; b.appendChild(po); portrait(po,id,1.6,94,66);
    if(!have(id)){ const s=document.createElement('small'); s.textContent='???'; b.appendChild(s); R.appendChild(b); return; }
    const s=document.createElement('small'); s.textContent=N[id].name; b.appendChild(s);
    if(p)b.title=`${N[id].name} · Casa ${formationCellNumber(p)}`;
    b.onpointerdown=e=>startDrag(e,id,false); enableKeyboardRoster(b,id); R.appendChild(b); if(p)slots.set(id,b); });
  byFormationCell(placed).forEach((p,i)=>{ const c=formCell(p.row,p.depth), a=actor(p.id,3,c.x,c.y,Un); a.el.style.zIndex=10+p.row;
    const hit=document.createElement('div'); hit.style.cssText='position:absolute;left:-40px;top:-130px;width:80px;height:134px'; a.el.appendChild(hit);
    hit.onpointerdown=e=>startDrag(e,p.id,true);
    if(entering&&slots.has(p.id))slideIntoFormation(a.el,slots.get(p.id),c,i); });
  drawFicha($('fInfo'),sel);
  $('fDone').textContent='Pronto';
  drawCombos($('fCombo'),placed,false); comboTitle();
}
function shade(hex){const n=parseInt(hex.slice(1),16); return `rgb(${(n>>16)*.55|0},${((n>>8)&255)*.55|0},${(n&255)*.55|0})`;}
function startDrag(e,id,fromField){ if(drag||e.button!==0)return false; e.preventDefault(); const p=stagePt(e); drag={id,fromField,pointerId:e.pointerId,x0:p.x,y0:p.y,moved:false};
  const g=$('drag'); g.innerHTML=''; const a=mkSpr(id,BOARD.sc); drawFrame(a); g.appendChild(a.spr); g.style.left=p.x+'px'; g.style.top=(p.y+50)+'px'; g.style.transform=''; return true; }
function nearTile(p){ let best=null,bd=70; for(let row=0;row<3;row++)for(let depth=0;depth<3;depth++){const c=BOARD.cell(row,depth), d=Math.hypot(p.x-c.x,(p.y+50-c.y)*1.6); if(d<bd){bd=d;best={row,depth};}} return best; }
function placeNinja(list,id,t){
  const current=list.find(p=>p.id===id), occupant=list.find(p=>p.row===t.row&&p.depth===t.depth);
  if(current){
    if(occupant&&occupant!==current){occupant.row=current.row;occupant.depth=current.depth;}
    current.row=t.row; current.depth=t.depth;
  }else if(occupant)occupant.id=id;
  else if(list.length<4)list.push({id,row:t.row,depth:t.depth});
}
function enableKeyboardTile(tile,row,depth){
  tile.tabIndex=0;
  tile.setAttribute('role','button');
  const occupant=BOARD.list().find(p=>p.row===row&&p.depth===depth);
  tile.setAttribute('aria-label',`Casa ${formationCellNumber({row,depth})}${occupant?' · '+N[occupant.id].name:''}`);
  tile.onkeydown=e=>{
    if(!['Enter',' ','Delete','Backspace'].includes(e.key)||drag)return;
    e.preventDefault();
    const list=BOARD.list();
    if(e.key==='Delete'||e.key==='Backspace'){
      const i=list.findIndex(p=>p.row===row&&p.depth===depth);
      if(i>=0)list.splice(i,1);
    }else if(have(sel))placeNinja(list,sel,{row,depth});
    if(BOARD.save)save();
    BOARD.redraw();
    document.querySelector(`${BOARD.tiles}[data-rd="${row},${depth}"]`)?.focus();
  };
}
function enableKeyboardRoster(button,id){
  button.dataset.ninja=id;
  button.setAttribute('aria-pressed',String(id===sel));
  button.onclick=e=>{
    if(e.detail!==0||drag)return;
    sel=id;
    const parent=button.parentElement;
    BOARD.redraw();
    parent.querySelector(`[data-ninja="${id}"]`)?.focus();
  };
}
addEventListener('pointermove',e=>{ if(!drag||drag.pointerId!==e.pointerId)return; const p=stagePt(e); if(Math.hypot(p.x-drag.x0,p.y-drag.y0)>10)drag.moved=true;
  if(drag.moved){ $('drag').classList.remove('hide'); $('drag').style.transform=`translate(${p.x-drag.x0}px,${p.y-drag.y0}px)`;
    const t=nearTile(p); document.querySelectorAll(BOARD.tiles).forEach(el=>el.classList.toggle('hot',!!t&&el.dataset.rd===t.row+','+t.depth)); } });
addEventListener('pointerup',e=>{ if(!drag||drag.pointerId!==e.pointerId)return; const d=drag; drag=null; $('drag').classList.add('hide'); const placed=BOARD.list(), p=stagePt(e), i=placed.findIndex(q=>q.id===d.id);
  if(d.fromField&&i<0){BOARD.redraw();return;}
  if(!d.moved){ if(d.fromField){placed.splice(i,1);sfx.ui('pegar');} else sel=d.id; }
  else{ const t=nearTile(p);
    if(t){ placeNinja(placed,d.id,t);
      sel=d.id; sfx.ui('soltar'); }
    else if(d.fromField){placed.splice(i,1);} }
  if(BOARD.save)save(); BOARD.redraw(); });
// toque cancelado pelo sistema (gesto, notificação, rolagem): solta o arrasto em vez de deixar o fantasma preso na tela
addEventListener('pointercancel',e=>{ if(!drag||drag.pointerId!==e.pointerId)return; drag=null; $('drag').classList.add('hide'); BOARD.redraw(); });
$('fClear').onclick=()=>{placed.length=0;save();drawForm();};
$('fDone').onclick=()=>{sfx.ui('confirma');show('sHub');};

/* ---- mapa de fases ---- */
const NODE=[[76,372],[196,268],[330,350],[430,206],[500,96],[290,150],[392,58]];   // 5 da fila + lateral (ramal do nó 2) + secreta (ramal da lateral)
const BRANCH=[[1,5],[5,6]];
function drawMap(){
  if(!foeAvail(foeIx))foeIx=Math.min(unlocked,LIN-1);
  const m=$('mMap'); m.innerHTML=`<svg viewBox="0 0 574 470"><polyline points="${NODE.slice(0,LIN).map(n=>n.join(',')).join(' ')}" fill="none" stroke="#7a5230" stroke-width="5" stroke-dasharray="4 12" stroke-linecap="round"/>${BRANCH.filter(([a,b])=>foeAvail(b)||foeAvail(a)&&FOES[b].side&&!FOES[b].secret).map(([a,b])=>`<line x1="${NODE[a][0]}" y1="${NODE[a][1]}" x2="${NODE[b][0]}" y2="${NODE[b][1]}" stroke="#7a5230" stroke-width="4" stroke-dasharray="3 10" stroke-linecap="round"/>`).join('')}</svg>`;
  FOES.forEach((f,i)=>{ if(f.side&&!foeAvail(i)&&(f.secret||!foeAvail(BRANCH.find(x=>x[1]===i)[0])))return;   // lateral some até a fila chegar nela; a secreta só aparece depois de revelada
    const b=document.createElement('button'), lock=!foeAvail(i), done=foeDone(i);
    b.className='node'+(lock?' lock':'')+(done?' done':'')+(i===foeIx?' sel':''); b.style.left=NODE[i][0]+'px'; b.style.top=NODE[i][1]+'px';
    b.innerHTML=lock?'<i style="background-image:url(ui/lock.png)"></i>':done?'<i style="background-image:url(ui/check.png)"></i>':String(i+1);
    b.onclick=()=>{ if(lock)return; foeIx=i; sfx.ui('missao'); drawMap(); }; m.appendChild(b);
    const l=document.createElement('div'); l.className='nlab'; l.style.left=NODE[i][0]+'px'; l.style.top=(NODE[i][1]+38)+'px'; l.textContent=lock?'???':f.name; m.appendChild(l); });
  const f=FOES[foeIx], s=$('mSide');
  s.innerHTML=`<h4>${foeIx+1}. ${f.name}</h4><div>Dificuldade: <b>${f.lvl}</b></div><div>Inimigos:</div><div id="mFoes"></div><div>${f.team.map(t=>N[t[0]].name+' ('+N[t[0]].el+')').join(', ')}</div>`;
  ACT=[]; f.team.forEach((t,i)=>actor(t[0],1.75,44+i*70,136,$('mFoes'),true));   // cabe no painel (antes o 4º saía pra fora)
  const b=document.createElement('button'); b.className='btn'; b.textContent=placed.length?'Lutar':'Montar o time';
  b.onclick=()=>{ if(!placed.length)show('sForm'); else{ acad=null; expB=null; provaOff(); startBattle(); } }; s.appendChild(b);
}

/* ---- galeria ---- */
let gal=null, galDragged=false;
(()=>{ const L=$('gList'), Q=$('gQ'), P=$('gPanel');
  Q.oninput=()=>{ GF.q=Q.value.trim(); drawGal(false); }; $('gQx').onclick=()=>{ Q.value=''; GF.q=''; drawGal(false); };
  $('gFBtn').onclick=()=>{ sfx.ui('clique'); P.classList.toggle('hide'); drawGal(false); };
  $('gfClose').onclick=()=>{ sfx.ui('clique'); P.classList.add('hide'); drawGal(false); };
  $('gfClear').onclick=()=>{ sfx.ui('clique'); GF.el.clear(); GF.causa.clear(); GF.pers.clear(); GF.combo=false; GF.q=''; Q.value=''; drawGal(false); };
  const step=()=>(L.querySelector('.gslot')?.offsetWidth||84)*4+14*4;
  $('gPrev').onclick=()=>L.scrollBy({left:-step(),behavior:'smooth'}); $('gNext').onclick=()=>L.scrollBy({left:step(),behavior:'smooth'});
  let sx=0, sl=0, down=false;   // arrasto com mouse/caneta (o dedo rola nativo, touch-action:pan-x)
  L.addEventListener('pointerdown',e=>{ if(e.pointerType==='touch')return; down=true; galDragged=false; sx=e.clientX; sl=L.scrollLeft; });
  addEventListener('pointermove',e=>{ if(!down)return; const dx=e.clientX-sx; if(Math.abs(dx)>5){ galDragged=true; L.scrollLeft=sl-dx; L.style.cursor='grabbing'; } });
  addEventListener('pointerup',()=>{ if(!down)return; down=false; L.style.cursor=''; setTimeout(()=>{galDragged=false;},0); });
})();
// filtros da galeria (busca só por nome; os demais são filtros próprios, todos combinados com E)
const GF={q:'',el:new Set(),causa:new Set(),pers:new Set(),combo:false};
const GEL=['Fogo','Água','Raio','Terra','Vento','Névoa','Gelo','Veneno','Espaço','Som','Neutro'];
const norm=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const causesOf=d=>[d.normal,d.strong,d.jutsu,d.recast,d.chase,d.combo].map(k=>k?.cause).filter(Boolean);
function galMatch(id){ const d=N[id];
  if(GF.q&&!norm(d.name).includes(norm(GF.q)))return false;
  if(GF.el.size&&![...GF.el].every(e=>d.el.includes(e)))return false;
  if(GF.causa.size&&![...GF.causa].every(s=>causesOf(d).includes(s)))return false;
  if(GF.pers.size&&![...GF.pers].every(s=>d.chase?.on===s))return false;
  if(GF.combo&&!d.combo)return false;
  return true; }
const galFiltering=()=>!!(GF.q||GF.el.size||GF.causa.size||GF.pers.size||GF.combo);
// chips só com ícone (ui/ico/<cls>-<chave>.png, sem acento); o nome aparece num balão: mouse por cima, clique/toque e segurar o dedo (segurar não liga o filtro)
const icoFile=n=>n.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
let gTipT=null;
function galTip(b,label,ms=1400){ const t=$('gTip'), r=b.getBoundingClientRect(), w=$('stage').getBoundingClientRect(), k=w.width/1152;
  t.textContent=label; t.classList.add('on'); t.style.left=((r.left+r.width/2-w.left)/k)+'px'; t.style.top=((r.top-w.top)/k-6)+'px';
  clearTimeout(gTipT); if(ms)gTipT=setTimeout(()=>t.classList.remove('on'),ms); }
function galChips(box,items,set,cls){ box.innerHTML=''; items.forEach(([k,label])=>{ const b=document.createElement('button'); b.className='gchip'+(set.has(k)?' on':''); b.dataset.k=k; b.setAttribute('aria-label',label);
  const ic=document.createElement('i'); ic.className='ico'; ic.style.backgroundImage=cls==='st'?`url(${stIcoUrl(k)})`:`url(ui/ico/${icoFile(cls+'-'+k)}.png)`; b.appendChild(ic);
  let hold=null, held=false;
  b.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse')galTip(b,label,0); });
  b.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse'){ clearTimeout(gTipT); $('gTip').classList.remove('on'); } });
  b.addEventListener('pointerdown',()=>{ held=false; hold=setTimeout(()=>{ held=true; galTip(b,label,1600); },450); });
  b.addEventListener('pointerup',()=>clearTimeout(hold)); b.addEventListener('pointercancel',()=>clearTimeout(hold));
  b.onclick=()=>{ if(held){ held=false; return; } set.has(k)?set.delete(k):set.add(k); sfx.ui('clique'); galTip(b,label,1200); drawGal(false); }; box.appendChild(b); }); }
function galScrollSel(smooth){ const L=$('gList'), s=L.querySelector('.gslot.sel'); if(!s)return;
  L.scrollTo({left:s.offsetLeft-(L.clientWidth-s.offsetWidth)/2,behavior:smooth?'smooth':'auto'}); }
function drawGal(center=true){
  const L=$('gList'), keep=L.scrollLeft; L.innerHTML=''; ACT=[];
  const shown=IDS.filter(id=>galMatch(id)&&(have(id)||!galFiltering()));
  shown.forEach(id=>{ const b=document.createElement('button'); b.className='slot gslot'+(id===sel?' sel':''); const po=document.createElement('i'); po.className='por'; b.appendChild(po); portrait(po,id,1.8,104,66);
    const s=document.createElement('small'); s.textContent=have(id)?N[id].name:'???'; b.appendChild(s); if(!have(id))b.classList.add('lockd'); else b.onclick=()=>{ if(galDragged)return; sel=id;sfx.ui('clique');drawGal();}; L.appendChild(b); });
  if(!shown.length){ const e=document.createElement('div'); e.id='gEmpty'; e.textContent='Nenhum ninja encontrado'; L.appendChild(e); }
  $('gCnt').textContent=shown.length+(shown.length===1?' ninja':' ninjas');
  $('gFBtn').classList.toggle('on',!$('gPanel').classList.contains('hide')||!!(GF.el.size||GF.causa.size||GF.pers.size||GF.combo));
  galChips($('gfEl'),GEL.map(e=>[e,e]),GF.el,'el');
  galChips($('gfCa'),Object.entries(ST),GF.causa,'st');
  galChips($('gfPe'),Object.entries(ST),GF.pers,'st');
  galChips($('gfCo'),[['combo','Tem perseguição por combo']],{has:()=>GF.combo,add:()=>GF.combo=true,delete:()=>GF.combo=false},'co');
  if(center)galScrollSel(false); else L.scrollLeft=keep;
  const V=$('gView'); V.innerHTML=''; gal=actor(sel,4.6,200,228,V);
  const d=N[sel], j=d.jutsu, n=d.normal;
  const causes=[n.cause,j.cause,d.recast?.cause,d.chase?.cause,d.combo?.cause,d.strong&&d.strong.cause].filter(Boolean);
  const after=IDS.filter(o=>o!==sel&&causes.includes(N[o].chase?.on)).map(o=>N[o].name);
  const before=d.chase?IDS.filter(o=>o!==sel&&[N[o].normal.cause,N[o].jutsu.cause,N[o].chase?.cause,N[o].strong&&N[o].strong.cause].includes(d.chase.on)).map(o=>N[o].name):[];
  const st=(t,v,m,c)=>`<div class="stt"><span>${t}</span><div class="bar ${c}"><i style="width:${Math.round(v/m*100)}%"></i></div><b>${v}</b></div>`;
  $('gInfo').innerHTML=`<h4 style="color:${shade(d.c)}">${d.name}</h4><span class="chip" style="margin:0">${d.el}</span><span class="chip">${d.role}</span>
   <div style="height:8px"></div>${st('Vida',d.hp,1500,'g')}${st('Ataque',d.atk,140,'r')}${st('Defesa',d.def,50,'b')}<div>Iniciativa ${d.iniciativa??INICIATIVA_BASE}</div>
   <p><u>Normal:</u> ${n.name}. Alvo: ${TG[n.target]}${n.cause?'. Deixa '+ST[n.cause]:''}${n.burnChance?'. Terra, 75% de chance de dividir em duas chamas, 50% de queimar':n.dot?'. Envenena':''}${n.split?`. ${Math.round(n.split*100)}% de chance de se multiplicar e acertar todos`:''}.</p>
   ${d.strong?`<p><u>Forte</u> (30% de chance por ação sem jutsu): ${d.strong.name}. Alvo: ${TG[d.strong.target]}${d.strong.cause?'. Deixa '+ST[d.strong.cause]:''}${d.strong.stun?'. Paralisa':''}${d.strong.dot?'. Envenena':''}.</p>`:''}
   <p><u>Jutsu:</u> ${j.name} (${j.cost} de chakra, recarga ${d.recast?.cd??j.cd}). Alvo: ${TG[j.target]}; ${j.desc}${j.cause?'. Deixa '+ST[j.cause]:''}.</p>
   ${(d.passives||[]).length?d.passives.slice(0,2).map(p=>`<p><u>${p.nome||d.passive||'Passiva'}</u> — ${passivaTxt(p)}</p>`).join(''):`<p><u>Passiva</u> — ???</p>`}
   ${d.chase?`<p><u>Perseguição:</u> ${d.chase.name}. Persegue ${ST[d.chase.on]} e deixa ${ST[d.chase.cause]}.</p>`:
   `<p><u>${d.recast.name}</u> (${d.recast.cost} de chakra). ${d.recast.desc}.</p>
   <p>Imune a D/L/V/R.</p>`}
   ${d.combo?`<p><u>Combo ${d.combo.at}:</u> ${d.combo.name}. Quando o time soma ${d.combo.at} hits na rodada: ${comboAlvos(d.combo)}${d.combo.cause?'. Deixa '+ST[d.combo.cause]:''}${comboExtra(d.combo,d.el).replace(/ · /g,'. ')}.</p>`:''}
   <p><u>Abre combo para:</u> ${after.join(', ')||'ninguém'}.<br><u>Continua o combo de:</u> ${before.join(', ')||'ninguém'}.</p>`;
}


// versão rodando (menu) + checagem de versão nova no GitHub: ao abrir, ao voltar pro app e a cada 5 min. Só por http(s).
$('ver').textContent='v'+VERSION.v+' · '+VERSION.d;
// Novidades (patch notes de docs/patch-notes.md via js/patch.js): pisca até abrir a versão atual uma vez
function newsSeen(){ try{return localStorage.getItem('shinobi-news')===VERSION.v;}catch(e){return true;} }
function newsUi(){ $('hNews').classList.toggle('new',!newsSeen()); }
$('hNews').onclick=()=>{ sfx.ui('clique'); $('newsL').innerHTML=(typeof PATCH!=='undefined'?PATCH:[]).map(p=>`<h4>v${p.v}<small>${p.d}${p.t?' · '+p.t:''}</small></h4><ul>${p.i.map(x=>`<li>${x}</li>`).join('')}</ul>`).join('');
  $('newsWin').classList.remove('hide'); $('newsL').scrollTop=0; try{localStorage.setItem('shinobi-news',VERSION.v);}catch(e){} newsUi(); };
$('newsOk').onclick=()=>{ sfx.ui('cancela'); $('newsWin').classList.add('hide'); }; newsUi();
async function checkVersion(){ if(!location.protocol.startsWith('http'))return;
  try{ const r=await fetch('version.json?'+Date.now(),{cache:'no-store'}); if(!r.ok)return; const n=await r.json();
    if(n.v&&n.v!==VERSION.v&&!battleOn){ $('updV').textContent='v'+n.v; $('updBar').classList.remove('hide'); } }catch(e){} }
$('updGo').onclick=async()=>{
  try{
    const registration=await navigator.serviceWorker?.getRegistration();
    if(registration){
      await registration.update();
      const worker=registration.installing||registration.waiting;
      if(worker&&worker.state!=='activated'){
        await new Promise((resolve,reject)=>{
          const changed=()=>{
            if(!['activated','redundant'].includes(worker.state))return;
            worker.removeEventListener('statechange',changed);
            clearTimeout(timer);
            if(worker.state==='activated')resolve(); else reject(Error('Atualização indisponível'));
          };
          const timer=setTimeout(()=>{worker.removeEventListener('statechange',changed);reject(Error('Tempo de atualização esgotado'));},12000);
          worker.addEventListener('statechange',changed);
          changed();
        });
      }
    }
    location.reload();
  }catch(error){ console.warn('Não foi possível instalar a atualização.',error); }
};
$('updX').onclick=()=>$('updBar').classList.add('hide');
checkVersion(); setInterval(checkVersion,300000); document.addEventListener('visibilitychange',()=>{ if(!document.hidden)checkVersion(); });
