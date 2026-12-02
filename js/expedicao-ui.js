// expedicao-ui.js — interface funcional da tela #sExp (reaproveita o visual/CSS existente).
"use strict";

let expUiSelNode=null;
let expUiMoveId=null;
let expUiAbandonArm=false;
let expUiLobbyAsc=1;
let expUiShowRelics=false;

function expEnsureLoaded(){
  if(!expRun){
    const saved=expLoadRun();
    if(saved&&!['victory','defeat'].includes(saved.phase))expRun=saved;
  }
  expMeta=expLoadMeta();
  if(expUiLobbyAsc>expMeta.maxAsc)expUiLobbyAsc=expMeta.maxAsc;
}

function expLaunchBattle(foeCfg){
  expB=expBuildCombatContext(expRun,foeCfg);
  acad=null; provaOff();
  startBattle();
}

function expNodeClick(nodeId){
  const res=expEnterNode(expRun,nodeId);
  if(!res)return;
  expUiSelNode=null; expUiMoveId=null; expUiAbandonArm=false;
  if(res.action==='battle'){ sfx.ui('confirma'); expLaunchBattle(res.foe); }
  else{ sfx.ui('missao'); drawExp(); }
}

function expRenderPortrait(box,id,scale=1.5,w=56,h=56){
  const po=document.createElement('i'); po.className='por';
  box.appendChild(po);
  portrait(po,id,scale,w,h);
}

function expRelicBadgeHtml(id){
  const r=EXP_RELIC_BY_ID[id]; if(!r)return '';
  const rar=EXP_RARITY[r.rarity];
  return `<span class="exp-rbadge" style="border-color:${rar.color};color:${rar.color}" title="${r.name} (${rar.name}): ${r.desc}">${r.name}</span>`;
}

function drawExp(){
  expEnsureLoaded();
  const top=$('expTop'), body=$('expBody'), pop=$('expRelicPop');
  top.innerHTML=''; body.innerHTML='';
  pop.classList.toggle('hide',!expUiShowRelics||!expRun);

  // Botão Voltar ao Hub
  const back=document.createElement('button');
  back.className='btn sm'; back.textContent='◀ Hub';
  back.onclick=()=>{ expUiShowRelics=false; expUiAbandonArm=false; sfx.ui('cancela'); show('sHub'); };
  top.appendChild(back);

  if(!expRun){
    const title=document.createElement('div');
    title.className='exp-title';
    title.innerHTML=`<b>Expedições</b> <small>Roguelite · Ascensão máx. ${expMeta.maxAsc}/${EXP_ASC.length}</small>`;
    top.appendChild(title);
    drawExpLobby(body);
    return;
  }

  const run=expRun;
  // Status da run na barra superior
  const st=document.createElement('div');
  st.className='exp-status';
  st.innerHTML=`<b>Andar ${Math.max(1,run.floor)}/${EXP_FLOORS}</b><span class="exp-pill">Asc ${run.asc}</span><span class="exp-pill ryo">${run.ryo} Ryo</span><span class="exp-pill seed" title="Semente da Expedição">#${run.seed}</span>`;
  top.appendChild(st);

  // Mini-time na barra superior
  const strip=document.createElement('div');
  strip.className='exp-strip';
  const maxSlots=expMaxTeam(run);
  for(const m of run.team){
    const chip=document.createElement('div');
    chip.className='exp-mchip'+(m.hp<=0?' dead':'');
    chip.title=`${N[m.id].name} · ${m.hp}/${m.max} PV · Casa ${formationCellNumber(m)}`;
    const av=document.createElement('div'); av.className='exp-mav';
    chip.appendChild(av);
    const bar=document.createElement('div'); bar.className='exp-mhp';
    bar.innerHTML=`<i style="transform:scaleX(${Math.max(0,m.hp/m.max)})"></i>`;
    chip.appendChild(bar);
    const tx=document.createElement('span'); tx.textContent=m.hp>0?`${m.hp}`:'CAÍDO';
    chip.appendChild(tx);
    strip.appendChild(chip);
    expRenderPortrait(av,m.id,1.25,36,36);
  }
  const lim=document.createElement('span');
  lim.className='exp-lim';
  lim.textContent=`${run.team.length}/${maxSlots}`;
  strip.appendChild(lim);
  top.appendChild(strip);

  // Botão Pergaminhos
  const rBtn=document.createElement('button');
  rBtn.className='btn sm'+(expUiShowRelics?' on':'');
  rBtn.textContent=`Pergaminhos (${run.relics.length})`;
  rBtn.onclick=()=>{ expUiShowRelics=!expUiShowRelics; sfx.ui('clique'); drawExp(); };
  top.appendChild(rBtn);

  // Botão Abandonar (só se run ainda ativa)
  if(!['victory','defeat'].includes(run.phase)){
    const ab=document.createElement('button');
    ab.className='btn sm'+(expUiAbandonArm?' on':'');
    ab.textContent=expUiAbandonArm?'Confirmar?':'Abandonar';
    ab.onclick=()=>{
      if(!expUiAbandonArm){ expUiAbandonArm=true; drawExp(); return; }
      expUiAbandonArm=false; expUiShowRelics=false;
      expAbandonRun(); sfx.ui('cancela'); drawExp();
    };
    top.appendChild(ab);
  }

  // Popup de pergaminhos ativos
  if(expUiShowRelics){
    pop.innerHTML=`<h4>Pergaminhos da Run (${run.relics.length})</h4>`+
      (run.relics.length
        ?`<div class="exp-rlist">${run.relics.map(id=>{ const r=EXP_RELIC_BY_ID[id], rar=EXP_RARITY[r.rarity]; return `<div class="exp-ritem" style="border-left-color:${rar.color}"><b>${r.name}</b> <small style="color:${rar.color}">[${rar.name}]</small><div>${r.desc}</div></div>`; }).join('')}</div>`
        :'<p>Nenhum pergaminho coletado ainda.</p>');
    const cl=document.createElement('button'); cl.className='btn sm'; cl.textContent='Fechar';
    cl.onclick=()=>{ expUiShowRelics=false; drawExp(); };
    pop.appendChild(cl);
  }

  // Renderiza fase atual
  if(run.phase==='draft')drawExpDraft(body,run);
  else if(run.phase==='setup')drawExpSetup(body,run);
  else if(run.phase==='map')drawExpMap(body,run);
  else if(run.phase==='reward')drawExpReward(body,run);
  else if(run.phase==='recruit')drawExpRecruit(body,run);
  else if(run.phase==='camp')drawExpCamp(body,run);
  else if(run.phase==='shop')drawExpShop(body,run);
  else if(run.phase==='event')drawExpEvent(body,run);
  else drawExpFinish(body,run);
}

/* ================= LOBBY ================= */
function drawExpLobby(body){
  const saved=expLoadRun();
  const canContinue=!!(saved&&!['victory','defeat'].includes(saved.phase));
  const poolCount=expPool().length;

  const wrap=document.createElement('div');
  wrap.className='exp-lobby';

  const left=document.createElement('div');
  left.className='win exp-lbox';
  left.innerHTML=`<h3>Nova Expedição</h3>
    <p class="exp-desc">Draft de <b>2 ninjas</b>, mapa ramificado de <b>6 andares</b>, vida carrega <b>no osso</b> (sem cura automática), Loja com Ryo, Acampamentos, Eventos e <b>20 Pergaminhos</b> (incluindo Malditos).</p>
    <div class="exp-sec"><b>Ascensão</b> (pool atual: ${poolCount} ninjas desbloqueados)</div>
    <div class="exp-ascrow" id="expAscRow"></div>
    <div class="parch exp-ascdesc" id="expAscDesc"></div>
    <div class="exp-seedrow"><label>Semente (opcional): <input id="expSeedIn" type="number" placeholder="Aleatória" min="1" max="999999999"></label></div>
    <div class="exp-lbtns" id="expLBtns"></div>`;
  wrap.appendChild(left);

  const right=document.createElement('div');
  right.className='win exp-rbox';
  const histHtml=expMeta.history.length
    ?expMeta.history.slice(0,6).map(h=>`<div class="exp-hrow ${h.won?'w':'l'}"><b>${h.won?'Vitória':'Derrota'}</b> · Asc ${h.asc} · Andar ${h.floor}/${EXP_FLOORS} · ${h.relics} perg. <small>#${h.seed}</small></div>`).join('')
    :'<div class="exp-empty">Nenhuma expedição concluída ainda.</div>';
  right.innerHTML=`<h3>Histórico</h3>
    <div class="exp-stats">
      <div><b>${expMeta.wins}</b><small>Vitórias</small></div>
      <div><b>${expMeta.runs}</b><small>Tentativas</small></div>
      <div><b>${expMeta.bestFloor}/${EXP_FLOORS}</b><small>Melhor andar</small></div>
      <div><b>${expMeta.seenRelics.length}/${EXP_RELICS.length}</b><small>Pergaminhos</small></div>
    </div>
    <div class="parch exp-hist">${histHtml}</div>`;
  wrap.appendChild(right);
  body.appendChild(wrap);

  const ascRow=left.querySelector('#expAscRow'), ascDesc=left.querySelector('#expAscDesc');
  EXP_ASC.forEach(a=>{
    const lock=a.lvl>expMeta.maxAsc;
    const b=document.createElement('button');
    b.className='btn sm'+(expUiLobbyAsc===a.lvl?' on':'')+(lock?' lock':'');
    b.disabled=lock;
    b.textContent=lock?`🔒 ${a.lvl}`:`Nv ${a.lvl}`;
    b.onclick=()=>{ expUiLobbyAsc=a.lvl; sfx.ui('clique'); drawExp(); };
    ascRow.appendChild(b);
  });
  const selAsc=expAscCfg(expUiLobbyAsc);
  ascDesc.innerHTML=`<b>${selAsc.name}:</b> ${selAsc.desc}`;

  const btns=left.querySelector('#expLBtns');
  if(canContinue){
    const cBtn=document.createElement('button');
    cBtn.className='btn'; cBtn.textContent=`Continuar (Andar ${Math.max(1,saved.floor)}/${EXP_FLOORS})`;
    cBtn.onclick=()=>{ expRun=saved; sfx.ui('confirma'); drawExp(); };
    btns.appendChild(cBtn);
  }
  const nBtn=document.createElement('button');
  nBtn.className='btn'; nBtn.id='expStartBtn'; nBtn.textContent=canContinue?'Começar nova':'Iniciar Expedição';
  nBtn.disabled=poolCount<1;
  nBtn.onclick=()=>{
    const raw=left.querySelector('#expSeedIn').value.trim();
    const seed=raw!==''&&Number.isFinite(Number(raw))?Number(raw):undefined;
    expNewRun({asc:expUiLobbyAsc,seed});
    sfx.ui('confirma');
    drawExp();
  };
  btns.appendChild(nBtn);
}

/* ================= DRAFT INICIAL ================= */
function drawExpDraft(body,run){
  const box=document.createElement('div');
  box.className='win exp-panel';
  box.innerHTML=`<h3>Draft Inicial · Escolha o ${run.team.length+1}º de 2 ninjas</h3>
    <div class="exp-sub">Você começa a Expedição com 2 shinobis. Escolha 1 entre 3 opções sorteadas dos seus ninjas desbloqueados.</div>
    <div class="exp-cards" id="expDraftCards"></div>`;
  body.appendChild(box);
  const grid=box.querySelector('#expDraftCards');
  for(const id of run.draftOffers){
    mountNinjaCard(grid,id,'Escolher',()=>{
      expPickDraft(run,id);
      sfx.ui('confirma');
      drawExp();
    });
  }
}

function mountNinjaCard(parent,id,btnText,onPick){
  const d=N[id];
  const card=document.createElement('div');
  card.className='parch exp-ncard';
  const chHtml=d.chase?`Perseguição: ${stIcoHtml(d.chase.on)}→${stIcoHtml(d.chase.cause)} <b>${d.chase.name}</b>`:'Sem perseguição por estado';
  card.innerHTML=`<div class="exp-nhead"><div class="exp-nav"></div><div><h4>${d.name}</h4><span class="exp-eltag"><i style="background:${d.c}"></i>${d.el} · ${d.role}</span></div></div>
    <div class="exp-nstats">PV <b>${d.hp}</b> · ATK <b>${d.atk}</b> · DEF <b>${d.def}</b> · INI <b>${d.iniciativa||100}</b></div>
    <div class="exp-nsk"><b>Jutsu:</b> ${d.jutsu.name} (${d.jutsu.cost} ck)</div>
    <div class="exp-nsk">${chHtml}</div>`;
  const btn=document.createElement('button');
  btn.className='btn sm'; btn.textContent=btnText;
  btn.onclick=onPick;
  card.appendChild(btn);
  parent.appendChild(card);
  expRenderPortrait(card.querySelector('.exp-nav'),id,1.5,62,62);
  return card;
}

/* ================= GRADE 3×3 REUTILIZÁVEL (SETUP / ACAMPAMENTO / RECRUTA) ================= */
function mountExpGrid(parent,run,opts={}){
  // opts: {mode:'move'|'place', onCell(row,depth), title}
  const wrap=document.createElement('div');
  wrap.className='exp-gridwrap';
  if(opts.title){
    const h=document.createElement('div'); h.className='exp-gtitle'; h.textContent=opts.title; wrap.appendChild(h);
  }
  const grid=document.createElement('div');
  grid.className='exp-grid';
  wrap.appendChild(grid);
  const foot=document.createElement('div');
  foot.className='exp-gfoot';
  foot.textContent='Frente → (casa menor age e persegue primeiro)';
  wrap.appendChild(foot);
  parent.appendChild(wrap);

  // Ordem visual igual à Formação: colunas depth=2,1,0 (frente à direita!) e linhas row=0,1,2
  for(let row=0;row<3;row++){
    for(const depth of [2,1,0]){
      const house=formationCellNumber({row,depth});
      const occ=run.team.find(m=>m.row===row&&m.depth===depth);
      const cell=document.createElement('button');
      cell.className='exp-cell'+(occ?' has':'')+(occ&&occ.hp<=0?' dead':'')+(occ&&expUiMoveId===occ.id?' sel':'')+(!occ&&opts.mode==='place'?' free':'');
      cell.dataset.rd=row+','+depth;
      cell.innerHTML=`<span class="exp-hnum">${house}</span>`;
      grid.appendChild(cell);
      if(occ){
        const av=document.createElement('div'); av.className='exp-cav'; cell.appendChild(av);
        const lb=document.createElement('small'); lb.textContent=occ.hp>0?`${N[occ.id].name} (${occ.hp})`:`${N[occ.id].name} · CAÍDO`;
        cell.appendChild(lb);
        expRenderPortrait(av,occ.id,1.35,46,46);
      }else{
        const lb=document.createElement('small'); lb.textContent=opts.mode==='place'?'Colocar':'Vazia';
        cell.appendChild(lb);
      }
      cell.onclick=()=>{
        if(opts.mode==='place'){
          if(!occ&&opts.onCell)opts.onCell(row,depth);
          return;
        }
        if(opts.mode==='move'){
          if(!expUiMoveId){
            if(occ){ expUiMoveId=occ.id; sfx.ui('pegar'); drawExp(); }
          }else if(occ&&occ.id===expUiMoveId){
            expUiMoveId=null; drawExp();
          }else{
            expMoveUnit(run,expUiMoveId,row,depth);
            expUiMoveId=null; sfx.ui('soltar'); drawExp();
          }
        }
      };
    }
  }
  return wrap;
}

/* ================= SETUP INICIAL ================= */
function drawExpSetup(body,run){
  const box=document.createElement('div');
  box.className='win exp-panel';
  box.innerHTML=`<h3>Posicione seu Esquadrão Inicial</h3>
    <div class="exp-sub">Clique num ninja e depois na casa desejada pra reorganizar. Depois de entrar, a formação só pode mudar no Acampamento!</div>
    <div class="exp-split" id="expSetupSplit"></div>`;
  body.appendChild(box);
  const split=box.querySelector('#expSetupSplit');
  mountExpGrid(split,run,{mode:'move',title:'Grade 3×3 (clique para mover)'});

  const side=document.createElement('div');
  side.className='parch exp-side';
  const rows=typeof comboRows==='function'&&typeof comboIds==='function'?comboRows(comboIds(run.team)):[];
  side.innerHTML=`<h4>Sinergia atual</h4>`+
    (rows.length
      ?rows.slice(0,4).map(r=>`<div class="exp-crow"><b>${N[r.id].name}</b> (${r.kinds.join('/')}): ${stIcoHtml(r.state)} → x${r.chain.length+1}</div>`).join('')
      :'<p>Monte combos recrutando ninjas que persigam os estados do seu time!</p>')+
    `<p class="exp-tip">Dica: vida carrega <b>no osso</b> entre lutas. Escolha rotas com sabedoria!</p>`;
  const go=document.createElement('button');
  go.className='btn'; go.id='expGoMap'; go.textContent='Entrar no Mapa ▶';
  go.onclick=()=>{ expUiMoveId=null; expFinishSetup(run); sfx.ui('confirma'); drawExp(); };
  side.appendChild(go);
  split.appendChild(side);
}

/* ================= MAPA RAMIFICADO (6 ANDARES) ================= */
function expNodePos(node,rowLen){
  const x=62+node.floor*108;
  const spacing=rowLen===1?0:rowLen===2?140:112;
  const y=195+(node.col-(rowLen-1)/2)*spacing;
  return {x,y};
}

function drawExpMap(body,run){
  const avail=expAvailableNodes(run);
  if(!expUiSelNode||!avail.includes(expUiSelNode))expUiSelNode=avail[0]??null;

  const box=document.createElement('div');
  box.className='win exp-panel';
  box.innerHTML=`<h3>Mapa da Expedição · Ascensão ${run.asc}</h3><div class="exp-mapwrap"><div class="parch exp-maparea" id="expMapArea"></div><div class="pnl exp-mapside" id="expMapSide"></div></div>`;
  body.appendChild(box);

  const area=box.querySelector('#expMapArea');
  const posById=new Map();
  for(const row of run.map)for(const n of row)posById.set(n.id,expNodePos(n,row.length));

  // SVG das conexões
  let lines='';
  for(const row of run.map){
    for(const n of row){
      const p1=posById.get(n.id);
      for(const nxtId of n.next){
        const p2=posById.get(nxtId);
        const active=(run.curNodeId===n.id&&avail.includes(nxtId))||(n.visited&&expFindNode(run,nxtId)?.visited);
        lines+=`<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${active?'#d97706':'#7a5230'}" stroke-width="${active?4:2.5}" stroke-dasharray="${active?'':'5 7'}" opacity="${active?1:.55}"/>`;
      }
    }
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 680 390');
  svg.setAttribute('class','exp-svg');
  svg.innerHTML=lines;
  area.appendChild(svg);

  // Rótulos de andar
  for(let f=0;f<EXP_FLOORS;f++){
    const fl=document.createElement('div');
    fl.className='exp-flab';
    fl.style.left=(62+f*108)+'px';
    fl.textContent=f===EXP_FLOORS-1?'Chefe':`Andar ${f+1}`;
    area.appendChild(fl);
  }

  // Nós
  for(const row of run.map){
    for(const n of row){
      const p=posById.get(n.id), meta=EXP_NODE_META[n.type];
      const isAvail=avail.includes(n.id), isCur=run.curNodeId===n.id;
      const b=document.createElement('button');
      b.className=`exp-node t-${n.type}`+(isAvail?' avail':'')+(n.visited?' done':'')+(isCur?' cur':'')+(expUiSelNode===n.id?' sel':'');
      b.style.left=p.x+'px'; b.style.top=p.y+'px';
      b.dataset.nodeId=String(n.id);
      b.dataset.nodeType=n.type;
      b.title=`Andar ${n.floor+1} · ${meta.label}: ${meta.desc}`;
      b.innerHTML=`<b>${meta.short}</b><span>${meta.chip||meta.label}</span>`;
      b.onclick=()=>{
        if(!isAvail)return;
        expUiSelNode=n.id;
        sfx.ui('clique');
        drawExp();
      };
      area.appendChild(b);
    }
  }

  // Painel lateral do nó selecionado
  const side=box.querySelector('#expMapSide');
  const selNode=expUiSelNode!==null?expFindNode(run,expUiSelNode):null;
  if(!selNode){
    side.innerHTML='<h4>Sem caminho disponível</h4>';
    return;
  }
  const meta=EXP_NODE_META[selNode.type];
  let extra='';
  if(['combate','elite','chefe'].includes(selNode.type)){
    const preview=expGenFoe(run,selNode);
    extra=`<div class="exp-foebox"><b>${preview.name}</b><small>${preview.lvl}</small><div class="exp-foelist">${preview.team.map(([id])=>`<span style="color:${N[id].c}">${N[id].name}</span>`).join(' · ')}</div></div>`;
  }
  side.innerHTML=`<h4>Andar ${selNode.floor+1} · ${meta.label}</h4><p>${meta.desc}</p>${extra}`+
    (run.lastLog?`<div class="exp-last">${run.lastLog}</div>`:'');
  const go=document.createElement('button');
  go.className='btn'; go.id='expEnterNodeBtn';
  go.textContent=['combate','elite','chefe'].includes(selNode.type)?'Lutar ▶':'Entrar ▶';
  go.onclick=()=>expNodeClick(selNode.id);
  side.appendChild(go);
}

/* ================= RECOMPENSA DE PERGAMINHOS ================= */
function buildRelicCard(id,btnText,onPick,disabled=false){
  const r=EXP_RELIC_BY_ID[id], rar=EXP_RARITY[r.rarity];
  const card=document.createElement('div');
  card.className=`parch exp-rcard rar-${r.rarity}`;
  card.innerHTML=`<div class="exp-rar" style="color:${rar.color}">${rar.name}</div>
    <h4>${r.name}</h4>
    <p>${r.desc}</p>`;
  const b=document.createElement('button');
  b.className='btn sm'; b.textContent=btnText; b.disabled=disabled;
  b.onclick=onPick;
  card.appendChild(b);
  return card;
}

function drawExpReward(body,run){
  const pend=run.pending;
  const box=document.createElement('div');
  box.className='win exp-panel';
  box.innerHTML=`<h3>Recompensa · +${pend.ryoGain} Ryo</h3>
    <div class="exp-sub">Escolha 1 Pergaminho para fortalecer seu esquadrão durante toda a Expedição (ou pule por +20 Ryo).</div>
    <div class="exp-cards" id="expRewCards"></div>
    <div class="exp-footbtns"><button class="btn sm" id="expSkipRew">Pular (+20 Ryo)</button></div>`;
  body.appendChild(box);
  const grid=box.querySelector('#expRewCards');
  for(const rid of pend.offers){
    grid.appendChild(buildRelicCard(rid,'Pegar Pergaminho',()=>{
      expPickReward(run,rid);
      sfx.ui('desbloqueio');
      drawExp();
    }));
  }
  box.querySelector('#expSkipRew').onclick=()=>{ expSkipReward(run); sfx.ui('clique'); drawExp(); };
}

/* ================= RECRUTAMENTO ================= */
function drawExpRecruit(body,run){
  const pend=run.pending;
  const limit=expMaxTeam(run), full=run.team.length>=limit;
  const box=document.createElement('div');
  box.className='win exp-panel';

  if(!pend.offers.length){
    box.innerHTML=`<h3>Sala de Recruta</h3><p class="exp-sub">Todos os seus ninjas desbloqueados já estão no esquadrão!</p><div class="exp-footbtns"><button class="btn" id="expRecSkip">Receber +25 Ryo e continuar</button></div>`;
    body.appendChild(box);
    box.querySelector('#expRecSkip').onclick=()=>{ expSkipRecruit(run); sfx.ui('confirma'); drawExp(); };
    return;
  }

  if(!pend.selectedId){
    box.innerHTML=`<h3>Recrutar Shinobi (${run.team.length}/${limit})</h3>
      <div class="exp-sub">${full?'Seu time está no limite: recrutar um novo ninja substituirá alguém do time.':'Escolha 1 ninja para se juntar à sua formação.'}</div>
      <div class="exp-cards" id="expRecCards"></div>
      <div class="exp-footbtns"><button class="btn sm" id="expRecSkip">Recusar (+25 Ryo)</button></div>`;
    body.appendChild(box);
    const grid=box.querySelector('#expRecCards');
    for(const id of pend.offers){
      mountNinjaCard(grid,id,full?'Substituir alguém':'Recrutar',()=>{
        pend.selectedId=id; expSaveRun(run); sfx.ui('clique'); drawExp();
      });
    }
    box.querySelector('#expRecSkip').onclick=()=>{ expSkipRecruit(run); sfx.ui('cancela'); drawExp(); };
    return;
  }

  const nid=pend.selectedId;
  box.innerHTML=`<h3>${full?'Substituir quem por ':'Escolha a casa de '}${N[nid].name}</h3><div id="expRecPlace"></div><div class="exp-footbtns"><button class="btn sm" id="expRecBack">◀ Voltar</button></div>`;
  body.appendChild(box);
  const place=box.querySelector('#expRecPlace');
  if(!full){
    mountExpGrid(place,run,{mode:'place',title:'Clique numa casa vazia:',onCell:(r,d)=>{
      expConfirmRecruit(run,nid,r,d); sfx.ui('desbloqueio'); drawExp();
    }});
  }else{
    const list=document.createElement('div'); list.className='exp-replist';
    for(const m of run.team){
      const b=document.createElement('button'); b.className='parch exp-repbtn';
      b.innerHTML=`<b>${N[m.id].name}</b> <small>Casa ${formationCellNumber(m)} · ${m.hp}/${m.max} PV</small><span>Substituir</span>`;
      b.onclick=()=>{ expConfirmRecruit(run,nid,m.row,m.depth,m.id); sfx.ui('desbloqueio'); drawExp(); };
      list.appendChild(b);
    }
    place.appendChild(list);
  }
  box.querySelector('#expRecBack').onclick=()=>{ pend.selectedId=null; expSaveRun(run); drawExp(); };
}

/* ================= ACAMPAMENTO ================= */
function drawExpCamp(body,run){
  const pend=run.pending, asc=expAscCfg(run.asc);
  const aliveHurt=run.team.some(m=>m.hp>0&&m.hp<m.max);
  const deadList=run.team.filter(m=>m.hp<=0);

  const box=document.createElement('div');
  box.className='win exp-panel';
  box.innerHTML=`<h3>Acampamento · Reorganize a Formação Grátis</h3><div class="exp-split" id="expCampSplit"></div>`;
  body.appendChild(box);
  const split=box.querySelector('#expCampSplit');

  mountExpGrid(split,run,{mode:'move',title:'Reorganizar grade 3×3 (grátis aqui)'});

  const side=document.createElement('div');
  side.className='parch exp-side';
  if(pend.meditateOffers){
    side.innerHTML=`<h4>Meditação · Escolha 1 Pergaminho</h4><div class="exp-mini-cards" id="expMedC"></div>`;
    const mc=side.querySelector('#expMedC');
    for(const rid of pend.meditateOffers){
      mc.appendChild(buildRelicCard(rid,'Escolher',()=>{ expCampPickRelic(run,rid); sfx.ui('desbloqueio'); drawExp(); }));
    }
  }else if(pend.done){
    side.innerHTML=`<h4>Descanso concluído</h4><p>${run.lastLog||'Você ainda pode ajustar as casas ao lado antes de partir.'}</p>`;
    const lv=document.createElement('button'); lv.className='btn'; lv.id='expCampLeave'; lv.textContent='Voltar ao Mapa ▶';
    lv.onclick=()=>{ expUiMoveId=null; expLeaveCamp(run); sfx.ui('confirma'); drawExp(); };
    side.appendChild(lv);
  }else{
    side.innerHTML=`<h4>Escolha 1 ação</h4>`;
    const bHeal=document.createElement('button');
    bHeal.className='btn sm'; bHeal.disabled=!aliveHurt;
    bHeal.textContent=`Descansar (+${Math.round(asc.campHeal*100)}% PV vivos)`;
    bHeal.onclick=()=>{ expCampAction(run,'heal'); sfx.ui('confirma'); drawExp(); };
    side.appendChild(bHeal);

    if(deadList.length){
      for(const dm of deadList){
        const bRev=document.createElement('button');
        bRev.className='btn sm';
        bRev.textContent=`Reviver ${N[dm.id].name} (50% PV)`;
        bRev.onclick=()=>{ expCampAction(run,'revive',dm.id); sfx.ui('desbloqueio'); drawExp(); };
        side.appendChild(bRev);
      }
    }else{
      const bRev=document.createElement('button'); bRev.className='btn sm'; bRev.disabled=true; bRev.textContent='Reviver (nenhum caído)';
      side.appendChild(bRev);
    }

    const bMed=document.createElement('button');
    bMed.className='btn sm'; bMed.textContent='Meditar (+1 Pergaminho Comum/Raro)';
    bMed.onclick=()=>{ expCampAction(run,'meditate'); sfx.ui('confirma'); drawExp(); };
    side.appendChild(bMed);

    const bSkip=document.createElement('button');
    bSkip.className='btn sm'; bSkip.textContent='Sair sem ação ▶';
    bSkip.onclick=()=>{ expUiMoveId=null; expLeaveCamp(run); sfx.ui('clique'); drawExp(); };
    side.appendChild(bSkip);
  }
  split.appendChild(side);
}

/* ================= LOJA ================= */
function drawExpShop(body,run){
  const pend=run.pending;
  const box=document.createElement('div');
  box.className='win exp-panel';

  if(pend.recruitingId){
    const nid=pend.recruitingId, limit=expMaxTeam(run), full=run.team.length>=limit;
    box.innerHTML=`<h3>Posicionar Recruta da Loja: ${N[nid].name}</h3><div id="expShopPlace"></div><div class="exp-footbtns"><button class="btn sm" id="expShopBack">Cancelar compra</button></div>`;
    body.appendChild(box);
    const place=box.querySelector('#expShopPlace');
    if(!full){
      mountExpGrid(place,run,{mode:'place',title:'Clique numa casa vazia:',onCell:(r,d)=>{
        expCompleteShopRecruit(run,r,d); sfx.ui('desbloqueio'); drawExp();
      }});
    }else{
      const list=document.createElement('div'); list.className='exp-replist';
      for(const m of run.team){
        const b=document.createElement('button'); b.className='parch exp-repbtn';
        b.innerHTML=`<b>${N[m.id].name}</b> <small>Casa ${formationCellNumber(m)} · ${m.hp}/${m.max} PV</small><span>Substituir</span>`;
        b.onclick=()=>{ expCompleteShopRecruit(run,m.row,m.depth,m.id); sfx.ui('desbloqueio'); drawExp(); };
        list.appendChild(b);
      }
      place.appendChild(list);
    }
    box.querySelector('#expShopBack').onclick=()=>{ pend.recruitingId=null; expSaveRun(run); drawExp(); };
    return;
  }

  box.innerHTML=`<h3>Loja da Estrada · ${run.ryo} Ryo</h3>
    <div class="exp-cards" id="expShopRelics"></div>
    <div class="exp-shopserv" id="expShopServ"></div>
    <div class="exp-footbtns"><button class="btn" id="expShopLeave">Sair da Loja ▶</button></div>`;
  body.appendChild(box);

  const relGrid=box.querySelector('#expShopRelics');
  pend.relics.forEach((it,i)=>{
    const dis=it.sold||run.ryo<it.price;
    relGrid.appendChild(buildRelicCard(it.id,it.sold?'Vendido':`Comprar (${it.price} Ryo)`,()=>{
      expBuyRelic(run,i); sfx.ui('desbloqueio'); drawExp();
    },dis));
  });

  const serv=box.querySelector('#expShopServ');
  // Recruta na loja
  if(pend.recruit){
    const rc=pend.recruit, dis=rc.sold||run.ryo<rc.price;
    const b=document.createElement('button'); b.className='btn sm'; b.disabled=dis;
    b.textContent=rc.sold?'Recruta vendido':`Recrutar ${N[rc.id].name} (${rc.price} Ryo)`;
    b.onclick=()=>{ expBuyRecruitStart(run); sfx.ui('clique'); drawExp(); };
    serv.appendChild(b);
  }
  // Cura na loja
  const hl=pend.heal, canHeal=!hl.sold&&run.ryo>=hl.price&&run.team.some(m=>m.hp>0&&m.hp<m.max);
  const bh=document.createElement('button'); bh.className='btn sm'; bh.disabled=!canHeal;
  bh.textContent=hl.sold?'Poção usada':`Poção +40% PV vivos (${hl.price} Ryo)`;
  bh.onclick=()=>{ expBuyHeal(run); sfx.ui('confirma'); drawExp(); };
  serv.appendChild(bh);

  // Reviver na loja
  const rv=pend.revive, dead=run.team.filter(m=>m.hp<=0);
  if(dead.length&&!rv.sold){
    for(const dm of dead){
      const br=document.createElement('button'); br.className='btn sm'; br.disabled=run.ryo<rv.price;
      br.textContent=`Reviver ${N[dm.id].name} (${rv.price} Ryo)`;
      br.onclick=()=>{ expBuyRevive(run,dm.id); sfx.ui('desbloqueio'); drawExp(); };
      serv.appendChild(br);
    }
  }else{
    const br=document.createElement('button'); br.className='btn sm'; br.disabled=true;
    br.textContent=rv.sold?'Erva usada':`Reviver (${rv.price} Ryo · sem caídos)`;
    serv.appendChild(br);
  }

  box.querySelector('#expShopLeave').onclick=()=>{ expLeaveShop(run); sfx.ui('clique'); drawExp(); };
}

/* ================= EVENTO ================= */
function drawExpEvent(body,run){
  const pend=run.pending;
  const ev=EXP_EVENTS.find(e=>e.id===pend.eventId)||EXP_EVENTS[0];
  const box=document.createElement('div');
  box.className='win exp-panel';
  box.innerHTML=`<h3>Evento · ${ev.title}</h3><div class="parch exp-evbox"><p class="exp-evtxt">${ev.text}</p><div class="exp-evacts" id="expEvActs"></div></div>`;
  body.appendChild(box);
  const acts=box.querySelector('#expEvActs');

  if(pend.resolved){
    acts.innerHTML=`<div class="exp-evres">${pend.resultText}</div>`;
    const go=document.createElement('button'); go.className='btn'; go.id='expEvNext'; go.textContent='Continuar no Mapa ▶';
    go.onclick=()=>{ expLeaveEvent(run); sfx.ui('confirma'); drawExp(); };
    acts.appendChild(go);
    return;
  }

  for(const ch of ev.choices){
    const disabled=(ev.id==='mercador_mascarado'&&ch.id==='comprar'&&run.ryo<50)||(ev.id==='mercador_mascarado'&&ch.id==='trocar'&&!run.relics.length);
    const b=document.createElement('button');
    b.className='exp-evbtn'; b.disabled=disabled;
    b.innerHTML=`<b>${ch.label}</b><small>${ch.detail}</small>`;
    b.onclick=()=>{
      const res=expResolveEvent(run,ch.id);
      if(!res)return;
      if(res.action==='battle'){ sfx.ui('confirma'); expLaunchBattle(res.foe); }
      else{ sfx.ui('confirma'); drawExp(); }
    };
    acts.appendChild(b);
  }
}

/* ================= FIM DE RUN ================= */
function drawExpFinish(body,run){
  const won=run.phase==='victory';
  const box=document.createElement('div');
  box.className='win exp-panel';
  box.innerHTML=`<h3>${won?'Expedição Concluída!':'Expedição Encerrada'}</h3>
    <div class="parch exp-finbox">
      <p><b>${won?'Vitória total!':'Seu esquadrão caiu no caminho.'}</b> · Ascensão ${run.asc} · Andar ${run.floor}/${EXP_FLOORS} · Semente #${run.seed}</p>
      <p>Combates vencidos: <b>${run.stats.fights}</b> (Elites: <b>${run.stats.elites}</b>) · Ryo acumulado: <b>${run.stats.ryoEarned}</b> · Pergaminhos: <b>${run.relics.length}</b></p>
      <div class="exp-rbadges">${run.relics.map(expRelicBadgeHtml).join('')||'<span>Nenhum pergaminho coletado.</span>'}</div>
    </div>
    <div class="exp-footbtns" id="expFinBtns"></div>`;
  body.appendChild(box);
  const fb=box.querySelector('#expFinBtns');
  const bNew=document.createElement('button'); bNew.className='btn'; bNew.textContent='Voltar ao Lobby';
  bNew.onclick=()=>{ expRun=null; expSaveRun(null); sfx.ui('confirma'); drawExp(); };
  const bHub=document.createElement('button'); bHub.className='btn sm'; bHub.textContent='Menu principal';
  bHub.onclick=()=>{ expRun=null; expSaveRun(null); sfx.ui('clique'); show('sHub'); };
  fb.appendChild(bNew); fb.appendChild(bHub);
}
