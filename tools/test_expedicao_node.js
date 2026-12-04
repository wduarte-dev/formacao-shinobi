#!/usr/bin/env node
// Testes unitários e de integração das Expedições (js/expedicao.js + hooks em state.js/regra.js) em Node, sem navegador.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const ROOT=path.resolve(__dirname,'..');
const store=new Map();
const ctx=vm.createContext({
  localStorage:{
    getItem:k=>store.has(k)?store.get(k):null,
    setItem:(k,v)=>store.set(k,String(v)),
    removeItem:k=>store.delete(k)
  }
});
for(const name of ['data','state','expedicao','regra','ia','tocador','kaen-golpes','prova']){
  const filename=path.join(ROOT,'js',name+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),ctx,{filename});
}

const run=code=>vm.runInContext(code,ctx);

// 1. Catálogo: 20 pergaminhos únicos, 4 malditos, 3 lendários (incluindo quinto_shinobi)
run(`(()=>{
  if(EXP_RELICS.length!==20)throw Error('esperado 20 pergaminhos, veio '+EXP_RELICS.length);
  const ids=new Set(EXP_RELICS.map(r=>r.id));
  if(ids.size!==20)throw Error('id duplicado em EXP_RELICS');
  const byR={comum:0,raro:0,lendario:0,maldito:0};
  for(const r of EXP_RELICS)byR[r.rarity]++;
  if(byR.maldito!==4||byR.lendario!==3)throw Error('distribuição inesperada: '+JSON.stringify(byR));
  if(!EXP_RELIC_BY_ID.quinto_shinobi)throw Error('faltou quinto_shinobi');
})()`);

// 2. Mapa ramificado (60 sementes): 6 andares, 1 chefe, conexões válidas, alcançabilidade total, determinismo
run(`(()=>{
  const mA=expGenMap(12345), mB=expGenMap(12345);
  if(JSON.stringify(mA)!==JSON.stringify(mB))throw Error('mapa não determinístico');
  for(let seed=1;seed<=60;seed++){
    const map=expGenMap(seed);
    if(map.length!==6)throw Error('andares != 6');
    if(map[5].length!==1||map[5][0].type!=='chefe')throw Error('andar 6 precisa ser 1 chefe');
    if(!map[0].every(n=>n.type==='combate'))throw Error('andar 1 deve ser só combate');
    if(!map[1].some(n=>n.type==='recruta'))throw Error('andar 2 deve ter recruta');
    if(!map[4].some(n=>n.type==='acampamento'))throw Error('andar 5 deve ter acampamento');
    const seen=new Set(map[0].map(n=>n.id));
    for(let f=0;f<5;f++){
      for(const n of map[f]){
        if(!n.next.length)throw Error('nó sem saída na seed '+seed);
        for(const nx of n.next)seen.add(nx);
      }
      for(const b of map[f+1])if(!seen.has(b.id))throw Error('nó inalcançável na seed '+seed);
    }
  }
})()`);

// 3. Pool de draft só usa desbloqueados; draft de 2 rodadas; travamento de grade fora do setup/camp
run(`(()=>{
  dev=false; own=[];
  const pool=expPool();
  for(const id of pool)if(LOCK[id])throw Error('ninja bloqueado entrou no pool: '+id);
  const r=expNewRun({seed:77,asc:1});
  if(r.phase!=='draft'||r.draftOffers.length!==3)throw Error('draft inicial inválido');
  const first=r.draftOffers[0];
  if(!expPickDraft(r,first))throw Error('falhou pick 1');
  if(r.phase!=='draft'||r.draftOffers.includes(first))throw Error('draft 2 repetiu ninja');
  if(!expPickDraft(r,r.draftOffers[0]))throw Error('falhou pick 2');
  if(r.phase!=='setup'||r.team.length!==2)throw Error('deveria entrar em setup com 2 ninjas');
  if(!expMoveUnit(r,r.team[0].id,2,2))throw Error('deveria mover no setup');
  expFinishSetup(r);
  if(r.phase!=='map')throw Error('deveria estar no mapa');
  if(expMoveUnit(r,r.team[0].id,0,0))throw Error('não deveria mover no mapa (grade travada)');
})()`);

// 4. Limite de 4 ninjas -> 5 com quinto_shinobi; substituição quando cheio
run(`(()=>{
  dev=true;
  const r=expNewRun({seed:99,asc:1});
  expPickDraft(r,r.draftOffers[0]); expPickDraft(r,r.draftOffers[0]); expFinishSetup(r);
  const extras=expPool().filter(id=>!r.team.some(m=>m.id===id));
  if(!expApplyRecruit(r,extras[0],2,0))throw Error('3º deveria entrar');
  if(!expApplyRecruit(r,extras[1],2,1))throw Error('4º deveria entrar');
  if(expMaxTeam(r)!==4)throw Error('limite padrão != 4');
  // 5º sem replaceId precisa falhar
  if(expApplyRecruit(r,extras[2],2,2))throw Error('5º sem quinto_shinobi não pode entrar em casa livre');
  // Substituição funciona
  const vitima=r.team[3].id;
  if(!expApplyRecruit(r,extras[2],0,0,vitima))throw Error('substituição falhou');
  if(r.team.length!==4||!r.team.some(m=>m.id===extras[2])||r.team.some(m=>m.id===vitima))throw Error('substituição inconsistente');
  // Com quinto_shinobi, limite sobe pra 5 e 5º entra em casa livre!
  expAddRelic(r,'quinto_shinobi');
  if(expMaxTeam(r)!==5)throw Error('limite com quinto_shinobi != 5');
  if(!expApplyRecruit(r,extras[3],2,2))throw Error('5º com quinto_shinobi falhou');
  if(r.team.length!==5)throw Error('deveria ter 5 ninjas');
  dev=false;
})()`);

// 5. Hooks dos pergaminhos + Ascensão no motor real (regra.js / state.js)
run(`(()=>{
  dev=true;
  const baseRun=expNewRun({seed:500,asc:1});
  baseRun.team=[
    {id:'kaen',row:1,depth:0,hp:500,max:N.kaen.hp},
    {id:'mizuha',row:0,depth:1,hp:N.mizuha.hp,max:N.mizuha.hp}
  ];
  const foeCfg={name:'Teste',lvl:'Andar 1',bg:'sakura',mult:1,ai:0,team:[['fuuka',1,0],['iwao',0,1]],isBoss:false,isElite:true};

  // Sem pergaminho: HP persistido entra em 500
  expB=expBuildCombatContext(baseRun,foeCfg);
  iniciaCombate(expB.foe,expB.team);
  if(U.p[0].hp!==500)throw Error('HP persistido não aplicado: '+U.p[0].hp);
  if(elemMul(U.p[0],U.e[0])!==ELADV)throw Error('elemMul base alterado');
  const atkBase=atkOf(U.p[0]), defBase=defOf(U.p[0]), dodgeBase=dodgeOf(U.p[0]), iniBase=iniciativaDe(U.p[0]);

  // Com vários pergaminhos ativos
  baseRun.relics=['lamina_afiada','manto_pedra','fluxo_chakra','passo_vento','foco_elemental','veneno_duradouro',
    'eco_perseguicao','ritmo_combo','sangue_fervente','escudo_espinhos','chakra_infinito','instinto_mestre',
    'pacto_sangue','olho_cristal','corrente_furia','selo_ganancia'];
  expB=expBuildCombatContext(baseRun,foeCfg);
  iniciaCombate(expB.foe,expB.team);

  // pacto_sangue drenou 8% de max de 500
  const expectedHp=Math.max(1,500-Math.round(N.kaen.hp*.08));
  if(U.p[0].hp!==expectedHp)throw Error('pacto_sangue esperado '+expectedHp+', veio '+U.p[0].hp);
  // manto_pedra deu escudo inicial de 15%
  if(U.p[0].shield!==Math.round(N.kaen.hp*.15))throw Error('manto_pedra escudo errado: '+U.p[0].shield);
  // fluxo_chakra + olho_cristal = +35 chakra jogador; selo_ganancia = +20 chakra inimigo
  if(chakra.p!==35)throw Error('chakra.p inicial errado: '+chakra.p);
  if(chakra.e!==20)throw Error('chakra.e inicial errado: '+chakra.e);
  // lamina_afiada (+15%) + pacto_sangue (+45%) = +60% ATK
  if(Math.abs(atkOf(U.p[0])-atkBase*1.6)>1e-6)throw Error('atkMul errado');
  // olho_cristal (-35% DEF)
  if(Math.abs(defOf(U.p[0])-defBase*.65)>1e-6)throw Error('defMul errado');
  // passo_vento (+12% esquiva)
  if(dodgeOf(U.p[0])!==dodgeBase+12)throw Error('dodge errado');
  // instinto_mestre (+20 iniciativa)
  if(iniciativaDe(U.p[0])!==iniBase+20)throw Error('iniciativa errada');
  // foco_elemental (1.25 + 0.15 = 1.40)
  if(Math.abs(elemMul(U.p[0],U.e[0])-1.40)>1e-9)throw Error('elemBonus errado');

  // resolveInicioRodada: chakra_infinito dá +20 extra na rodada 1 (35 + 20 padrão + 20 relic = 75)
  resolveInicioRodada();
  if(chakra.p!==75)throw Error('roundChakra errado: '+chakra.p);
  const comEscudo=capturaCombate();
  const saldoManto=U.p[0].shield;
  for(let i=0;i<3;i++)resolveInicioRodada();
  if(U.p[0].shield!==saldoManto)throw Error('Manto de Pedra perdeu escudo sem receber dano');
  restauraCombate(comEscudo);


  // commitJutsu: cdReduce reduz recarga em 1 (mín. 1)
  U.p[0].armedSkill=U.p[0].d.jutsu;
  commitJutsu(U.p[0]);
  if(U.p[0].cd!==Math.max(1,U.p[0].d.jutsu.cd-1))throw Error('cdReduce errado: '+U.p[0].cd);

  // eco_perseguicao (+20 chakra na 1ª perseguição da rodada) + ritmo_combo (step 0.25) + corrente_furia (+1 hit)
  U.e[0].state='V';
  const ch1=chaseStart('p',U.e[0],1);
  if(!ch1||ch1.c.id!=='kaen')throw Error('chaseStart não pegou Kaen');
  if(chakra.p!==95)throw Error('eco_perseguicao não devolveu +20 chakra: '+chakra.p);
  if(Math.abs(ch1.mult-N.kaen.chase.mult*1.25)>1e-6)throw Error('ritmo_combo step errado: '+ch1.mult);
  if(ch1.hits.length!==(N.kaen.chase.hits||[0]).length+1)throw Error('corrente_furia não somou +1 hit');
  // 2ª perseguição na mesma rodada não devolve chakra de novo
  U.e[0].state='D';
  chaseStart('p',U.e[0],2);
  if(chakra.p!==95)throw Error('eco_perseguicao devolveu 2x na mesma rodada');

  // corrente_furia noHeal bloqueia Chuva Serena da Mizuha
  const hpBeforeHeal=U.p[0].hp;
  resolveAcao(U.p[1],U.p[1].d.jutsu,true);
  if(U.p[0].hp!==hpBeforeHeal)throw Error('corrente_furia deveria bloquear cura em combate');

  // escudo_espinhos devolve 25% do dano absorvido pelo escudo no atacante
  const foeHp0=U.e[0].hp;
  battleRandom=()=>.5;
  landHit(U.e[0],U.p[0],1,true,'');
  if(U.e[0].hp>=foeHp0)throw Error('escudo_espinhos não devolveu dano no atacante');

  // brasa_eterna + veneno_duradouro
  baseRun.relics=['brasa_eterna','veneno_duradouro'];
  expB=expBuildCombatContext(baseRun,foeCfg);
  iniciaCombate(expB.foe,expB.team);
  let rollSeq=[.5,.5,.10,.99]; // 1: dodge, 2: damageRoll, 3: jutsuBurn (<0.40), 4: tryStatus
  battleRandom=()=>rollSeq.length?rollSeq.shift():.5;
  U.e[0].res=0;
  resolveGolpe(U.p[0],{name:'TesteJ',target:'front',mult:1,hits:[0]},true);
  if(U.e[0].burn!==3)throw Error('brasa_eterna + veneno_duradouro deveria aplicar 3 rodadas de Chamas, veio '+U.e[0].burn);

  expB=null; dev=false;
})()`);

// 6. Vida no osso pós-luta (sem cura padrão vs sede_batalha), Loja, Acampamento, Ascensão 4 e 5, Vitória libera próxima Ascensão
store.clear();
run(`(()=>{
  expMeta=expDefaultMeta();
  const r=expNewRun({seed:42,asc:1});
  expPickDraft(r,r.draftOffers[0]); expPickDraft(r,r.draftOffers[0]); expFinishSetup(r);
  const firstNode=expAvailableNodes(r)[0];
  const enter=expEnterNode(r,firstNode);
  if(enter.action!=='battle')throw Error('andar 1 deveria ser batalha');
  expB=expBuildCombatContext(r,enter.foe);
  iniciaCombate(expB.foe,expB.team);
  U.p[0].hp=200; U.p[1].hp=0; U.p[1].alive=false;
  const out=expFinishBattle('win',U.p);
  if(out.outcome!=='reward'||r.phase!=='reward')throw Error('deveria ir pra reward');
  if(r.team[0].hp!==200||r.team[1].hp!==0)throw Error('vida no osso não preservada');
  expB=null;

  // Acampamento: cura 50% na Asc 1, revive caído com 50%
  r.phase='camp'; r.pending={kind:'camp',done:false,meditateOffers:null};
  if(!expCampAction(r,'revive',r.team[1].id))throw Error('revive no acampamento falhou');
  if(r.team[1].hp!==Math.round(r.team[1].max*.5))throw Error('HP do revivido errado');
  expLeaveCamp(r);

  // Ascensão 5 no Chefe: escudo inicial 25% e +20 resistência; vencer desbloqueia Asc 2 na Asc 1
  const r5=expNewRun({seed:88,asc:5,ignoreMeta:true});
  expPickDraft(r5,r5.draftOffers[0]); expPickDraft(r5,r5.draftOffers[0]); expFinishSetup(r5);
  const bossNode=r5.map[5][0];
  const bossFoe=expGenFoe(r5,bossNode);
  expB=expBuildCombatContext(r5,bossFoe);
  iniciaCombate(expB.foe,expB.team);
  if(U.e[0].shield!==Math.round(U.e[0].max*.25))throw Error('Chefe Asc 5 sem escudo 25%');
  if(U.e[0].res<=RES[U.e[0].id])throw Error('Chefe Asc 5 sem bônus de resistência');
  if(chakra.e!==20)throw Error('Asc 5 sem +20 chakra inimigo');
  expB=null;

  // Vencer Chefe na Asc 1 desbloqueia Asc 2
  const rWin=expNewRun({seed:101,asc:1});
  expPickDraft(rWin,rWin.draftOffers[0]); expPickDraft(rWin,rWin.draftOffers[0]); expFinishSetup(rWin);
  const bn=rWin.map[5][0];
  rWin.floor=6; rWin.curNodeId=bn.id;
  rWin.pending={kind:'battle',nodeId:bn.id,type:'chefe',foe:expGenFoe(rWin,bn),bonusEvent:false};
  expB=expBuildCombatContext(rWin,rWin.pending.foe);
  iniciaCombate(expB.foe,expB.team);
  const wout=expFinishBattle('win',U.p);
  if(wout.outcome!=='victory'||wout.unlockedAsc!==2||expMeta.maxAsc!==2)throw Error('vitória no chefe não liberou Asc 2');
  expB=null;

  // Ascensão 4: cura do acampamento cai pra 35% e preço da loja sobe 25%
  const r4=expNewRun({seed:202,asc:4,ignoreMeta:true});
  expPickDraft(r4,r4.draftOffers[0]); expPickDraft(r4,r4.draftOffers[0]); expFinishSetup(r4);
  r4.team[0].hp=100;
  r4.phase='camp'; r4.pending={kind:'camp',done:false,meditateOffers:null};
  expCampAction(r4,'heal');
  if(r4.team[0].hp!==100+Math.round(r4.team[0].max*.35))throw Error('cura Asc 4 != 35%');
  const shop4=expGenShop(r4);
  if(shop4.heal.price!==Math.round(40*1.25))throw Error('preço da loja Asc 4 != +25%');

  // Sede de Batalha cura vivos após vencer mas mantém caídos em 0
  expAddRelic(r4,'sede_batalha');
  r4.team[0].hp=300; r4.team[1].hp=0;
  r4.phase='map'; r4.curNodeId=null;
  const n0=expAvailableNodes(r4)[0];
  const e0=expEnterNode(r4,n0);
  expB=expBuildCombatContext(r4,e0.foe);
  iniciaCombate(expB.foe,expB.team);
  if(U.p.length!==1)throw Error('caído não deveria entrar em batalha');
  expFinishBattle('win',U.p);
  if(r4.team[0].hp!==300+Math.round(r4.team[0].max*.12))throw Error('sede_batalha não curou vivo +12%');
  if(r4.team[1].hp!==0)throw Error('sede_batalha não deveria reviver caído');
  expB=null;
})()`);

// 7. Campo de Provas segue com hash idêntico após carregar expedicao.js
const {copia,...expected}=require('./prova/digital.json').padrao;
const got=JSON.parse(run(`(()=>{
  expB=null; acad=null;
  provaConfig({});
  iniciaCombate(provaFoe(),prova.p);
  const {res}=simulaLuta();
  const {copia,...digital}=provaDigital(res);
  return JSON.stringify(digital);
})()`));
assert.deepEqual(got,expected,'hash do Campo de Provas mudou com expedicao.js');

console.log('Expedição (Node): ok (20 pergaminhos, 60 mapas, draft/5ª vaga, vida no osso, Asc 1-5, Prova intacta)');
