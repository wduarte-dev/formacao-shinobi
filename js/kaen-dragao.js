// Kaen: Dragão de Brasa = cena em vídeo (kdPlayCine) + brilho de fogo geral na volta; Chuva de Brasas (combo 18) desenhada no canvas #kdc
// com as folhas gfx do kit (kdGfx/kdFire). A montagem antiga do dragão em peças (spr/kaen_dragao/, cut-in, travessia) saiu em 03/12/2026.
const KD={W:1152,H:648}, KAEN_MAO=[50,-64.8];   // KAEN_MAO: ponta das mãos do Kaen relativa ao pé (de onde a bola sai)
const kdcl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), kdeo=x=>{x=kdcl(x);return 1-(1-x)*(1-x);};
let kdCv=null, kdCtx=null, kdScale=1, kdBgTok=0;
// só as folhas que o Kaen usa (antes chamava kitLoad() sem filtro e carregava as 10 folhas = 60 MB)
function kdLoad(){ return Promise.resolve(typeof kitLoad==='function'?kitLoad(['kaen']):0); }
function kdCanvas(){
  const sc=lite?.5:1;
  if(kdCv&&kdCv.isConnected){
    if(kdScale!==sc){ kdScale=sc; kdCv.width=Math.round(KD.W*sc); kdCv.height=Math.round(KD.H*sc); }
    return kdCtx;
  }
  kdScale=sc;
  kdCv=document.createElement('canvas'); kdCv.id='kdc'; kdCv.width=Math.round(KD.W*sc); kdCv.height=Math.round(KD.H*sc); kdCv.style.display='none'; $('cam').appendChild(kdCv); kdCtx=kdCv.getContext('2d'); return kdCtx;
}
function kdClear(){ if(kdCtx&&kdCv){ kdCtx.clearRect(0,0,kdCv.width,kdCv.height); kdCv.style.display='none'; } }
function kdStopBg(){ kdBgTok++; kdClear(); }
// efeito de fundo não-bloqueante no #kdc (ex.: brilho de brasas após o vídeo): continua apagando enquanto o Repelir e a perseguição já entram
function kdRunBg(drawFn,dur){
  const ctx=kdCanvas(), myBg=++kdBgTok, tok=token;
  if(kdCv)kdCv.style.display='';
  let T=0, last=performance.now(), acc=0;
  const step=now=>{
    if(myBg!==kdBgTok||tok!==token){ if(myBg===kdBgTok)kdClear(); return; }
    if(paused||devFrozen){ last=now; requestAnimationFrame(step); return; }
    const dt=Math.min(.05,(now-last)/1000); last=now;
    T+=dt*speed; acc+=dt;
    if(T>=dur){ kdClear(); return; }
    if(!lite||acc>=.033){   // modo leve: 30 fps no efeito de fundo
      acc=0;
      ctx.setTransform(kdScale,0,0,kdScale,0,0);
      ctx.clearRect(0,0,KD.W,KD.H);
      drawFn(ctx,T);
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(now=>{ last=now; step(now); });
}
// desenha uma célula das folhas gfx (já desenhadas NO PLANO do jogo, não achatar de novo) com o ponto de chão da linha em (x,y)
function kdGfx(c,sheet,name,row,col,x,y,sc,a,rot,flip){ const cv=kitCell(sheet,row,col,'#ffffff'); c.save(); c.translate(x,y); if(rot)c.rotate(rot); c.scale(sc*(flip||1),sc); c.globalAlpha=a===undefined?1:a; c.imageSmoothingEnabled=false;
  if(cv.im)c.drawImage(cv.im,cv.sx,cv.sy,cv.sw,cv.sh,-GFXX[name][row],-GFXA[name][row],256,256);
  else c.drawImage(cv,-GFXX[name][row],-GFXA[name][row],256,256);
  c.restore(); }
// fogo no chão (folha gfx, no plano): ACENDE (linha 2) -> loop (linha 0 grande / 1 pequena) -> APAGA (linha 3, só a grande). tau = segundos desde que acendeu; dur = quanto dura antes de apagar
function kdFire(c,tau,x,y,sc,small,dur,a){ if(tau<0)return; const A=a===undefined?1:a; if(small){ const fa=tau>dur-.3?Math.max(0,(dur-tau)/.3):1; if(tau<dur)kdGfx(c,'fo','fogo',1,Math.floor(tau*10)%6,x,y,sc,A*fa); return; }
  if(tau<.5)kdGfx(c,'fo','fogo',2,Math.min(5,Math.floor(tau*12)),x,y,sc,A); else if(tau<dur)kdGfx(c,'fo','fogo',0,Math.floor((tau-.5)*10)%6,x,y,sc,A); else if(tau<dur+.5)kdGfx(c,'fo','fogo',3,Math.min(5,Math.floor((tau-dur)*12)),x,y,sc,A); }
// CENA CINEMATOGRÁFICA (dono, 03/12/2026): o Dragão de Brasa toca o vídeo inteiro por cima do palco e volta pro cenário com fogo nos alvos.
// 1ª vez de cada lado na batalha = inteiro; as seguintes começam em KD_CINE_SKIP s. Velocidade acompanha a da luta; Kaen inimigo = espelhado;
// áudio do próprio vídeo (mudo se o jogo estiver mudo). Vídeo quebrado/sem codec: pula direto pro fogo (a regra já resolveu tudo).
const KD_CINE_SKIP=4, kdCineSeen=new Set(); let kdVid=null, kdVidP=null, kdVidBlob='';
function kdVideoRelease(){
  if(kdVid){ try{ kdVid.pause(); kdVid.onended=null; kdVid.removeAttribute('src'); kdVid.load(); kdVid.remove(); }catch(e){} }
  if(kdVidBlob){ try{ URL.revokeObjectURL(kdVidBlob); }catch(e){} kdVidBlob=''; }
  kdVid=null; kdVidP=null;
}
function kdVideoLoad(){ if(kdVidP)return kdVidP;
  const v=document.createElement('video'); v.id='kdv'; v.className='stage-cover'; v.preload='auto'; v.playsInline=true; v.setAttribute('playsinline',''); v.disablePictureInPicture=true;
  const src='video/kaen_dragao.'+(v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"')?'mp4':'webm'); kdVid=v;
  const pronto=new Promise(res=>{ v.addEventListener('canplaythrough',()=>res(true),{once:true}); v.addEventListener('error',()=>{ kdVid=null; res(false); },{once:true}); setTimeout(()=>res(v.readyState>=3),8000); });
  // baixa o vídeo inteiro e toca da memória (blob): salto pro segundo 4 funciona em qualquer servidor e nada de buffer no meio da cena;
  // sem fetch (file://) cai no arquivo direto
  kdVidP=fetch(src).then(r=>{ if(!r.ok)throw new Error(r.status); return r.blob(); }).then(b=>{ kdVidBlob=URL.createObjectURL(b); return kdVidBlob; },()=>src)
    .then(u=>{ if(!kdVid)return false; v.src=u; v.load(); return pronto; });
  return kdVidP; }
function kdPlayCine(side){ return new Promise(resolve=>{ const v=kdVid; if(!v)return resolve(false);
  if(!v.isConnected)$('stage').appendChild(v);
  const first=!kdCineSeen.has(side); kdCineSeen.add(side);
  const tok=token, rate=()=>Math.min(16,Math.max(.25,speed||1)); let done=false, held=false, stall=0, lt=-1, iv=0;
  const end=ok=>{ if(done)return; done=true; clearInterval(iv); v.onended=null; v.pause(); v.style.display='none'; resolve(ok); };
  v.classList.toggle('mir',side!=='p'); v.muted=!sndOn; v.playbackRate=rate(); v.dataset.forced='';
  let started=false; const go=()=>{ if(done||started)return; started=true; v.style.display='block'; v.onended=()=>end(true);
    v.play().catch(()=>{ v.muted=true; v.dataset.forced='1'; v.play().catch(()=>end(false)); }); };   // celular sem gesto: toca mudo em vez de travar
  // play() num vídeo que já terminou volta pro 0: salta primeiro e só dá play quando o salto conclui
  const alvo=first?0:KD_CINE_SKIP; let seekT=0;
  if(Math.abs(v.currentTime-alvo)<.05&&!v.ended)go(); else { v.addEventListener('seeked',()=>{ clearTimeout(seekT); go(); },{once:true}); seekT=setTimeout(go,1500); v.currentTime=alvo; }
  iv=setInterval(()=>{ if(tok!==token)return end(false);
    if(paused||devFrozen){ if(!v.paused)v.pause(); held=true; return; } if(held){ held=false; v.play().catch(()=>{}); }
    if(v.playbackRate!==rate())v.playbackRate=rate(); if(v.muted===sndOn&&!v.dataset.forced)v.muted=!sndOn;
    if(v.currentTime===lt){ if(++stall>40)end(false); } else { stall=0; lt=v.currentTime; } },100);   // 4s sem andar = travou: segue a luta
}); }
// fogo geral da volta da cena (dono escolheu entre 4, 03/12/2026): brilho laranja no chão + brasas subindo, sem labareda (não cobre alvos nem números). C = centro dos alvos no chão
function kdBrilho(c,T,C,LEN){ const k=Math.min(1,T/.15)*Math.max(0,Math.min(1,(LEN-T)/.6)), fl=.85+.15*Math.sin(T*23)*Math.sin(T*7);
  c.save(); c.globalCompositeOperation='lighter'; c.translate(C.x,C.y); c.scale(1,.42);
  const g=c.createRadialGradient(0,0,0,0,0,420); g.addColorStop(0,`rgba(255,150,50,${(.55*k*fl).toFixed(3)})`); g.addColorStop(.45,`rgba(230,70,20,${(.28*k*fl).toFixed(3)})`); g.addColorStop(1,'rgba(120,20,0,0)');
  c.fillStyle=g; c.fillRect(-420,-420,840,840); c.restore();
  c.save(); c.globalCompositeOperation='lighter';   // brasas subindo (determinísticas)
  const nb=lite?20:46;
  for(let i=0;i<nb;i++){ const s0=(i*97)%100/100, sx=((i*61)%100/100-.5)*520, life=1.1+(i%5)*.12, t=(T*1.3+s0*life)%life, a=Math.sin(Math.PI*t/life)*k;
    const x=C.x+sx+Math.sin(T*3+i)*10, y=C.y+10-t*170*(1+(i%3)*.3); c.fillStyle=`rgba(255,${150+(i%4)*25},60,${(a*.9).toFixed(3)})`; c.fillRect(x,y,i%3?3:4,i%3?3:4); }
  c.restore(); }
// jutsu do Kaen (TELA): selos -> cena em vídeo -> volta ao cenário: brilho de fogo geral em paralelo, acertos sincronizados por marca (wall -> slam -> efeito) e Repelir/perseguição imediatos (zero tempo morto)
async function kaenDragonJutsu(R){
  const {u,main,sk,ts}=R, tok0=token;
  const done=kdLoad(); kdStopBg(); kdCanvas();
  sceneOn([u]); skTag(u,sk.name); setAnim(u,'cast'); sfx.cast(u); fxAt(u,'aura',u,1.05,18); u._casting=true; upd(u);
  await sleep(520); await done; await kdVideoLoad();
  u._casting=false; upd(u);
  await kdPlayCine(u.side);
  if(tok0!==token)throw ABORT;
  if(ts.some(t=>t.side!==u.side))markTargets(ts); else ts.forEach(sceneAdd);
  const wall=[...R.wallBy.values()].filter(Boolean), slam=(R.slam||[]).filter(Boolean), pts=[...new Set([...wall,...slam].map(r=>r.t))].map(t=>({t,...cur(t)}));
  const C={x:pts.reduce((a,o)=>a+o.x,0)/Math.max(1,pts.length), y:pts.reduce((a,o)=>a+o.y,0)/Math.max(1,pts.length)};
  const hitStep=(r,big)=>{ fxAt(u,'imp',r.t,.55,-8); tocaAte(r.n); if(r.dealt!==null)spark(r.t,u.d.c,big?12:8); };
  const tW=j=>.05+.09*j, tS=.12+.09*wall.length, BG_LEN=tS+1.8;
  // brilho/brasas continuam sumindo suavemente em paralelo no fundo enquanto o Repelir e a perseguição já entram
  kdRunBg((ctx,T)=>kdBrilho(ctx,T,C,BG_LEN),BG_LEN);
  const marcos=[{at:0,fn:()=>{ flashSoft(); shake(.8); }}];
  wall.forEach((r,j)=>marcos.push({at:tW(j),n:r.n,fn:()=>{ sfx.hit(); hitStep(r,false); }}));
  marcos.push({at:tS,n:R.nEfeito,fn:()=>{ sfx.heavy(); shake(1.1); slam.forEach(r=>hitStep(r,true)); sfx.thud(); }});
  try{ await tocaMarcos(marcos); }
  finally{ if(tok0===token)tocaAte(R.nEfeito); }   // acertos e queimadura garantidos antes do estado/perseguição
  if(sk.dot)sfx.apply('burn');
  log(`${nm(u)} solta <b>${sk.name}</b>: ${R.tot} de dano`);
  if(R.fim)await finale(main);
  if(R.guard)kazanGuard(main);
  if(R.ko){ endCine(); await smash(u,main,sk.cause); } else await hitstop(70);
  endCine(); home(u); u.el.style.zIndex=u.z;
  if(R.ko)await tocaKo(R,u,main);
  await sleep(160);
}

// COMBO 18 do Kaen, Chuva de Brasas: ele joga UMA bola de fogo no meio da malha inimiga; no alto ela se divide em quatro e cada uma cai na sua casa. Tudo no plano do chão
// (sombra, fogo, poeira e anéis deitados). Placeholder visual com as peças do dragão; o definitivo vem de sheets gerados pelo dono.
// REGRA (fatia 3b): as bolas caem na ordem das casas dos vivos (j), resolvidas já
async function kaenRainCombo(R){
  const {u,sk,vs,plan}=R, dir=u.side==='p'?1:-1;
  const done=kdLoad(); kdStopBg(); const ctx=kdCanvas(); kdClear();
  if(!vs.length)return;
  sceneOn([u,...vs]); markTargets(vs); setAnim(u,'cast'); sfx.cast(u); u._casting=true; upd(u);
  await sleep(380); await done;
  u.el.style.zIndex=60; setAnim(u,'atk2',0,true); await sleep(Math.max(300,animMs(u,'atk2')*.7));
  setAnim(u,'atk2',28,true); sfx.jutsu(u); sfx.voz(u,'jutsu'); u._casting=false; upd(u);
  const p=pos(u), hand={x:p.x+dir*KAEN_MAO[0],y:p.y+KAEN_MAO[1]}, pts=vs.map(t=>({t,...cur(t)}));
  const C={x:pts.reduce((a,o)=>a+o.x,0)/pts.length,y:pts.reduce((a,o)=>a+o.y,0)/pts.length}, apex={x:C.x,y:Math.max(60,C.y-250)};
  const fires=[], tA=.6, tB=.42, LEN=tA+tB+.07*pts.length+1.6, fired=new Set(); let T=0, last=performance.now();
  const hit=(o,j)=>{ const t=o.t, r=plan[j]; if(!r)return; tocaAte(r.n); if(r.dealt!==null)spark(t,u.d.c,10);
    kitAdd({sheet:'im',row:1,fps:12,sc:.6,x:o.x,y:o.y+2,ay:GFXA.impacto[1]}); fires.push([o,performance.now()]); sfx.heavy(); if(!j){ shake(.7); flashSoft(); } };
  try{ await new Promise((resolve,reject)=>{
    if(kdCv)kdCv.style.display='';
    const tok=token, tick=now=>{
      if(tok!==token){ kdClear(); return reject(ABORT); }
      if(paused||devFrozen){ last=now; requestAnimationFrame(tick); return; }
      T+=Math.min(.05,(now-last)/1000)*speed; last=now; const c=ctx; c.setTransform(kdScale,0,0,kdScale,0,0); c.clearRect(0,0,KD.W,KD.H); const ph=Math.floor(T*12);
      const dflip=dir<0?-1:1;   // as folhas apontam pra direita/baixo: espelha pro lado inimigo
      if(T<tA){ const P=k=>{ const e=kdeo(k); return [hand.x+(apex.x-hand.x)*e, hand.y+(apex.y-hand.y)*e-90*Math.sin(Math.PI*k)]; }, k=T/tA, [x,y]=P(k), [x2,y2]=P(Math.min(1,k+.03));   // bola grande em arco até o alto do meio da malha
        const ang=Math.atan2(y2-y,(x2-x)*dflip||dflip*.001);
        c.save(); c.translate(C.x,C.y); c.restore(); kdGfx(c,'bo','bola',3,Math.min(5,Math.floor(k*3)),C.x,C.y,.7);   // sombra no chão do centro
        kdGfx(c,'bo','bola',0,ph%6,x,y,.62+.2*k,.98,ang,dflip); }
      else pts.forEach((o,j)=>{ const tj=T-tA-.07*j, k=Math.max(0,tj/tB);
        if(tj<0&&T<tA+.12){ kdGfx(c,'bo','bola',1,Math.min(5,Math.floor((T-tA)/.12*2)),apex.x,apex.y,.75); return; }   // divide em quatro (linha 2 do gfx, 1 vez)
        if(tj<0){ kdGfx(c,'bo','bola',2,ph%6,apex.x,apex.y,.5); return; }
        if(tj<tB){ const x=apex.x+(o.x-apex.x)*k, y=apex.y+(o.y-18-apex.y)*k*k;   // cai (gravidade) com a sombra crescendo no chão
          kdGfx(c,'bo','bola',3,Math.min(5,Math.floor(k*6)),o.x,o.y,.55); kdGfx(c,'bo','bola',2,(ph+j)%6,x,y,.55-.12*k); }
        else{ if(!fired.has(j)){ fired.add(j); hit(o,j); }
          const tau=tj-tB; kdFire(c,tau,o.x,o.y+2,1.0,true,1.2,.95); } });
      if(T>=LEN){ kdClear(); return resolve(); }
      requestAnimationFrame(tick); };
    requestAnimationFrame(now=>{ last=now; tick(now); }); }); }
  finally{ tocaTudo(); }
  if(sk.dot)sfx.apply('burn');
  log(`${nm(u)} solta <b>${sk.name}</b>: ${R.tot} de dano`);
  if(R.fim)await finale(vs[0]);
  endCine(); home(u); u.el.style.zIndex=u.z; await sleep(160);
}
