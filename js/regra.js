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
// Dívida das próximas fatias: vanishClone (state.js, já só regra + evento 'some') e refundJutsu (combat.js) ainda moram fora daqui.
"use strict";
const BUS={ L:{},
  on(k,fn){ (this.L[k]||(this.L[k]=[])).push(fn); return fn; },
  off(k,fn){ if(this.L[k])this.L[k]=this.L[k].filter(f=>f!==fn); },
  emit(k,o={}){ const L=this.L[k]; if(L)for(const f of L.slice())f(o); return o; } };

// foto da HUD: valores (cópia), nunca a referência do objeto da regra (o jutsu armado é dado fixo de N, pode ir por referência)
function vista(u){
  return {hp:u.hp,max:u.max,shield:u.shield,shM:u.shM,alive:u.alive,stunned:!!u.stunned,dot:!!u.dot,
    seal:u.seal|0,blind:u.blind|0,sleep:u.sleep|0,cd:u.cd|0,armed:u.armedSkill||null,power:!!u.power,field:fieldA?.owner===u};
}
// curva de chakra (regra do jogo, dos dois times; dono 28/11): a luta começa em CHAKRA_START e cada rodada dá 20, 20, 40, 40, 60, 60, 80… (sobe 20 a cada 2 rodadas); teto do chakra 100
const CHAKRA_START=0, CHAKRA_MAX=100, chakraGain=r=>20*Math.ceil(r/2);
function mostra(u){ BUS.emit('unidade',{u,v:vista(u)}); }
function mostraChakra(){ BUS.emit('chakra',{p:chakra.p,e:chakra.e}); }

// triângulo elemental (docs/referencia-no.md §15): Fogo>Vento>Raio>Terra>Água>Fogo; Névoa e Gelo herdam Água, Som herda Vento; Espaço e Veneno neutros
const ELBASE={Fogo:'Fogo','Vento':'Vento',Raio:'Raio',Terra:'Terra','Água':'Água','Névoa':'Água',Gelo:'Água',Som:'Vento'}, ELBEAT={Fogo:'Vento',Vento:'Raio',Raio:'Terra',Terra:'Água','Água':'Fogo'}, ELADV=1.25, ELDIS=.8;
function elemMul(a,t,el=a.d.el){ const x=ELBASE[el], y=ELBASE[t.d.el]; if(!x||!y)return 1; if(ELBEAT[x]===y)return ELADV; if(ELBEAT[y]===x)return ELDIS; return 1; }
function damageRoll(atk,def,element,form,aura,mult,field,roll){
  return Math.max(1,Math.round(element*atk*form*aura*mult*field*(.92+roll*.16)*100/(100+def)));
}
function landHit(a,t,m,basic,cls,area=false,el,impact){
  if(t.d.passive==='Substituição'&&t.subRound!==round){
    const clone=livingClones(t)[0];
    if(clone){
      t.subRound=round; hitsR[curSide]++;
      BUS.emit('substitui',{t,clone,hits:hitsR[curSide],side:curSide});   // a apresentação põe o clone na cena antes de ele sumir
      vanishClone(clone); return null;
    }
  }
  const element=el??a.d.el, factor=elemMul(a,t,element);
  const damage=damageRoll(a.atk,t.def,factor,1+(unl(a)?.uDmg||0),1+(a.power?.dmg||0),m,fieldMul(a,basic),battleRandom());
  const adv=Math.sign(factor-1);
  const evt=adv>0?`${element} vence ${t.d.el}`:adv<0?`${t.d.el} resiste a ${element}`:'';
  return hurt(t,area&&t.owner?Math.max(damage,t.hp+t.shield):damage,cls,{adv,evt,impact});
}
// aplica o dano: escudo, vida, sono, contador de hits, morte. Devolve o dano que passou do escudo.
function hurt(t,d,cls,{pierce=false,adv=0,evt='',impact}={}){
  const cost=cls==='cost', sh0=t.shield, hp0=t.hp;
  let r=d; if(!pierce&&t.shield>0){const ab=Math.min(t.shield,r); t.shield-=ab; r-=ab;}
  const e={t,d:r,esc:sh0-t.shield,shHit:!pierce&&sh0>0,cls:cls||'',hp0,adv,evt,impact,woke:false,died:false,clone:false};
  if(cost) t.hp-=r;
  else{
    if(r>0&&cls!=='dot'&&t.sleep>0&&t.alive){ t.sleep=0; e.woke=true; }
    t.hp=Math.max(0,t.hp-r);
    if(cls!=='dot')hitsR[curSide]++;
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
const canChase=(u,state)=>u.alive&&!u.chaseUsed&&!u.stunned&&u.d.chase?.on===state;
// passo novo: anuncia, escolhe o primeiro apto na ordem das casas, gasta a perseguição dele e fixa o multiplicador (+10% por passo)
function chaseStart(side,t,count){
  BUS.emit('persegue',{side,t,n:count});
  const c=byFormationCell(team(side)).find(x=>canChase(x,t.state));
  if(!c)return null;
  c.chaseUsed=true;
  const CH=c.d.chase, n=count+1;
  return BUS.emit('perseguidor',{side,c,t,n,cause:CH.cause,mult:CH.mult*(1+.1*(n-1)),hits:CH.hits||[0]});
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

function rollInitiative(){ return prova?.chance?.initiative||1+Math.floor(battleRandom()*6); }   // Campo de Provas pode fixar a face
const initiativeSide=face=>face%2===0?'p':'e';
function* turnOrder(face){
  const eligible=side=>byFormationCell(team(side).filter(u=>u.alive&&(!u.owner||u.summonedRound<round)));
  const queues={p:eligible('p'),e:eligible('e')};
  let side=initiativeSide(face);
  while(queues.p.length||queues.e.length){
    const queue=queues[side];
    while(queue.length&&!queue[0].alive)queue.shift();
    if(queue.length)yield queue.shift();
    side=side==='p'?'e':'p';
  }
}
// Resolve o início da rodada sem esperar a apresentação. Cada marca preserva a ordem visual dos eventos.
function resolveInicioRodada(){
  round++; hitsR={p:0,e:0}; recolheClones(); BUS.emit('rodada');
  for(const side of ['p','e']){
    const bonus=fieldA?.side===side?fieldA.fx.chakra||0:0;
    chakra[side]=Math.min(CHAKRA_MAX,chakra[side]+chakraGain(round)+bonus);
  }
  mostraChakra();
  const roteiro={round, inicio:marca(), passos:[]};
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
      if(u.dot){
        const el=u.dot.el; curSide=u.side==='p'?'e':'p'; hurt(u,u.dot.dmg,'dot');
        if(u.alive&&--u.dot.rounds<=0)u.dot=null; mostra(u);
        roteiro.passos.push({tipo:'dot',u,el,n:marca()});
      }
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
function resolveAcaoDaVez(u,sk,isJ){
  BUS.emit('acao',{u,sk,isJ});
  curSide=u.side;
  return resolveAcao(u,sk,isJ);
}
// O mesmo gerador pode avançar sem relógio nem apresentação, até o resultado.
function simulaLuta(){
  const simulacao=resolveBatalha();
  let passo=simulaAte(simulacao);
  while(!passo.done){
    const {tipo,u,sk,isJ}=passo.value;
    if(tipo==='acao')resolveAcaoDaVez(u,sk,isJ);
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
      if(!j?.instant||!u.alive||u.cd>0||u.seal>0)continue;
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
  const wasStun=u.stunned;
  if(wasStun)yield {tipo:'aviso',u,texto:'sem perseguir',log:'está paralisado: age, mas não persegue'};
  let sk=u.d.normal, isJ=false;
  const j=selectedJutsu(u);
  if(u.seal>0){
    if(u.armedSkill&&!j.instant){ refundJutsu(u); mostra(u); }
    yield {tipo:'aviso',u,texto:'Selado'};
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
  if(!isJ&&u.d.strong&&battleRandom()<strongChance())sk=u.d.strong;
  if(u.blind>0&&!isJ)yield {tipo:'aviso',u,texto:'Cego: sem básico',log:'está cego e não ataca'};
  else yield {tipo:'acao',u,sk,isJ,vez:true};
  if(u.alive){
    if(u.seal>0)u.seal--;
    if(u.blind>0)u.blind--;
    mostra(u);
    if(wasStun){ u.stunned=false; mostra(u); }
  }
  yield {tipo:'barra'};
}
function* resolveBatalha(){
  let res=null, byTime=false, firstInitiative=1;
  batalha: while(true){
    yield {tipo:'rodada',roteiro:adianta(resolveInicioRodada)};
    if((res=result()))break;
    if(round===1)firstInitiative=rollInitiative();
    const iniciativa=round%2===1?firstInitiative:(firstInitiative%2===0?1:2);
    if(round===1)yield {tipo:'abertura',iniciativa};
    yield {tipo:'ordem',unidades:[...U.p,...U.e].filter(u=>u.alive)};
    yield* resolveInstantaneos(true);
    if((res=result()))break;
    for(const u of turnOrder(iniciativa)){
      if(!u.alive)continue;
      yield {tipo:'pausa'};
      yield* resolveInstantaneos(false);
      if((res=result()))break batalha;
      if(!u.alive)continue;
      if(!u.owner){
        const j=availableJutsu(u);
        if(!u.sleep&&!u.seal&&!j.instant&&u.side==='p'&&!autoP&&canPrepareJutsu(u,j)){
          yield {tipo:'janela',u};
          // A tela mantém a janela de 1,1 s, em até 19 intervalos de 60 ms.
          for(let passo=0;passo<19&&!u.armedSkill&&u.alive&&!u.seal&&!u.sleep;passo++){
            yield {tipo:'esperaJanela'};
            yield* resolveInstantaneos(false);
          }
          yield {tipo:'fimJanela',u};
        }
      }
      if((res=result()))break batalha;
      if(!u.alive)continue;
      yield* resolveVez(u);
      if((res=result()))break batalha;
    }
    yield* resolveInstantaneos(false);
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
