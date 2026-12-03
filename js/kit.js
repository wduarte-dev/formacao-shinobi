// Kit de efeitos reutilizáveis (sprites brancos/cinza tingidos por cor em código, cache LRU enxuto) num canvas #kfx próprio, só com o que está ativo.
// Linhas de spr/kit_fx.webp: 0 anel de choque, 1 setas de buff, 2 estrelas tontas (loop), 3 poeira. spr/kit_brilho.webp: 0 faísca, 1 anel, 2 partículas, 3 brilho de 4 pontas.
// Também a CAMADA DE IMPACTO (impactFx): flash + tremor + squash + anéis em eco + faíscas + linhas + rachadura + hit-stop, só pra golpes pesados e jutsus.
const KIT_FILES={fx:'spr/kit_fx.webp',br:'spr/kit_brilho.webp',st:'spr/kit_status.webp',au:'spr/gfx_aura.webp',im:'spr/gfx_impacto.webp',de:'spr/gfx_destrocos.webp',fo:'spr/gfx_fogo.webp',bo:'spr/gfx_bola.webp',te:'spr/gfx_terra.webp',la:'spr/gfx_laje.webp'}, STUN_KIT={kaen:1};
const KIT_CORE=['fx','br','au','im'], KIT_CAP=64;
const kitIM={}, kitSc={}, kitTC=new Map(); let kitP={}, kitCv=null, kitCtx=null, kitScale=1, kitList=[], kitOn=false, kitLast=0, kitAcc=0;
function kitReady(im){ return !!(im&&(typeof ImageBitmap!=='undefined'&&im instanceof ImageBitmap||(im.complete&&im.naturalWidth))); }
function kitNeedKeys(ids){
  if(!ids||!ids.length)return Object.keys(KIT_FILES);
  const s=new Set(KIT_CORE);
  if(ids.includes('kaen')){ s.add('fo'); s.add('bo'); }
  if(ids.includes('iwao')){ s.add('te'); s.add('la'); }
  return [...s];
}
function kitDropOne(k){
  const im=kitIM[k];
  if(im){ try{ if(im.close)im.close(); else im.src=''; }catch(e){} delete kitIM[k]; }
  delete kitSc[k]; delete kitP[k];
}
function kitLoadOne(k){
  const wantHalf=!!(typeof lite!=='undefined'&&lite&&typeof createImageBitmap==='function'), sc=wantHalf?.5:1;
  if(kitP[k]&&kitSc[k]===sc)return kitP[k];
  const src=KIT_FILES[k]; if(!src)return Promise.resolve();
  kitSc[k]=sc;
  return kitP[k]=new Promise(res=>{
    const i=new Image();
    i.onload=()=>((i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(async()=>{
      if(wantHalf&&i.complete&&i.naturalWidth){
        try{
          const bm=await createImageBitmap(i,{resizeWidth:i.naturalWidth>>1,resizeHeight:i.naturalHeight>>1,resizeQuality:'pixelated'});
          if(kitIM[k]&&kitIM[k]!==bm&&kitIM[k].close)try{ kitIM[k].close(); }catch(e){}
          kitIM[k]=bm; kitSc[k]=.5; try{ i.src=''; }catch(e){}
          return;
        }catch(e){}
      }
      if(kitIM[k]&&kitIM[k]!==i&&kitIM[k].close)try{ kitIM[k].close(); }catch(e){}
      kitIM[k]=i; kitSc[k]=1;
    }).then(res));
    i.onerror=()=>res();
    i.src=src; if(!kitIM[k])kitIM[k]=i;
  });
}
function kitLoad(ids,prune){
  const keys=kitNeedKeys(ids);
  if(prune&&ids&&ids.length){
    const keep=new Set(keys);
    for(const k of Object.keys(kitIM))if(!keep.has(k))kitDropOne(k);
  }
  return Promise.all(keys.map(kitLoadOne)).then(()=>kitWarm(ids));
}
// aquece SÓ as cores de aura dos ninjas presentes nesta luta (antes criava 721 canvases = ~180 MB pra todos os 14 ninjas)
async function kitWarm(ids){
  const list=ids&&ids.length?[...new Set(ids)]:['kaen'];
  const cols=new Set();
  for(const id of list){
    if(typeof AURA_KIT!=='undefined'&&AURA_KIT.has(id)&&typeof N!=='undefined'&&N[id]?.c)cols.add(N[id].c);
  }
  if(!cols.size||!kitReady(kitIM.au))return;
  let t0=performance.now();
  for(const c of cols){
    for(const r of [0,1,2,3])for(let f=0;f<6;f++){
      try{ kitCell('au',r,f,c); }catch(e){}
      if(performance.now()-t0>6){ await new Promise(r=>setTimeout(r,0)); t0=performance.now(); }
    }
  }
}
function kitReset(){
  kitList=[]; kitOn=false; kitAcc=0;
  if(kitCtx&&kitCv){ kitCtx.clearRect(0,0,kitCv.width,kitCv.height); kitCv.style.display='none'; }
  for(const cv of kitTC.values()){ if(cv&&cv.width){ cv.width=cv.height=0; } }
  kitTC.clear();
}
// SOCKETS (pontos de ancoragem): onde um efeito nasce em cada ninja. Fonte: FACE (centro da cabeça medido por ninja e por animação, em px do atlas, pés em [96,150]);
// sem medida usa a proporção do corpo (cabeça a ~82% da altura). Espelha pro lado inimigo e escala por `size`. Nomes: head, chest, hand, feet.
function sockOf(u,name){ const p=cur(u), sz=u.d?.size||1, F=(typeof FACE!=='undefined'&&FACE[u.id])||{}, f=Array.isArray(F[u.an])?F[u.an]:F.idle;
  const head=Array.isArray(f)?[f[0]-96,f[1]-150]:[0,-.82*118], S=({head,chest:[head[0]*.5,head[1]*.55],hand:[head[0]+34,head[1]*.62],feet:[0,0]})[name]||[0,0], m=u.side==='e'?-1:1;
  return {x:p.x+S[0]*sz*m,y:p.y+S[1]*sz}; }
// PLANO DO JOGO: o chão do cenário é um plano oblíquo (linhas de trás mais altas e deslocadas pra direita, como no desenho do dono). Efeito de chão (anéis, poeira, fogo,
// aura, órbita das estrelas) é achatado em F (altura) e inclinado em SHEAR (x por px de y, igual ao deslocamento das casas em cell()) em vez de ficar de frente pra câmera.
const PLANE={F:.42,SHEAR:.3};
function planeXf(c,pf){ const f=pf||PLANE.F; c.transform(1,0,-PLANE.SHEAR*f,f,0,0); }
function kitHex(c){ const n=parseInt((c||'#ffffff').replace('#',''),16); return [n>>16&255,n>>8&255,n&255]; }
// branco (#ffffff) desenha direto da folha kitIM sem alocar nenhum canvas offscreen; cores tingidas usam cache LRU limitado (128px no modo leve)
function kitCell(sheet,row,col,color){
  const im=kitIM[sheet], sc=kitSc[sheet]||1, cs=256*sc;
  if(!color||color==='#ffffff')return {im,sx:col*cs,sy:row*cs,sw:cs,sh:cs};
  const sz=(typeof lite!=='undefined'&&lite)?128:256;
  const k=sheet+'|'+row+'|'+col+'|'+color+'|'+sz;
  let cv=kitTC.get(k);
  if(cv){ kitTC.delete(k); kitTC.set(k,cv); return cv; }
  if(kitTC.size>=KIT_CAP){
    const oldK=kitTC.keys().next().value, oldCv=kitTC.get(oldK);
    kitTC.delete(oldK); if(oldCv)oldCv.width=oldCv.height=0;
  }
  cv=document.createElement('canvas'); cv.width=cv.height=sz;
  const g=cv.getContext('2d',{willReadFrequently:true}); g.imageSmoothingEnabled=false;
  if(kitReady(im)){
    g.drawImage(im,col*cs,row*cs,cs,cs,0,0,sz,sz);
    const d=g.getImageData(0,0,sz,sz), p=d.data, c=kitHex(color), dark=[c[0]*.3|0,c[1]*.3|0,c[2]*.3|0];
    for(let i=0;i<p.length;i+=4){ if(!p[i+3])continue; const l=(p[i]*.3+p[i+1]*.59+p[i+2]*.11)/255;
      if(l<.5){ const t=l*2; p[i]=dark[0]+(c[0]-dark[0])*t; p[i+1]=dark[1]+(c[1]-dark[1])*t; p[i+2]=dark[2]+(c[2]-dark[2])*t; }
      else{ const t=(l-.5)*2; p[i]=c[0]+(255-c[0])*t; p[i+1]=c[1]+(255-c[1])*t; p[i+2]=c[2]+(255-c[2])*t; }
    }
    g.putImageData(d,0,0);
  }
  kitTC.set(k,cv); return cv;
}
function kitCanvas(){
  const sc=(typeof lite!=='undefined'&&lite)?.5:1;
  if(kitCv&&kitCv.isConnected){
    if(kitScale!==sc){ kitScale=sc; kitCv.width=Math.round(1152*sc); kitCv.height=Math.round(648*sc); }
    return kitCtx;
  }
  kitScale=sc;
  kitCv=document.createElement('canvas'); kitCv.id='kfx'; kitCv.width=Math.round(1152*sc); kitCv.height=Math.round(648*sc); kitCv.style.display='none';
  $('cam').appendChild(kitCv); return kitCtx=kitCv.getContext('2d');
}
// e: {sheet,row,fps,loop,x,y,sc,color,delay,dur,a,follow,dy,rise,rot,stop,end}
function kitAdd(e){
  const sh=e.sheet||'fx';
  if(!kitIM[sh])kitLoadOne(sh);
  if(!kitReady(kitIM.fx))return null;
  e=Object.assign({sheet:'fx',row:0,fps:12,loop:false,sc:.5,color:'#ffffff',delay:0,age:0,a:1,dy:0,rise:0,tok:token},e);
  if(!e.dur)e.dur=e.loop?99:6/e.fps+.1;
  kitCanvas(); if(kitCv.style.display==='none')kitCv.style.display='';
  kitList.push(e); if(!kitOn){ kitOn=true; kitLast=performance.now(); kitAcc=0; requestAnimationFrame(kitTick); } return e;
}
function kitTick(now){
  const c=kitCtx, raw=Math.min(.05,(now-kitLast)/1000), dt=raw*(typeof speed==='number'?speed:1); kitLast=now;
  if((typeof paused!=='undefined'&&paused)||(typeof devFrozen!=='undefined'&&devFrozen)||document.hidden){
    if(kitList.length)requestAnimationFrame(kitTick); else{ kitOn=false; if(kitCv)kitCv.style.display='none'; }
    return;
  }
  kitCanvas();   // sincroniza resolução caso autoLite tenha ligado no meio da luta
  const isLite=typeof lite!=='undefined'&&lite;
  kitAcc+=raw;
  const draw=!isLite||kitAcc>=.032;
  if(draw){ kitAcc=0; c.setTransform(kitScale,0,0,kitScale,0,0); c.clearRect(0,0,1152,648); }
  const next=[];
  for(let i=0;i<kitList.length;i++){
    const e=kitList[i];
    if(e.tok!==token||(e.stop&&e.stop())){ e.end&&e.end(); continue; }
    e.age+=dt; const t=e.age-e.delay;
    if(t<0){ next.push(e); continue; }
    if(t>e.dur){ e.end&&e.end(); continue; }
    next.push(e);
    if(!draw)continue;
    let f=Math.floor(t*e.fps); if(e.loop)f%=6; else f=Math.min(5,f);
    let x=e.x, y=e.y; if(e.follow){ const s=sockOf(e.follow,e.sock||'head'); x=s.x+(e.ox||0); y=s.y+(e.oy||0); }
    y+=e.dy-e.rise*(t/e.dur); const fade=e.loop?1:t>e.dur*.75?1-(t-e.dur*.75)/(e.dur*.25):1;
    const cell=kitCell(e.sheet,e.row,f,e.color);
    if(!cell||(cell.im&&!kitReady(cell.im)))continue;
    c.save(); c.translate(x,y); if(e.rot)c.rotate(e.rot); if(e.plane)planeXf(c,e.pf);
    c.scale(e.sc*(e.flip?-1:1),e.sc); c.globalAlpha=e.a*fade; c.imageSmoothingEnabled=false;
    if(cell.im)c.drawImage(cell.im,cell.sx,cell.sy,cell.sw,cell.sh,-(e.ax||128),-(e.ay||128),256,256);
    else c.drawImage(cell,-(e.ax||128),-(e.ay||128),256,256);
    c.restore();
  }
  kitList=next;
  if(kitList.length)requestAnimationFrame(kitTick); else{ kitOn=false; c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,kitCv.width,kitCv.height); kitCv.style.display='none'; }
}
// estrelas tontas em órbita acima da cabeça enquanto o ninja estiver atordoado (só quem usa o kit no lugar do sprite: STUN_KIT)
function kitStars(u){ if(u._ks||!kitIM.fx)return; u._ks=1; kitAdd({row:2,fps:9,loop:true,sc:.5,follow:u,sock:'head',oy:-8,plane:true,pf:.8,stop:()=>!(u.v?.alive&&u.v.stunned),end:()=>{u._ks=0;}}); }
// setas de buff subindo pelo corpo, na cor do ninja
function kitBuff(u,color){ const s=sockOf(u,'chest'), sz=u.d?.size||1; kitAdd({row:1,fps:10,sc:.55*sz,x:s.x,y:s.y+8*sz,rise:34,color:color||u.d?.c||'#ffffff'}); kitAdd({row:1,fps:10,sc:.4*sz,x:s.x,y:s.y+18*sz,rise:26,color:'#ffffff',delay:.12,a:.8}); }
// AURA do jutsu (folha gfx do dono, branca e recolorível, já desenhada no plano): ACENDE -> loop (mais forte enquanto executa o jutsu) -> APAGA. Liga com u._aura=true; u._casting=true = intensa
function kitAura(u){ if(u._ka||!kitReady(kitIM.au)||!kitReady(kitIM.fx))return; u._ka=1;   // kit ainda carregando: sem aura (kitAdd recusaria)
  const sz=u.d?.size||1, col=u.d?.c||'#ffffff';
  const play=(row,loop,stop)=>new Promise(res=>{ if(!kitAdd({sheet:'au',row,fps:loop?10:12,loop,sc:.62*sz,ay:GFXA.aura[row],follow:u,sock:'feet',oy:2,color:col,a:.95,stop,end:()=>res(true)}))res(false); });   // false = o kit recusou: o laço para em vez de girar sem fim
  (async()=>{ try{ await play(2,false); while(u.v?.alive&&u._aura){ const hot=!!u._casting; if(!await play(hot?1:0,true,()=>!(u.v?.alive&&u._aura)||(!!u._casting!==hot)))break; } await play(3,false); }catch(e){} u._ka=0; })(); }
// CAMADA DE IMPACTO: golpes pesados e jutsus (golpes sutis NÃO usam). o={at:{x,y},pow,color,dir,stop,cam,crack,air}  air:true = contato com o alvo NO AR: só flash, faíscas e tranco, sem poeira/anéis/rachaduras de chão
async function impactFx(t,o={}){ const p=o.at||(t?cur(t):{x:576,y:400}), pow=o.pow||1, col=o.color||'#ffb060', y=p.y-48*Math.min(1.4,pow);
  flash(); shake(.8+.5*pow);
  kitAdd({sheet:'br',row:0,fps:18,sc:.8*pow,x:p.x,y,color:'#ffffff'}); if(!o.air){ const R=pow>=1.5?0:pow>=.9?1:3, S=Math.min(1.3,.5+.4*pow); kitAdd({sheet:'im',row:R,fps:12,sc:S,x:p.x,y:p.y+2,ay:GFXA.impacto[R]}); }   // anel + poeira no plano (folha gfx do dono)
  kitAdd({sheet:'br',row:2,fps:12,sc:1.0*pow,x:p.x,y,color:col}); kitAdd({sheet:'br',row:3,fps:14,sc:.38*pow,x:p.x,y:y-10,color:'#ffffff',delay:.04});
  if(o.dir)speedLines(o.dir<0?'R':'D'); else speedLines('D'); if(o.crack&&!o.air)kitAdd({sheet:'im',row:2,fps:10,sc:Math.min(1.2,.5+.35*pow),x:p.x,y:p.y+2,ay:GFXA.impacto[2],delay:.05});   // rachaduras no plano (gfx)
  if(t&&t.v?.alive&&t.st)t.st.animate([{scale:'1.22 .8'},{scale:'.94 1.06',offset:.45},{scale:'1'}],{duration:260/speed,easing:'ease-out'});
  if(o.cam){ zoomTo(p.x,p.y-60,1.08); battleAfter(()=>zoomOut(),280/speed); }
  if(o.stop!==0)await hitstop(o.stop||90); }
