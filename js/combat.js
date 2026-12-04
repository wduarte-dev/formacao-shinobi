// combat.js — reprodução de ações, HUD de jutsus e comandos do jogador
"use strict";
let comandosJogador=[], tocandoRegra=false, planoAuto=null, historicoRodadas=[];
function limpaComandos(conservaMotor=false){
  comandosJogador=[]; tocandoRegra=false;
  if(conservaMotor)return;
  planoAuto?.encerra(); planoAuto=null; historicoRodadas=[];
}
function mudaAuto(){
  autoP=!autoP;
  planoAuto?.descarta();
}
function enviaComando(cmd){
  if(!battleOn)return;
  planoAuto?.descarta();
  if(tocandoRegra)comandosJogador.push(cmd);
  else aplicaComando(cmd);
}
function armClick(u){
  const sk=tocandoRegra?shownJutsu(u):availableJutsu(u);
  if(tocandoRegra&&!shownReady(u,sk))return;
  enviaComando({tipo:'armar',u,sk});
}
telaOn('jutsuArmado',()=>{ sfx.arm(); drawJ(); });
// barra de jutsus: desenha SÓ pela cópia da tela (vChakra + u.v), como a HUD
let vChakra={p:0,e:0};
telaOn('chakra',c=>{ vChakra={p:c.p,e:c.e}; });
// global-motor: copia da tela dos hits por lado na rodada, espelho de vChakra
let vHits={p:0,e:0};
telaOn('hits',h=>{ vHits={p:h.p|0,e:h.e|0}; drawHits(); });
const shownJutsu=u=>u.v?.armed||(u.d.recast&&u.v?.field?u.d.recast:u.d.jutsu);
const shownReady=(u,j)=>{ const v=u.v; return !!(j&&v&&v.alive&&v.cd===0&&!v.armed&&vChakra[u.side]>=j.cost); };
function drawJ(){
  for(const s of ['p','e']){$('tck'+s.toUpperCase()).style.transform=`scaleX(${Math.min(100,vChakra[s])/100})`; $('ckn'+s.toUpperCase()).textContent='Chakra '+vChakra[s];}
  const b=$('sbar');
  // os botões nascem uma vez por batalha e só mudam de estado depois: assim nenhum clique se perde quando a barra atualiza no meio da ação
  if(b.dataset.t!==String(token)){ b.dataset.t=token; b.innerHTML='';
    U.p.forEach(u=>{const j=shownJutsu(u), w=document.createElement('div'), x=document.createElement('button');
      w.className='skw'; x.className='sk'; x.style.setProperty('--c',u.d.c); x.title=j.name+': '+j.desc;
      const ki=document.createElement('i'); ki.className='ki'; x.appendChild(ki);
      const kp=document.createElement('i'); kp.className='kp'; x.appendChild(kp);
      if(fxIcon(ki,u.id,58)){ x.classList.add('ic'); portrait(kp,u.id,1.0,32,32,'icon'); } else portrait(kp,u.id,2.3,58,58);
      x.insertAdjacentHTML('beforeend',`<span class="cost">${j.cost}</span><span class="cdv"></span>`);
      const lb=document.createElement('span'); lb.className='lb';
      x.onclick=()=>armClick(u);
      w.appendChild(x); w.appendChild(lb); b.appendChild(w); u.sk=x; u.skl=lb; u.skc=x.querySelector('.cdv'); }); }
  U.p.forEach(u=>{const j=shownJutsu(u), x=u.sk, v=u.v; if(!x||!v)return;
    const armed=!!v.armed;
    x.classList.toggle('armed',armed); x.classList.toggle('off',!(armed||shownReady(u,j)));
    x.title=j.name+': '+j.desc; x.querySelector('.cost').textContent=j.cost;
    u.skc.textContent=v.alive&&v.cd>0?v.cd:!v.alive?'✕':'';
    u.skl.textContent=armed?(j.instant?'na fila':'preparado'):j.name; });
}
telaOn('campo',e=>{
  if(e.on)showFieldScene(e.fx.visual||null);
  else{ $('fog').classList.remove('on'); if(!e.keep)showFieldScene(null);
    if(!e.consumed)log(e.fx.visual==='forge'?'O Plano da Forja se apaga':'O campo de névoa se dissipa'); }
  drawJ(); });
// Status: Resistiu (chance por ninja, RES em data.js); seal = sem jutsu, blind = sem básico, sleep = perde a ação e acorda com dano
// texto flutuante que é RESULTADO da regra (Resistiu, Selado, nome do Selo Final): entra na fila e aparece quando a tela chega lá
telaOn('nota',({t,txt,cls})=>fl(t,txt,cls));
async function dismissField(){
  if(fieldA?.fx.visual)await transitionField(fieldA.fx.visual,false,clearField);
  else clearField();
}
// apresentação do dano (escuta o evento 'dano' da regra em regra.js): som, texto flutuante, tranco, contador, morte
// lê só o evento e a foto que veio com ele (e.v), nunca a unidade da regra
telaOn('dano',e=>{ const {t,d:r,cls,adv,evt,impact}=e, v=e.v; t.v=v;
  if(e.shHit){ if(v.shield<=0)sfx.sbreak(); else sfx.absorb(); }
  if(cls!=='cost'&&cls!=='dot'&&r>0&&e.hp0-r>0)sfx.voz(t,'dor',.3);
  if(cls==='cost'){
    if(r>0)fl(t,'-'+r+' PV','dot');
    if(t.side==='p'&&e.hp0>=v.max*.25&&v.hp<v.max*.25)sfx.lowhp();
    upd(t); return;
  }
  if(e.woke)fl(t,'Acordou','info2');
  fl(t,r>0?'-'+r:'bloqueou',cls+(adv>0?' adv':adv<0?' dis':''),impact);
  if(adv&&r>0&&(!impact||impact.showElement)){
    fl(t,evt,'elem'+(adv>0?' adv':' dis'),impact?{textX:105,textY:-18,textMs:750}:undefined);
  }
  if(!impact){
    const hs=[t.spr,...(t.gl||[])]; hs.forEach(x=>x.classList.add('hit')); battleAfter(()=>hs.forEach(x=>x.classList.remove('hit')),120);
  }
  if(cls!=='dot')showHits(e.hits,e.side);
  if(t.side==='p'&&v.hp>0&&e.hp0>=v.max*.25&&v.hp<v.max*.25)sfx.lowhp();
  if(e.clone)return;
  if(e.died){ sfx.death(); sfx.voz(t,'queda'); if(t.side==='p'&&U.p.filter(x=>x.v?.alive&&x!==t).length===1)sfx.last(); if(e.wasMark)t.el.classList.remove('mk'); t.vs=null; t.st.className='st';
    const retirada=usaRetirada(t);
    if(retirada)iniciaRetirada(t); else setAnim(t,'die');
    if(t.off&&t.off.y<0){
      const rate=retirada?speed:1;
      t.off.y=0;
      t.mv.style.transition=`transform ${350/rate}ms cubic-bezier(.55,0,.9,.55)`;
      t.mv.style.transform=`translate(${t.off.x}px,0)`;
      battleAfter(()=>{t.mv.style.transition='';},420/rate);
    }
  }
  else if(v.alive&&!t.vs)setAnim(t,'hurt');   // t.vs = pose de estado da tela (a regra grava t.state, a tela não lê)
  upd(t); });
telaOn('substitui',({t,clone,hits,side})=>{ sceneAdd(clone); dust(t,8); fl(t,t.d.passive,'info2'); log(nm(t)+' usa <b>Substituição</b>'); showHits(hits,side); });
// clones: a regra cria/some (state.js); a tela monta e anima quando tocar
telaOn('nasce',({c})=>{ mountUnit(c); ACT.push(c); setAnim(c,'birth'); sceneAdd(c); });
telaOn('some',({c,wasMark})=>{
  c.vs=null; c.st.className='st'; if(wasMark)c.el.classList.remove('mk');
  setAnim(c,'vanish',0,true); dust(c,8);
  const battle=U;
  battleAfter(()=>{ c.el.remove(); if(U===battle)ACT=ACT.filter(u=>u!==c); },animMs(c,'vanish')/speed);
});
async function tocaKo(R,u,t){
  comboShowList(u,t,R.cmb); await tocaChain(R.chain,u);
  if(R.levanta){ await sleep(140); poseEstado(t,null); t.el.style.zIndex=t.z; }
}
// Combo em sequência (Keshin): golpes em cadeia; morreu o alvo, escolhe outro e se aproxima de novo
async function tocaSequence(R){
  const {u,sk}=R; let t=null;
  for(const st of R.steps){
    await gate();
    if(st.novo){ t=st.t; await dashTo(u,t); }
    const ms=animMs(u,st.an), impact=ms*sk.hits[st.part];
    sfx.swing(); setAnim(u,st.an,0,true); await sleep(impact);
    if(st.dodged){ await evade(t); log(`${nm(t)} desvia de <b>${sk.name}</b>`); break; }
    strikeFx(u,t,sk.contactY?.[st.part]??-75,st.finisher);
    sfx.hit(u,'atk'); if(st===R.steps[0])sfx.voz(u,'golpe',.6);
    tocaAte(st.n);
    if(st.dealt!==null)strikeRecoil(t,u.side==='p'?1:-1,st.finisher);
    if(st.fim){ await finale(t); break; }
    if(st.finisher){
      shake(.65);
      if(st.launch){ await smash(u,t,sk.cause); break; }
      sfx.heavy();
    }
    // Troca parte da recuperação pela pausa no contato, mantendo o ritmo do combo.
    const stop=st.finisher?70:48;
    await hitstop(stop); await sleep(Math.max(0,ms-impact+28-stop));
  }
  if(R.hits)log(`${nm(u)} usa <b>${sk.name}</b> (${R.hits} golpes): ${R.damage} de dano`);
  home(u);
  if(R.chain)await tocaKo(R,u,R.t);
  await sleep(160);
}
// Golpes do Kaen com contato no quadro (KAEN_STRIKES): regra em laço fixo, a tela toca cada contato no quadro dele
async function playContactStrike(R){
  const {u,main:t,sk,an,contacts,dodged,plan}=R;
  const basic=sk===u.d.normal, dir=u.side==='p'?1:-1, anim=an_of(u)[an];
  const onFrame=new Map();
  function at(frame,action){
    if(!onFrame.has(frame))onFrame.set(frame,[]);
    onFrame.get(frame).push(action);
  }
  let dodge, shown=0;
  contacts.forEach((contact,i)=>{
    for(const effect of contact.effects){
      if(!dodged||effect.arc)at(effect.frame,()=>{if(t.v?.alive||effect.arc)contactFx(u,effect);});
    }
    at(contact.frame,()=>{
      if(dodged){dodge||=evade(t,true).then(()=>null,error=>({error}));return;}
      const r=plan[i]; if(!r)return;
      tocaAte(r.n);
      if(!shown++)sfx.voz(u,'golpe',basic?.3:.7);
      sfx.hit(u,basic?'atk':sk.customSfx===false?'':'forte');
      if(r.dealt!==null){
        if(t.v?.alive)t.st.animate([
          {translate:`${dir*contact.recoil}px 0`,scale:contact.squash?'1.12 .9':'1'},
          {translate:'0 0',scale:'1'},
        ],{duration:(contact.squash?240:135)/speed,easing:'ease-out'});
        hitstop(contact.stop).catch(error=>{if(error!==ABORT)console.error(error);});
      }
    });
  });
  sfx.swing();
  await dashTo(u,t);
  setAnim(u,an,0,true);
  const fired=new Set();   // a sequência pode repetir um quadro (segura a pose): cada contato/efeito dispara uma vez só
  u.onFrame=frame=>{ if(fired.has(frame))return; fired.add(frame); onFrame.get(frame)?.forEach(action=>action()); };
  try{
    await sleep(animMs(u,an));
    while(u.af<seqN(anim)-1||frozen)await sleep(16);
    const failedDodge=dodge&&await dodge;
    if(failedDodge)throw failedDodge.error;
  }finally{ delete u.onFrame; const n=plan.reduce((m,r)=>r?r.n:m,0); tocaAte(n); }   // contato que o quadro não tocou aparece aqui
  if(dodged)log(`${nm(t)} desvia de <b>${sk.name}</b>`);
  else log(`${nm(u)} usa <b>${sk.name}</b>${R.hits>1?` (${R.hits} golpes)`:''}: ${R.damage} de dano`);
  endCine();
  home(u);
  await sleep(160);
}
// golpe comum (básico, Forte, jutsu de alvo/área, perseguição por combo); os três especiais do Kaen saem daqui pro roteiro próprio
async function tocaGolpe(R){
  const {u,sk,isJ,main,area,split,ts,combo,dodged,dodgedSet}=R, dir=u.side==='p'?1:-1;
  if(R.kind==='dragao'){ await kaenDragonJutsu(R); return; }
  if(R.kind==='chuva'){ await kaenRainCombo(R); return; }
  if(isJ)await cine(u,sk,ts); else if(sk===u.d.strong||combo)skTag(u,sk.name);
  if(R.kind==='contato'){ await playContactStrike(R); return; }
  if(combo){ sceneOn([u,...ts]); markTargets(ts); }
  if(split){ sceneOn([u,...ts]); markTargets(ts); ink(sk.splitName||'MULTIPLICOU!'); }
  let an, hit; const H=sk.hits||[0], nh=H.length, HA=(u,a)=>sk.hits?Math.max(120,H[0]*animMs(u,a)):hitAt(u,a);   // sk.hits: momentos (fração da anim) de cada soco; o dano se divide entre eles
  const adv=area&&!(sk.ranged&&!isJ);   // área à distância fica parada
  if(adv){an=sk.an||'atk3'; u.el.style.zIndex=60; u.mv.style.transform=`translate(${dir*82}px,0)`; setAnim(u,an,0,true); await sleep(hit=HA(u,an));}
  else if(sk.ranged&&!isJ){an=sk.an||(sk.target==='all'?'atk1':'atk2'); setAnim(u,an,0,true); sfx.shoot(u); await sleep(hit=HA(u,an)*.9); if(split||combo&&ts.length>1){await shootSplit(u,ts); hit+=480;} else{await shoot(u,main); hit+=190;}}
  else if(isJ&&sk.cast){an=sk.an||'atk2'; u.el.style.zIndex=60; u.mv.style.transform=`translate(${dir*40}px,0)`; setAnim(u,an,0,true); await sleep(hit=HA(u,an));}   // invoca de onde está (ex.: Prisão de Gelo): só um passo à frente
  else{an=sk.an||(isJ?'atk3':'atk1'); sfx.swing(); await dashTo(u,main); setAnim(u,an,0,true); if(u.id==='iwao'&&sk===u.d.strong)iwaoCarga(u); await sleep(hit=HA(u,an));}
  if(isJ){sfx.jutsu(u); sfx.voz(u,'jutsu'); (sk.wave?soundWave:elFx)(u,ts); if(!sk.wave)jutsuFx(u,ts);} else sfx.voz(u,'golpe',sk===u.d.strong?.7:.3);   // jutsu de onda (Poko): anéis em código no lugar das partículas do elemento
  for(const t of dodgedSet)evade(t).catch(error=>{if(error!==ABORT)console.error(error);});
  if(dodged){ await evade(main); log(`${nm(main)} desvia de <b>${sk.name}</b>`); }
  else{
    for(let k=0;k<nh;k++){   // cada soco do golpe toca a sua parte, com faísca e hit-stop próprios
      if(k){ const w=Math.max(70,(H[k]-H[k-1])*animMs(u,an)); await sleep(w); hit+=w; if(k>=R.rounds.length)break; }
      R.rounds[k].forEach(r=>{ if(!r)return; const t=r.t;
        if(!(isJ&&sk.wave))fxAt(u,k?'hit':isJ?'jutsu':'hit',t,k?.7:isJ?1.3:sk.target==='all'?.7:.85); fxAt(u,'imp',t,.55,-8); if(u.id==='iwao'&&!isJ)iwaoGfx(u,sk===u.d.strong?'forte':'basico',k,t);
        tocaAte(r.n); if(r.dealt!==null)spark(t,u.d.c,isJ?10:6); });
      if(nh>1&&k<nh-1)sfx.hit(); }
    tocaAte(R.nEfeito);
    if(sk.dot)sfx.apply(u.d.el==='Fogo'?'burn':'poison'); if(sk.stun)sfx.apply(u.d.el==='Gelo'?'freeze':'stun');
    if(R.campo!==undefined){ if(R.campo)await transitionField(R.campo,false,()=>tocaAte(R.nCampo)); else tocaAte(R.nCampo); }
    if(isJ){shake();flash();sfx.heavy();sfx.impact(u);}else sfx.hit(u,sk===u.d.normal?'atk':sk===u.d.strong?'forte':'');
    log(`${nm(u)} ${isJ?'solta':'usa'} <b>${sk.name}</b>${combo?` (combo ${sk.at})`:''}${nh>1?` (${nh} golpes)`:''}: ${R.tot} de dano`,combo?'x':undefined);
    if(combo&&R.connected.size)comboLine(sk.name,1,u.id,u.side);
    if(R.fim)await finale(main); }
  if(R.guard)kazanGuard(main);
  if(R.ko){ endCine(); await smash(u,main,sk.cause); } else if(!dodged)await hitstop(isJ?70:25);
  // sem duração fixa: espera o resto da anim do atacante e, no jutsu, o efeito acabar
  if(R.ko)await sleep(60); else{ await sleep(Math.max(isJ?0:200, animMs(u,an)-hit)); if(isJ)await fxWait(420,1400); }   // abriu combo: a perseguição começa já (antes esperava ~650ms o resto da anim do atacante)
  endCine(); home(u);
  if(R.ko)await tocaKo(R,u,main);
  await sleep(160);
}
// jutsus sem alvo inimigo (invocação, aura, lacre, campo, cura/escudo): regra curta + cena
async function tocaChoque({u,par,n}){
  const units=[u,par], y=(pos(u).y+pos(par).y)/2;
  sceneOn(units);
  for(const a of units){
    const from=pos(a), x=a.side==='p'?521:631;
    a.off={x:x-from.x,y:y-from.y};
    a.mv.style.transition=`transform ${230/speed}ms ease-out`;
    a.mv.style.transform=`translate(${a.off.x}px,${a.off.y}px)`;
    setAnim(a,'dash',0);
  }
  await sleep(230);
  units.forEach(a=>setAnim(a,'atk1',0,true));
  await sleep(170);
  tocaAte(n);
  sfx.heavy(); shake();
  await hitstop(75);
  for(const a of units){ a.off={x:0,y:0}; home(a); }
  await sleep(250);
  units.forEach(a=>{a.mv.style.transition='';});
}
async function tocaAcao(A){
  if(!A)return;
  const {u,sk}=A;
  switch(A.kind){
    case 'kazan': await kazanSkill(A); return;
    case 'choque': await tocaChoque(A); return;
    case 'sequence': await tocaSequence(A); return;
    case 'clones':{
      await cine(u,sk,[u]); setAnim(u,'atk2',0,true);
      const hit=hitAt(u,'atk2'); await sleep(hit); sfx.jutsu(u); sfx.voz(u,'jutsu');
      tocaAte(A.n);   // os clones nascem aqui
      jutsuFx(u,A.group); A.group.forEach(c=>fxAt(u,'jutsu',c,1.05,15));
      log(nm(u)+' usa <b>'+sk.name+'</b> ('+A.group.length+' clones)');
      await sleep(animMs(u,'atk2')-hit); home(u); return; }
    case 'aura':
      await cine(u,sk,[u]); setAnim(u,'atk2',0,true);
      await sleep(hitAt(u,'atk2'));
      tocaAte(A.n); sfx.jutsu(u); sfx.voz(u,'jutsu');
      fxAt(u,'jutsu',u,1.16,12); auraBurst(u); flashSoft();
      fl(u,sk.name,'shieldf');
      log(`${nm(u)} ativa <b>${sk.name}</b> e gasta ${A.paid} PV`);
      await sleep(animMs(u,'atk2')-hitAt(u,'atk2')); home(u); return;
    case 'unleash':   // tira o capuz: troca pro atlas solto + distorção em código
      if(A.isJ&&!A.was){await cine(u,sk,[u]); sfx.jutsu(u);}   // sem kiai: o som do lacre quebrando com glitch já diz tudo
      if(!A.was){ setForm(u,true); setAnim(u,'unhood'); fxAt(u,'jutsu',u,1.3); fl(u,'capuz solto','shieldf'); const p=pos(u);
        em(22,i=>{const g=i/22*6.28; return prt(p.x,p.y-30,Math.cos(g)*10,Math.sin(g)*6,Math.cos(g)*1.8,Math.sin(g)*1.4,0,R(14,22),4,0,pk(PAL['Espaço']));}); }
      log(`${nm(u)} usa <b>${sk.name}</b>: +${Math.round((sk.uDmg||0)*100)}% de dano e +${sk.uDodge||0}% de esquiva por ${sk.unleash} rodadas`);
      await sleep(Math.max(700,animMs(u,'unhood'))); setAnim(u,'idle'); return;
    case 'field':
      skTag(u,sk.name); setAnim(u,'cast',0,true);
      sfx.cast(u); fxAt(u,'aura',u,1.04);
      await sleep(animMs(u,'cast')*.65);
      sfx.jutsu(u);
      await transitionField(sk.fieldFx.visual,true,()=>tocaAte(A.n));
      log(`${nm(u)} usa <b>${sk.name}</b> por ${sk.field} rodadas`);
      setAnim(u,'idle'); return;
    case 'allies':
      const gg=sk.roteiro==='gigante';
      if(A.isJ){await cine(u,sk,A.al); sfx.jutsu(u);}
      if(!gg||u.an!=='cast')setAnim(u,'cast');
      if(gg){
        // Continua o selo que a cena começou e passa direto da pose no chão para erguer o Gigante.
        const cast=an_of(u).cast;
        const restante=animMs(u,'cast')-u.af*1000/cast[4]-u.at;
        if(restante>0)await sleep(restante);
        setAnim(u,'atk2',0,true);
        await sleep(Math.round(animMs(u,'atk2')*.6));
      }
      A.recs.forEach(({a,h,n})=>{ const p=pos(a); if(gg)iwaoLaje(a);
        if(h!==undefined){
          if(!rainPlane(u,a))fxAt(u,'jutsu',a,1.1);
          sfx.heal(); healRain(a); fl(a,'+'+h,'heal'); em(12,()=>prt(p.x,p.y,R(-14,14),-R(0,40),0,R(-1.6,-.6),0,R(24,40),R(3,5),0,pk(['#7dffa6','#ffffff','#3fd07a'])));
        }else if(!gg&&!sk.heal)fxAt(u,'jutsu',a,1.1);
        if(sk.shield){sfx.shield(); stoneWall(a); kitBuff(a); fl(a,'escudo','shieldf'); em(18,i=>{const g=i/18*6.28;return prt(p.x,p.y,Math.cos(g)*8,-28+Math.sin(g)*8,Math.cos(g)*1.6,Math.sin(g)*1.6,0,R(14,20),4,0,pk(['#8fd0ff','#ffffff']));});}
        tocaAte(n); });
      if(gg)gigante(A.recs.map(r=>r.a));
      log(`${nm(u)} usa <b>${sk.name}</b>`); await sleep(gg?Math.round(animMs(u,'atk2')*.4)+700:Math.max(650,animMs(u,'cast'))); setAnim(u,'idle'); return;
    default: await tocaGolpe(A);
  }
}
async function tocaTrecho(tocar){
  const battleToken=token;
  tocandoRegra=true;
  try{ await tocar(); }
  finally{ if(battleToken===token)tocandoRegra=false; }
}
async function doSkill(u,sk,isJ,par){
  const battleToken=token;
  await tocaTrecho(async()=>{
    try{
      const roteiro=adianta(()=>planoAuto?planoAuto.acao(u,sk,isJ,par):resolveAcaoDaVez(u,sk,isJ,par));
      await tocaAcao(roteiro);
    }finally{
      if(battleToken===token){ tocaTudo(); endCine(); sceneOff(); }
    }
  });
}
async function comboReactions(){
  await tocaCombate(resolveReacoesCombo());
}
// no começo do combo já destaca TODOS que vão combar (estilo NO), não só quem começa; a lista vem do roteiro (comboPlan na regra)
function comboShowList(u,t,pl){ if(!pl?.length)return;
  if(!scene.on)sceneOn([u,t]); pl.forEach(x=>{ sceneAdd(x); x.el.classList.add('cmb'); }); }
function spritePoint(u,point){
  const p=cur(u), offset=spriteOffset(u,point);
  const pose=new DOMMatrixReadOnly(getComputedStyle(u.st).transform);
  return {x:p.x+pose.m41+offset.x,y:p.y+pose.m42+offset.y};
}
// Ponto no tronco do primeiro quadro de Lançado. As poses estendidas têm o centro
// do corpo fora do centro da célula (em especial Mizuha e Doku).
const AIR_TORSO={
  kaen:[115,87],mizuha:[108,91],raiden:[104,84],iwao:[106,85],fuuka:[99,93],
  hiyori:[86,78],mayoi:[110,90],doku:[112,67],poko:[112,97],
  utsushic:[91,92],utsushi:[90,89],keshin:[85,86],mestre:[85,86],vulto:[85,86],yugami:[96,93],yugamir:[96,93]
};
const airTorso=u=>spritePoint(u,AIR_TORSO[sid(u)]||[96,96]);
// TELA: cada clone arma a palma em paralelo (escalonados em 90 ms); antes era um por vez e a repulsão do alvo esperava a fila toda (~2 s)
async function cloneVolley(owner,target,plan){
  const dir=owner.side==='p'?1:-1;
  const one=async({clone,dealt,n},delay)=>{
    await sleep(delay);
    const palm=3, step=1000/an_of(clone).atk1[4];
    sceneAdd(clone); setAnim(clone,'atk1');
    await sleep(palm*step);
    setAnim(clone,'atk1',palm);
    const from=spritePoint(clone,[160,81]), to=airTorso(target);
    const travel=Math.max(115,Math.min(230,Math.hypot(to.x-from.x,to.y-from.y)*.36));
    const proj=FXUSE[owner.id].proj, frames=FXA[owner.id].a[proj][1];
    fxSpr(owner.id,proj,{...from,to,dir,flip:dir<0,sc:.51,fps:1000*frames/travel,linear:true});
    await sleep(travel);
    tocaAte(n);   // contato: número, som e barra desta palma
    if(dealt===null)return;
    chaseContact(to,owner.d.c,6);
  };
  try{ await Promise.all(plan.map((p,i)=>one(p,i*90))); }
  finally{ if(plan.length)tocaAte(plan[plan.length-1].n); }
}
function chaseContact(point,color,count){
  em(count,i=>{
    const angle=i*2*Math.PI/count;
    return prt(point.x,point.y,0,0,Math.cos(angle)*3.2,Math.sin(angle)*2.8,.1,R(10,17),R(2,4),1,color);
  });
}
async function aimChaseKick(c,t,put,dir){
  const {phases:[grab,strike],kick}=c.d.chase;
  const home=pos(c), ground=pos(t), target=cur(t);
  const dx=Math.max(70,Math.min(1082,target.x+dir*30))-ground.x;
  const y=Math.max(t.off.y,-150);
  setAnim(t,'launched',0,'frame');
  const contact=airTorso(t);
  contact.y+=y-t.off.y;
  const foot=spriteOffset(c,kick.foot,strike,kick.frame);
  const x=contact.x-foot.x-home.x, footY=contact.y-foot.y-home.y;
  const rise=animMs(c,grab), step=1000/an_of(c)[strike][4];
  setAnim(c,grab,0,true); sfx.swing(); c.el.style.zIndex=60;
  const jump=`transform ${rise*.84/speed}ms cubic-bezier(.16,.75,.3,1)`;
  put(t,t.off.x,y,jump);
  put(c,x-dir*29,footY+14,jump);
  await sleep(rise);
  t.off.y=y; t.mv.style.transition='';
  setAnim(c,strike,0,true);
  put(c,x,footY,`transform ${step*kick.frame/speed}ms ease-out`);
  await sleep(step*kick.frame);
  put(c,x,footY,'none');
  setAnim(c,strike,kick.frame,true);
  chaseContact(contact,c.d.chase.cloneHit?'#d9f4ff':'#ffce72',10);
  sfx.hit(c,'atk');
  return {ground,dx,step};
}
async function finishWindKick(c,t,put,dir,aim,P){
  const {phases:[,strike,land],kick}=c.d.chase;
  const {ground,dx,step}=aim, h=pos(c);
  await hitstop(65);
  const ms=animMs(c,strike)-step*kick.frame;
  put(c,ground.x+dx-h.x-dir*65,ground.y-h.y,`transform ${ms/speed}ms cubic-bezier(.35,0,.85,.7)`);
  const volley=P.connected?cloneVolley(c,t,P.volley):Promise.resolve();   // as palmas saem já durante a queda do chute
  await sleep(ms);
  c.mv.style.transition='';
  setAnim(c,land);
  const landing=sleep(animMs(c,land));
  await volley;
  // a repulsão sai assim que a última palma acerta; o pouso do Utsushi termina em paralelo (antes a repulsão esperava o pouso inteiro, ~0,5 s a mais)
  if(P.s)await knock(t,P.s);
  await landing;
  if(P.fim)await finale(t);
}
async function landKeshinKick(c,t,put,dir,aim,P){
  const {phases:[,slam,land],kick}=c.d.chase;
  const {ground,dx,step}=aim, home=pos(c), x=ground.x+dx;
  await hitstop(80);
  const ms=step*(kick.landing-kick.frame);
  const fall=`transform ${ms/speed}ms cubic-bezier(.55,0,.9,.55)`;
  const hitBody=P.connected&&(t.v?.alive||!t.owner);
  if(hitBody)put(t,dx,0,fall);
  put(c,x-dir*38-home.x,ground.y-home.y,fall);
  speedLines('D');
  await sleep(ms);
  setAnim(c,slam,kick.landing,true);
  c.mv.style.transition='';
  if(hitBody){
    t.off={x:dx,y:0}; t.mv.style.transition='';
    if(P.s){ poseEstado(t,P.s); fl(t,ST[P.s]+'!','state'); sfx.knock(P.s); }
    slamFx(t,c.d.c); crack(x,ground.y); shake(1.15); sfx.thud();
  }
  if(P.fim)await finale(t);
  await sleep(animMs(c,slam)-step*kick.landing);
  setAnim(c,land,0,true); await sleep(animMs(c,land));
}
async function tocaChain(steps,src){ for(let i=0;i<steps.length;i++)await tocaPasso(steps[i],i?null:src); }
// compatibilidade (diretor do beta): resolve e toca uma perseguição a partir do estado atual do alvo
async function chain(side,t,count,src){ await tocaChain(adianta(()=>resolveChain(side,t,count)),src); }
async function tocaPasso(P,src){
  const c=P.c, t=P.t, side=P.side, count=P.n;
  if(!scene.on)sceneOn([src,t].filter(Boolean)); sceneAdd(c); sceneAdd(t); t.el.classList.add('tgt');   // perseguição também é cena isolada; quem entra fica visível e o alvo fica marcado
  if(P.acad)ink('DESAFIO CONCLUÍDO!');
  sfx.chaseGo(); sfx.voz(c,'golpe',.6);
  const CH=c.d.chase, cause=P.cause, an=an_of(c).chase?'chase':{R:'atk3',V:'atk2',L:'atk1',D:'atk1'}[cause];
  const CHA=(u,a)=>CH.hits?Math.max(120,CH.hits[0]*animMs(u,a)):hitAt(u,a);
  const air=!!an_of(c).rise&&CH.on==='V';   // CH.on = estado em que a regra pegou o alvo (chaseStart)
  const dir=side==='p'?1:-1, h0=pos(c), tb=cur(t);
  const put=(u,x,y,tr)=>{u.mv.style.transition=tr||''; u.mv.style.transform=`translate(${x}px,${y}px)`;};
  let kickAim;
  if(CH.kick)kickAim=await aimChaseKick(c,t,put,dir);
  else if(air){
    setAnim(c,'rise',0,true); sfx.swing(); c.el.style.zIndex=60;
    const riseMs=animMs(c,'rise');
    { const f=sockOf(c,'feet'); kitAdd({sheet:'im',row:3,fps:12,sc:.6,x:f.x,y:f.y+2,ay:GFXA.impacto[3]}); sfx.thud(); }   // arranca do chão: poeira deitada no plano
    put(c,tb.x-dir*105-h0.x,Math.max(180,tb.y-76)-h0.y,`transform ${riseMs/speed}ms cubic-bezier(.08,.9,.3,1)`);   // explosivo: sobe até o inimigo no ar
    await sleep(riseMs);
    setAnim(c,'meteor',0,true); speedLines('D');
    const contactMs=animMs(c,'meteor')*.9;   // último quadro: pé estendido, antes das chamas cortadas
    put(c,tb.x-dir*54-h0.x,tb.y-52-h0.y,`transform ${contactMs/speed}ms cubic-bezier(.65,0,1,.45)`);   // mergulho com vontade
    await sleep(contactMs);
    setAnim(c,'meteor',seqN(an_of(c).meteor)-1,true);   // garante a pose do contato mesmo com queda de FPS
  }else if(CH.mv==='slam'){   // salta alto por cima do alvo e despenca nele
    // a anim do golpe começa JÁ no salto: ele sobe, segura no alto e despenca de modo que o pouso caia exatamente no quadro do soco
    const hitT=Math.max(430,CHA(c,an)); setAnim(c,an,0,true); sfx.swing(); c.el.style.zIndex=60;
    put(c,tb.x-dir*70-h0.x,tb.y-190-h0.y,`transform ${300/speed}ms cubic-bezier(.2,.9,.35,1)`); await sleep(hitT-130);
    put(c,tb.x-dir*64-h0.x,tb.y+2-h0.y,`transform ${130/speed}ms cubic-bezier(.6,0,1,.6)`); await sleep(130);
    dust(c,14); shake(); sfx.thud();   // pouso = soco: poeira, tremor, som e (logo abaixo) o dano no mesmo instante
  }else if(CH.cast){   // invocador (Onda da Mizuha): chega só até uma distância segura, faz o selo/jutsu e a magia surge no alvo (nada de ir socar)
    const ja=(CH.an&&an_of(c)[CH.an])?CH.an:(an_of(c).atk2?'atk2':an), gx=tb.x-dir*250*(c.d.size||1);
    if((gx-(h0.x+c.off.x))*dir>30){ sfx.swing(); put(c,gx-h0.x,tb.y-h0.y,'transform .26s cubic-bezier(.2,.8,.3,1)'); await sleep(260); }
    setAnim(c,ja,0,true); sfx.cast(c); await sleep(Math.min(420,hitAt(c,ja)*.7));
  }else if(CH.ranged){ sfx.swing(); setAnim(c,an,0,true); await sleep(CHA(c,an)); await shoot(c,t); }   // fica parado, o enxame voa até o alvo
  else{ sfx.swing(); await dashTo(c,t); setAnim(c,an,0,true); await sleep(CHA(c,an)); }
  const tsu=P.tsu, tsFoes=P.alvos;
  if(tsu){ ink('TSUNAMI!'); sfx.heavy(); shake(.6);   // parede de água desenhada em código: brota do chão, sobe, avança e desaba no time inteiro
    tsFoes.forEach(o=>{ sceneAdd(o); o.el.classList.add('tgt'); o.el.style.zIndex=55; });   // todo mundo que vai levar o golpe aparece e fica marcado; z 55 = ABAIXO do canvas de efeitos (#fxc, 66): a onda passa por cima deles
    if(SPR_WAVE(c)){   // SÓ SPRITE (dono, 30/11): uma onda do lote D sobe em cada inimigo, escalonadas; a crista bate no ~60% da animação, com hit-stop
      tsFoes.forEach((o,i)=>battleAfter(()=>fxAt(c,'chase',o,1.9,50,{mv:'rise'}),i*90/speed));
      await sleep(SPR_WAVE_MS(c)*.6+tsFoes.length*90); }
    else{ const W=tsunamiFx(dir); for(let n=0;!W.hit&&n<90;n++){ await gate(); await sleep(30); } }   // sem sprite de onda: parede desenhada em código (espera a crista bater)
    sfx.heavy(); shake(1.3); flashSoft(); if(SPR_WAVE(c))await hitstop(90); }
  else if(CH.surge){   // Onda normal
    if(SPR_WAVE(c)){   // SÓ SPRITE (dono, 30/11): a onda do lote D sobe no alvo; a crista bate no ~60% da animação, com hit-stop e tranco
      fxAt(c,'chase',t,1.5,36,{mv:'rise'}); await sleep(SPR_WAVE_MS(c)*.6); shake(.5); await hitstop(70); }
    else{ const p=cur(t), W=waveFx({dir,x:p.x,y:p.y}); for(let n=0;!W.hit&&n<70;n++){ await gate(); await sleep(30); } }   // sem sprite de onda: água em código
    fxAt(c,'hit',t,1.1,-20); sfx.heavy(); }
  sfx.chase(c);
  if(!kickAim){ spark(t,c.d.c,10); if(!air&&!CH.surge)fxAt(c,'chase',t,1.25); fxAt(c,'imp',t,.6,-8); if(c.id==='iwao')iwaoGfx(c,'esmagar',0,t); }
  const ch=P.hits;
  fl(t,ST[CH.on],'state');   // etiqueta do estado em que o alvo foi pego
  for(let k=0;k<P.hitsR.length;k++){ if(k){ await sleep(Math.max(70,(ch[k]-ch[k-1])*animMs(c,an))); fxAt(c,'imp',t,.6,-8); spark(t,c.d.c,6); sfx.hit();}
    tocaAte(P.hitsR[k].n); }
  if(tsu){ tsFoes.forEach((o,i)=>{ const r=P.tsR[i]; if(!r)return; fxAt(c,'hit',o,1.2,-10); fxAt(c,'imp',o,.6,-8); spark(o,c.d.c,10); tocaAte(r.n);
      if(o.v?.alive&&!o.d.stationary){ const of=o.off||{x:0,y:0}; o.mv.style.transition='transform .16s ease-out'; o.mv.style.transform=`translate(${of.x+dir*52}px,${of.y}px)`;   // a água empurra todo mundo (só visual)
        battleAfter(()=>{ o.mv.style.transition='transform .3s ease-in-out'; o.mv.style.transform=`translate(${of.x}px,${of.y}px)`; battleAfter(()=>{o.mv.style.transition='';},340); },240/speed); } });
    battleAfter(()=>tsFoes.forEach(o=>{ if(o!==t&&!o.vs)o.el.style.zIndex=o.z; }),900/speed); }
  if(kickAim&&CH.cloneHit)await finishWindKick(c,t,put,dir,kickAim,P);
  if(!air&&!kickAim&&P.fim)await finale(t);
  comboLine(CH.name,count,c.id,side); fl(t,count+' Perseguição!','chasec');
  log(`↳ ${nm(c)}: <b>${CH.name}</b> ${P.d} (combo x${count})`,'x');
  if(air){
    const ground=pos(t), landX=Math.max(70,Math.min(1082,tb.x+dir*36)), fallMs=140;
    const fall=`transform ${fallMs/speed}ms cubic-bezier(.65,0,1,.5)`;
    if(P.connected){
      impactFx(t,{pow:1.9,color:'#ff9a4a',cam:true,stop:0,dir,air:true});   // CONTATO no ar: sem poeira de chão (ela só vem no pouso)
      await hitstop(80);
      if(t.v?.alive||!t.owner){
        put(t,landX-ground.x,0,fall);
        trailFx(tb.x,tb.y-50,landX,ground.y-50,'D');
      }
    }
    put(c,landX-dir*75-h0.x,ground.y-h0.y,fall);
    await sleep(fallMs);
    c.mv.style.transition='';
    setAnim(c,'landing',0,true);
    if(P.connected&&(t.v?.alive||!t.owner)){
      t.off={x:landX-ground.x,y:0}; t.mv.style.transition='';
      if(P.s){ poseEstado(t,P.s); fl(t,ST[P.s]+'!','state'); sfx.knock(P.s); }
      slamFx(t,c.d.c); sfx.thud();
      if(c.id==='kaen')impactFx(t,{pow:2,color:'#ff9a4a',crack:true,stop:70,dir:dir,cam:true});   // pouso do Chute Meteoro: camada de impacto
    }
    if(P.fim)await finale(t);
    await sleep(animMs(c,'landing'));
    if(P.s===null)poseEstado(t,null);
    home(c);
    return;
  }
  if(kickAim){
    if(!CH.cloneHit)await landKeshinKick(c,t,put,dir,kickAim,P);
    if(P.s===null&&t.v?.alive)poseEstado(t,null);
    home(c);
    return;
  }
  if(P.s===null){ poseEstado(t,null); home(c); return; }
  if(P.s){
    if(CH.mv==='rise'&&cause==='V'){ const g=pos(t);   // sobe junto com o alvo lançado e depois desce
      put(c,tb.x-dir*76-h0.x,g.y-170-h0.y,'transform .3s cubic-bezier(.15,.85,.3,1)'); }
    await smash(c,t,P.s);
    if(CH.mv==='rise'&&cause==='V'){ put(c,cur(t).x-dir*76-h0.x,pos(t).y-h0.y,'transform .2s cubic-bezier(.55,0,.9,.55)'); await sleep(200); dust(c,8); c.mv.style.transition=''; }
  }else await hitstop(40);
  await sleep(110); home(c);
}
async function castInstants(opening=false){
  await tocaCombate(resolveInstantaneos(opening));
}
async function intro(){
  // cada ninja entra pela LATERAL da própria área (time da esquerda pelo alto à esquerda, o inimigo pelo alto à direita) e faz uma curva até a sua casa (desenho do dono):
  // x desacelera (translate) e y cai em aceleração (transform), formando o arco da seta
  const posesDePouso=all().filter(u=>!u.d.stationary&&usaRetirada(u));
  for(const u of all()){u.mv.style.transition='none'; if(u.d.stationary)u.mv.style.transform=`translate(${(u.side==='p'?-1:1)*640}px,0)`; else{ const d=entryOffset(u); u.mv.style.translate=`${d.x}px 0px`; u.mv.style.transform=`translate(0px,${d.y}px)`; } setAnim(u,u.d.stationary?'walk':an_of(u).entrada?'entrada':'idle',0,posesDePouso.includes(u)?'frame':undefined);}   // sem walk/run: Kazan (estacionário) mantém o dele
  $('rd').textContent=foe.name; await sleep(120);
  const ENTRY_MS=700;   // deslocamento e corrida acabam juntos em qualquer velocidade (transição escala com speed, como o sleep)
  for(const u of all()){ const air=!u.d.stationary; u.mv.style.transition=air?`transform ${ENTRY_AIR_MS/speed}ms ${ENTRY_Y_EASE}, translate ${ENTRY_AIR_MS/speed}ms ${ENTRY_X_EASE}`:`transform ${ENTRY_MS/speed}ms linear`; u.mv.style.transform=''; u.mv.style.translate=''; }
  for(const u of posesDePouso){
    const entrada=an_of(u).entrada, ground=ENTRY_GROUND_STEP[u.id];
    for(let step=1;step<ground;step++){
      battleAfter(()=>setAnim(u,'entrada',step,'frame'),ENTRY_AIR_MS*step/ground/speed);
    }
    battleAfter(()=>{
      u.mv.style.transition='none';
      setAnim(u,'entrada',ground,true);
    },ENTRY_AIR_MS/speed);
    const groundMs=(seqN(entrada)-ground)*1000/entrada[4];
    battleAfter(()=>setAnim(u,'idle'),(ENTRY_AIR_MS+groundMs)/speed);
  }
  const air=all().filter(u=>!u.d.stationary);
  if(air.length)battleAfter(()=>{ sfx.thud(); air.forEach(u=>{ const s=sockOf(u,'feet'); kitAdd({sheet:'im',row:3,fps:12,sc:.55,x:s.x,y:s.y+2,ay:GFXA.impacto[3]}); }); },ENTRY_AIR_MS/speed);   // pouso da entrada: som + poeira leve do gfx (já no plano)
  await sleep(ENTRY_MS);
  for(const u of all()){u.mv.style.transition=''; u.mv.style.translate=''; if(!u.d.stationary&&!posesDePouso.includes(u))setAnim(u,'idle',Math.random()*8|0);}
  await Promise.all(all().filter(u=>u.d.stationary).map(kazanSit));
  $('rd').textContent='Rodada 1'; ink('Rodada 1'); await sleep(700);
}
function tocaDanoPeriodico(p){
  sfx.dot(p.el);
  tocaAte(p.n);
  spark(p.u,'#ef9a5b',5);
}
async function tocaInicioRodada(R){
  $('rd').textContent='Rodada '+R.round; log('Rodada '+R.round,'r'); tocaAte(R.inicio);
  if(R.round>1){
    sfx.round(); sfx.chakra(); tocaAte(R.recargas);
    for(const p of R.passos){
      if(p.tipo==='campo'){
        if(p.visual)await transitionField(p.visual,false,()=>tocaAte(p.n)); else tocaAte(p.n);
      }else if(p.tipo==='capuz'){
        tocaAte(p.n); log(`${nm(p.u)} recoloca o capuz`); await rehoodCine(p.u);
      }else if(p.tipo==='dot')tocaDanoPeriodico(p);
      else tocaAte(p.n);
    }
  }
  tocaAte(R.fim); drawJ();
}
// O tocador entrega cada comando antes de pedir à regra a próxima decisão.
async function tocaCombate(simulacao,comAuto=false){
  for(;;){
    const passo=simulaAte(simulacao,comandosJogador.splice(0));
    if(passo.done)return passo.value;
    const cmd=passo.value;
    switch(cmd.tipo){
      case 'preparaRodada':
        if(comAuto&&(dev||autoP)){
          planoAuto??=planejaAuto();
          if(dev)historicoRodadas[round]={
            estado:capturaCombate(), rng:planoAuto.posicao(), eventos:provaEvs.length
          };
          if(autoP)planoAuto.prepara();
        }
        break;
      case 'pausa': await gate(); break;
      case 'rodada': await tocaTrecho(()=>tocaInicioRodada(cmd.roteiro)); break;
      case 'fimRodada': cmd.passos.forEach(tocaDanoPeriodico); break;
      case 'abertura':
        await intro();
        ink('LUTAR!'); sfx.start(); await sleep(1000);
        break;
      case 'ordem':
        for(const u of cmd.unidades)fl(u,String(formationCellNumber(u)),'ord');
        break;
      case 'janela':
        cmd.u.el.classList.add('turn'); cmd.u.sk.classList.add('ready');
        break;
      case 'fimJanela':
        cmd.u.sk.classList.remove('ready'); cmd.u.el.classList.remove('turn');
        break;
      case 'esperaJanela': await sleep(60); break;
      case 'aviso':
        fl(cmd.u,cmd.texto,'info2'); if(cmd.log)log(nm(cmd.u)+' '+cmd.log);
        break;
      case 'barra': drawJ(); break;
      case 'acao':
        if(cmd.combo){ sfx.chaseGo(); fl(cmd.u,`Combo ${cmd.combo.at}!`,'chasec'); }
        if(cmd.vez){ cmd.u.el.classList.add('turn'); drawJ(); }
        await doSkill(cmd.u,cmd.sk,cmd.isJ,cmd.par);
        if(cmd.vez)cmd.u.el.classList.remove('turn');
        break;
      case 'fimCampo':
        await tocaTrecho(()=>cmd.visual?transitionField(cmd.visual,false,()=>tocaAte(cmd.n)):tocaAte(cmd.n));
        comandosJogador.length=0;
        break;
    }
  }
}
function voltaRodada(){
  if(!dev||!battleOn||!planoAuto)return false;
  const indice=Math.max(0,round-2), ponto=historicoRodadas[indice];
  if(!ponto)return false;
  cancelBattleWork(true);
  restauraCombate(ponto.estado);
  planoAuto.volta(ponto.rng);
  historicoRodadas.length=indice+1;
  if(prova)provaEvs.length=ponto.eventos;
  setDevFreeze(false); setPaused(false);
  restauraTelaCombate();
  run();
  return true;
}
async function run(){
  let res, byTime; finDone=false;
  try{
    ({res,byTime}=await tocaCombate(resolveBatalha(),true));
    limpaComandos();
    musStop(); await sleep(350);
    if(res==='win')for(const u of U.p)if(u.alive&&u.d.stationary)setAnim(u,'victory',0,true);
    $('flash').className='long'; sfx.end(); ink('FIM DO COMBATE',true); await sleep(1500);
  }catch(e){ if(e===ABORT)return; limpaComandos(); throw e; }
  sfx[res](); battleOn=false; ACT=[];
  const story=!acad&&!prova&&!expB;   // Campo de Provas e Expedição não liberam missão nem ninja da história
  const expOut=expB?expFinishBattle(res,U.p):null;
  const fo=FOES[foeIx], hasNext=story&&res==='win'&&!fo.side&&foeIx<LIN-1;
  if(story&&res==='win'&&!fo.side&&foeIx>=unlocked&&foeIx<LIN-1){unlocked=foeIx+1;save();}
  let revelou=false;   // lateral vencida: marca; com poucos ninjas (reveal.maxNinjas) revela a secreta
  if(story&&res==='win'&&fo.side){ if(!sideDone.includes(foeIx))sideDone.push(foeIx); if(fo.reveal&&U.p.length<=fo.reveal.maxNinjas&&!secret){ secret=true; revelou=true; battleAfter(()=>sfx.ui('desbloqueio'),900); } save(); }
  const newN=story&&res==='win'&&FOES[foeIx].unlock&&!have(FOES[foeIx].unlock)?FOES[foeIx].unlock:null; if(newN){own.push(newN);save(); battleAfter(()=>sfx.ui('desbloqueio'),900);}
  if(acad&&res==='win'&&!acadDone.includes(acad.i)){acadDone.push(acad.i); save();}
  $('ink').className=''; $('clist').innerHTML=''; clearHitsUi();
  if(expOut){
    $('ovT').textContent=expOut.outcome==='victory'?'Expedição concluída!':expOut.outcome==='reward'?'Vitória na Expedição':'Derrota na Expedição';
    $('ovP').textContent=`${foe.name} · ${round} rodada${round>1?'s':''}`+(byTime?' · decidido por tempo':'');
    $('ovQ').textContent=expOut.outcome==='defeat'
      ?`Seu esquadrão caiu no andar ${expB.run.floor}/${EXP_FLOORS}. Maior combo: x${maxCombo||1}`
      :`+${expOut.ryoGain} Ryo · Maior combo: x${maxCombo||1}`+(expOut.unlockedAsc?` · Ascensão ${expOut.unlockedAsc} desbloqueada!`:'');
    $('ovN').classList.add('hide'); $('ovA').classList.add('hide');
    $('ovB').textContent=expOut.outcome==='reward'?'Escolher recompensa':'Ver resumo';
  }else{
    $('ovT').textContent=acad?(res==='win'?'Desafio concluído!':'Desafio falhou'):res==='win'?'Vitória':'Derrota';
    $('ovP').textContent=`${foe.name} · ${round} rodada${round>1?'s':''}`+(byTime?' · decidido por tempo (mais vida restante)':'');
    $('ovQ').textContent=acad?`Meta: ${ACAD[acad.i].name} · seu maior combo: x${maxCombo||1}`+(res!=='win'&&!U.e.some(u=>u.alive)?' · o Mestre caiu: o teste é de perseguição, não de dano':''):`Seu maior combo: x${maxCombo||1}`+(res==='win'&&!prova&&foeIx===LIN-1?' · Você venceu todas as missões!':'')+(revelou?' · Uma missão secreta apareceu no mapa!':'')+(newN?` · ${N[newN].name} desbloqueado! Ele já está na Formação.`:'');
    $('ovN').classList.toggle('hide',!hasNext); $('ovA').classList.remove('hide'); $('ovB').textContent=acad?'Academia':'Mapa';
  }
  $('resWin').classList.remove('hide');
}
