// battle.js — início da batalha, HUD, log, estados D/L/V/R
"use strict";

const ABORT={};
let devFrozen=false, token=0;
const battleTimers=new Set(), freezeAnimations=new Set();
function armBattleTimer(timer){
  timer.started=performance.now();
  timer.id=setTimeout(()=>{
    battleTimers.delete(timer);
    timer.fn();
  },timer.left);
}
let timeHeld=false;
function battleAfter(fn,ms,onAbort){
  const timer={fn,onAbort,left:Math.max(0,ms),started:0,id:null};
  battleTimers.add(timer);
  if(!timeHeld)armBattleTimer(timer);
}
function cancelBattleWork(conservaMotor=false){
  token++; filaZera(); limpaComandos(conservaMotor);
  for(const timer of battleTimers){
    clearTimeout(timer.id);
    timer.onAbort?.();
  }
  battleTimers.clear();
  for(const animation of $('sBattle').getAnimations({subtree:true})){
    if(animation.constructor===Animation)animation.cancel();
  }
  freezeAnimations.clear();
  sceneOff();
  endCine();
  frozen=false;
  fieldA=null;
  mark=null;
  $('field').classList.remove('hs');
  resetFieldScene();
  resetKazanFx();
  clearBattleFx();
}
function syncTimeHold(){
  const on=devFrozen||paused;
  if(on===timeHeld)return;
  timeHeld=on;
  const now=performance.now();
  for(const timer of battleTimers){
    if(on){
      clearTimeout(timer.id);
      timer.left=Math.max(0,timer.left-(now-timer.started));
    }else armBattleTimer(timer);
  }
  if(on){
    for(const animation of $('sBattle').getAnimations({subtree:true})){
      if(animation.playState!=='running'&&!animation.pending)continue;
      animation.pause();
      freezeAnimations.add(animation);
    }
  }else{
    for(const animation of freezeAnimations)if(animation.playState==='paused')animation.play();
    freezeAnimations.clear();
  }
}
function setDevFreeze(on){
  if(on===devFrozen)return;
  devFrozen=on;
  syncTimeHold();
  bgSound(on||document.hidden);
}
function setPaused(on){
  paused=on; $('bPause').textContent=on?'Continuar':'Pausar';
  syncTimeHold();
}
function sleep(ms){const t=token;return new Promise((res,rej)=>battleAfter(()=>t===token?res():rej(ABORT),ms/speed,()=>rej(ABORT)));}
async function gate(){const t=token;while(paused){await new Promise(r=>setTimeout(r,120));if(t!==token)throw ABORT;}}
function mk(id,side,slot,row,depth,m,d=N[id],scale=3){
  return Object.assign(mkUnit(id,side,slot,row,depth,m,d),mkSpr(id,scale));
}
function cur(u){const p=pos(u); return{x:p.x+(u.off?u.off.x:0),y:p.y+(u.off?u.off.y:0)};}

// tela de carregamento: decodifica atlas + efeitos de todo mundo da luta antes de começar (nada de carregar imagem no meio do golpe)
let loadingB=false, ldIv=0;
const TIPS=['Perseguição: quem derruba (D), lança (L) ou repele (R) abre combo pra quem continua daquele estado. Monte a formação pensando na corrente!',
 'Cada passo da perseguição dá +10% de dano. Combo longo é dano de verdade.',
 'Cada ninja só faz uma perseguição por rodada. Escolha bem quem abre o combo.',
 'Quem tem golpe Forte tem 30% de chance de soltar ele no lugar do básico.',
 'O chakra começa em 20 e o ganho cresce: +20, +40, +40, +60… (máximo 100). Jutsu caro na hora errada é chakra jogado fora.',
 'Sem o Auto, o botão do jutsu pulsa um pouco antes da vez de quem pode usar. É a sua deixa!',
 'Jutsu instantâneo sai entre ações. A Aura Relâmpago ainda deixa Keshin atacar na vez dele.',
 'Clique num inimigo pra marcar o alvo dos seus jutsus.',
 'O Kazan conta os contatos do time. No décimo, dispara quatro bolas de fogo.',
 'O escudo da Muralha de Pedra não acumula: fica o maior, e some depois de 2 rodadas.',
 'Jutsu que acerta todos ou uma fileira não dá pra desviar.',
 'Paralisado age normal, mas não consegue perseguir nem desviar. Gelo, raio e som adoram isso.',
 'O Tufão Cortante da Fuuka dissipa o campo de névoa inimigo.',
 'Dentro da Noite de Névoa, a Mayoi ganha muito mais esquiva.',
 'Veneno e queimadura batem toda rodada. Às vezes o dano lento ganha a luta.',
 'Quem fica na frente apanha primeiro. Tanque na frente, suporte atrás.',
 'A Chuva Serena da Mizuha cura o time inteiro de uma vez.',
 'Com o Lacre Rompido, o Yugami bate 35% mais forte por 3 rodadas... e fica difícil de acertar.',
 'Repelido (R) voa até a borda e racha a parede. Voo (V) sobe alto. Lançado (L) é a rasteira. Derrubado (D) vai pro chão.',
 'O Tsunami da Mizuha (chance na Onda) acerta o time inimigo inteiro.',
 'O Punho de Pedra do Iwao repele (R): abre combo pra Raiden, Poko e o próprio Iwao.',
 'Celular travando? O modo leve liga sozinho quando a luta pesa, e dá pra mudar no menu.',
 'Instale o jogo na tela inicial do celular: abre em tela cheia, como um app.'];
function ldTip(){ const t=$('ldTip'); t.classList.add('out'); setTimeout(()=>{ t.textContent=TIPS[Math.random()*TIPS.length|0]; t.classList.remove('out'); },250); }
// tela de carregamento: decodifica atlas + efeitos de todo mundo da luta antes de começar (nada de carregar imagem no meio do golpe)
// enquanto isso: cenário da missão no fundo, dica girando e o time do jogador correndo em fila no canto (atores normais, o tick anima)
// missão normal ou Teste de Perseguição (acad): de onde vem o inimigo e o time
// Campo de Provas (prova.js) também: missão-laboratório fora do mapa
const curFoe=()=>prova?provaFoe():expB?expB.foe:acad?ACAD_FOE:FOES[foeIx], battleTeam=()=>prova?prova.p:expB?expB.team:acad?labTeam:placed;
function startBattle(){ if(loadingB)return; loadingB=true; const L=$('loading'), bar=L.querySelector('.lbar i'), f=curFoe();
  bar.style.transform='scaleX(0)'; $('ldPct').textContent='0%'; bgExt($('ldBg'),`bg/${f.bg}.png`); $('ldT').textContent=expB?`${f.name} · ${f.lvl}`:acad?f.name+' · '+ACAD[acad.i].name:f.name;
  const R=$('ldRun'); R.innerHTML=''; ACT=[];   // sem walk/run: a tela de carregamento não mostra mais o time correndo
  $('ldTip').textContent=TIPS[Math.random()*TIPS.length|0]; clearInterval(ldIv); ldIv=setInterval(ldTip,3200); L.classList.remove('hide');
  const ids=[...battleTeam().map(p=>p.id),...f.team.map(t=>t[0])], t0=Date.now();
  const fin=()=>{ loadingB=false; clearInterval(ldIv); L.classList.add('hide'); R.innerHTML=''; startBattle2(); };
  if(typeof kitLoad==='function')kitLoad(ids,true);
  if(!ids.includes('kaen')&&typeof kdVideoRelease==='function')kdVideoRelease();
  const vp=ids.includes('kaen')&&typeof kdLoad==='function'?(kdLoad(), kdCineSeen.clear(), kdVideoLoad()):null;   // cena do Dragão de Brasa: decodifica antes da luta; 1ª vez de cada lado volta a tocar inteira
  const wp=ids.some(i=>N[i]?.warp)?warpPrep(`bg/${f.bg}.png`):null;   // fundo da onda de choque (Yugami) já decodificado
  Promise.race([preloadFx(ids,(n,t)=>{const k=t?n/t:1; bar.style.transform=`scaleX(${k})`; $('ldPct').textContent=Math.round(k*100)+'%';}),new Promise(r=>setTimeout(r,20000))])
    .then(()=>wp).then(()=>vp).then(()=>setTimeout(fin,Math.max(0,1400-(Date.now()-t0)))).catch(fin); }   // mínimo ~1,4s: dá tempo de ler a dica
function limpaTelaCombate(){
  $('bPause').textContent='Pausar'; $('resWin').classList.add('hide');
  $('log').innerHTML=''; $('units').innerHTML=''; $('clist').innerHTML=''; $('field').className='field';
  $('ink').className=''; $('flash').className=''; $('cam').classList.remove('tracking','slow'); $('cam').style.transform=''; $('cut').className='cut'; $('jtag').classList.remove('on');
  $('hits').className='';
}
function restauraTelaCombate(){
  limpaTelaCombate();
  ACT=all().filter(u=>u.alive||!u.owner);
  for(const u of ACT){
    Object.assign(u,mkSpr(u.id,u.owner?3*u.d.size:3),{off:{x:0,y:0},vs:null,v:null,gl:[],_casting:false});
    mountUnit(u);
    if(N[u.id]?.jutsu?.unleash)setForm(u,!!u.solto);
    mostra(u);
    if(u.alive&&u.state)poseEstado(u,u.state);
    if(!u.alive){
      if(usaRetirada(u))u.spr.style.opacity='0';
      else setAnim(u,'die',0,true);
    }
  }
  if(mark?.alive)mark.el.classList.add('mk');
  showFieldScene(fieldA?.fx.visual||null);
  mostraChakra(); drawJ();
}
function startBattle2(){
  cancelBattleWork();
  setDevFreeze(false);
  iniciaCombate(curFoe(),battleTeam());
  if(expB&&!prova)battleRandom=seededRandom(expB.seed);
  else if(SEED_URL!==null&&!prova)battleRandom=seededRandom(SEED_URL);   // mesma semente + mesmo time = mesma luta
  initAudio(); show('sBattle'); musStart(acad||prova?0:expB?Math.min(4,Math.max(0,(expB.run.floor||1)-1)):foeIx);
  loadSfx([...U.p,...U.e].map(u=>u.id));
  paused=false; syncTimeHold();
  if(prova)speed=prova.speed;
  limpaTelaCombate();
  bgExt($('bbg'),`bg/${foe.bg}.png`); ambStart(foe.bg); ambSndStart(foe.bg);
  portrait($('hpP'),U.p[0].id,1.9,60,60); portrait($('hpE'),U.e[0].id,1.9,60,60);
  all().forEach(mountUnit);
  glWarm();
  ACT=all(); mostraChakra(); all().forEach(mostra); battleOn=true; drawJ(); run();
}
function mountUnit(u){
    if(!u.spr)Object.assign(u,mkSpr(u.id,u.owner?3*u.d.size:3));
    const p=pos(u), e=document.createElement('div'); e.className='u '+u.side; e.style.setProperty('--c',u.d.c); e.style.left=p.x+'px'; e.style.top=p.y+'px'; e.style.zIndex=u.z=10+u.row*10+(2-u.depth);
    e.style.setProperty('--h',Math.round(124*(u.d.size||1))+'px');
    e.innerHTML=`<div class="mv"><div class="sh"></div><div class="aura"><i></i><i></i><i></i></div><div class="st"></div><div class="tg"></div><div class="hpb"><i></i><i class="shb"></i></div><div class="hpn"></div><div class="hb"></div></div>`;
    if(u.side==='e'){const hb=e.querySelector('.hb'); hb.onmouseenter=()=>{if(!devFrozen)e.classList.add('hov');}; hb.onmouseleave=()=>{if(!devFrozen)e.classList.remove('hov');}; hb.onclick=()=>markFoe(u);}
    u.el=e; u.mv=e.firstChild; u.st=e.querySelector('.st'); u.st.appendChild(u.spr); setAnim(u,'idle',Math.random()*8|0);
    u.ui={hp:e.querySelector('.hpb i'),sh:e.querySelector('.shb'),hpn:e.querySelector('.hpn'),tg:e.querySelector('.tg'),tgHtml:'',hpTxt:''};
    if(u.owner)e.classList.add('clone');
    $('units').appendChild(e);
}
// barra branca do escudo no topo: cria se faltar (index.html antigo em cache + JS novo derrubava a luta na 1.6/1.7)
function tshEl(s){ const S=s.toUpperCase(); let el=$('tsh'+S); if(!el){ el=document.createElement('i'); el.id='tsh'+S; el.className='shw'; $('thp'+S).parentNode.appendChild(el); } return el; }
// HUD da unidade: desenha SÓ pela cópia da tela (u.v, última foto anunciada pela regra em 'unidade'/'dano'), nunca pelos campos da regra
telaOn('unidade',({u,v})=>{ u.v=v; if(u.el)upd(u); });
function upd(u){
  const v=u.v; if(!v)return;
  if(v.alive&&v.stunned&&!u.d.stationary&&typeof kitStars==='function')kitStars(u);
  if(armadoPose(u)&&u.an==='idle')setAnim(u,'idle');   // acabou de armar: assume a pose de selo
  if(AURA_KIT.has(u.id)&&typeof kitAura==='function'){ u._aura=!!(v.armed&&v.alive)||!!u._casting; if(u._aura)kitAura(u); }   // aura em loop do jutsu armado ou em execução
  if(v.alive&&u.d.stationary){
    if(u.an==='idle'&&v.stunned)setAnim(u,'stun');
    else if(u.an==='stun'&&!v.stunned)setAnim(u,'idle');
  }
  const ui=u.ui;
  if(ui){
    ui.hp.style.transform=`scaleX(${v.hp/v.max})`;
    ui.sh.style.transform=`scaleX(${v.alive&&v.shield>0?Math.min(1,v.shield/(v.shM||v.shield)):0})`;
    const hpTxt=v.hp+'/'+v.max; if(ui.hpTxt!==hpTxt){ ui.hpTxt=hpTxt; ui.hpn.textContent=hpTxt; }
    const tgHtml=!v.alive?'':(v.stunned?'<span class="s">P</span>':'')+(v.shield>0?'<span class="e">E</span>':'')+(v.dot?'<span class="d">D</span>':'')+(v.seal>0?'<span class="x">S</span>':'')+(v.blind>0?'<span class="x">C</span>':'')+(v.sleep>0?'<span class="x">Z</span>':'')+(v.immob>0?'<span class="x">I</span>':'')+(v.conf>0?'<span class="x">?</span>':'')+(v.brand>0?'<span class="x">M</span>':'')+(v.burn>0?'<span class="d">F</span>':'');
    if(ui.tgHtml!==tgHtml){ ui.tgHtml=tgHtml; ui.tg.innerHTML=tgHtml; }
  }
  u.el.classList.toggle('dead',!v.alive); u.el.classList.toggle('armed',!!v.armed&&v.alive);
  u.el.classList.toggle('powered',v.power&&v.alive);
  for(const s of ['p','e']){ const vs=U[s].map(x=>x.v).filter(Boolean);
    const a=vs.reduce((x,w)=>x+w.hp,0), b=vs.reduce((x,w)=>x+w.max,0); $('thp'+s.toUpperCase()).style.transform=`scaleX(${b?a/b:0})`;
    const sh=vs.reduce((x,w)=>x+(w.alive?w.shield:0),0), shm=vs.reduce((x,w)=>x+(w.alive&&w.shield>0?w.shM||w.shield:0),0); tshEl(s).style.transform=`scaleX(${shm?Math.min(1,sh/shm):0})`; }
}
// clique no inimigo: marca em azul até clicar de novo (os jutsus do jogador miram nele, ver pick)
function markFoe(u){ if(u.v?.alive)enviaComando({tipo:'marcar',u}); }
telaOn('marcaAlvo',({anterior,atual})=>{
  if(anterior)anterior.el.classList.remove('mk');
  if(atual)atual.el.classList.add('mk');
  sfx.arm();
});
function fl(u,txt,cls,impact){const f=document.createElement('div'); f.className='fl '+(cls||''); f.textContent=txt;
  if(impact){
    f.style.left=(impact.textX*(u.side==='e'?1:-1))+'px';
    f.style.top='calc(var(--h)*-1 - 64px + '+impact.textY+'px)';
    f.style.animationName='strikeUp';
    f.style.animationDuration=(impact.textMs/speed)+'ms';
  }
  u.mv.appendChild(f); battleAfter(()=>f.remove(),impact?impact.textMs/speed+100:cls==='ord'?1150:950);}
function log(html,cls){const l=$('log'), d=document.createElement('div'); if(cls)d.className=cls; d.innerHTML=html; l.appendChild(d); while(l.children.length>7)l.firstChild.remove();}
const nm=u=>`<span style="color:${u.d.c}">${u.d.name}</span>`;
// estado D/L/V/R: a regra grava (poeEstado/soltaEstado em regra.js); a tela anima a POSE e guarda em t.vs (nunca lê t.state)
function poseEstado(t,s){ if(s&&t.d.immuneState){ kazanGuard(t); return; } t.vs=s; t.st.className='st'+(s?' '+s:''); if(t.v?.alive)stPose(t,s);
  if(!s){t.off={x:0,y:0}; t.mv.style.transform='';}}
function setState(t,s){ if(s)poeEstado(t,s); else soltaEstado(t); poseEstado(t,s); }   // regra + pose juntas: só pra ferramentas/diretor do beta (o combate separa: resolve* grava, toca* posa)
function dust(t,n){const p=cur(t); em(n,()=>prt(p.x,p.y,R(-8,8),-R(0,6),R(-2.6,2.6),R(-1.6,-.2),.03,R(14,26),R(4,8),0,pk(['#ffffff','#e8d8b8','#bfae8e']),1));}
