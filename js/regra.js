// regra.js — regra de combate pura (fatia 1 da separação lógica/apresentação): sem DOM, sem som, sem sleep.
// A regra muda o estado e ANUNCIA o que aconteceu num emissor de eventos (BUS); quem quiser escuta:
// a apresentação (combat.js: som, texto flutuante, tranco, barra), o Campo de Provas (prova.js) e os testes em Node.
// Eventos (payload com as unidades, não com o DOM):
//   'acao'      {u,sk,isJ}                       vez de um ninja (doSkill começou)
//   'dano'      {t,d,esc,cls,hp,hp0,adv,evt,impact,woke,died,clone,v,hits,side}  dano aplicado (d = depois do escudo; hits = contador do time na hora)
//   'substitui' {t,clone}                        Substituição do Utsushi engoliu o golpe
//   'estado'    {t,s}                            estado D/L/V/R aplicado ('imune' no Kazan); quem grava é poeEstado (a tela só anima, em t.vs)
//   'persegue'  {side,t,n}                       um passo de perseguição começou (antes de saber se alguém entra)
//   'perseguidor' {side,c,t,n,cause,mult,hits}   a regra escolheu quem persegue (n = passo do combo, mult = dano total do passo)
//   'tsunami'   {c,t,alvos,mult}                 a Onda virou Tsunami (alvos = time inteiro, mult = dano em cada um que não é o alvo)
//   'perseguiu' {c,t,n,connected,s,next}         fim do passo: s = estado a aplicar (cause / null = solta / undefined = nada), next = segue o combo
//   'rodada'    {}                               rodada nova (antes do log)
//   'unidade'   {u,v}                            foto do que a HUD mostra de u (v = vista(u)); a tela guarda em u.v e desenha SÓ dela
//   'chakra'    {p,e}                            chakra dos dois times mudou (a tela guarda em vChakra)
// Cópia da tela (fatia 3a): a apresentação nunca lê vida/escudo/chakra da unidade da regra, só a última foto anunciada.
// Assim, quando o motor passar a simular adiantado (3b), a HUD mostra o momento que está sendo TOCADO, não o futuro.
// Perseguição (fatia 2): a regra só DECIDE (chaseStart/chaseTsunami/chaseOutcome); chain() em combat.js anima e executa o decidido.
// A criação e remoção de clones fica no estado da batalha (state.js).
"use strict";
const BUS={ L:{}, gravando:null,
  on(k,fn){ (this.L[k]||(this.L[k]=[])).push(fn); return fn; },
  off(k,fn){ if(this.L[k])this.L[k]=this.L[k].filter(f=>f!==fn); },
  emit(k,o={}){ if(this.gravando){ this.gravando(k,o); return o; } const L=this.L[k]; if(L)for(const f of L.slice())f(o); return o; } };

// A ficha pode especializar o Dano Elemental. Os multiplicadores da unidade mantêm a escala da missão.
function danoElementalOf(u){
  const base=u.d.danoElemental;
  return base===undefined?u.atk:base*(u.d.atk?u.atk/u.d.atk:1);
}
function criaDot(u,dot,el,rounds){
  const atributo=el==='Fogo'?danoElementalOf(u):u.atk;
  return {dmg:Math.round(atributo*dot.mult),rounds,el};
}
function duracaoChamas(u){ return Math.max(u.burn||0,u.dot?.el==='Fogo'?u.dot.rounds:0); }
// foto da HUD: valores (cópia), nunca a referência do objeto da regra (o jutsu armado é dado fixo de N, pode ir por referência)
function vista(u){
  return {hp:u.hp,max:u.max,shield:u.shield,shM:u.shM,alive:u.alive,stunned:!!u.stunned,dot:!!u.dot&&u.dot.el!=='Fogo',
    seal:u.seal|0,blind:u.blind|0,sleep:u.sleep|0,immob:u.immob|0,conf:u.conf|0,brand:u.brand|0,burn:duracaoChamas(u),cd:u.cd|0,armed:u.armedSkill||null,power:!!u.power,field:fieldA?.owner===u};
}
// curva de chakra (regra do jogo, dos dois times; dono 28/11): a luta começa em CHAKRA_START e cada rodada dá 20, 20, 40, 40, 60, 60, 80… (sobe 20 a cada 2 rodadas); teto do chakra 100
const CHAKRA_START=0, CHAKRA_MAX=100, chakraGain=r=>20*Math.ceil(r/2);
function mostra(u){ BUS.emit('unidade',{u,v:vista(u)}); }
function mostraChakra(){ BUS.emit('chakra',{p:chakra.p,e:chakra.e}); }

// triângulo elemental (docs/referencia-no.md §15): Fogo>Vento>Raio>Terra>Água>Fogo; Névoa e Gelo herdam Água, Som herda Vento; Espaço e Veneno neutros
const ELBASE={Fogo:'Fogo','Vento':'Vento',Raio:'Raio',Terra:'Terra','Água':'Água','Névoa':'Água',Gelo:'Água',Som:'Vento'}, ELBEAT={Fogo:'Vento',Vento:'Raio',Raio:'Terra',Terra:'Água','Água':'Fogo'}, ELADV=1.25, ELDIS=.8;
const expFx=()=>typeof expB!=='undefined'&&expB?expB.fx:null;
function elemMul(a,t,el=a.d.el){ const x=ELBASE[el], y=ELBASE[t.d.el]; if(!x||!y)return 1; if(ELBEAT[x]===y){ const fx=a.side==='p'?expFx():null; return ELADV+(fx?.elemBonus||0); } if(ELBEAT[y]===x)return ELDIS; return 1; }
// PASSIVAS (dados em data.js; até 2 por ninja)
const passivesOf=u=>(u.d.passives||[]).slice(0,2);
const pas=(u,tipo)=>passivesOf(u).find(p=>p.tipo===tipo);
const lostFrac=u=>u.max>0?1-u.hp/u.max:0;
const atkOf=u=>{ const p=pas(u,'vidaBaixa'), b=p?.atk?u.atk*(1+p.atk*lostFrac(u)):u.atk, fx=u.side==='p'?expFx():null; return fx?.atkMul?b*(1+fx.atkMul):b; };
const defOf=u=>{ const p=pas(u,'vidaBaixa'), b=p?.def?u.def*(1+p.def*lostFrac(u)):u.def, fx=u.side==='p'?expFx():null, d=fx?.defMul?Math.max(0,b*(1+fx.defMul)):b; return u.brand>0?d*.7:d; };
// remoção de status pela cura, na ordem do jogo: Imobilidade, Selamento, Paralisia, Cegueira, Confusão, Chamas, Veneno, Marca
const CLEANSE_ORDER=[['immob',u=>u.immob>0,u=>{u.immob=0;}],['seal',u=>u.seal>0,u=>{u.seal=0;}],['stun',u=>u.stunned,u=>{u.stunned=false;}],['blind',u=>u.blind>0,u=>{u.blind=0;}],
  ['conf',u=>u.conf>0,u=>{u.conf=0;}],['burn',u=>u.burn>0,limpaChamas],['dot',u=>!!u.dot,u=>{u.dot=null;}],['brand',u=>u.brand>0,u=>{u.brand=0;}]];
function cleanse(t,n=1){ let k=0; for(const [,has,clr] of CLEANSE_ORDER){ if(k>=n)break; if(has(t)){ clr(t); k++; } } if(k)mostra(t); return k; }
function damageRoll(atk,def,element,form,aura,mult,field,roll){
  return Math.max(1,Math.round(element*atk*form*aura*mult*field*(.92+roll*.16)*100/(100+def)));
}
function landHit(a,t,m,basic,cls,area=false,el,impact,friendly=false){
  if((pas(t,'substituicao')||t.d.passive==='Substituição')&&t.subRound!==round){
    const clone=livingClones(t)[0];
    if(clone){
      t.subRound=round; hitsR[curSide]++;
      BUS.emit('substitui',{t,clone,hits:hitsR[curSide],side:curSide});   // a apresentação põe o clone na cena antes de ele sumir
      vanishClone(clone); return null;
    }
  }
  const element=el??a.d.el, factor=elemMul(a,t,element), fx=expFx();
  let mult=m;
  if(fx&&a.side==='p'){
    if(cls==='big'&&fx.jutsuDmg)mult*=1+fx.jutsuDmg;
    if((cls==='chase'||cls==='volley')&&fx.chaseDmg)mult*=1+fx.chaseDmg;
    if(expB.isBoss&&fx.eliteDmg)mult*=1+fx.eliteDmg;
  }
  const damage=damageRoll(atkOf(a),defOf(t),factor,1+(unl(a)?.uDmg||0),1+(a.power?.dmg||0),mult,fieldMul(a,basic),battleRandom());
  const adv=Math.sign(factor-1);
  const evt=adv>0?`${element} vence ${t.d.el}`:adv<0?`${t.d.el} resiste a ${element}`:'';
  const shBefore=t.shield;
  const out=hurt(t,area&&t.owner?Math.max(damage,t.hp+t.shield):damage,cls,{adv,evt,impact,friendly});
  if(fx?.thorns&&t.side==='p'&&!friendly&&a.alive&&shBefore>t.shield){
    hurt(a,Math.max(1,Math.round((shBefore-t.shield)*fx.thorns)),'dot',{friendly:true});
  }
  return out;
}
// aplica o dano: escudo, vida, sono, contador de hits, morte. Devolve o dano que passou do escudo.
function hurt(t,d,cls,{pierce=false,adv=0,evt='',impact,friendly=false}={}){   // friendly: dano em aliado (Confusão) não soma no contador de hits do combo
  const cost=cls==='cost', sh0=t.shield, hp0=t.hp;
  let r=d; if(!pierce&&t.shield>0){const ab=Math.min(t.shield,r); t.shield-=ab; r-=ab;}
  const e={t,d:r,esc:sh0-t.shield,shHit:!pierce&&sh0>0,cls:cls||'',hp0,adv,evt,impact,woke:false,died:false,clone:false};
  if(cost) t.hp-=r;
  else{
    if(r>0&&cls!=='dot'&&t.sleep>0&&t.alive){ t.sleep=0; e.woke=true; }
    t.hp=Math.max(0,t.hp-r);
    if(cls!=='dot'&&!friendly)hitsR[curSide]++;
    if(t.hp<=0&&t.owner){ e.clone=true; vanishClone(t); }
    else if(t.hp<=0&&t.alive){ e.died=true; e.wasMark=t===mark;
      t.alive=false; t.dot=null; clearStatus(t); if(t===mark)mark=null; t.stunned=false; t.state=null; refundJutsu(t); }
  }
  e.hp=t.hp; e.v=vista(t); e.hits=hitsR[curSide]; e.side=curSide; BUS.emit('dano',e); return r;
}

// estado D/L/V/R (fatia 3b): a REGRA grava t.state e anuncia; a tela (knock/poseEstado) só anima e guarda a pose em t.vs
// imune (Kazan): não grava, anuncia 'imune' (ou o estado que já tinha). Devolve se aplicou.
function poeEstado(t,s){
  if(t.d.immuneState){ BUS.emit('estado',{t,s:t.state||'imune'}); return false; }
  t.state=s; BUS.emit('estado',{t,s}); return true;
}
function soltaEstado(t){ t.state=null; }
// clone que sumiu sai da lista no começo da rodada seguinte (fatia 3b). Antes um timer da ANIMAÇÃO tirava ele de U.clones,
// e a foto da rodada (Campo de Provas) mudava com a carga da CPU (semente 2: clone morto no fim da rodada 8 aparecia ou não na 9).
function recolheClones(){ U.clones=U.clones.filter(c=>c.alive); }   // levanta (fim da perseguição ou golpe que errou): sem anúncio, como antes

// ── perseguição: decisão pura ──
// pode perseguir: vivo, não perseguiu na rodada, não paralisado, e o 'on' bate com o estado do alvo
const canChase=(u,state)=>u.alive&&!u.chaseUsed&&!u.stunned&&!u.immob&&!u.conf&&u.d.chase?.on===state;
// passo novo: anuncia, escolhe o primeiro apto na ordem das casas, gasta a perseguição dele e fixa o multiplicador (+10% por passo)
function chaseStart(side,t,count){
  BUS.emit('persegue',{side,t,n:count});
  const c=byFormationCell(team(side)).find(x=>canChase(x,t.state));
  if(!c)return null;
  c.chaseUsed=true;
  const CH=c.d.chase, n=count+1, fx=side==='p'?expFx():null;
  const step=.1+(fx?.chaseStep||0);
  let hits=CH.hits||[0];
  if(fx?.chaseExtraHit)hits=[...hits,...Array(fx.chaseExtraHit).fill(hits[hits.length-1]||0)];
  if(fx?.chaseChakra&&typeof expChaseCk!=='undefined'&&!expChaseCk){
    expChaseCk=true; chakra.p=Math.min(CHAKRA_MAX,chakra.p+fx.chaseChakra); mostraChakra();
  }
  return BUS.emit('perseguidor',{side,c,t,n,cause:CH.cause,mult:CH.mult*(1+step*(n-1)),hits});
}
// sorteio do Tsunami (Mizuha). Chamado no MESMO ponto da animação de antes (depois da aproximação), pra não mudar a ordem do battleRandom.
function chaseTsunami(ch){
  const c=ch.c, CH=c.d.chase;
  ch.tsu=!!(CH.tsunami&&battleRandom()<CH.tsunami&&foes(c).length>1);
  ch.alvos=ch.tsu?foes(c):[]; ch.tsMult=CH.mult*.6;
  if(ch.tsu)BUS.emit('tsunami',{c,t:ch.t,alvos:ch.alvos,mult:ch.tsMult});
  return ch.tsu;
}
// fim do passo: acertou → aplica o 'cause' (se o alvo vive) e o combo segue; errou (substituição/esquiva) → alvo solta o estado
function chaseOutcome(ch,connected){
  const t=ch.t;
  ch.connected=connected;
  ch.s=connected?(t.alive?ch.cause:undefined):null;
  ch.next=connected&&t.alive;
  BUS.emit('perseguiu',ch);
  return ch;
}

const iniciativaDe=u=>(u.d.iniciativa??INICIATIVA_BASE)+(u.side==='p'?(expFx()?.init||0):0);
function ordemPorPares(){
  const elegiveis=side=>byFormationCell(team(side).filter(u=>u.alive&&(!u.owner||u.summonedRound<round)));
  const p=elegiveis('p'), e=elegiveis('e'), pares=[];
  for(let i=0;i<Math.max(p.length,e.length);i++){
    const a=p[i], b=e[i];
    if(!a||!b){ pares.push([a||b]); continue; }
    pares.push(iniciativaDe(a)>=iniciativaDe(b)?[a,b]:[b,a]);
  }
  return pares;
}
function podeChocar(par){
  return par.length===2&&iniciativaDe(par[0])===iniciativaDe(par[1])&&
    par.every(u=>u.alive&&!u.sleep&&!u.blind&&!u.d.stationary);
}
// Empate de iniciativa: arma JÁ o jutsu de quem vai de jutsu nesta vez (mesma decisão do resolveVez: armado pelo jogador,
// ou Auto/IA querendo). Armado = comprometido, então o resolveVez só lança. Selado/confuso/imobilizado, instantâneo e carga não contam.
function armaNoEmpate(u){
  if(u.armedSkill)return !u.armedSkill.instant;
  const j=availableJutsu(u);
  if(!j||j.instant||j.charge||u.seal>0||u.conf>0||u.immob>0)return false;
  return (u.side==='e'||autoP)&&prepareJutsu(u,j,u.side==='p'?1:foe.ai);
}
function resolveChoque(a,b){
  // Ambos comprometem o básico antes do impacto. Um nocaute não cancela o
  // golpe que já saiu, e o Choque não inicia perseguição por estado.
  for(const [u,alvo] of [[a,b],[b,a]]){
    curSide=u.side;
    const sk=u.d.normal;
    BUS.emit('acao',{u,sk,isJ:false});
    landHit(u,alvo,sk.mult,true,'choque',false,sk.el);
  }
  for(const u of [a,b]){
    if(!u.alive)continue;
    if(u.seal>0)u.seal--;
    u.stunned=false;
    mostra(u);
  }
  return {kind:'choque',u:a,par:b,n:marca()};
}
// A marca só é tocada depois que o dano e a duração já chegaram à fila.
function resolveTickDot(u){
  const dot=u.dot;
  curSide=u.side==='p'?'e':'p';
  hurt(u,dot.dmg,'dot');
  if(u.alive&&--dot.rounds<=0)u.dot=null;
  mostra(u);
  return {tipo:'dot',u,el:dot.el,n:marca()};
}
function resolveFimRodada(){
  const passos=[], ladoAnterior=curSide;
  for(const u of all()){
    if(!u.alive)continue;
    if(u.burn>0){
      curSide=u.side==='p'?'e':'p';
      hurt(u,u.burnDmg,'dot');
      if(u.alive&&--u.burn===0)limpaChamas(u);
      mostra(u);
      passos.push({tipo:'dot',u,el:'Fogo',n:marca()});
    }
    if(u.alive&&u.dot?.el==='Fogo')passos.push(resolveTickDot(u));
  }
  curSide=ladoAnterior;
  return passos;
}

// Resolve o início da rodada sem esperar a apresentação. Cada marca preserva a ordem visual dos eventos.
function resolveInicioRodada(){
  round++; hitsR={p:0,e:0}; if(typeof expChaseCk!=='undefined')expChaseCk=false; recolheClones(); BUS.emit('rodada');
  for(const side of ['p','e']){
    const bonus=(fieldA?.side===side?fieldA.fx.chakra||0:0)+(side==='p'?(expFx()?.roundChakra||0):0);
    chakra[side]=Math.min(CHAKRA_MAX,chakra[side]+chakraGain(round)+bonus);
  }
  mostraChakra();
  const roteiro={round, inicio:marca(), passos:[]};
  // Plano automático (dados: jutsu.autoRounds, ex. [1,5,9]): o dono vivo lança o próprio Plano sozinho, sem chakra nem recarga
  for(const u of all()){ const j=u.d.jutsu; if(u.alive&&!u.owner&&j?.field&&j.autoRounds?.includes(round)){ setField(u,j.field); roteiro.passos.push({tipo:'eventos',n:marca()}); } }
  // passiva escudoInicio: na rodada 1, escudo de pct da vida máx. (some como os escudos de jutsu, em `rounds` rodadas)
  if(round===1){ for(const u of all()){ const p=u.alive&&!u.owner&&pas(u,'escudoInicio'); if(p){ u.shield=Math.max(u.shield,Math.round(u.max*p.pct)); u.shM=u.shield; u.shR=p.rounds||2; mostra(u); roteiro.passos.push({tipo:'eventos',n:marca()}); } } }
  if(round>1){
    for(const u of all())if(u.alive&&u.cd>0){ u.cd--; mostra(u); }
    roteiro.recargas=marca();
    if(fieldA&&--fieldA.rounds<=0){ const visual=fieldA.fx.visual; clearField(); roteiro.passos.push({tipo:'campo',visual,n:marca()}); }
    for(const u of all()){
      if(!u.alive)continue;
      if(u.owner&&round>=u.expires){ vanishClone(u); roteiro.passos.push({tipo:'eventos',n:marca()}); continue; }
      if(u.shR>0&&--u.shR===0){u.shield=0; mostra(u);}
      if(u.power&&round>=u.power.end){u.power=null; mostra(u);}
      if(u.sR>0&&--u.sR===0&&u.solto){
        u.solto=false; roteiro.passos.push({tipo:'capuz',u,n:marca()});
      }
      if(u.brand>0){ u.brand--; mostra(u); }
      if(u.dot&&u.dot.el!=='Fogo')roteiro.passos.push(resolveTickDot(u));
    }
  }
  all().forEach(u=>{u.chaseUsed=false; u.comboUsed=false;});
  roteiro.fim=marca();
  return roteiro;
}

// A apresentação guarda os cliques enquanto toca um roteiro. A regra valida
// cada comando no estado da próxima fronteira, na ordem em que foi recebido.
function aplicaComando({tipo,u,sk}){
  if(result())return false;
  if(tipo==='marcar'){
    if(!u.alive||!team('e').includes(u))return false;
    const anterior=mark;
    mark=mark===u?null:u;
    BUS.emit('marcaAlvo',{anterior,atual:mark});
    return true;
  }
  if(tipo==='armar'&&U.p.includes(u)&&sk===availableJutsu(u)&&prepareJutsu(u,sk)){
    BUS.emit('jutsuArmado',{u});
    return true;
  }
  return false;
}
function simulaAte(simulacao,comandos=[]){
  for(const cmd of comandos)aplicaComando(cmd);
  return simulacao.next();
}
function resolveAcaoDaVez(u,sk,isJ,par){
  if(par)return resolveChoque(u,par);
  BUS.emit('acao',{u,sk,isJ});
  curSide=u.side;
  return resolveAcao(u,sk,isJ);
}
// O mesmo gerador pode avançar sem relógio nem apresentação, até o resultado.
function simulaLuta(){
  const simulacao=resolveBatalha();
  let passo=simulaAte(simulacao);
  while(!passo.done){
    const {tipo,u,sk,isJ,par}=passo.value;
    if(tipo==='acao')resolveAcaoDaVez(u,sk,isJ,par);
    passo=simulaAte(simulacao);
  }
  return passo.value;
}

function* resolveReacoesCombo(){
  for(let c=comboReady(); c; c=comboReady()){
    yield {tipo:'pausa'};
    if(result())return;
    const combo=c.d.combo;
    c.comboUsed=true;
    yield {tipo:'acao',u:c,sk:combo.use?c.d[combo.use]:combo,isJ:false,combo};
  }
}
function* resolveInstantaneos(opening){
  yield* resolveReacoesCombo();
  let cast;
  do{
    cast=false;
    for(const u of all()){
      yield {tipo:'pausa'};
      if(result())return;
      const j=selectedJutsu(u);
      if(!j?.instant||!u.alive||u.cd>0||u.seal>0||u.conf>0||u.immob>0)continue;
      if(!u.armedSkill){
        const taxa=u.side==='p'?Number(autoP):foe.ai;
        if(!opening||!taxa||!prepareJutsu(u,j,taxa))continue;
      }
      const sk=commitJutsu(u);
      yield {tipo:'barra'};
      yield {tipo:'acao',u,sk,isJ:true};
      yield* resolveReacoesCombo();
      cast=true;
    }
    opening=false;
  }while(cast&&all().some(u=>u.armedSkill?.instant));
}
// passiva curaAntes: antes da ação, cura o aliado de menor vida (sem Chamas), `vezes` por rodada, e dispersa `limpa` status na ordem do jogo
function* passivaCuraAntes(u){
  const p=pas(u,'curaAntes'); if(!p||!u.alive||(u.side==='p'&&expFx()?.noHeal))return;
  if(u.curaR?.round!==round)u.curaR={round,n:0};
  while(u.curaR.n<(p.vezes||2)){
    const al=team(u.side).filter(a=>a.alive&&!a.owner&&a.hp<a.max&&!duracaoChamas(a)).sort((x,y)=>x.hp/x.max-y.hp/y.max)[0];
    if(!al)break;
    u.curaR.n++; const h=Math.round(atkOf(u)*p.mult); al.hp=Math.min(al.max,al.hp+h); cleanse(al,p.limpa??1);
    BUS.emit('nota',{t:al,txt:'+'+h+' PV',cls:'heal'}); mostra(al);
    yield {tipo:'aviso',u,texto:'Cura',log:'cura '+(al.d?.name||'um aliado')+' antes de agir'};
  }
}
function* resolveVez(u){
  if(u.owner){
    yield {tipo:'acao',u,sk:u.d.normal,isJ:false};
    u.stunned=false; mostra(u);
    return;
  }
  if(u.sleep>0){
    yield {tipo:'aviso',u,texto:'Dormindo...',log:'está dormindo e perde a ação'};
    u.sleep--; mostra(u);
    return;
  }
  if(u.immob>0){
    yield {tipo:'aviso',u,texto:'Imobilizado',log:'está imobilizado e perde a ação'};
    u.immob--; mostra(u);
    return;
  }
  yield* passivaCuraAntes(u);
  const wasStun=u.stunned;
  if(wasStun)yield {tipo:'aviso',u,texto:'sem perseguir',log:'está paralisado: age, mas não persegue'};
  let sk=u.d.normal, isJ=false;
  const j=selectedJutsu(u);
  if(u.seal>0||u.conf>0){
    if(u.armedSkill&&!j.instant){ refundJutsu(u); mostra(u); }
    yield {tipo:'aviso',u,texto:u.seal>0?'Selado':'Confuso: sem jutsu'};
  }else if(!j.instant){
    if(j.charge&&u.side==='e'){
      u.chg=(u.chg||0)+1;
      if(u.chg>=j.charge){ u.chg=0; sk=j; isJ=true; }
      else yield {tipo:'aviso',u,texto:j.name+': '+(j.charge-u.chg)};
      mostra(u);
    }else if(u.armedSkill||((u.side==='e'||autoP)&&prepareJutsu(u,j,u.side==='p'?1:foe.ai))){
      sk=commitJutsu(u); isJ=true;
    }
  }
  if(!isJ&&u.d.strong&&battleRandom()<(strongChance()+(u.side==='p'?(expFx()?.strongBonus||0):0)))sk=u.d.strong;
  if(u.blind>0&&!isJ)yield {tipo:'aviso',u,texto:'Cego: sem básico',log:'está cego e não ataca'};
  else if(u.conf>0&&(sk.target==='row'||sk.target==='all'))yield {tipo:'aviso',u,texto:'Confuso: sem golpe em área',log:'está confuso e não ataca em área'};
  else yield {tipo:'acao',u,sk,isJ,vez:true};
  if(u.alive){
    if(u.seal>0)u.seal--;
    if(u.blind>0)u.blind--;
    if(u.conf>0)u.conf--;
    mostra(u);
    if(wasStun){ u.stunned=false; mostra(u); }
  }
  yield {tipo:'barra'};
}
// janela do jogador sem Auto: ~1,1 s pra armar o jutsu antes da vez (também antes de um empate de iniciativa)
function* janelaJutsu(u){
  if(u.owner)return;
  const j=availableJutsu(u);
  if(!u.sleep&&!u.seal&&!u.conf&&!u.immob&&!j.instant&&u.side==='p'&&!autoP&&canPrepareJutsu(u,j)){
    yield {tipo:'janela',u};
    // A tela mantém a janela de 1,1 s, em até 19 intervalos de 60 ms.
    for(let passo=0;passo<19&&!u.armedSkill&&u.alive&&!u.seal&&!u.sleep&&!u.conf&&!u.immob;passo++){
      yield {tipo:'esperaJanela'};
      yield* resolveInstantaneos(false);
    }
    yield {tipo:'fimJanela',u};
  }
}
function* resolveTurnoIndividual(u,jaTeveJanela=false){
  if(!jaTeveJanela)yield* janelaJutsu(u);
  if(result())return;
  if(!u.alive)return;
  yield* resolveVez(u);
}
function* resolveBatalha(){
  let res=null, byTime=false;
  batalha: while(true){
    yield {tipo:'preparaRodada'};
    yield {tipo:'rodada',roteiro:adianta(resolveInicioRodada)};
    if((res=result()))break;
    if(round===1)yield {tipo:'abertura'};
    yield {tipo:'ordem',unidades:[...U.p,...U.e].filter(u=>u.alive)};
    const grupos=ordemPorPares();
    yield* resolveInstantaneos(true);
    if((res=result()))break;
    for(let par of grupos){
      let empate=false;
      if(podeChocar(par)){
        yield {tipo:'pausa'};
        yield* resolveInstantaneos(false);
        if((res=result()))break batalha;
        if(podeChocar(par)){
          // jutsu tem prioridade sobre a iniciativa (dono, 03/12/2026): Choque só quando NENHUM dos dois vai de jutsu;
          // jutsu + nada = quem tem jutsu age primeiro; jutsu + jutsu = cada um solta o seu na ordem do par
          for(const u of par)yield* janelaJutsu(u);
          if((res=result()))break batalha;
          const comJutsu=podeChocar(par)?par.filter(armaNoEmpate):null;   // null: alguém caiu/dormiu na janela, cada um na sua vez
          if(comJutsu&&!comJutsu.length){
            yield {tipo:'acao',u:par[0],sk:par[0].d.normal,isJ:false,par:par[1]};
            if((res=result()))break batalha;
            continue;
          }
          if(comJutsu)par=[...comJutsu,...par.filter(u=>!comJutsu.includes(u))];
          empate=true;   // a janela já abriu: não repete na vez
        }
      }
      for(const u of par){
        if(!u.alive)continue;
        yield {tipo:'pausa'};
        yield* resolveInstantaneos(false);
        if((res=result()))break batalha;
        if(!u.alive)continue;
        yield* resolveTurnoIndividual(u,empate);
        if((res=result()))break batalha;
      }
    }
    yield* resolveInstantaneos(false);
    if((res=result()))break;
    const passos=adianta(resolveFimRodada);
    if(passos.length)yield {tipo:'fimRodada',passos};
    if((res=result()))break;
    if(round>=(prova?.rounds||20)){
      const vida=side=>U[side].reduce((a,u)=>a+u.hp/u.max,0);
      res=acad?'lose':vida('p')>vida('e')?'win':'lose';
      byTime=!acad;
      break;
    }
  }
  if(fieldA){
    const visual=fieldA.fx.visual;
    adianta(()=>clearField());
    yield {tipo:'fimCampo',visual,n:marca()};
  }
  return {res,byTime};
}

// Resolução síncrona de ações e perseguições. Os roteiros são reproduzidos pela tela.
const availableJutsu=u=>u.d.recast&&fieldA?.owner===u?u.d.recast:u.d.jutsu;
const selectedJutsu=u=>u.armedSkill||availableJutsu(u);
// requiresPlan: ultimate que só vale com um Plano ativo (se o Plano acabar antes do lançamento, o chakra volta: ver clearField)
const canPrepareJutsu=(u,j)=>j&&u.alive&&u.cd===0&&!u.armedSkill&&chakra[u.side]>=j.cost&&(!j.requiresPlan||!!fieldA);
function prepareJutsu(u,j,autoRate=null){
  if(!canPrepareJutsu(u,j)||(autoRate!==null&&!wants(u,j,autoRate)))return false;
  chakra[u.side]-=j.cost;
  u.armedSkill=j;
  mostraChakra(); mostra(u);
  return true;
}
function commitJutsu(u){
  const j=u.armedSkill;
  u.armedSkill=null;
  const red=u.side==='p'?(expFx()?.cdReduce||0):0;
  u.cd=j.cd>0?Math.max(1,j.cd-red):0;
  mostra(u);
  return j;
}
function refundJutsu(u){
  if(!u.armedSkill)return;
  chakra[u.side]=Math.min(100,chakra[u.side]+u.armedSkill.cost);
  u.armedSkill=null;
  mostraChakra(); mostra(u);
}
function fieldMul(a,basic){ if(!fieldA)return 1; const fx=fieldA.fx, mine=a.side===fieldA.side;
  if(mine)return fx.allyAll?.[a.d.el]||(basic&&fx.ally?.[a.d.el])||1; if(!mine&&fx.foe&&fx.foe[a.d.el])return fx.foe[a.d.el]; return 1;}
const unl=u=>u.solto?u.d.jutsu:null;
function dodgeOf(t){return (t.d.dodge||0)+(unl(t)?unl(t).uDodge||0:0)+(fieldA&&fieldA.owner===t?fieldA.fx.dodge||0:0)+(pas(t,'esquiva')?.pct||0)+(t.side==='p'?(expFx()?.dodge||0):0);}
// Plano do mesmo dono já ativo: RENOVA (volta para N rodadas, sem apagar nem recriar a cena). Quem tem `recast` nunca cai aqui: o botão vira o relançamento, que ENCERRA com golpe.
function setField(u,rounds){
  if(fieldA?.owner===u){ fieldA.rounds=rounds; mostra(u); return; }
  clearField();
  fieldA={side:u.side,rounds,owner:u,fx:u.d.jutsu.fieldFx||{}};
  mostra(u);   // botão do dono troca pro relançamento (vista.field)
  BUS.emit('campo',{on:true,fx:fieldA.fx});
}
// rodadas: seal/blind/sleep/immob/conf contam as AÇÕES do alvo; brand (Marca: Defesa e Resistência −30%, 2 rodadas) e burn (Chamas: sem cura + dano elemental aplicado no fim da rodada) contam RODADAS
const STATUS={seal:{name:'Selado',tag:'S'},blind:{name:'Cego',tag:'C'},sleep:{name:'Sono',tag:'Z'},immob:{name:'Imobilizado',tag:'I'},conf:{name:'Confuso',tag:'?'},brand:{name:'Marcado',tag:'M'},burn:{name:'Chamas',tag:'F'}};
const BURN_PCT=.35;
function aplicaChamas(u,t,rounds){
  t.burn=Math.max(t.burn||0,rounds);
  t.burnDmg=Math.max(1,Math.round(danoElementalOf(u)*BURN_PCT));
  BUS.emit('nota',{t,txt:STATUS.burn.name,cls:'state'});
}
function limpaChamas(u){ u.burn=u.burnDmg=0; }
// Veneno acumulável (opt-in: dot.stack = máx. de níveis, ex. 4): cada nova aplicação soma 1 nível e renova a duração; o dano por rodada é o do golpe × níveis
function stackDot(atual,novo,max){ const lv=Math.min(max,(atual?atual.lv||1:0)+1); return {...novo,dmg:novo.dmg*lv,base:novo.dmg,lv}; }
function tryStatus(t){ if(battleRandom()*100<resOf(t)*(t.brand>0?.7:1)){ BUS.emit('nota',{t,txt:'Resistiu',cls:'info2'}); return false; } return true; }
const clearStatus=u=>{ u.seal=u.blind=u.sleep=u.immob=u.conf=u.brand=0; limpaChamas(u); };
function clearField(consumed=false,keepForgeScene=false){
  if(!fieldA)return;
  const {owner,fx}=fieldA;
  fieldA=null;
  for(const u of all())if(u.armedSkill?.requiresPlan){ refundJutsu(u); mostra(u); }   // ultimate armado perde o Plano: estorna e precisa criar de novo
  if(owner.d.recast){
    if(owner.armedSkill===owner.d.recast){ refundJutsu(owner); mostra(owner); }
    if(!consumed)owner.cd=owner.d.recast.cd;
  }
  mostra(owner);
  BUS.emit('campo',{on:false,fx,consumed,keep:keepForgeScene});
}
// quebra geral (jutsu com breakAll): encerra o Plano/campo e dispersa escudos e buffs (aura) dos DOIS lados
function quebraPlano(){
  const visual=fieldA?.fx.visual||null; clearField();
  for(const u of all()){ if(!u.alive)continue; u.shield=0; u.shM=0; u.shR=0; u.power=null; mostra(u); }
  return visual;
}
function pick(u,mode,isJ){
  const fs=foes(u); if(!fs.length)return null;
  if(mode==='random')return fs[Math.floor(battleRandom()*fs.length)];
  if(mode==='mark')return mark?.alive&&mark.side!==u.side?mark:fs[Math.floor(battleRandom()*fs.length)];   // perseguição por combo que encadeia: alvo marcado, senão aleatório
  // inimigo marcado (clique) só vale pros jutsus do jogador sem restrição de alvo
  if(isJ&&u.side==='p'&&mark&&mark.alive&&(mode==='front'||mode==='row'))return mark;
  if(mode==='weak')return fs.reduce((a,b)=>b.hp<a.hp?b:a);
  const ia=typeof iaAlvo==='function'?iaAlvo(u,mode,isJ,fs):undefined; if(ia)return ia;
  for(const r of [0,1,2].sort((a,b)=>Math.abs(a-u.row)-Math.abs(b-u.row))){
    const c=fs.filter(x=>x.row===r).sort((a,b)=>a.depth-b.depth); if(c.length)return c[0]; }
  return fs[0];
}
function resolveKo(R,u,t,cause,openJ){
  if(!t.d.immuneState)poeEstado(t,cause);
  if(openJ!==undefined)chainOpenJ=openJ;
  R.cmb=comboPlan(u.side,t.state); R.chain=resolveChain(u.side,t,1);
  R.levanta=t.alive; if(t.alive)soltaEstado(t);
}
function resolveSequence(u,sk){
  const extra=u.power?.bonusHits[Math.min(round-u.power.start,u.power.bonusHits.length-1)]||0;
  const last=sk.sequence.length-1, total=sk.sequence.length+extra;
  const R={kind:'sequence',u,sk,steps:[],damage:0,hits:0};
  let t=null, dodged=false;
  for(let i=0;i<total;i++){
    const novo=!t?.alive;
    if(novo){ t=pick(u,sk.target,false); if(!t)break; dodged=!t.stunned&&!t.state&&battleRandom()*100<dodgeOf(t); }
    const finisher=i===total-1, part=finisher?last:i%last;
    const st={t,novo,finisher,part,an:sk.sequence[part],dodged}; R.steps.push(st);
    if(dodged)break;
    st.dealt=landHit(u,t,sk.mult,true,''); st.n=marca();
    if(st.dealt!==null){ R.damage+=st.dealt; R.hits++; }
    if(result()){ st.fim=true; break; }
    if(finisher&&st.dealt!==null&&t.alive&&sk.cause){ st.launch=true; R.t=t; resolveKo(R,u,t,sk.cause,false); break; }
  }
  return R;
}
function resolveContato(R){
  const {u,main:t,sk,dodged,contacts}=R, basic=sk===u.d.normal;
  R.damage=0; R.hits=0;
  R.plan=contacts.map(contact=>{
    if(dodged||!t.alive)return null;
    const dealt=landHit(u,t,sk.mult/contacts.length,basic,'',false,undefined,{...contact,showElement:R.damage===0});
    R.hits++; if(dealt!==null)R.damage+=dealt;
    return {dealt,n:marca()}; });
}
function resolveGolpe(u,sk,isJ){
  // relançar o Plano (jutsu `recast` de quem não é estacionário): encerra o Plano do dono e segue como golpe comum (dano/estado do próprio recast)
  if(sk===u.d.recast&&!u.d.stationary&&fieldA?.owner===u)clearField(true);
  // Confusão: comum de alvo único ataca um aliado ao acaso; só dano (sem estado, DoT, atordoar nem status)
  const friendly=!isJ&&u.conf>0&&!(sk.target==='row'||sk.target==='all');
  const mates=friendly?team(u.side).filter(a=>a.alive&&a!==u&&!a.owner):[];
  const main=mates.length?mates[Math.floor(battleRandom()*mates.length)]:pick(u,sk.target,isJ); if(!main)return null;
  const confused=!!mates.length;
  const area=sk.target==='row'||sk.target==='all';
  // split (Doku): chance do frasco se multiplicar no ar e cair em TODOS os inimigos, mesmo dano, como o Tsunami (todos aparecem e ficam marcados)
  const split=!confused&&!isJ&&sk.split&&foes(u).length>1&&battleRandom()<sk.split;
  const ts=confused?[main]:split?foes(u):sk.target==='row'?foes(u).filter(x=>x.row===main.row):sk.target==='all'?foes(u):sk.n>1?randomFoes(u,main,sk.n):[main];
  const combo=!!sk.at;   // perseguição por combo: não é desviável, marca os alvos e mostra a legenda lateral
  // esquiva: só golpe de alvo único (básico ou jutsu de um alvo); paralisado não desvia
  const canDodge=t=>!t.stunned&&!t.state&&battleRandom()*100<dodgeOf(t);
  const dodged=!split&&(confused||sk.target==='front'||sk.target==='weak')&&canDodge(main);
  // ataque básico em área (Rajada Leve): cada alvo testa a esquiva; jutsu de todos não é desviável
  const dodgedSet=new Set(sk.target==='all'&&!isJ&&!combo?ts.filter(t=>!t.owner&&canDodge(t)):[]);
  const R={kind:'golpe',u,sk,isJ,main,area,split,ts,combo,dodged,dodgedSet};
  if(sk.roteiro==='dragao'){ R.kind='dragao'; resolveDragao(R); return R; }
  if(sk.roteiro==='chuva'){ R.kind='chuva'; resolveChuva(R); return R; }
  if(sk.roteiro==='contato'){ R.kind='contato'; R.an=sk.an||'atk1'; R.contacts=KAEN_STRIKES[R.an]; resolveContato(R); return R; }
  const nh=(sk.hits||[0]).length, connected=new Set();
  R.rounds=[]; R.tot=0; R.connected=connected;
  if(!dodged){
    for(let k=0;k<nh;k++){   // cada soco do golpe causa a sua parte do dano
      if(k&&!ts.some(t=>t.alive&&!dodgedSet.has(t)))break;
      R.rounds.push(ts.map(t=>{ if(dodgedSet.has(t)||!t.alive)return null;
        const dealt=landHit(u,t,sk.mult/nh,sk===u.d.normal,isJ?'big':combo?'chase':'',area||split,undefined,undefined,confused);
        if(dealt!==null){ R.tot+=dealt; connected.add(t); }
        return {t,dealt,n:marca()}; }));
    }
    const fx=u.side==='p'?expFx():null, dotBonus=fx?.dotRounds||0;
    connected.forEach(t=>{ if(!t.alive)return;
      if(confused){ mostra(t); return; }
      if(sk.dot&&tryStatus(t)){ const novo=criaDot(u,sk.dot,u.d.el,sk.dot.rounds+dotBonus+(fieldA&&u.side===fieldA.side&&fieldA.fx.dot?fieldA.fx.dot[u.d.el]||0:0)); t.dot=sk.dot.stack?stackDot(t.dot,novo,sk.dot.stack):novo; } if(sk.stun&&(t===main||sk.stun==='all')&&tryStatus(t))t.stunned=true;
      if(sk.instakill&&t.alive){ BUS.emit('nota',{t,txt:sk.name+'!',cls:'state'}); hurt(t,t.hp,'big',{pierce:true}); }   // Selo Final: derruba o alvo, ignora escudo
      if(sk.status)for(const [k,n] of Object.entries(sk.status))if(t.alive&&tryStatus(t)){
        if(k==='burn')aplicaChamas(u,t,n+dotBonus);
        else{ t[k]=Math.max(t[k]||0,n); BUS.emit('nota',{t,txt:STATUS[k].name,cls:'state'}); }
      }
      if(isJ&&fx?.jutsuBurn&&battleRandom()<fx.jutsuBurn&&tryStatus(t))aplicaChamas(u,t,2+dotBonus);
      mostra(t); });
    R.nEfeito=marca();
    if(sk.breakAll){ R.campo=quebraPlano(); R.nCampo=marca(); }
    else if(sk.dispel&&fieldA){ R.campo=fieldA.fx.visual||null; clearField(); R.nCampo=marca(); }
    R.fim=!!result();
  }
  const stateHit=!confused&&connected.has(main)&&sk.cause&&main.alive;
  R.guard=stateHit&&main.d.immuneState;
  R.ko=stateHit&&!main.d.immuneState;
  if(R.ko)resolveKo(R,u,main,sk.cause,isJ);
  return R;
}
function resolveAcao(u,sk,isJ){
  if(u.d.stationary)return resolveKazan(u,sk);
  if(sk.sequence)return resolveSequence(u,sk);
  if(sk.clones)return {kind:'clones',u,sk,group:summonClones(u,sk),n:marca()};
  if(sk.aura){
    const paid=hurt(u,Math.min(u.hp-1,Math.round(u.max*sk.lifeCost)),'cost',{pierce:true});
    u.power={...sk.aura,start:u.power?.start??round,end:round+sk.aura.rounds};
    mostra(u); return {kind:'aura',u,sk,paid,n:marca()};
  }
  if(sk.unleash){ const was=u.solto; u.sR=sk.unleash; if(!was)u.solto=true; return {kind:'unleash',u,sk,isJ,was}; }   // Lacre Rompido (Yugami): forma solta por N rodadas
  if(sk.field){ setField(u,sk.field); return {kind:'field',u,sk,n:marca()}; }
  if(sk.target==='allies'){
    const al=team(u.side).filter(a=>a.alive), R={kind:'allies',u,sk,isJ,al,recs:[]}, noHeal=u.side==='p'&&!!expFx()?.noHeal;
    for(const a of al){ const r={a};
      if(sk.heal&&!duracaoChamas(a)&&!noHeal){ r.h=Math.round(u.atk*sk.heal); a.hp=Math.min(a.max,a.hp+r.h); }
      if(sk.shield){ a.shield=Math.max(a.shield,Math.round(u.atk*sk.shield)); a.shM=a.shield; a.shR=2; }
      mostra(a); r.n=marca(); R.recs.push(r); }
    return R;
  }
  return resolveGolpe(u,sk,isJ);
}
function comboPlan(side,state){ const seen=new Set(), out=[]; let s=state;
  const units=byFormationCell(team(side));
  for(;;){ const c=units.find(x=>!seen.has(x)&&canChase(x,s)); if(!c)break; seen.add(c); out.push(c); s=c.d.chase.cause; }
  return out; }
const comboOn=u=>!!u.d.combo&&(!u.d.combo.star||dev);
const canCombo=u=>u.alive&&!u.comboUsed&&!u.stunned&&!u.immob&&!u.conf&&comboOn(u)&&hitsR[u.side]>=u.d.combo.at;
function comboReady(){ for(const side of curSide==='e'?['e','p']:['p','e']){ const c=byFormationCell(team(side)).find(canCombo); if(c)return c; } return null; }
function randomFoes(u,main,n){ const rest=foes(u).filter(x=>x!==main), out=[main];
  while(out.length<n&&rest.length)out.push(rest.splice(Math.floor(battleRandom()*rest.length),1)[0]);
  return out; }
function resolveVolley(owner,target){
  const out=[];
  for(const clone of livingClones(owner)){
    if(!target.alive)break;
    const dealt=landHit(clone,target,owner.d.chase.cloneHit,false,'chase');
    out.push({clone,dealt,n:marca()});
  }
  return out;
}
function resolveChain(side,t,count){
  const steps=[];
  for(;;){
    const P=chaseStart(side,t,count);
    if(!P)break;
    count=P.n; P.side=side;
    P.acad=acadCheck(side,count); if(side==='p')maxCombo=Math.max(maxCombo,count);
    const CH=P.c.d.chase;
    chaseTsunami(P);
    let d=0, connected=false;
    P.hitsR=[];
    // passiva esquiva com `perseguicao`: o alvo pode desviar do elo inteiro (conta como erro: solta o estado)
    const pe=pas(t,'esquiva'), evade=!!(pe?.perseguicao&&battleRandom()*100<pe.pct);
    if(evade)BUS.emit('nota',{t,txt:'Esquivou',cls:'info2'});
    for(let k=0;k<P.hits.length&&t.alive;k++){
      const dealt=evade?null:landHit(P.c,t,P.mult/P.hits.length,false,'chase',P.tsu);
      P.hitsR.push({dealt,n:marca()}); if(dealt!==null){connected=true; d+=dealt;}
    }
    P.tsR=P.alvos.map(o=>{ if(o===t||!o.alive)return null; landHit(P.c,o,P.tsMult,false,'chase',true); return {o,n:marca()}; });
    P.volley=CH.kick&&CH.cloneHit&&connected?resolveVolley(P.c,t):[];
    for(const v of P.volley)if(v.dealt!==null)d+=v.dealt;
    chaseOutcome(P,connected);   // decide o estado e se o combo segue
    if(P.s)poeEstado(t,P.s); else if(P.s===null)soltaEstado(t);
    P.d=d; P.fim=!!result();
    steps.push(P);
    if(!P.next)break;
  }
  return steps;
}
function result(){const p=U.p.some(u=>u.alive), e=U.e.some(u=>u.alive);
  if(acad)return !e||!p?'lose':acad.done?'win':null;   // Mestre caído ou time derrotado = falhou
  return !p?'lose':!e?'win':null;}
let chainOpenJ=false;
function acadCheck(side,count){ if(!acad||acad.done||side!=='p')return false; const c=ACAD[acad.i];
  if(count>=c.goal&&(!c.jutsu||chainOpenJ)&&(!c.fire||U.p.some(u=>u.d.el.includes('Fogo')))){ acad.done=true; return true; } return false; }
function wants(u,j,rate){
  if(j.unleash)return !u.solto&&battleRandom()<rate;
  if(j.heal)return team(u.side).some(a=>a.alive&&a.hp<a.max*.65);
  if(j.aura)return !u.power&&u.hp>u.max*.25&&battleRandom()<rate;
  if(u.side==='e'&&typeof iaQuerJutsu==='function')return iaQuerJutsu(u,j,rate);
  return battleRandom()<rate;}

function resolveDragao(R){
  const {u,main,sk,ts}=R, dir=u.side==='p'?1:-1, connected=new Set(); let tot=0;
  const wall=[...ts].sort((a,b)=>(pos(a).x-pos(b).x)*dir);
  R.av=foes(u).filter(t=>t.alive);
  const step=(t,share)=>{ if(!t.alive)return null; const dealt=landHit(u,t,sk.mult*share,false,'big',true); if(dealt!==null){ tot+=dealt; connected.add(t); } return {t,dealt,n:marca()}; };
  R.wallBy=new Map(wall.map(t=>[t,step(t,.4)]));
  R.slam=R.av.map(t=>step(t,.6));
  const fx=u.side==='p'?expFx():null, dotBonus=fx?.dotRounds||0;
  connected.forEach(t=>{ if(!t.alive)return;
    if(sk.dot)t.dot=criaDot(u,sk.dot,u.d.el,sk.dot.rounds+dotBonus+(fieldA&&u.side===fieldA.side&&fieldA.fx.dot?fieldA.fx.dot[u.d.el]||0:0));
    if(fx?.jutsuBurn&&battleRandom()<fx.jutsuBurn&&tryStatus(t))aplicaChamas(u,t,2+dotBonus);
    mostra(t); });
  R.nEfeito=marca(); R.tot=tot; R.fim=!!result();
  const stateHit=connected.has(main)&&sk.cause&&main.alive;
  R.guard=stateHit&&main.d.immuneState; R.ko=stateHit&&!main.d.immuneState;
  if(R.ko)resolveKo(R,u,main,sk.cause);   // como antes: o Dragão não mexe no chainOpenJ
}
function resolveChuva(R){
  const {u,sk,ts}=R, connected=new Set(); let tot=0;
  R.vs=ts.filter(t=>t.alive);
  R.plan=R.vs.map(t=>{ if(!t.alive)return null; const dealt=landHit(u,t,sk.mult,false,'chase',true); if(dealt!==null){ tot+=dealt; connected.add(t); } return {dealt,n:marca()}; });
  const dotBonus=u.side==='p'?(expFx()?.dotRounds||0):0;
  connected.forEach(t=>{ if(!t.alive)return; if(sk.dot)t.dot=criaDot(u,sk.dot,u.d.el,sk.dot.rounds+dotBonus); mostra(t); });
  R.tot=tot; R.fim=!!result();
}

const kazanPick=ts=>ts[Math.floor(battleRandom()*ts.length)];
function kazanBurn(u,t,dot){
  if(!t.alive)return false;
  const dotBonus=u.side==='p'?(expFx()?.dotRounds||0):0;
  t.dot=criaDot(u,dot,'Fogo',dot.rounds+dotBonus);
  mostra(t); return true;
}
const kazanLand=(u,t,sk,mult,cls)=>landHit(u,t,mult,sk===u.d.normal,cls,sk.target==='all',sk.el);
function resolveKazan(u,sk){
  const R={kind:'kazan',u,sk};
  if(sk===u.d.normal){   // Martelada: 1 ou 2 chamas; cada alvo testa a esquiva; queima pra todos ou pra ninguém
    const enemies=foes(u);
    if(!enemies.length){ R.nada=true; return R; }   // sem alvo: a tela só volta pra pose (como antes)
    const first=kazanPick(enemies), ts=[first];
    if(enemies.length>1&&battleRandom()<sk.twoFlames)ts.push(kazanPick(enemies.filter(t=>t!==first)));
    const burns=battleRandom()<sk.burnChance;
    R.ts=ts; R.first=first; R.damage=0;
    R.hits=ts.map(t=>{
      if(!t.stunned&&!t.state&&battleRandom()*100<dodgeOf(t))return {t,dodged:true};
      const dealt=kazanLand(u,t,sk,sk.mult/ts.length,''), r={t,dealt};
      if(dealt!==null){ R.damage+=dealt; if(burns)r.burn=kazanBurn(u,t,sk.dot); }
      r.n=marca(); return r; });
    R.fim=!!result();
  }else if(sk===u.d.jutsu){ setField(u,sk.field); R.n=marca(); }   // Plano da Forja
  else if(sk===u.d.recast){   // Dragão de Lava: consome o campo, acerta todos, queima e repele; o primeiro não imune abre perseguição
    if(fieldA?.owner!==u){ R.nada=true; return R; }
    clearField(true,true); R.nCampo=marca();
    const ts=foes(u); R.ts=ts;
    if(!ts.length)return R;
    R.damage=0; R.hits=[]; const connected=[];
    for(const t of ts){
      const dealt=kazanLand(u,t,sk,sk.mult,'big'), r={t,dealt};
      if(dealt!==null){ R.damage+=dealt; r.burn=kazanBurn(u,t,sk.dot); if(t.alive)connected.push(t); }
      r.n=marca(); R.hits.push(r);
    }
    R.connected=connected; const primary=connected.find(t=>!t.d.immuneState);
    connected.forEach(t=>poeEstado(t,sk.cause));   // imune (Kazan) só anuncia
    R.fim=!!result();
    R.after=connected.map(t=>{ if(!t.state)return null;
      const a={t}; if(t===primary){ a.cmb=comboPlan(u.side,t.state); a.chain=resolveChain(u.side,t,1); }
      a.levanta=t.alive; if(t.alive)soltaEstado(t); return a; });
  }else if(sk===u.d.volley){   // Bola de Fogo (Combo 10): cada bola sorteia o seu alvo, inclusive quem já levou e segue vivo
    R.vivos=foes(u); R.shots=[]; R.damage=0;
    for(let i=0;i<sk.shots;i++){
      const t=kazanPick(foes(u));
      if(!t)break;
      const dealt=kazanLand(u,t,sk,sk.mult,'volley');
      R.damage+=dealt||0; R.shots.push({t,dealt,n:marca()});
    }
    R.last=R.shots.length?R.shots[R.shots.length-1].t:null;
    R.fim=!!result();
  }
  return R;
}
