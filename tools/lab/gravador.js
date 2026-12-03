// tools/lab/gravador.js — Gravador do Laboratório: TELA e ENTRADA (mouse/teclado).
// O que foi gravado mora no modelo (modelo.js); aqui só desenha, lê o mouse e chama o modelo.
// Do jogo, só leitura: SH/V2/seqN (sprites.js), N/VERSION (data.js), pos() (state.js). O jogo não sabe que isto existe.
(function(){
"use strict";
const M=LabModelo, $=id=>document.getElementById(id);
const W=1152, H=648, QUADRO_MS=1000/60, CHAVE='lab-gravador-v1';
const NINJAS=Object.keys(V2).filter(id=>!(id.endsWith('r')&&V2[id.slice(0,-1)])).sort();   // tira a forma solta (yugamir)
// palco padrão (dono, 03/12/2026): Raiden + 3 Vultos contra 4 Vultos (casas da missão 1)
const PADRAO=[['p',1,1,'raiden'],['p',0,0,'vulto'],['p',2,0,'vulto'],['p',1,2,'vulto'],
              ['e',1,0,'vulto'],['e',0,1,'vulto'],['e',2,1,'vulto'],['e',1,2,'vulto']];

const palco=$('palco'), ctx=palco.getContext('2d'), linha=$('linha'), lctx=linha.getContext('2d');
const IMG={}, BG={};
const V={cena:null, t:0, modo:'parado', armado:null, rec:null, aba:'idle', desfaz:[], refaz:[], arrasto:null, esfregando:false, lock:false, prev:false, prevT0:0, limpo:false};
// modo: 'parado' | 'tocando' | 'gravando' ; rec = {t0, novas, pose, pausado, mudou}

/* ---------- dados do jogo ---------- */
const img=id=>{ if(!IMG[id]){ IMG[id]=new Image(); IMG[id].src=`../../spr/${id}_atlas.png`; } return IMG[id]; };
const fundo=nome=>{ if(!BG[nome]){ BG[nome]=new Image(); BG[nome].src=`../../bg/${nome}.png`; } return BG[nome]; };
const pronto=im=>im&&im.complete&&im.naturalWidth>0;
const animDe=(ninja,nome)=>SH[ninja].anim[nome]||SH[ninja].anim.idle;
const nomesAnim=ninja=>Object.keys(V2[ninja].a);
const escalaQuadro=(a,f)=>{ const s=a[8]; return (Array.isArray(s)?s[f]:s)||1; };   // mesma conta do frameScale (sprites.js)
const ator=id=>V.cena.atores.find(a=>a.id===id);

function mkAtor(lado,fila,prof,ninja){
  const p=pos({side:lado,row:fila,depth:prof});   // posição de luta do jogo
  return {id:`${lado}${fila}${prof}`, ninja, lado, fila, prof, x:p.x, y:p.y, flip:lado==='e'};
}
const baseDe=(a,t)=>({x:a.x, y:a.y, h:0, anim:'idle', ...M.passoAnim(animDe(a.ninja,'idle'),t,seqN), flip:a.flip, modo:'anim', animT0:0});
function estado(id,t){
  if(V.rec&&id===V.armado)return {...V.rec.pose, base:false};
  return M.estadoEm(V.cena,id,t,baseDe);
}

/* ---------- cena ---------- */
function novaCena(lista=PADRAO){
  V.cena=M.novaCena({atores:lista.map(l=>mkAtor(...l)), jogoVersao:VERSION.v, bg:'sakura'});
  V.t=0; V.desfaz=[]; V.refaz=[];
  V.armado=(V.cena.atores.find(a=>a.ninja!=='vulto')||V.cena.atores[0])?.id||null;
  V.aba='idle'; carregaImagens(); tudo();
}
function carregaImagens(){ for(const a of V.cena.atores)img(a.ninja); fundo(V.cena.bg); }
function guarda(){ V.desfaz.push(M.clona(V.cena)); if(V.desfaz.length>60)V.desfaz.shift(); V.refaz=[]; }
function desfaz(){ if(V.rec){ desfazPose(); return; } if(!V.desfaz.length)return; V.refaz.push(M.clona(V.cena)); V.cena=V.desfaz.pop(); tudo(); dica('Desfeito.'); }
function refaz(){ if(V.rec){ refazPose(); return; } if(!V.refaz.length)return; V.desfaz.push(M.clona(V.cena)); V.cena=V.refaz.pop(); tudo(); dica('Refeito.'); }

/* ---------- gravação ---------- */
const num=(el,pad)=>{ const v=parseFloat(String($(el).value).replace(',','.')); return Number.isFinite(v)&&v>0?Math.min(4,Math.max(.05,v)):pad; };
function comecaGravar(){
  if(!V.armado||V.rec)return;
  if(V.modo==='tocando')V.modo='parado';
  guarda();
  const e=M.estadoEm(V.cena,V.armado,V.t,baseDe);
  V.rec={t0:V.t, novas:[], velRec:num('velRec',1), pausado:false, mudou:false, hist:[], fut:[],
    pose:{x:e.x, y:e.y, h:e.h||0, anim:e.anim, af:e.af, f:e.f, modo:e.modo||'anim', animT0:e.animT0??0, flip:e.flip}};
  V.aba=e.anim; V.modo='gravando'; registra(); tudo();
  dica('Gravando: arraste o ator (em qualquer lugar do palco). Espaço pausa sem sair; R termina.');
}
function terminaGravar(){
  const r=V.rec; if(!r)return;
  registra();
  if(r.novas.length>1)M.gravaTrecho(V.cena,V.armado,r.novas,r.t0,V.t,r.velRec);
  else V.desfaz.pop();
  V.rec=null; V.modo='parado'; V.arrasto=null; tudo();
  dica(`Trilha de ${ator(V.armado).ninja} gravada (${r.novas.length} amostras). Espaço toca; R grava de novo a partir daqui.`);
}
function atualizaPose(){
  const p=V.rec.pose;
  if(p.modo==='anim'){ const q=M.passoAnim(animDe(ator(V.armado).ninja,p.anim),V.t-p.animT0,seqN); p.af=q.af; p.f=q.f; }
}
function registra(extra){
  const p=V.rec.pose, r1=v=>Math.round(v*10)/10;
  V.rec.novas.push({t:r1(V.t), x:r1(p.x), y:r1(p.y), h:r1(p.h), anim:p.anim, af:p.af, f:p.f, modo:p.modo, animT0:r1(p.animT0), flip:p.flip, arrasto:!!V.arrasto, ...extra});
}
// mudança feita pelo dono (quadro, anim, virar, posição): rodando grava na hora; pausado vira salto ao continuar
function mudouPose(){ if(!V.rec)return; if(V.rec.pausado)V.rec.mudou=true; else registra(); }
// desfazer DURANTE a gravação: guarda a pose antes de cada mudança do dono (anim, quadro, virar, começo de arrasto)
const copiaPose=p=>({...p});
function snapPose(){ const r=V.rec; if(!r)return; r.hist.push(copiaPose(r.pose)); if(r.hist.length>80)r.hist.shift(); r.fut=[]; }
function trocaPose(de,para,msg){
  const r=V.rec; if(!r)return; if(!de.length){ dica('Nada pra '+msg+' nessa gravação.'); return; }
  para.push(copiaPose(r.pose)); r.pose=de.pop(); V.aba=r.pose.anim; atualizaPose(); mudouPose(); desenhaQuadros(); dica((msg==='desfazer'?'Desfeito':'Refeito')+' (pose); o tempo não volta.');
}
const desfazPose=()=>trocaPose(V.rec.hist,V.rec.fut,'desfazer'), refazPose=()=>trocaPose(V.rec.fut,V.rec.hist,'refazer');
function pausaGravacao(){
  const r=V.rec;
  if(!r.pausado){ registra(); r.pausado=true; dica('Gravação PAUSADA: arraste, troque o quadro e aperte Espaço pra continuar (vira um corte na hora).'); }
  else{ r.pausado=false; if(r.mudou){ registra({salto:true}); r.mudou=false; } dica('Gravando de novo.'); }
  hud();
}

/* ---------- animação / quadro escolhido ---------- */
function escolheAnim(nome){
  V.aba=nome; desenhaQuadros();
  if(!V.rec){ dica(`Vendo "${nome}". Pra usar, grave (R) e escolha durante a gravação ou na pausa.`); return; }
  snapPose(); const p=V.rec.pose; p.anim=nome;
  if(V.lock){ p.modo='quadro'; p.af=0; p.f=M.quadroDoPasso(animDe(ator(V.armado).ninja,nome),0); }   // lock: fica segurado no 1º quadro, o dono escolhe os outros
  else{ p.modo='anim'; p.animT0=V.t; atualizaPose(); }
  mudouPose(); marcaQuadro();
}
function escolheQuadro(f){
  const nome=V.aba, a=animDe(ator(V.armado).ninja,nome);
  if(!V.rec){ dica('Pra segurar um quadro, grave (R) e escolha durante a gravação ou na pausa.'); return; }
  let af=0; for(let i=0;i<seqN(a);i++)if(M.quadroDoPasso(a,i)===f){ af=i; break; }
  snapPose(); Object.assign(V.rec.pose,{anim:nome, modo:'quadro', af, f}); mudouPose(); marcaQuadro();
}
function passoQuadro(d){
  const a=animDe(ator(V.armado).ninja,V.aba), n=a[2];
  const atual=V.rec&&V.rec.pose.anim===V.aba?V.rec.pose.f:0;
  escolheQuadro(((atual+d)%n+n)%n);
}

/* ---------- lock e visualizar sprite ---------- */
// Lock (dono, 03/12/2026): ligado, escolher anim/quadro SEGURA o quadro em vez de a animação rodar sozinha. Liga/desliga a qualquer hora (inclusive gravando); só vale pras próximas escolhas.
function alternaLock(){ V.lock=!V.lock; hud(); dica(V.lock?'Lock ligado: o que você escolher fica segurado (anim = 1º quadro; troque pelos quadros da faixa).':'Lock desligado: escolher uma animação faz ela rodar sozinha.'); }
// Ver sprite: toca a anim escolhida numa janelinha, em loop, na velocidade real do jogo. Não grava, não mexe no palco.
function alternaPrev(){ V.prev=!V.prev; V.prevT0=performance.now(); $('prevBox').hidden=!V.prev; if(!V.prev)$('prevInfo').dataset.t=''; hud(); }
function desenhaPrev(agora){
  const a=ator(V.armado); if(!a)return;
  const an=animDe(a.ninja,V.aba), loopA=[...an]; loopA[3]=1;   // só aqui a anim fica em loop, pra dar pra assistir
  const q=M.passoAnim(loopA,agora-V.prevT0,seqN), c=$('prev').getContext('2d');
  c.clearRect(0,0,144,120); c.fillStyle='#0b0c10'; c.fillRect(0,0,144,120); c.imageSmoothingEnabled=false;
  desenhaAtor(c,a,{x:72,y:112,h:0,anim:V.aba,f:q.f,flip:false},.75);
  const t=`${V.aba} · ${an[2]} quadros · ${an[4]} fps${an[3]?'':' · não repete no jogo'}  [quadro ${q.f}]`;
  if($('prevInfo').dataset.t!==t){ $('prevInfo').dataset.t=t; $('prevInfo').textContent=t; }
}

/* ---------- desenho ---------- */
function desenhaAtor(c,a,e,k0=1){
  const S=SH[a.ninja], an=animDe(a.ninja,e.anim), im=img(a.ninja); if(!pronto(im))return;
  const cols=S.W/S.cw, cel=an[1]+e.f, sx=(cel%cols)*S.cw, sy=(an[0]+Math.floor(cel/cols))*S.ch;
  const tam=(N[a.ninja]?.size||1)*k0, k=tam*escalaQuadro(an,e.f), ox=(an[9]||0)*tam;
  c.save(); c.translate(e.x,e.y-(e.h||0)); if(e.flip)c.scale(-1,1);
  c.drawImage(im,sx,sy,S.cw,S.ch,-S.ax*k+ox,-S.ay*k,S.cw*k,S.ch*k); c.restore();
}
// camadas iguais às do jogo: casa = 10+fila*10+(2-prof) (battle.js); quem age = 60 e o alvo em ação = 55 (combat.js/cine.js)
const camada=(a,e)=>a.id===V.armado?60:!e.base?55:10+a.fila*10+(2-a.prof);
function desenha(){
  ctx.imageSmoothingEnabled=false;
  const bg=fundo(V.cena.bg); if(pronto(bg))ctx.drawImage(bg,0,0,W,H); else{ ctx.fillStyle='#223'; ctx.fillRect(0,0,W,H); }
  // trajeto do ator escolhido (o que já está gravado)
  const tr=V.limpo?null:V.cena.trilhas[V.armado];   // limpo = sem elementos de editor (render de vídeo)
  if(tr&&tr.length>1){ ctx.save(); ctx.strokeStyle='rgba(255,210,74,.55)'; ctx.setLineDash([4,4]); ctx.beginPath();
    tr.forEach((s,i)=>{ const y=s.y-(s.h||0); if(i&&!s.salto)ctx.lineTo(s.x,y); else ctx.moveTo(s.x,y); }); ctx.stroke(); ctx.restore(); }
  const est=V.cena.atores.map(a=>{ const e=estado(a.id,V.t); return {a,e,z:camada(a,e)}; }).sort((p,q)=>p.z-q.z);
  for(const {a,e} of est){
    if(e.h>0){ ctx.save(); ctx.fillStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(e.x,e.y,26,7,0,0,Math.PI*2); ctx.fill(); ctx.restore(); }   // sombra: o pé no chão quando ele está no ar
    if(a.id===V.armado&&!V.limpo){ ctx.save(); ctx.strokeStyle=V.rec?'#ff4a62':'#ffd24a'; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(e.x,e.y,30,9,0,0,Math.PI*2); ctx.stroke(); ctx.restore(); }
    desenhaAtor(ctx,a,e);
  }
  // marcas perto do instante atual
  for(const m of V.limpo?[]:V.cena.marcas){ if(Math.abs(m.t-V.t)>120)continue; const e=estado(m.ator,m.t);
    ctx.save(); ctx.strokeStyle=m.tipo==='contato'?'#ff3355':'#5ad1ff'; ctx.lineWidth=3; ctx.beginPath();
    const y=e.y-(e.h||0); ctx.moveTo(e.x-10,y-70); ctx.lineTo(e.x+10,y-50); ctx.moveTo(e.x+10,y-70); ctx.lineTo(e.x-10,y-50); ctx.stroke(); ctx.restore(); }
  const a=V.limpo?null:ator(V.armado);
  if(a){ const e=estado(a.id,V.t); ctx.save(); ctx.font='bold 14px system-ui'; ctx.fillStyle='#000a'; ctx.fillRect(8,8,440,24);
    ctx.fillStyle='#fff'; ctx.fillText(`${a.ninja} [${a.id}]  ${e.anim} · quadro ${e.f}${e.modo==='quadro'?' (segurado)':''}${e.h>0?` · no ar ${Math.round(e.h)} px`:''}`,14,25); ctx.restore(); }
}
function desenhaQuadros(){
  const a=ator(V.armado), box=$('abas'), q=$('quadros'); box.innerHTML=''; q.innerHTML='';
  if(!a)return;
  const nomes=nomesAnim(a.ninja); if(!nomes.includes(V.aba))V.aba='idle';
  nomes.forEach((n,i)=>{ const b=document.createElement('button'); b.textContent=(i<9?(i+1)+' ':'')+n+' ('+SH[a.ninja].anim[n][2]+')';
    b.className=n===V.aba?'sel':''; b.onclick=()=>escolheAnim(n); box.appendChild(b); });
  const an=animDe(a.ninja,V.aba), S=SH[a.ninja];
  for(let f=0;f<an[2];f++){
    const c=document.createElement('canvas'); c.width=96; c.height=80; c.title=`${V.aba} quadro ${f}`;
    c._f=f;
    const cx=c.getContext('2d'); cx.imageSmoothingEnabled=false;
    const im=img(a.ninja); if(pronto(im)){ const cols=S.W/S.cw, cel=an[1]+f; cx.drawImage(im,(cel%cols)*S.cw,(an[0]+Math.floor(cel/cols))*S.ch,S.cw,S.ch,0,0,96,80); }
    cx.fillStyle='#fff'; cx.font='10px monospace'; cx.fillText(f,3,11);
    c.onclick=()=>escolheQuadro(f); q.appendChild(c);
  }
  marcaQuadro();
}
// só troca a moldura do quadro que está na tela (barato; roda durante a reprodução)
function marcaQuadro(){
  const a=ator(V.armado); if(!a)return; const e=estado(a.id,V.t);
  for(const c of $('quadros').children)c.classList.toggle('sel',e.anim===V.aba&&e.f===c._f);
}
const COR={};
const corAnim=n=>COR[n]||(COR[n]=`hsl(${[...n].reduce((s,ch)=>s*31+ch.charCodeAt(0),7)%360} 55% 42%)`);
function janela(){ const d=M.duracao(V.cena); return Math.max(4000,d+1500,V.t+1000); }
function desenhaLinha(){
  const fx=x=>x*w/tMax, faixas=V.cena.atores.filter(a=>V.cena.trilhas[a.id]||a.id===V.armado);
  const alt=22+faixas.length*20; if(linha.height!==alt)linha.height=alt;
  const w=linha.clientWidth||800; if(linha.width!==w)linha.width=w;
  const tMax=janela();
  lctx.clearRect(0,0,w,alt); lctx.font='10px system-ui'; lctx.fillStyle='#8a90a6';
  for(let s=0;s<=tMax/1000;s+=.5){ const x=fx(s*1000); lctx.fillRect(x,0,1,s%1?5:9); if(s%1===0)lctx.fillText(s+'s',x+2,10); }
  faixas.forEach((a,i)=>{ const y=16+i*20, tr=V.cena.trilhas[a.id]||[];
    lctx.fillStyle=a.id===V.armado?'#262a38':'#1b1d27'; lctx.fillRect(0,y,w,18);
    for(let j=0;j<tr.length;j++){ const s=tr[j]; let k=j; while(k+1<tr.length&&tr[k+1].anim===s.anim&&tr[k+1].modo===s.modo)k++;
      const x0=fx(s.t), x1=Math.max(x0+2,fx(tr[k].t)); lctx.fillStyle=corAnim(s.anim); lctx.fillRect(x0,y+2,x1-x0,14);
      lctx.fillStyle='#fff'; if(x1-x0>30)lctx.fillText(s.anim+(s.modo==='quadro'?' ▮':''),x0+3,y+13); j=k; }
    for(const s of tr)if(s.salto){ lctx.fillStyle='#fff'; lctx.fillRect(fx(s.t),y,2,18); }
    lctx.fillStyle='#cfd3e0'; lctx.fillText(a.ninja+' '+a.id,w-80,y+13); });
  if(V.rec){ lctx.fillStyle='rgba(224,52,76,.25)'; lctx.fillRect(fx(V.rec.t0),14,fx(V.t)-fx(V.rec.t0),alt-14); }
  for(const m of V.cena.marcas){ lctx.fillStyle=m.tipo==='contato'?'#ff3355':'#5ad1ff'; lctx.fillRect(fx(m.t)-1,12,3,alt-12); }
  lctx.fillStyle='#ffd24a'; lctx.fillRect(fx(V.t)-1,0,2,alt);
  linha._tMax=tMax;
}
function hud(){
  const d=M.duracao(V.cena);
  $('tempo').textContent=`${(V.t/1000).toFixed(3)} s / ${(d/1000).toFixed(3)} s`;
  $('bLock').textContent=(V.lock?'🔒':'🔓')+' Lock'; $('bLock').classList.toggle('on',V.lock);
  $('bVer').textContent=V.prev?'■ Parar visualização':'▶ Ver sprite'; $('bVer').classList.toggle('on',V.prev);
  $('bRec').classList.toggle('on',!!V.rec); $('bRec').textContent=V.rec?'■ Parar gravação':'● Gravar';
  $('bPlay').textContent=V.modo==='tocando'||(V.rec&&!V.rec.pausado)?'❚❚ Pausar':'▶ Tocar';
  $('rec').textContent=V.rec?(V.rec.pausado?'❚❚ REC pausado':`● REC ${V.rec.velRec}×`):'';
  $('rec').style.color=V.rec?.pausado?'#e0a234':'#ff4a62';
  palco.classList.toggle('gravando',!!V.rec&&!V.rec.pausado); palco.classList.toggle('pausado',!!V.rec?.pausado);
}
const dica=t=>{ $('dica').textContent=t; };

/* ---------- painel ---------- */
function painelFormacao(){
  for(const [lado,el,ordem] of [['p',$('gP'),[2,1,0]],['e',$('gE'),[0,1,2]]]){
    el.innerHTML='';
    for(let fila=0;fila<3;fila++)for(const prof of ordem){
      const id=`${lado}${fila}${prof}`, a=ator(id), s=document.createElement('select');
      s.innerHTML='<option value="">—</option>'+NINJAS.map(n=>`<option${a?.ninja===n?' selected':''}>${n}</option>`).join('');
      s.onchange=()=>trocaCasa(lado,fila,prof,s.value); el.appendChild(s);
    }
  }
}
function trocaCasa(lado,fila,prof,ninja){
  const id=`${lado}${fila}${prof}`;
  if(V.rec){ painelFormacao(); return; }
  if(V.cena.trilhas[id]&&!confirm('Essa casa tem trilha gravada. Trocar apaga a trilha. Continuar?')){ painelFormacao(); return; }
  guarda(); M.apagaTrilha(V.cena,id);
  V.cena.atores=V.cena.atores.filter(a=>a.id!==id);
  if(ninja)V.cena.atores.push(mkAtor(lado,fila,prof,ninja));
  if(!ator(V.armado))V.armado=V.cena.atores[0]?.id||null;
  carregaImagens(); tudo();
}
// Ficha do ninja escolhido: lê N/ST do jogo (somente leitura), pra saber o que cada animação faz sem lembrar de cabeça
const stNome=k=>k?`${k} (${ST[k]||'?'})`:'—';
function painelFicha(){
  const el=$('ficha'); el.textContent=''; const a=ator(V.armado); if(!a)return;
  const d=N[a.ninja]; if(!d){ el.textContent='Sem ficha no jogo.'; return; }
  const linha=(rot,partes)=>{ const l=document.createElement('div'); l.className='l'; const b=document.createElement('b'); b.textContent=rot+': '; l.appendChild(b);
    for(const x of partes){ if(typeof x==='string'){ l.appendChild(document.createTextNode(x)); continue; } const sp=document.createElement('span'); sp.className=x.c; sp.textContent=x.t; l.appendChild(sp); } el.appendChild(l); };
  const n=document.createElement('div'); n.className='nome'; n.textContent=`${d.name} · ${d.el||'?'} · ${d.role||'?'}`; el.appendChild(n);
  const hits=h=>h?` · ${h.length} golpe${h.length>1?'s':''}`:'';
  if(d.normal)linha('Básico',[`${d.normal.name} (×${d.normal.mult}${hits(d.normal.hits)}) `,{c:'an',t:'anim attack'}]);
  if(d.strong)linha('Forte',[`${d.strong.name} (×${d.strong.mult}${hits(d.strong.hits)}${d.strong.cause?' · deixa ':''}`,...(d.strong.cause?[{c:'st',t:stNome(d.strong.cause)}]:[]),') ',{c:'an',t:'anim strong'}]);
  if(d.jutsu)linha('Jutsu',[`${d.jutsu.name} (custo ${d.jutsu.cost}, recarga ${d.jutsu.cd}${d.jutsu.mult?', ×'+d.jutsu.mult:''}${d.jutsu.target?', alvo '+d.jutsu.target:''}`,...(d.jutsu.cause?[' · deixa ',{c:'st',t:stNome(d.jutsu.cause)}]:[]),`${d.jutsu.stun?' · atordoa':''}) `,{c:'an',t:'anim seals → jutsu'},...(d.jutsu.desc?[`  ${d.jutsu.desc}`]:[])]);
  if(d.chase)linha('Persegue',[{c:'st',t:stNome(d.chase.on)},' → deixa ',{c:'st',t:stNome(d.chase.cause)},` · ${d.chase.name} (×${d.chase.mult}) `,{c:'an',t:'anim chase'}]);
  else linha('Persegue',['não persegue estado'+(d.combo?' (só combo)':'')]);
  if(d.combo)linha('Combo',[`${d.combo.name} (dispara com ${d.combo.at} hits do time${d.combo.target?', alvo '+d.combo.target:''}${d.combo.n?' ×'+d.combo.n:''})`]);
  if(d.dodge)linha('Esquiva',[`${Math.round(d.dodge*100)}%`]);
  const dica2=document.createElement('div'); dica2.className='l'; dica2.style.cssText='color:#6f7488;font-size:11px'; dica2.textContent='Lido do jogo (js/data.js). Estados: D Derrubado · L Lançado (rasteira) · V Voo · R Repelido.'; el.appendChild(dica2);
}
function painelTrilhas(){
  const el=$('trilhas'); el.innerHTML='';
  const ids=Object.keys(V.cena.trilhas);
  if(!ids.length){ el.textContent='Nenhuma ainda.'; return; }
  for(const id of ids){ const tr=V.cena.trilhas[id], a=ator(id), d=document.createElement('div');
    d.innerHTML=`<span>${a.ninja} [${id}] · ${tr.length} amostras · ${(tr[0].t/1000).toFixed(2)}–${(tr[tr.length-1].t/1000).toFixed(2)} s</span>`;
    const b=document.createElement('button'); b.textContent='Apagar'; b.onclick=()=>{ if(confirm('Apagar a trilha de '+a.ninja+'?')){ guarda(); M.apagaTrilha(V.cena,id); tudo(); } };
    d.appendChild(b); el.appendChild(d); }
}
const salvos=()=>{ try{ return JSON.parse(localStorage.getItem(CHAVE)||'{}'); }catch(e){ console.warn('lab: salvos ilegíveis',e); return {}; } };
function painelSalvos(){
  const el=$('salvos'), s=salvos(); el.innerHTML='';
  for(const nome of Object.keys(s).sort()){ const d=document.createElement('div'); d.innerHTML=`<span>${nome}</span>`;
    const ab=document.createElement('button'); ab.textContent='Abrir'; ab.onclick=()=>abre(M.clona(s[nome]));
    const ap=document.createElement('button'); ap.textContent='✕'; ap.title='Apagar'; ap.onclick=()=>{ if(confirm('Apagar "'+nome+'"?')){ const t=salvos(); delete t[nome]; localStorage.setItem(CHAVE,JSON.stringify(t)); painelSalvos(); } };
    d.append(ab,ap); el.appendChild(d); }
}
function abre(c){
  const erros=M.valida(c); if(erros.length){ alert('Arquivo inválido:\n'+erros.join('\n')); return; }
  if(V.rec)terminaGravar();
  V.cena=c; V.t=0; V.desfaz=[]; V.refaz=[]; V.armado=c.atores[0]?.id||null; $('nome').value=c.nome||'';
  carregaImagens(); tudo(); dica('Cena aberta: '+(c.nome||'(sem nome)'));
}
function salvar(){
  const nome=$('nome').value.trim(); if(!nome){ alert('Dá um nome pra cena.'); return; }
  V.cena.nome=nome; const s=salvos(); s[nome]=V.cena; localStorage.setItem(CHAVE,JSON.stringify(s)); painelSalvos(); dica('Salvo: '+nome);
}
function exportar(){
  V.cena.nome=$('nome').value.trim()||V.cena.nome;
  const blob=new Blob([JSON.stringify(V.cena,null,1)],{type:'application/json'}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=`lab_${(V.cena.nome||'cena').replace(/[^\w-]+/g,'_')}.json`; a.click(); URL.revokeObjectURL(a.href);
}
function tudo(){ desenhaQuadros(); painelFormacao(); painelFicha(); painelTrilhas(); painelSalvos(); hud(); }

/* ---------- entrada ---------- */
function noPalco(ev){ const r=palco.getBoundingClientRect(); return {x:(ev.clientX-r.left)*W/r.width, y:(ev.clientY-r.top)*H/r.height}; }
function quemEsta(p){
  const est=V.cena.atores.map(a=>{ const e=estado(a.id,V.t); return {a,e,z:camada(a,e)}; }).sort((u,v)=>v.z-u.z);
  for(const {a,e} of est){ const k=N[a.ninja]?.size||1; const y=e.y-(e.h||0); if(Math.abs(p.x-e.x)<45*k&&p.y<y+12&&p.y>y-125*k)return a.id; }
  return null;
}
palco.addEventListener('pointerdown',ev=>{
  const p=noPalco(ev);
  if(V.rec){ V.arrasto={px:p.x, py:p.y, novo:true}; palco.setPointerCapture(ev.pointerId); palco.style.cursor='grabbing'; return; }
  const id=quemEsta(p);
  if(id){ V.armado=id; V.aba=estado(id,V.t).anim; tudo(); dica(`${ator(id).ninja} [${id}] escolhido. R começa a gravar a partir de ${(V.t/1000).toFixed(2)} s.`); }
});
palco.addEventListener('pointermove',ev=>{
  if(!V.arrasto||!V.rec)return; const p=noPalco(ev), q=V.rec.pose;
  if(V.arrasto.novo){ snapPose(); V.arrasto.novo=false; }   // 1ª mexida do arrasto = um passo do desfazer
  const dx=p.x-V.arrasto.px, dy=p.y-V.arrasto.py; V.arrasto.px=p.x; V.arrasto.py=p.y;
  q.x=Math.max(0,Math.min(W,q.x+dx));
  if(ev.shiftKey)q.h=Math.max(0,Math.min(H,q.h-dy));   // Shift = pulo: só a altura muda, a sombra fica (decisão do dono, 03/12/2026)
  else q.y=Math.max(0,Math.min(H,q.y+dy));
  if(V.rec.pausado)V.rec.mudou=true;
});
const solta=()=>{ V.arrasto=null; palco.style.cursor=''; };
palco.addEventListener('pointerup',solta); palco.addEventListener('pointercancel',solta);

function esfrega(ev){ const r=linha.getBoundingClientRect(); V.t=Math.max(0,(ev.clientX-r.left)/r.width*(linha._tMax||4000)); if(V.modo==='tocando')V.modo='parado'; marcaQuadro(); }
linha.addEventListener('pointerdown',ev=>{ if(V.rec)return; V.esfregando=true; linha.setPointerCapture(ev.pointerId); esfrega(ev);
  const r=linha.getBoundingClientRect(), i=Math.floor((ev.clientY-r.top-16)/20), faixas=V.cena.atores.filter(a=>V.cena.trilhas[a.id]||a.id===V.armado);
  if(faixas[i]&&faixas[i].id!==V.armado){ V.armado=faixas[i].id; tudo(); } });
linha.addEventListener('pointermove',ev=>{ if(V.esfregando)esfrega(ev); });
linha.addEventListener('pointerup',()=>{ V.esfregando=false; });

function tocaPausa(){
  if(V.rec){ pausaGravacao(); return; }
  if(V.modo==='tocando'){ V.modo='parado'; }
  else{ if(V.t>=M.duracao(V.cena))V.t=0; V.modo='tocando'; }
  hud();
}
function marcaAgora(tipo){
  if(!V.armado)return; let texto='';
  if(tipo==='nota'){ texto=prompt('Nota pra esse instante:')||''; if(!texto)return; }
  if(!V.rec)guarda();
  M.marca(V.cena,{t:Math.round(V.t*10)/10, tipo, ator:V.armado, texto}); dica((tipo==='contato'?'Contato':'Nota')+` marcado em ${(V.t/1000).toFixed(3)} s.`);
}
function viraAtor(){ if(!V.rec){ dica('Virar o ator só gravando.'); return; } snapPose(); V.rec.pose.flip=!V.rec.pose.flip; mudouPose(); }
function proximoAtor(){ if(V.rec)return; const l=V.cena.atores, i=l.findIndex(a=>a.id===V.armado); V.armado=l[(i+1)%l.length].id; tudo(); }
function apagaArmado(){ if(V.rec||!V.cena.trilhas[V.armado])return; if(confirm('Apagar a trilha de '+ator(V.armado).ninja+'?')){ guarda(); M.apagaTrilha(V.cena,V.armado); tudo(); } }

document.addEventListener('keydown',ev=>{
  if(ev.target.matches('input,select,textarea'))return;
  const k=ev.key, ctrl=ev.ctrlKey||ev.metaKey, nomes=V.armado?nomesAnim(ator(V.armado).ninja):[];
  if(ctrl&&(k==='z'||k==='Z')){ ev.preventDefault(); ev.shiftKey?refaz():desfaz(); return; }
  if(ctrl&&(k==='y'||k==='Y')){ ev.preventDefault(); refaz(); return; }
  if(ctrl)return;
  if(k===' '){ ev.preventDefault(); tocaPausa(); }
  else if(k==='r'||k==='R'){ V.rec?terminaGravar():comecaGravar(); }
  else if(/^[1-9]$/.test(k)&&nomes[+k-1])escolheAnim(nomes[+k-1]);
  else if(k==='ArrowUp'||k==='ArrowDown'){ ev.preventDefault(); const i=nomes.indexOf(V.aba), n=nomes.length; escolheAnim(nomes[((i+(k==='ArrowUp'?-1:1))%n+n)%n]); }
  else if(k==='ArrowLeft'||k==='ArrowRight'){ ev.preventDefault(); passoQuadro(k==='ArrowLeft'?-1:1); }
  else if((k===','||k==='.')&&!V.rec){ V.modo='parado'; V.t=Math.max(0,V.t+(k===','?-QUADRO_MS:QUADRO_MS)); marcaQuadro(); }
  else if(k==='c'||k==='C')marcaAgora('contato');
  else if(k==='n'||k==='N')marcaAgora('nota');
  else if(k==='f'||k==='F')viraAtor();
  else if(k==='l'||k==='L')alternaLock();
  else if(k==='v'||k==='V')alternaPrev();
  else if(k==='Home'&&!V.rec){ V.t=0; V.modo='parado'; marcaQuadro(); }
  else if(k==='End'&&!V.rec){ V.t=M.duracao(V.cena); V.modo='parado'; marcaQuadro(); }
  else if(k==='Tab'){ ev.preventDefault(); proximoAtor(); }
  else if(k==='Delete')apagaArmado();
  hud();
});
$('bRec').onclick=()=>{ V.rec?terminaGravar():comecaGravar(); };
$('bPlay').onclick=tocaPausa;
$('bIni').onclick=()=>{ if(!V.rec){ V.t=0; V.modo='parado'; marcaQuadro(); hud(); } };
$('bMarca').onclick=()=>marcaAgora('contato'); $('bNota').onclick=()=>marcaAgora('nota');
$('bDesfaz').onclick=desfaz; $('bRefaz').onclick=refaz; $('bLock').onclick=alternaLock; $('bVer').onclick=alternaPrev;
$('bSalvar').onclick=salvar; $('bExport').onclick=exportar; $('bImport').onclick=()=>$('arq').click();
$('bNova').onclick=()=>{ if(confirm('Começar uma cena nova? O que não foi salvo some.'))novaCena(); };
$('arq').onchange=async ev=>{ const f=ev.target.files[0]; if(!f)return; try{ abre(JSON.parse(await f.text())); }catch(e){ alert('Não consegui ler o arquivo: '+e.message); } ev.target.value=''; };

/* ---------- laço ---------- */
let ultimo=performance.now(), tVisto=-1, armVisto=null;
function laco(agora){
  const dt=Math.min(100,agora-ultimo); ultimo=agora;
  if(V.modo==='tocando'){ V.t+=dt*num('vel',1); const d=M.duracao(V.cena); if(V.t>=d){ V.t=d; V.modo='parado'; hud(); } }
  else if(V.rec&&!V.rec.pausado){ V.t+=dt*V.rec.velRec; atualizaPose(); registra(); }
  desenha(); desenhaLinha(); if(V.prev)desenhaPrev(agora);
  if(V.t!==tVisto||V.armado!==armVisto){ tVisto=V.t; armVisto=V.armado; hud(); marcaQuadro(); }   // relógio e moldura seguem o tempo, venha a mudança de onde vier
  requestAnimationFrame(laco);
}
novaCena();
for(const id of Object.keys(IMG))IMG[id].addEventListener('load',desenhaQuadros,{once:true});
requestAnimationFrame(laco);
// leitura pros testes (tools/lab/test_gravador.py); nada no jogo usa isso
window.LAB={V,M,painelFicha,alternaLock,alternaPrev,desfaz,refaz,estado,comecaGravar,terminaGravar,pausaGravacao,escolheAnim,escolheQuadro,marcaAgora,tocaPausa,abre};
})();
