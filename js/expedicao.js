// expedicao.js — motor puro das Expedições (roguelite): mapa ramificado de 6 andares,
// draft de ninjas, 20 pergaminhos (comuns/raros/lendários/malditos), loja/Ryo, acampamento,
// eventos, Ascensão 1–5 e persistência. Sem DOM: roda igual no navegador e em Node.
"use strict";

/* ================= CONSTANTES & CATÁLOGOS ================= */
const EXP_FLOORS=6;
const EXP_STORAGE_RUN='shinobi-exp-run';
const EXP_STORAGE_META='shinobi-exp-meta';
// Gancho pra futuros ninjas exclusivos desbloqueáveis na loja da Expedição (vazio por ora).
const EXP_EXCLUSIVE_POOL=[];

const EXP_RARITY={
  comum:{name:'Comum',color:'#b8c4d0',price:45,weight:55},
  raro:{name:'Raro',color:'#58a6ff',price:80,weight:30},
  lendario:{name:'Lendário',color:'#f5b942',price:130,weight:9},
  maldito:{name:'Maldito',color:'#e05263',price:60,weight:14}
};

// 20 pergaminhos únicos por run (7 comuns, 6 raros, 3 lendários, 4 malditos).
// Cada `fx` é somado em `expMods(relics)` e lido diretamente por regra.js / state.js / expedicao.js.
const EXP_RELICS=[
  // --- Comuns (7) ---
  {id:'lamina_afiada',name:'Lâmina Afiada',rarity:'comum',
   desc:'+15% ATK para todo o time.',fx:{atkMul:.15}},
  {id:'manto_pedra',name:'Manto de Pedra',rarity:'comum',
   desc:'Todos começam a luta com escudo de 15% da vida máx. (2 rodadas).',fx:{startShield:.15}},
  {id:'fluxo_chakra',name:'Fluxo de Chakra',rarity:'comum',
   desc:'+15 chakra no início de cada luta.',fx:{startChakra:15}},
  {id:'passo_vento',name:'Passo do Vento',rarity:'comum',
   desc:'+12% esquiva para todo o time.',fx:{dodge:12}},
  {id:'foco_elemental',name:'Foco Elemental',rarity:'comum',
   desc:'Vantagem elemental causa +15% a mais de dano.',fx:{elemBonus:.15}},
  {id:'veneno_duradouro',name:'Veneno Persistente',rarity:'comum',
   desc:'DoTs e Chamas aplicados pelo time duram +1 rodada.',fx:{dotRounds:1}},
  {id:'bolsa_ryo',name:'Bolsa do Mercador',rarity:'comum',
   desc:'+30% Ryo ganho em combates e elites.',fx:{ryoMul:.30}},

  // --- Raros (6) ---
  {id:'eco_perseguicao',name:'Eco da Perseguição',rarity:'raro',
   desc:'A 1ª perseguição do seu time em cada rodada devolve +20 chakra.',fx:{chaseChakra:20}},
  {id:'ritmo_combo',name:'Ritmo Implacável',rarity:'raro',
   desc:'Bônus por passo da perseguição sobe de +10% para +25%.',fx:{chaseStep:.15}},
  {id:'sangue_fervente',name:'Sangue Fervente',rarity:'raro',
   desc:'+25% dano em perseguições e perseguições por combo.',fx:{chaseDmg:.25}},
  {id:'brasa_eterna',name:'Brasa Eterna',rarity:'raro',
   desc:'Jutsus ofensivos têm 40% de chance de aplicar Chamas (2 rodadas).',fx:{jutsuBurn:.40}},
  {id:'escudo_espinhos',name:'Armadura de Espinhos',rarity:'raro',
   desc:'Dano absorvido pelo escudo devolve 25% no atacante.',fx:{thorns:.25}},
  {id:'sede_batalha',name:'Sede de Batalha',rarity:'raro',
   desc:'Ao vencer uma luta, aliados vivos recuperam 12% da vida máx.',fx:{postWinHeal:.12}},

  // --- Lendários (3) ---
  {id:'quinto_shinobi',name:'Formação Expandida',rarity:'lendario',weight:.35,
   desc:'Raríssimo: aumenta o limite do time de 4 para 5 ninjas em campo!',fx:{extraSlot:1}},
  {id:'chakra_infinito',name:'Fonte de Chakra',rarity:'lendario',
   desc:'+20 chakra extra toda rodada e recarga dos jutsus −1 (mín. 1).',fx:{roundChakra:20,cdReduce:1}},
  {id:'instinto_mestre',name:'Instinto de Mestre',rarity:'lendario',
   desc:'+20 iniciativa pro time inteiro e +20% chance de golpe Forte.',fx:{init:20,strongBonus:.20}},

  // --- Malditos (4 — bônus gigante + desvantagem real) ---
  {id:'pacto_sangue',name:'Pacto de Sangue',rarity:'maldito',
   desc:'+45% ATK pro time, mas todos perdem 8% da vida máx. ao entrar na luta (mín. 1 PV).',fx:{atkMul:.45,startHpDrain:.08}},
  {id:'olho_cristal',name:'Olho de Cristal',rarity:'maldito',
   desc:'+50% dano em jutsus e +20 chakra inicial, mas defesa do time cai 35%.',fx:{jutsuDmg:.50,startChakra:20,defMul:-.35}},
  {id:'corrente_furia',name:'Corrente da Fúria',rarity:'maldito',
   desc:'+45% dano em perseguições e +1 hit por perseguição, mas seu time não se cura em combate.',fx:{chaseDmg:.45,chaseExtraHit:1,noHeal:true}},
  {id:'selo_ganancia',name:'Selo da Ganância',rarity:'maldito',
   desc:'+60% Ryo e +25% dano contra Elites/Chefe, mas inimigos começam com +20 chakra.',fx:{ryoMul:.60,eliteDmg:.25,foeChakra:20}}
];
const EXP_RELIC_BY_ID=Object.fromEntries(EXP_RELICS.map(r=>[r.id,r]));

// Ascensão 1 a 5 (cumulativa em regras distintas).
const EXP_ASC=[
  {lvl:1,name:'Ascensão 1',desc:'Expedição padrão: começa com 2 ninjas, vida carrega no osso.',foeMul:1,foeChakra:0,campHeal:.50,shopMul:1,bossShield:0,bossRes:0},
  {lvl:2,name:'Ascensão 2',desc:'Inimigos +15% PV e ATK.',foeMul:1.15,foeChakra:0,campHeal:.50,shopMul:1,bossShield:0,bossRes:0},
  {lvl:3,name:'Ascensão 3',desc:'Inimigos +15% PV/ATK e começam com +20 chakra.',foeMul:1.15,foeChakra:20,campHeal:.50,shopMul:1,bossShield:0,bossRes:0},
  {lvl:4,name:'Ascensão 4',desc:'Cura do Acampamento cai para 35% e Loja fica 25% mais cara.',foeMul:1.15,foeChakra:20,campHeal:.35,shopMul:1.25,bossShield:0,bossRes:0},
  {lvl:5,name:'Ascensão 5',desc:'Inimigos +25% PV/ATK; Chefe inicia com escudo de 25% e +20 resistência.',foeMul:1.25,foeChakra:20,campHeal:.35,shopMul:1.25,bossShield:.25,bossRes:20}
];
const expAscCfg=lvl=>EXP_ASC[Math.max(0,Math.min(EXP_ASC.length-1,(lvl|0)-1))];

const EXP_NODE_META={
  combate:{label:'Combate',short:'C',desc:'Luta normal. Rende Ryo e 1 Pergaminho à escolha.'},
  elite:{label:'Elite',short:'E',desc:'Esquadrão perigoso. Rende muito Ryo e Pergaminho Raro, Lendário ou Maldito.'},
  recruta:{label:'Recruta',short:'R',desc:'Escolha 1 ninja desbloqueado para entrar no time (ou substituir).'},
  loja:{label:'Loja',short:'L',desc:'Gaste Ryo em pergaminhos, recruta, cura ou reviver.'},
  acampamento:{label:'Acampamento',chip:'Acamp.',short:'A',desc:'Reorganize a grade 3×3 grátis e escolha Descansar, Reviver ou Meditar.'},
  evento:{label:'Evento',short:'?',desc:'Encontro imprevisível com escolhas de risco e recompensa.'},
  chefe:{label:'Chefe',short:'★',desc:'Batalha final da Expedição. Vença para concluir e liberar a próxima Ascensão.'}
};

const EXP_BGS=['sakura','santuario','noite','floresta','cinzas'];
const EXP_BOSSES=[
  {name:'Conselho das Cinzas',bg:'cinzas',team:[['iwao',1,0],['kaen',0,1],['mayoi',2,1],['hiyori',1,2]]},
  {name:'Legião da Tempestade',bg:'noite',team:[['utsushi',1,0],['raiden',0,1],['fuuka',2,1],['mizuha',1,2]]},
  {name:'Forja do Abismo',bg:'floresta',team:[['kazan',1,0],['yugami',0,1],['keshin',2,0],['doku',1,2]]}
];

/* ================= RNG & HELPERS ================= */
function expRng(seed){
  let s=(seed>>>0)||1;
  return ()=>{
    s=(s+0x6D2B79F5)>>>0;
    let v=Math.imul(s^(s>>>15),s|1);
    v^=v+Math.imul(v^(v>>>7),v|61);
    return ((v^(v>>>14))>>>0)/4294967296;
  };
}
function expPick(rng,arr){ return arr[Math.floor(rng()*arr.length)]; }
function expShuffle(rng,arr){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
function expNextStepSeed(run){
  run.step=(run.step|0)+1;
  return ((run.seed>>>0)^Math.imul(run.step,2654435761))>>>0;
}

/* ================= MODIFICADORES DOS PERGAMINHOS ================= */
function expMods(relicIds){
  const fx={
    atkMul:0, defMul:0, startShield:0, startChakra:0, roundChakra:0,
    dodge:0, elemBonus:0, dotRounds:0, ryoMul:0,
    chaseChakra:0, chaseStep:0, chaseDmg:0, chaseExtraHit:0,
    jutsuBurn:0, jutsuDmg:0, thorns:0, postWinHeal:0,
    extraSlot:0, cdReduce:0, init:0, strongBonus:0,
    startHpDrain:0, noHeal:false, eliteDmg:0, foeChakra:0
  };
  for(const id of relicIds||[]){
    const r=EXP_RELIC_BY_ID[id]; if(!r)continue;
    for(const [k,v] of Object.entries(r.fx)){
      if(typeof v==='boolean')fx[k]=fx[k]||v;
      else fx[k]=(fx[k]||0)+v;
    }
  }
  return fx;
}
const expMaxTeam=run=>4+(expMods(run?.relics).extraSlot||0);

// Pool de ninjas elegíveis no Draft / Recruta: apenas os desbloqueados (+ futuro pool exclusivo).
function expPool(){
  const base=IDS.filter(have);
  for(const id of EXP_EXCLUSIVE_POOL)if(N[id]&&!base.includes(id))base.push(id);
  return base;
}

/* ================= GERADOR DE MAPA RAMIFICADO (6 ANDARES) ================= */
function expGenMap(seed){
  const rng=expRng((seed^0x51A7B3)>>>0);
  // Quantidade de nós por andar: andar 0 (2-3), andares 1..4 (2-3), andar 5 (1 Chefe)
  const counts=[2+(rng()<.45?1:0), 3, 3, 3, 2+(rng()<.65?1:0), 1];
  const floors=[];
  let nid=0;

  for(let f=0;f<EXP_FLOORS;f++){
    const n=counts[f], types=[];
    if(f===0){
      for(let i=0;i<n;i++)types.push('combate');
    }else if(f===1){
      // Garante pelo menos 1 Recruta cedo pra montar time e 1 Combate
      const pool=['recruta','combate',rng()<.55?'evento':'combate'];
      types.push(...expShuffle(rng,pool).slice(0,n));
    }else if(f===2){
      const pool=['combate','loja',rng()<.55?'elite':'evento'];
      types.push(...expShuffle(rng,pool).slice(0,n));
    }else if(f===3){
      const pool=['elite','recruta',rng()<.5?'acampamento':'evento'];
      types.push(...expShuffle(rng,pool).slice(0,n));
    }else if(f===4){
      // Pré-chefe: sempre oferece Acampamento (reorganizar/curar/reviver) + opção de risco (Elite/Loja)
      const pool=n===2?['acampamento',rng()<.55?'elite':'loja']:['acampamento','elite','loja'];
      types.push(...expShuffle(rng,pool).slice(0,n));
    }else{
      types.push('chefe');
    }

    const row=[];
    for(let c=0;c<n;c++){
      row.push({id:nid++,floor:f,col:c,type:types[c],next:[],visited:false});
    }
    floors.push(row);
  }

  // Liga andares adjacentes sem cruzar arestas (monotônico na coluna) garantindo entrada>=1 e saída>=1
  for(let f=0;f<EXP_FLOORS-1;f++){
    const A=floors[f], B=floors[f+1];
    if(B.length===1){
      for(const a of A)a.next.push(B[0].id);
      continue;
    }
    const inDeg=new Array(B.length).fill(0);
    // 1) Cada nó de A conecta ao correspondente proporcional em B
    for(let i=0;i<A.length;i++){
      const target=Math.min(B.length-1,Math.round(i*(B.length-1)/Math.max(1,A.length-1)));
      A[i].next.push(B[target].id);
      inDeg[target]++;
    }
    // 2) Garante que todo nó de B tem pelo menos 1 entrada (pelo nó mais próximo em A)
    for(let j=0;j<B.length;j++){
      if(inDeg[j]>0)continue;
      const src=Math.min(A.length-1,Math.round(j*(A.length-1)/Math.max(1,B.length-1)));
      if(!A[src].next.includes(B[j].id)){ A[src].next.push(B[j].id); inDeg[j]++; }
    }
    // 3) Ramificação extra sem cruzamento (evita cruzar arestas checando maior destino de A[i-1] e menor de A[i+1])
    for(let i=0;i<A.length;i++){
      if(A[i].next.length>=2||rng()>.55)continue;
      const curCols=A[i].next.map(id=>B.findIndex(b=>b.id===id));
      const minCol=i>0?Math.max(...A[i-1].next.map(id=>B.findIndex(b=>b.id===id))):0;
      const maxCol=i<A.length-1?Math.min(...A[i+1].next.map(id=>B.findIndex(b=>b.id===id))):B.length-1;
      const cands=[];
      for(const d of [-1,1]){
        const nc=curCols[0]+d;
        if(nc>=minCol&&nc<=maxCol&&!curCols.includes(nc))cands.push(nc);
      }
      if(cands.length){
        const pickCol=expPick(rng,cands);
        A[i].next.push(B[pickCol].id);
        A[i].next.sort((x,y)=>x-y);
      }
    }
  }

  return floors;
}
function expFindNode(run,nodeId){
  for(const row of run.map)for(const n of row)if(n.id===nodeId)return n;
  return null;
}
function expAvailableNodes(run){
  if(!run||run.phase!=='map')return [];
  if(run.curNodeId===null)return run.map[0].map(n=>n.id);
  const cur=expFindNode(run,run.curNodeId);
  return cur?cur.next.slice():[];
}

/* ================= SORTEIO DE PERGAMINHOS & ENCONTROS ================= */
function expRollRelics(run,count,opts={}){
  const rng=expRng(expNextStepSeed(run));
  const owned=new Set(run.relics);
  const allow=opts.rarities?new Set(opts.rarities):null;
  const exclude=new Set(opts.exclude||[]);
  const pool=EXP_RELICS.filter(r=>!owned.has(r.id)&&!exclude.has(r.id)&&(!allow||allow.has(r.rarity)));
  const out=[];
  const avail=pool.slice();
  while(out.length<count&&avail.length){
    const total=avail.reduce((s,r)=>s+(EXP_RARITY[r.rarity].weight*(r.weight??1)),0);
    let roll=rng()*total, idx=0;
    for(let i=0;i<avail.length;i++){
      roll-=EXP_RARITY[avail[i].rarity].weight*(avail[i].weight??1);
      if(roll<=0){ idx=i; break; }
    }
    out.push(avail.splice(idx,1)[0].id);
  }
  return out;
}

const EXP_CELLS=[[1,0],[0,1],[2,1],[1,2],[0,0],[2,0],[1,1],[0,2],[2,2]];
function expGenFoe(run,node){
  const rng=expRng(((run.seed>>>0)^Math.imul(node.id+17,1597334677))>>>0);
  const asc=expAscCfg(run.asc);
  const f=node.floor;
  const isElite=node.type==='elite', isBoss=node.type==='chefe';

  if(isBoss){
    const b=expPick(rng,EXP_BOSSES);
    return {
      name:`Chefe · ${b.name}`,
      lvl:`Andar 6 · Asc ${run.asc}`,
      bg:b.bg,
      mult:+(1.12*asc.foeMul).toFixed(3),
      ai:Math.min(1,.9+.025*(run.asc-1)),
      team:b.team.map(t=>t.slice()),
      isBoss:true, isElite:false
    };
  }

  // Tamanho e multiplicador calibrados para começar com 2 ninjas no andar 1
  const sizeByFloor=[2,3,3,3+(rng()<.45?1:0),4][Math.min(4,f)];
  const count=isElite?Math.min(4,Math.max(3,sizeByFloor)):sizeByFloor;
  const baseMult=[.72,.82,.90,.98,1.05][Math.min(4,f)];
  const mult=+(baseMult*(isElite?1.14:1)*asc.foeMul).toFixed(3);
  const ai=Math.min(1,(.45+f*.11+(isElite?.12:0)));

  const ids=expShuffle(rng,IDS).slice(0,count);
  const cells=EXP_CELLS.slice(0,count);
  const team=ids.map((id,i)=>[id,cells[i][0],cells[i][1]]);
  const titles=isElite
    ?['Anbu Renegados','Caçadores de Elite','Vanguarda Escarlate','Lâminas da Névoa']
    :['Batedores da Estrada','Patrulha Oculta','Emboscada Shinobi','Guarda da Fronteira','Clã Errante'];
  return {
    name:(isElite?'Elite · ':'')+expPick(rng,titles),
    lvl:`Andar ${f+1} · Asc ${run.asc}`,
    bg:EXP_BGS[(f+Math.floor(rng()*EXP_BGS.length))%EXP_BGS.length],
    mult, ai, team, isBoss:false, isElite
  };
}

/* ================= EVENTOS (RISCO × RECOMPENSA) ================= */
const EXP_EVENTS=[
  {
    id:'altar_sangue',
    title:'Altar de Sangue',
    text:'Um selo antigo pulsa sobre a pedra. Ele oferece poder proibido em troca de vitalidade.',
    choices:[
      {id:'sangue',label:'Oferecer vitalidade',detail:'Todos os vivos perdem 25% da vida máx. (mín. 1 PV) → +1 Pergaminho Maldito ou Lendário.'},
      {id:'sair',label:'Recusar e seguir',detail:'Sai ileso e recolhe +20 Ryo caídos no chão.'}
    ]
  },
  {
    id:'fonte_termal',
    title:'Fonte Termal Oculta',
    text:'Vapor quente sobe entre as pedras de um vale silencioso. O time pode se recuperar.',
    choices:[
      {id:'curar',label:'Descansar nas águas',detail:'Todos os ninjas vivos recuperam 35% da vida máx.'},
      {id:'reviver',label:'Ritual de restauração',detail:'Revive 1 ninja caído com 40% da vida máx. (ou +25 Ryo se todos estiverem vivos).'},
      {id:'pergaminho',label:'Vasculhar a margem',detail:'Encontra +1 Pergaminho Comum aleatório.'}
    ]
  },
  {
    id:'mercador_mascarado',
    title:'Mercador Mascarado',
    text:'Um viajante sem rosto abre uma trouxa de pergaminhos selados.',
    choices:[
      {id:'comprar',label:'Comprar raridade (50 Ryo)',detail:'Paga 50 Ryo → ganha 1 Pergaminho Raro aleatório.'},
      {id:'trocar',label:'Troca arriscada',detail:'Entrega 1 Pergaminho aleatório seu → recebe 2 Pergaminhos novos.'},
      {id:'recusar',label:'Ir embora',detail:'Nada muda (+15 Ryo por cortesia).'}
    ]
  },
  {
    id:'dojo_abandonado',
    title:'Dojo Abandonado',
    text:'Um shinobi errante treina sozinho entre pilares quebrados e observa seu esquadrão.',
    choices:[
      {id:'recrutar',label:'Convidar para a Expedição',detail:'Abre a escolha de Recruta com 3 ninjas desbloqueados.'},
      {id:'treinar',label:'Treinar juntos',detail:'Todos os vivos curam 15% PV e você ganha +35 Ryo.'}
    ]
  },
  {
    id:'santuario_proibido',
    title:'Santuário Proibido',
    text:'Um pergaminho envolto em correntes negras vibra com chakra denso.',
    choices:[
      {id:'aceitar',label:'Romper o selo',detail:'Ganha +1 Pergaminho Maldito aleatório e +60 Ryo.'},
      {id:'rezar',label:'Fazer uma prece',detail:'Todos os vivos curam 25% da vida máx.'}
    ]
  },
  {
    id:'emboscada',
    title:'Emboscada nas Sombras',
    text:'Passos rápidos cercam a trilha! Você pode encarar a luta ou abrir caminho na corrida.',
    choices:[
      {id:'lutar',label:'Encarar a emboscada',detail:'Combate imediato! Vitória garante +70 Ryo e Pergaminho Raro/Lendário.'},
      {id:'fugir',label:'Fugir pela floresta',detail:'Perde 15 Ryo (ou 10% PV de cada vivo se não tiver Ryo) e segue adiante.'}
    ]
  }
];

/* ================= META & PERSISTÊNCIA ================= */
function expDefaultMeta(){
  return {schema:1,maxAsc:1,wins:0,runs:0,bestFloor:0,seenRelics:[],history:[]};
}
function expNormalizeMeta(m){
  const d=expDefaultMeta();
  if(!m||typeof m!=='object')return d;
  return {
    schema:1,
    maxAsc:Number.isInteger(m.maxAsc)?Math.max(1,Math.min(EXP_ASC.length,m.maxAsc)):1,
    wins:Math.max(0,m.wins|0),
    runs:Math.max(0,m.runs|0),
    bestFloor:Math.max(0,Math.min(EXP_FLOORS,m.bestFloor|0)),
    seenRelics:Array.isArray(m.seenRelics)?[...new Set(m.seenRelics.filter(id=>!!EXP_RELIC_BY_ID[id]))]:[],
    history:Array.isArray(m.history)?m.history.slice(0,12):[]
  };
}
function expLoadMeta(){
  if(typeof localStorage==='undefined')return expDefaultMeta();
  try{ return expNormalizeMeta(JSON.parse(localStorage.getItem(EXP_STORAGE_META))); }
  catch(e){ return expDefaultMeta(); }
}
function expSaveMeta(meta){
  if(typeof localStorage==='undefined')return;
  try{ localStorage.setItem(EXP_STORAGE_META,JSON.stringify(expNormalizeMeta(meta))); }
  catch(e){ console.warn('Falha ao gravar meta da Expedição.',e); }
}
function expSaveRun(run){
  if(typeof localStorage==='undefined')return;
  try{
    if(!run)localStorage.removeItem(EXP_STORAGE_RUN);
    else localStorage.setItem(EXP_STORAGE_RUN,JSON.stringify(run));
  }catch(e){ console.warn('Falha ao gravar run da Expedição.',e); }
}
function expLoadRun(){
  if(typeof localStorage==='undefined')return null;
  try{
    const r=JSON.parse(localStorage.getItem(EXP_STORAGE_RUN));
    if(!r||typeof r!=='object'||!Array.isArray(r.map)||!Array.isArray(r.team))return null;
    return r;
  }catch(e){ return null; }
}

/* ================= CRIAÇÃO E FLUXO DA RUN ================= */
let expRun=null;
let expMeta=expLoadMeta();

function expMakeMember(id,row,depth){
  const hp=N[id].hp;
  return {id,row,depth,hp,max:hp};
}
function expDraftOffers(run){
  const rng=expRng(expNextStepSeed(run));
  const used=new Set(run.team.map(m=>m.id));
  const pool=expPool().filter(id=>!used.has(id));
  return expShuffle(rng,pool).slice(0,3);
}

function expNewRun(opts={}){
  const seed=opts.seed!==undefined&&opts.seed!==null&&Number.isFinite(Number(opts.seed))
    ?(Number(opts.seed)>>>0)||1
    :((Date.now()^(Math.floor(Math.random()*0xFFFFFFFF)))>>>0)||1;
  const maxAllowed=opts.ignoreMeta?EXP_ASC.length:expMeta.maxAsc;
  const asc=Math.max(1,Math.min(maxAllowed,(opts.asc|0)||1));
  const run={
    schema:1,
    seed,
    step:0,
    asc,
    ryo:30,
    team:[],
    relics:[],
    map:expGenMap(seed),
    curNodeId:null,
    floor:0,
    phase:'draft', // 'draft' | 'setup' | 'map' | 'reward' | 'recruit' | 'camp' | 'shop' | 'event' | 'victory' | 'defeat'
    draftRound:0,
    draftOffers:[],
    pending:null,
    lastLog:'',
    stats:{fights:0,elites:0,relicsFound:0,ryoEarned:30}
  };
  run.draftOffers=expDraftOffers(run);
  expRun=run;
  expSaveRun(run);
  return run;
}

function expPickDraft(run,id){
  if(!run||run.phase!=='draft'||!run.draftOffers.includes(id))return false;
  const posDef=[[1,0],[0,1]][run.team.length]||EXP_CELLS[run.team.length];
  run.team.push(expMakeMember(id,posDef[0],posDef[1]));
  run.draftRound++;
  if(run.team.length>=2||expPool().filter(x=>!run.team.some(m=>m.id===x)).length===0){
    run.phase='setup';
    run.draftOffers=[];
  }else{
    run.draftOffers=expDraftOffers(run);
  }
  expSaveRun(run);
  return true;
}

function expFinishSetup(run){
  if(!run||run.phase!=='setup'||!run.team.length)return false;
  run.phase='map';
  expSaveRun(run);
  return true;
}

// Reorganizar grade 3×3: permitido apenas em 'setup' (antes do andar 1) ou 'camp' (Acampamento).
function expMoveUnit(run,id,row,depth){
  if(!run||!['setup','camp'].includes(run.phase))return false;
  if(!Number.isInteger(row)||row<0||row>2||!Number.isInteger(depth)||depth<0||depth>2)return false;
  const cur=run.team.find(m=>m.id===id); if(!cur)return false;
  const occ=run.team.find(m=>m.row===row&&m.depth===depth);
  if(occ&&occ!==cur){ occ.row=cur.row; occ.depth=cur.depth; }
  cur.row=row; cur.depth=depth;
  expSaveRun(run);
  return true;
}

// Entra num nó disponível do mapa
function expEnterNode(run,nodeId){
  if(!run||run.phase!=='map')return null;
  if(!expAvailableNodes(run).includes(nodeId))return null;
  const node=expFindNode(run,nodeId); if(!node)return null;
  const prevNodeId=run.curNodeId, prevFloor=run.floor;
  run.curNodeId=node.id;
  run.floor=node.floor+1;

  if(node.type==='combate'||node.type==='elite'||node.type==='chefe'){
    const foeCfg=expGenFoe(run,node);
    run.pending={kind:'battle',nodeId:node.id,prevNodeId:prevNodeId,prevFloor:prevFloor,type:node.type,foe:foeCfg,bonusEvent:false};
    expSaveRun(run);
    return {action:'battle',foe:foeCfg,node};
  }
  node.visited=true;
  if(node.type==='recruta'){
    const offers=expDraftOffers(run);
    run.phase='recruit';
    run.pending={kind:'recruit',offers,selectedId:null,fromShop:false};
    expSaveRun(run);
    return {action:'screen',phase:'recruit'};
  }
  if(node.type==='acampamento'){
    run.phase='camp';
    run.pending={kind:'camp',done:false,meditateOffers:null};
    expSaveRun(run);
    return {action:'screen',phase:'camp'};
  }
  if(node.type==='loja'){
    run.phase='shop';
    run.pending=expGenShop(run);
    expSaveRun(run);
    return {action:'screen',phase:'shop'};
  }
  if(node.type==='evento'){
    const rng=expRng(expNextStepSeed(run));
    const ev=expPick(rng,EXP_EVENTS);
    run.phase='event';
    run.pending={kind:'event',eventId:ev.id,resolved:false,resultText:''};
    expSaveRun(run);
    return {action:'screen',phase:'event'};
  }
  return null;
}

/* ================= LOJA ================= */
function expGenShop(run){
  const asc=expAscCfg(run.asc);
  const price=base=>Math.round(base*asc.shopMul);
  const relicIds=expRollRelics(run,3);
  const relics=relicIds.map(id=>({
    id, sold:false, price:price(EXP_RARITY[EXP_RELIC_BY_ID[id].rarity].price)
  }));
  const recOffers=expDraftOffers(run);
  return {
    kind:'shop',
    relics,
    recruit:recOffers.length?{id:recOffers[0],sold:false,price:price(55)}:null,
    heal:{sold:false,price:price(40),pct:.40},
    revive:{sold:false,price:price(65),pct:.50},
    recruitingId:null
  };
}

function expBuyRelic(run,index){
  if(!run||run.phase!=='shop'||!run.pending?.relics?.[index])return false;
  const item=run.pending.relics[index];
  if(item.sold||run.ryo<item.price)return false;
  run.ryo-=item.price;
  item.sold=true;
  expAddRelic(run,item.id);
  expSaveRun(run);
  return true;
}
function expBuyHeal(run){
  if(!run||run.phase!=='shop'||!run.pending?.heal)return false;
  const h=run.pending.heal;
  const hurtAlive=run.team.filter(m=>m.hp>0&&m.hp<m.max);
  if(h.sold||run.ryo<h.price||!hurtAlive.length)return false;
  run.ryo-=h.price; h.sold=true;
  for(const m of hurtAlive)m.hp=Math.min(m.max,m.hp+Math.round(m.max*h.pct));
  expSaveRun(run);
  return true;
}
function expBuyRevive(run,memberId){
  if(!run||run.phase!=='shop'||!run.pending?.revive)return false;
  const rv=run.pending.revive;
  const m=run.team.find(x=>x.id===memberId&&x.hp<=0);
  if(rv.sold||run.ryo<rv.price||!m)return false;
  run.ryo-=rv.price; rv.sold=true;
  m.hp=Math.max(1,Math.round(m.max*rv.pct));
  expSaveRun(run);
  return true;
}
function expBuyRecruitStart(run){
  if(!run||run.phase!=='shop'||!run.pending?.recruit)return false;
  const rec=run.pending.recruit;
  if(rec.sold||run.ryo<rec.price)return false;
  run.pending.recruitingId=rec.id;
  expSaveRun(run);
  return true;
}
function expCompleteShopRecruit(run,row,depth,replaceId=null){
  if(!run||run.phase!=='shop'||!run.pending?.recruitingId)return false;
  const rec=run.pending.recruit;
  if(rec.sold||run.ryo<rec.price)return false;
  const ok=expApplyRecruit(run,rec.id,row,depth,replaceId);
  if(!ok)return false;
  run.ryo-=rec.price;
  rec.sold=true;
  run.pending.recruitingId=null;
  expSaveRun(run);
  return true;
}
function expLeaveShop(run){
  if(!run||run.phase!=='shop')return false;
  run.phase='map'; run.pending=null;
  expSaveRun(run);
  return true;
}

/* ================= RECRUTAMENTO ================= */
function expFreeCells(run){
  const occ=new Set(run.team.map(m=>m.row+','+m.depth));
  return EXP_CELLS.filter(([r,d])=>!occ.has(r+','+d));
}
function expApplyRecruit(run,id,row,depth,replaceId=null){
  if(!N[id]||run.team.some(m=>m.id===id))return false;
  const limit=expMaxTeam(run);
  if(run.team.length>=limit){
    const idx=run.team.findIndex(m=>m.id===replaceId);
    if(idx<0)return false;
    const old=run.team[idx];
    run.team[idx]=expMakeMember(id,old.row,old.depth);
    return true;
  }
  if(!Number.isInteger(row)||row<0||row>2||!Number.isInteger(depth)||depth<0||depth>2)return false;
  if(run.team.some(m=>m.row===row&&m.depth===depth))return false;
  run.team.push(expMakeMember(id,row,depth));
  return true;
}
function expConfirmRecruit(run,id,row,depth,replaceId=null){
  if(!run||run.phase!=='recruit'||!run.pending?.offers?.includes(id))return false;
  if(!expApplyRecruit(run,id,row,depth,replaceId))return false;
  run.phase='map'; run.pending=null;
  expSaveRun(run);
  return true;
}
function expSkipRecruit(run){
  if(!run||run.phase!=='recruit')return false;
  run.ryo+=25; run.stats.ryoEarned+=25;
  run.phase='map'; run.pending=null;
  expSaveRun(run);
  return true;
}

/* ================= ACAMPAMENTO ================= */
function expCampAction(run,action,targetId=null){
  if(!run||run.phase!=='camp'||run.pending?.done)return false;
  const asc=expAscCfg(run.asc);
  if(action==='heal'){
    const alive=run.team.filter(m=>m.hp>0);
    if(!alive.length)return false;
    for(const m of alive)m.hp=Math.min(m.max,m.hp+Math.round(m.max*asc.campHeal));
    run.pending.done=true;
    run.lastLog=`Descansou: vivos recuperaram ${Math.round(asc.campHeal*100)}% PV.`;
    expSaveRun(run);
    return true;
  }
  if(action==='revive'){
    const dead=run.team.find(m=>m.id===targetId&&m.hp<=0)||run.team.find(m=>m.hp<=0);
    if(!dead)return false;
    dead.hp=Math.max(1,Math.round(dead.max*.50));
    run.pending.done=true;
    run.lastLog=`${N[dead.id].name} foi revivido com 50% PV.`;
    expSaveRun(run);
    return true;
  }
  if(action==='meditate'){
    const offers=expRollRelics(run,3,{rarities:['comum','raro']});
    if(offers.length){
      run.pending.meditateOffers=offers;
    }else{
      run.ryo+=45; run.stats.ryoEarned+=45;
      run.pending.done=true;
      run.lastLog='Meditação profunda: +45 Ryo.';
    }
    expSaveRun(run);
    return true;
  }
  return false;
}
function expCampPickRelic(run,relicId){
  if(!run||run.phase!=='camp'||!run.pending?.meditateOffers?.includes(relicId))return false;
  expAddRelic(run,relicId);
  run.pending.meditateOffers=null;
  run.pending.done=true;
  run.lastLog=`Pergaminho obtido: ${EXP_RELIC_BY_ID[relicId].name}.`;
  expSaveRun(run);
  return true;
}
function expLeaveCamp(run){
  if(!run||run.phase!=='camp')return false;
  run.phase='map'; run.pending=null;
  expSaveRun(run);
  return true;
}

/* ================= EVENTOS ================= */
function expResolveEvent(run,choiceId){
  if(!run||run.phase!=='event'||!run.pending||run.pending.resolved)return null;
  const evId=run.pending.eventId;
  const alive=run.team.filter(m=>m.hp>0);
  let msg='';

  if(evId==='altar_sangue'){
    if(choiceId==='sangue'){
      for(const m of alive)m.hp=Math.max(1,m.hp-Math.round(m.max*.25));
      const [rid]=expRollRelics(run,1,{rarities:['maldito','lendario']});
      if(rid){ expAddRelic(run,rid); msg=`O altar aceitou o sangue! Ganhou ${EXP_RELIC_BY_ID[rid].name}.`; }
      else{ run.ryo+=80; msg='O altar devolveu +80 Ryo.'; }
    }else{
      run.ryo+=20; run.stats.ryoEarned+=20; msg='Você seguiu em frente e achou +20 Ryo.';
    }
  }else if(evId==='fonte_termal'){
    if(choiceId==='curar'){
      for(const m of alive)m.hp=Math.min(m.max,m.hp+Math.round(m.max*.35));
      msg='Todos os vivos recuperaram 35% da vida máx.';
    }else if(choiceId==='reviver'){
      const dead=run.team.find(m=>m.hp<=0);
      if(dead){ dead.hp=Math.max(1,Math.round(dead.max*.40)); msg=`${N[dead.id].name} reviveu com 40% PV.`; }
      else{ run.ryo+=25; run.stats.ryoEarned+=25; msg='Todos já estavam de pé: encontrou +25 Ryo na margem.'; }
    }else{
      const [rid]=expRollRelics(run,1,{rarities:['comum']});
      if(rid){ expAddRelic(run,rid); msg=`Encontrou o pergaminho ${EXP_RELIC_BY_ID[rid].name}!`; }
      else{ run.ryo+=30; msg='Nenhum pergaminho novo: +30 Ryo.'; }
    }
  }else if(evId==='mercador_mascarado'){
    if(choiceId==='comprar'){
      if(run.ryo<50)return null;
      run.ryo-=50;
      const [rid]=expRollRelics(run,1,{rarities:['raro']});
      if(rid){ expAddRelic(run,rid); msg=`Comprou ${EXP_RELIC_BY_ID[rid].name}!`; }
      else{ run.ryo+=50; msg='Sem raridades novas: o mercador devolveu seus 50 Ryo.'; }
    }else if(choiceId==='trocar'){
      if(!run.relics.length)return null;
      const rng=expRng(expNextStepSeed(run));
      const lostIdx=Math.floor(rng()*run.relics.length);
      const lostId=run.relics.splice(lostIdx,1)[0];
      const gained=expRollRelics(run,2,{exclude:[lostId]});
      gained.forEach(id=>expAddRelic(run,id));
      msg=`Entregou ${EXP_RELIC_BY_ID[lostId].name} e recebeu ${gained.map(id=>EXP_RELIC_BY_ID[id].name).join(' + ')||'nada'}.`;
    }else{
      run.ryo+=15; run.stats.ryoEarned+=15; msg='O mercador acenou e deixou +15 Ryo.';
    }
  }else if(evId==='dojo_abandonado'){
    if(choiceId==='recrutar'){
      const offers=expDraftOffers(run);
      run.phase='recruit';
      run.pending={kind:'recruit',offers,selectedId:null,fromShop:false};
      expSaveRun(run);
      return {action:'screen',phase:'recruit'};
    }else{
      for(const m of alive)m.hp=Math.min(m.max,m.hp+Math.round(m.max*.15));
      run.ryo+=35; run.stats.ryoEarned+=35;
      msg='Treino proveitoso: vivos curaram 15% PV e ganharam +35 Ryo.';
    }
  }else if(evId==='santuario_proibido'){
    if(choiceId==='aceitar'){
      const [rid]=expRollRelics(run,1,{rarities:['maldito']});
      run.ryo+=60; run.stats.ryoEarned+=60;
      if(rid){ expAddRelic(run,rid); msg=`Selo rompido! Recebeu ${EXP_RELIC_BY_ID[rid].name} e +60 Ryo.`; }
      else msg='Selo rompido! Recebeu +60 Ryo.';
    }else{
      for(const m of alive)m.hp=Math.min(m.max,m.hp+Math.round(m.max*.25));
      msg='Paz no santuário: vivos curaram 25% PV.';
    }
  }else if(evId==='emboscada'){
    if(choiceId==='lutar'){
      const node=expFindNode(run,run.curNodeId);
      const foeCfg=expGenFoe(run,{id:node.id+100,floor:node.floor,type:'combate'});
      foeCfg.name='Emboscada · '+foeCfg.name;
      run.pending={kind:'battle',nodeId:node.id,type:'combate',foe:foeCfg,bonusEvent:true};
      expSaveRun(run);
      return {action:'battle',foe:foeCfg,node};
    }else{
      if(run.ryo>=15){ run.ryo-=15; msg='Fugiu pela trilha perdendo 15 Ryo.'; }
      else{ for(const m of alive)m.hp=Math.max(1,m.hp-Math.round(m.max*.10)); msg='Fugiu sob ataque: vivos perderam 10% PV.'; }
    }
  }

  run.pending.resolved=true;
  run.pending.resultText=msg;
  run.lastLog=msg;
  expSaveRun(run);
  return {action:'resolved',text:msg};
}
function expLeaveEvent(run){
  if(!run||run.phase!=='event'||!run.pending?.resolved)return false;
  run.phase='map'; run.pending=null;
  expSaveRun(run);
  return true;
}

/* ================= RECOMPENSAS & INTEGRAÇÃO COM COMBATE ================= */
function expAddRelic(run,id){
  if(!EXP_RELIC_BY_ID[id]||run.relics.includes(id))return false;
  run.relics.push(id);
  run.stats.relicsFound++;
  if(!expMeta.seenRelics.includes(id)){ expMeta.seenRelics.push(id); expSaveMeta(expMeta); }
  return true;
}

function expBuildCombatContext(run,foeCfg){
  const fx=expMods(run.relics);
  const asc=expAscCfg(run.asc);
  const team=run.team.filter(m=>m.hp>0).map(m=>({id:m.id,row:m.row,depth:m.depth,hp:m.hp,max:m.max}));
  return {
    run,
    foe:foeCfg,
    team,
    fx,
    asc,
    isBoss:!!(foeCfg.isBoss||foeCfg.isElite),
    isFinalBoss:!!foeCfg.isBoss,
    seed:expNextStepSeed(run)
  };
}

// Chamado dentro de iniciaCombate() em js/state.js quando expB está ativo
function expApplyStart(){
  if(!expB)return;
  const {fx,asc,isFinalBoss}=expB;
  // Pacto de Sangue: drena % da vida máx. no início da luta (mín. 1 PV)
  if(fx.startHpDrain>0){
    for(const u of U.p){
      if(!u.alive)continue;
      const loss=Math.round(u.max*fx.startHpDrain);
      u.hp=Math.max(1,u.hp-loss);
    }
  }
  // Manto de Pedra: escudo inicial
  if(fx.startShield>0){
    for(const u of U.p){
      if(!u.alive)continue;
      const sh=Math.round(u.max*fx.startShield);
      u.shield=Math.max(u.shield,sh); u.shM=u.shield; u.shR=Math.max(u.shR,2);
    }
  }
  // Chakra inicial do jogador (Fluxo / Olho de Cristal) e do inimigo (Asc 3+ / Selo da Ganância)
  if(fx.startChakra>0)chakra.p=Math.min(CHAKRA_MAX,chakra.p+fx.startChakra);
  const foeCk=(asc.foeChakra||0)+(fx.foeChakra||0);
  if(foeCk>0)chakra.e=Math.min(CHAKRA_MAX,chakra.e+foeCk);

  // Ascensão 5 no Chefe: escudo inicial + resistência extra
  if(isFinalBoss&&asc.bossShield>0){
    for(const u of U.e){
      const sh=Math.round(u.max*asc.bossShield);
      u.shield=Math.max(u.shield,sh); u.shM=u.shield; u.shR=Math.max(u.shR,2);
      if(asc.bossRes>0)u.res=Math.min(80,resOf(u)+asc.bossRes);
    }
  }
}

// Chamado ao terminar uma batalha de Expedição (combat.js ou simulaLuta em Node)
function expFinishBattle(res,pUnits){
  if(!expB)return null;
  const run=expB.run, pend=run.pending;
  const node=pend?expFindNode(run,pend.nodeId):null;
  const fx=expB.fx;

  // 1) Vida carrega no osso: sincroniza HP de quem lutou (quem caiu fica 0)
  for(const u of pUnits){
    const m=run.team.find(x=>x.id===u.id);
    if(m)m.hp=u.alive?Math.max(1,Math.min(m.max,u.hp)):0;
  }

  if(res!=='win'){
    run.phase='defeat';
    run.pending=null;
    expRecordFinish(run,false);
    expSaveRun(run);
    return {outcome:'defeat'};
  }

  if(node)node.visited=true;
  run.stats.fights++;
  if(pend?.type==='elite')run.stats.elites++;

  // Sede de Batalha: cura pós-vitória somente dos vivos
  if(fx.postWinHeal>0){
    for(const m of run.team){
      if(m.hp>0)m.hp=Math.min(m.max,m.hp+Math.round(m.max*fx.postWinHeal));
    }
  }

  // Ryo ganho
  const baseRyo=pend?.bonusEvent?70:pend?.type==='chefe'?100:pend?.type==='elite'?60:32;
  const ryoGain=Math.round(baseRyo*(1+(fx.ryoMul||0)));
  run.ryo+=ryoGain;
  run.stats.ryoEarned+=ryoGain;

  if(pend?.type==='chefe'){
    run.phase='victory';
    run.pending=null;
    const unlockedAsc=expRecordFinish(run,true);
    expSaveRun(run);
    return {outcome:'victory',ryoGain,unlockedAsc};
  }

  // Gera 3 pergaminhos de recompensa
  const rarities=(pend?.type==='elite'||pend?.bonusEvent)?['raro','lendario','maldito']:null;
  let offers=expRollRelics(run,3,{rarities});
  if(offers.length<3){
    const extra=expRollRelics(run,3-offers.length,{exclude:offers});
    offers=offers.concat(extra);
  }
  run.phase='reward';
  run.pending={kind:'reward',ryoGain,offers};
  expSaveRun(run);
  return {outcome:'reward',ryoGain,offers};
}

function expPickReward(run,relicId){
  if(!run||run.phase!=='reward'||!run.pending?.offers?.includes(relicId))return false;
  expAddRelic(run,relicId);
  run.phase='map'; run.pending=null;
  expSaveRun(run);
  return true;
}
function expSkipReward(run){
  if(!run||run.phase!=='reward')return false;
  run.ryo+=20; run.stats.ryoEarned+=20;
  run.phase='map'; run.pending=null;
  expSaveRun(run);
  return true;
}

function expRecordFinish(run,won){
  expMeta.runs++;
  if(run.floor>expMeta.bestFloor)expMeta.bestFloor=run.floor;
  let unlockedAsc=null;
  if(won){
    expMeta.wins++;
    if(run.asc===expMeta.maxAsc&&expMeta.maxAsc<EXP_ASC.length){
      expMeta.maxAsc++;
      unlockedAsc=expMeta.maxAsc;
    }
  }
  expMeta.history.unshift({
    won, asc:run.asc, floor:run.floor, seed:run.seed,
    relics:run.relics.length, team:run.team.map(m=>m.id)
  });
  expMeta.history=expMeta.history.slice(0,12);
  expSaveMeta(expMeta);
  return unlockedAsc;
}

function expCancelBattle(){
  if(expRun?.pending?.kind==='battle'){
    if(expRun.pending.bonusEvent){
      expRun.phase='map';
    }else{
      expRun.curNodeId=expRun.pending.prevNodeId??null;
      expRun.floor=expRun.pending.prevFloor??0;
      expRun.phase='map';
    }
    expRun.pending=null;
    expSaveRun(expRun);
  }
  expB=null;
}

function expAbandonRun(){
  if(expRun&&!['victory','defeat'].includes(expRun.phase)){
    expRecordFinish(expRun,false);
  }
  expRun=null;
  expSaveRun(null);
}
