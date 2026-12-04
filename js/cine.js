// cine.js — câmera, smash/knock, cenas de jutsu, deslocamentos
"use strict";
const PLAN_SCENES={
  forge:{image:'bg/forja.png',ambient:'cinzas',sound:'cinzas'},
  mist:{image:'bg/noite-nevoa.png',ambient:'noite_nevoa',sound:'noite'}
};
function resetFieldScene(){
  const bg=$('planBg');
  bg.classList.remove('on','ext');
  bg.dataset.theme='';
  bg.dataset.bg='';
  bg.style.backgroundImage='';
  $('field').classList.remove('plan-active');
  $('fog').classList.remove('on');
  $('planCurtain').getAnimations({subtree:true}).forEach(animation=>animation.cancel());
}
function showFieldScene(theme){
  const bg=$('planBg'), plan=PLAN_SCENES[theme];
  if(bg.dataset.theme===(theme||''))return;
  bg.dataset.theme=theme||'';
  if(plan)bgExt(bg,plan.image);
  else{ bg.classList.remove('ext'); bg.dataset.bg=''; bg.style.backgroundImage=''; }
  bg.classList.toggle('on',!!plan);
  $('fog').classList.toggle('on',theme==='mist');
  $('field').classList.toggle('plan-active',!!plan);
  if(foe){ ambStart(plan?.ambient||foe.bg); ambSndStart(plan?.sound||foe.bg); }
}
async function transitionField(theme,enter,change){
  const curtain=$('planCurtain'), veil=curtain.querySelector('.veil');
  const forge=theme==='forge', effect=curtain.querySelector(forge?'.magma':'.mist');
  curtain.dataset.theme=theme;
  const animations=[], battle=token;
  const animate=(el,frames,ms)=>{
    const animation=el.animate(frames,{duration:ms/speed,fill:'both',easing:'ease-in-out'});
    animations.push(animation);
    return animation.finished;
  };
  try{
    if(forge){
      await animate(veil,[{opacity:0},{opacity:1}],320);
      await animate(effect,enter?
        [{opacity:0,transform:'translateY(65%)'},{opacity:1,transform:'translateY(-15%)'}]:
        [{opacity:0,transform:'translateY(25%)'},{opacity:.83,transform:'translateY(-18%)',offset:.32},
          {opacity:0,transform:'translateY(70%)'}],enter?400:320);
    }else{
      await Promise.all([
        animate(effect,[{opacity:0,transform:'translate(-16%,36%) scale(.95)'},
          {opacity:.87,transform:'translate(0,6%) scale(1.13)',offset:.65},
          {opacity:1,transform:'translate(7%,-6%) scale(1.23)'}],690),
        animate(veil,[{opacity:0},{opacity:.08,offset:.57},{opacity:.93}],690)
      ]);
    }
    if(battle!==token)throw ABORT;
    change();
    await animate(curtain,[{opacity:1},{opacity:0}],forge?440:590);
    if(battle!==token)throw ABORT;
  }catch(error){
    if(battle!==token)throw ABORT;
    throw error;
  }finally{
    animations.forEach(animation=>animation.cancel());
  }
}
function zoomTo(x,y,s,slow){const c=$('cam'); c.classList.toggle('slow',!!slow); c.style.transformOrigin=`${x}px ${y}px`; c.style.transform=`scale(${s})`;}
function zoomOut(slow){const c=$('cam'); c.classList.toggle('slow',!!slow); c.style.transform='';}
function bigSlash(x,y,att,state){ const dir=att.side==='p'?1:-1, ang={R:-6,L:-24,V:-58,D:52}[state]*dir;
  for(const k of ['','b']){const e=document.createElement('div'); e.className='bslash '+k; e.style.left=x+'px'; e.style.top=(y+(k?14:0))+'px'; e.style.setProperty('--c',att.d.c); e.style.setProperty('--r',ang+'deg'); $('fx').appendChild(e); battleAfter(()=>e.remove(),420);} }
function speedLines(state){ slineFx(state); }   // desenhadas no canvas #fxc (antes: camada de 1552x1048 animando background-position = repintura gigante)
function crack(x,y){ const c=document.createElement('div'); c.className='crack'; c.style.left=x+'px'; c.style.top=y+'px';
  for(let i=0;i<9;i++){const l=document.createElement('i'); l.style.rotate=`${i*40+R(-14,14)}deg`; l.style.setProperty('--w',R(40,110)+'px'); c.appendChild(l);} $('fx').appendChild(c); battleAfter(()=>c.remove(),560); }
// golpe que muda o estado do alvo: zoom no ponto do corte, câmera lenta, e o alvo sai voando. SÓ TELA: a regra já gravou o estado (poeEstado)
async function smash(att,t,state){
  if(t.d.immuneState){ kazanGuard(t); return; }
  const p=cur(t);
  zoomTo(p.x,p.y-60,1.5); bigSlash(p.x,p.y-60,att,state); speedLines(state); flashSoft(); sfx.heavy();
  await hitstop(80);
  zoomOut(true); await knock(t,state);
}
// arremessa o alvo conforme o estado: Repelido bate na borda da tela, Voo sobe alto, Lançado (rasteira) sai do chão baixo, Derrubado desaba no chão (só a pose; quem grava é a regra)
async function knock(t,state,quietCamera=false){
  if(t.d.immuneState){ kazanGuard(t); return; }
  const b=pos(t), d=t.side==='p'?-1:1, lim=x=>Math.max(70-b.x,Math.min(1082-b.x,x)); if(!t.off)t.off={x:0,y:0};
  const wasAir=t.off.y<0, p0=cur(t);
  if(state==='R'){t.off.x=(d>0?1082:70)-b.x; t.off.y=wasAir?-70:0;}
  else if(state==='V'){t.off.x=lim(t.off.x+d*60); t.off.y=-230;}
  else if(state==='L'){t.off.x=lim(t.off.x+d*40); t.off.y=-56;}
  else{t.off.x=lim(t.off.x+d*46); t.off.y=0;}
  t.vs=state; t.st.className='st '+state; stPose(t,state); t.el.style.zIndex=55;
  { const p1=cur(t); trailFx(p0.x,p0.y-60,p1.x,p1.y-60,state); }   // rastro de vento no canvas (antes: drop-shadow de 60px no sprite)
  t.el.classList.add('fly','fly'+state);
  t.mv.style.transform=`translate(${t.off.x}px,${t.off.y}px)`;
  fl(t,ST[state]+'!','state'); sfx.knock(state);
  await sleep(240);
  t.el.classList.remove('flyR','flyL','flyV','flyD');
  const p=cur(t);
  if(state==='R'){ sfx.wall(); dust(t,20); crack(p.x+d*26,p.y-60);
    if(!quietCamera){ shake(); zoomTo(p.x,p.y-60,1.16); await sleep(120); zoomOut(true); }
    if(wasAir){t.off.y=0; t.mv.style.transform=`translate(${t.off.x}px,0)`;} }
  else if(state==='D'){ sfx.thud(); dust(t,wasAir?22:12); shake(); if(wasAir){zoomTo(p.x,p.y,1.14); await sleep(110); zoomOut(true);} }
  await sleep(150); t.el.classList.remove('fly');
}
// hit-stop: congela anims (não os efeitos) por um instante no impacto
async function hitstop(ms){
  const f=$('field'), battleToken=token;
  f.classList.add('hs'); frozen=true;
  try{await sleep(ms);}finally{
    if(battleToken===token){ frozen=false; f.classList.remove('hs'); }
  }
}
function strikeRecoil(t,dir,finisher){
  const x=dir*(finisher?19:12), y=finisher?-16:-3;
  t.st.animate([
    {translate:`${x}px ${y}px`},
    {translate:`${x*.35}px ${y*.45}px`,offset:.6},
    {translate:'0 0'}
  ],{duration:(finisher?135:120)/speed,easing:'ease-out'});
}
function retrig(el,cls){el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);}
// flash e tremor via Web Animations (só opacity/translate = compositor; sem reflow forçado nem animar margin do campo inteiro)
function flash(){ $('flash').animate([{opacity:.85},{opacity:0}],{duration:300/speed,easing:'ease-out'}); }
function flashSoft(){ $('flash').animate([{opacity:.4},{opacity:0}],{duration:220/speed,easing:'ease-out'}); }
let shakeA=null;
function shake(k){ const m=k||1; if(shakeA)shakeA.cancel();
  shakeA=$('cam').animate([{translate:'0 0'},{translate:`${-12*m}px 0`},{translate:`${12*m}px ${7*m}px`},{translate:`${-7*m}px 0`},{translate:`${5*m}px ${-5*m}px`},{translate:'0 0'}],{duration:280/speed}); }
function ink(txt,hold){$('inkT').textContent=txt; const k=$('ink'); k.className=txt.length>8?'sm':''; void k.offsetWidth; k.classList.add(hold?'hold':'on');}
function hitsEl(side){
  const id='hits'+side.toUpperCase();
  let el=$(id);
  if(!el){ el=document.createElement('div'); el.id=id; el.className='hits '+(side==='p'?'r':'l'); $('field')?.appendChild(el); }
  return el;
}
function hitsScale(n){ return Math.min(1.65,1+Math.max(0,n-1)*(.65/19)); }
function renderHits(side,pop=false){
  const n=vHits[side]|0, h=hitsEl(side), sideCls=side==='p'?'r':'l';
  if(h._pop){ h._pop.cancel(); h._pop=null; }
  if(n<1){ h.className='hits '+sideCls; h.textContent=''; h.style.removeProperty('--hs'); return; }
  const sc=hitsScale(n), tier=n>=15?' t15':n>=10?' t10':'';
  h.textContent=n+' Hit';
  h.style.setProperty('--hs',sc.toFixed(3));
  h.className='hits '+sideCls+' vis'+tier;
  if(pop){
    const peak=Math.min(1.82,sc*1.18);
    h._pop=h.animate([
      {transform:`translateY(-50%) scale(${(sc*.84).toFixed(3)}) rotate(-5deg)`},
      {transform:`translateY(-50%) scale(${peak.toFixed(3)}) rotate(-5deg)`,offset:.38},
      {transform:`translateY(-50%) scale(${sc.toFixed(3)}) rotate(-5deg)`}
    ],{duration:220/Math.max(1,speed),easing:'ease-out'});
  }
}
function drawHits(){ renderHits('p',false); renderHits('e',false); if(!(vHits.p||vHits.e)){ const b=$('hband'); if(b)b.className='hband'; } }
function showHits(n,side){
  if(side!=='p'&&side!=='e')return;
  const val=n|0, prev=vHits[side]|0;
  vHits[side]=val;
  const grew=val>prev&&val>=1;
  renderHits(side,grew);
  if(grew&&val>=10&&val%10===0){
    const b=$('hband');
    b.textContent=`MAIS DE ${val} COMBO`;
    b.className='hband '+(side==='p'?'r':'l');
    void b.offsetWidth;
    b.classList.add('on');
  }
}
function clearHitsUi(){
  for(const s of ['p','e']){
    const h=$('hits'+s.toUpperCase());
    if(!h)continue;
    if(h._pop){ h._pop.cancel(); h._pop=null; }
    h.className='hits '+(s==='p'?'r':'l');
    h.textContent='';
    h.style.removeProperty('--hs');
  }
  const b=$('hband');
  if(b)b.className='hband';
}
function comboLine(name,count,id,side=curSide){const c=$('clist'); c.className=side==='p'?'l':'r'; const d=document.createElement('div'); d.className='ci'; d.innerHTML=`<i class="cip"></i>${name}<b>${count} Combo</b>`; if(id)portrait(d.firstChild,id,.8,30,30); sfx.combo(count); c.appendChild(d); battleAfter(()=>d.remove(),1900);}

// cena isolada (jutsu e perseguição): fundo escuro e só os participantes visíveis, do começo ao fim.
// sceneAdd revela mais gente (a perseguição acumula); sceneOff só roda quando todos voltaram pra casa.
const scene={on:false};
function sceneOn(list){ $('field').classList.add('dim'); scene.on=true; all().forEach(x=>x.el?.classList.toggle('ghost',!list.includes(x))); }   // x.el: clone que a regra criou e a tela ainda não montou
function sceneAdd(u){ if(scene.on)u.el?.classList.remove('ghost'); }
function sceneOff(){ scene.on=false; $('field').classList.remove('dim'); if(U)all().forEach(x=>x.el?.classList.remove('ghost','cmb','tgt')); }
// marca quem vai levar o golpe (jutsu, perseguição, tsunami): círculo vermelho pulsando nos pés
function markTargets(ts){ ts.forEach(t=>{ sceneAdd(t); t.el.classList.add('tgt'); }); }
// esquiva: anim 'dodge' do atlas se existir; senão um passo pra trás translúcido. Sem número, sem texto.
async function evade(t,quiet=false){ sfx.dodge(t); if(!quiet)fxAt(t,'dodge',t,.9);
  retrig(t.st,'dodge'); if(an_of(t).dodge)setAnim(t,'dodge',0,true);   // passo pra trás em CSS + anim do atlas, se tiver
  await sleep(Math.max(320,animMs(t,'dodge'))); t.st.classList.remove('dodge');
  if(t.v?.alive&&!t.vs)setAnim(t,'idle'); }
// espera os efeitos de partícula acabarem (cada jutsu dura o que o efeito dele dura), entre min e max ms
async function fxWait(min,max){ await sleep(min); for(let t=min;t<max&&(FX.length||BOLT.length);t+=60)await sleep(60); }

async function cine(u,sk,ts){
  const tag=$('jtag'), c=$('cut'), cp=$('cutP');
  sceneOn([u]); if(!sk.cutin){ setAnim(u,'cast'); sfx.cast(u); fxAt(u,'aura',u,1.05,18); }
  skTag(u,sk.name);
  await sleep(260);
  c.style.setProperty('--c',u.d.c); c.style.setProperty('--cut-size',`${Math.min(60,Math.floor(595/(sk.name.length*.68)))}px`); cp.className='cp '+(u.side==='p'?'l':'r'); $('cutN').textContent=sk.name; $('cutN').className='cn '+(u.side==='p'?'l':'r');
  if(sk.cutin){ cp.classList.add('dragon'); kazanCutin(cp); }
  else portrait(cp,u.id,5.2,520,290,'cast',8);
  retrig(c,'on'); await sleep(640);
  if(ts.some(t=>t.side!==u.side))markTargets(ts); else ts.forEach(sceneAdd);   // aliados (cura/escudo) só aparecem; inimigos ficam marcados
}
// golpe final: zoom no último a cair, clarão, "RESULTADO" e hit-stop longo (uma vez por luta; finDone zera no run)
let finDone=false;
async function finale(t){ if(finDone)return; finDone=true; const p=cur(t); zoomTo(p.x,p.y-60,1.35); flash(); ink('RESULTADO'); await hitstop(650); zoomOut(true); }
// legenda lateral com retrato + nome do golpe (jutsu e Forte); some no endCine
function skTag(u,name){ const tag=$('jtag'); tag.className='jtag '+(u.side==='p'?'l':'r'); tag.style.setProperty('--c',u.d.c); portrait($('jtP'),u.id,1.5,50,50); $('jtN').textContent=name; void tag.offsetWidth; tag.classList.add('on'); }
// fim do Lacre Rompido (Yugami): câmera fecha nele e o capuz volta em câmera lenta (~3s no total); u.ts = escala de tempo da anim (tick)
async function rehoodCine(u){ const p=cur(u), sz=u.d.size||1;
  sceneOn([u]); zoomTo(p.x,p.y-70*sz,1.9,true); sfx.cast(u); await sleep(300);
  const ms=Math.max(300,animMs(u,'rehood')); u.ts=Math.min(1,ms/2300); setAnim(u,'rehood',0,true); fxAt(u,'aura',u,1.1,0,{fps:5}); sfx.rehood();
  try{ await sleep(ms/u.ts); } finally{ u.ts=1; }
  if(u.vsolto)setForm(u,false); setAnim(u,'idle'); flashSoft(); fl(u,'capuz lacrado','shieldf'); await sleep(400);
  zoomOut(true); sceneOff(); await sleep(250); }
function endCine(){ $('jtag').classList.remove('on'); }
const ENTRY_AIR_MS=320, ENTRY_X_EASE='cubic-bezier(.15,.55,.4,1)', ENTRY_Y_EASE='cubic-bezier(.5,0,.9,.55)';
function entryOffset(u){
  const p=pos(u);
  const x=u.side==='p'?110:1152-110, y=120+u.row*26;
  return {x:x-p.x,y:y-p.y};
}
function preparaSaidaAerea(u,duration){
  const start=entryOffset(u);
  const current=new DOMMatrixReadOnly(getComputedStyle(u.mv).transform);
  const x=start.x-current.m41, y=start.y-current.m42;
  return new Animation(new KeyframeEffect(u.spr,[{translate:'0px 0px'},{translate:`${x}px ${y}px`}],
    {duration,easing:'linear',fill:'both'}));
}
const HOP_IDA=190, HOP_VOLTA=250, HOP_LIFT=10, HOP_SQUASH=.07;
const hopTranslate=(x,y)=>`translate(${x}px,${y}px)`;
function hopState(t){
  const squash=HOP_SQUASH*Math.max(0,1-Math.min(t,1-t)/.12);
  return {lift:HOP_LIFT*Math.sin(Math.PI*t),sx:1+squash*.6,sy:1-squash};
}
function hopAnimation(el,frames,duration){
  const animation=el.animate(frames,{duration});
  if(timeHeld){ animation.pause(); freezeAnimations.add(animation); }
  return animation;
}
function hopEcho(u,from,to,duration,life){
  for(const f of lite?[.5]:[1/3,2/3]){
    battleAfter(()=>{
      if(!u.el.isConnected)return;
      const w=u.el.cloneNode(false), mv=u.mv.cloneNode(false), st=u.st.cloneNode(false);
      const x=from.x+(to.x-from.x)*f, y=from.y+(to.y-from.y)*f;
      w.className='u '+u.side+' echo'; w.style.zIndex=u.z-1; w.style.pointerEvents='none'; w.style.opacity='0';
      mv.style.transition='none'; mv.style.transform=hopTranslate(x,y-hopState(f).lift);
      st.className='st'; const sc=u.spr.cloneNode(true); sc.classList.remove('glw'); sc.querySelector('.glc')?.remove();
      const dst=sc.querySelector('.spcv');
      if(dst&&u.spcv&&u.spcv.width){ dst.width=u.spcv.width; dst.height=u.spcv.height; dst.getContext('2d').drawImage(u.spcv,0,0); }
      st.appendChild(sc);
      mv.appendChild(st); w.appendChild(mv); $('units').appendChild(w);
      hopAnimation(w,[{opacity:.42},{opacity:0}],life);
      const bye=()=>{ if(dst)dst.width=dst.height=0; w.remove(); };
      battleAfter(bye,life,bye);
    },duration*f);
  }
}
// A reprodução chama este movimento no ponto do roteiro em que o ninja sai da casa.
function tocaMovimento({u,to,ms}){
  const matrix=new DOMMatrixReadOnly(getComputedStyle(u.mv).transform);
  const from={x:matrix.m41,y:matrix.m42}, duration=ms/speed;
  u.hopMotion?.forEach(a=>a.cancel());
  u.mv.style.transition='none';
  u.mv.style.transform=to.x||to.y?hopTranslate(to.x,to.y):'';
  setAnim(u,HOP_SPRITE.has(u.id)&&an_of(u).hop?'hop':'idle',0);   // sprite de pulo (volta pro idle sozinho no fim) ou idle + arco em código
  if(Math.hypot(to.x-from.x,to.y-from.y)<1){ u.hopMotion=null; u.mv.style.transition=''; return; }
  const move=hopAnimation(u.mv,[
    {transform:hopTranslate(from.x,from.y),easing:'cubic-bezier(.333,.667,.667,1)'},
    {transform:hopTranslate(to.x,to.y)}
  ],duration);
  const arc=hopAnimation(u.st,[0,.12,.25,.5,.75,.88,1].map(offset=>{
    const {lift,sx,sy}=hopState(offset);
    return {offset,transformOrigin:'0 0',transform:`translateY(${-lift}px) scale(${sx},${sy})`};
  }),duration);
  const motion=[move,arc]; u.hopMotion=motion;
  hopEcho(u,from,to,duration,HOP_IDA*.9/speed);
  const termina=()=>{
    if(u.hopMotion!==motion)return;
    motion.forEach(a=>a.cancel()); u.hopMotion=null; u.mv.style.transition='';
  };
  battleAfter(termina,duration,termina);
}
async function dashTo(u,t,keep){
  const a=pos(u), b=cur(t), dir=u.side==='p'?1:-1;
  const reach=82*((u.d.size||1)+(t.d.size||1))/2;
  const to={x:b.x-dir*reach-a.x,y:b.y-a.y+2};
  u.el.style.zIndex=60;
  if(!keep&&!u.d.stationary)tocaMovimento({u,to,ms:HOP_IDA});
  else u.mv.style.transform=hopTranslate(to.x,to.y);
  await sleep(HOP_IDA);
}
function home(u){
  u.el.style.zIndex=u.z;
  if(u.v?.alive===false&&usaRetirada(u))return;
  const podePular=u.v?.alive&&!u.vs&&!u.d.stationary;
  if(podePular&&u.mv.style.transform){
    tocaMovimento({u,to:{x:0,y:0},ms:HOP_VOLTA});
    return;
  }
  u.mv.style.transform='';
  if(u.v?.alive&&!u.vs)setAnim(u,u.d.stationary&&u.v.stunned?'stun':'idle');
}
// frasco que se multiplica no ar (split): sobe até um ponto no meio do campo, estoura em vários e cada um cai num alvo
async function shootSplit(u,ts){ const a=cur(u), d=u.side==='p'?1:-1, ax=ts.reduce((m,t)=>m+cur(t).x,0)/ts.length, m={x:(a.x+ax)/2, y:a.y-190};
  if(!fxShot(u,{x:m.x,y:m.y+66},220))flyDot(u,m,190); await sleep(220);
  flashSoft(); sfx.shoot(u); em(lite?8:20,()=>prt(m.x,m.y,0,0,R(-3,3),R(-3,3),.05,R(12,20),R(3,5),0,pk(PAL[u.d.el]||['#fff'])));
  ts.forEach(t=>{ const b=cur(t); if(!fxShot(u,b,260,m))flyDot(u,{x:b.x,y:b.y-68},230,m); }); await sleep(260); }
function flyDot(u,to,ms,from){ const a=from||{x:cur(u).x+(u.side==='p'?54:-54),y:cur(u).y-72}, e=document.createElement('div');   // projétil genérico (sem atlas)
  e.className='proj'; e.style.left=a.x+'px'; e.style.top=a.y+'px'; e.style.setProperty('--c',u.d.c); $('fx').appendChild(e);
  void e.offsetWidth; e.style.transform=`translate(${to.x-a.x}px,${to.y-a.y}px)`; battleAfter(()=>e.remove(),ms/speed); }
async function shoot(u,t,from,ms=320){ if(fxShot(u,t,ms,from)){ await sleep(ms); return; }
  const a=pos(u), b=cur(t), dir=u.side==='p'?1:-1;
  flyDot(u,{x:b.x,y:b.y-68},from?ms:190,from||{x:a.x+dir*54,y:a.y-72});
  await sleep(from?ms:190);
}

