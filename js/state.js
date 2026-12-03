// state.js — estado da batalha e posições
"use strict";
let U=null, chakra, round, autoP=false, maxCombo, foe, hitsR={p:0,e:0}, curSide='p', mark=null, fieldA=null;   // fieldA: campo ativo {side,rounds} (Noite de Névoa)
let expB=null, expChaseCk=false;   // expB: combate de Expedição ativo (null fora da Expedição)
let battleRandom=()=>Math.random();
// semente opcional pra repetir lutas (balanceamento, replays): abrir com ?seed=123. Sem o parâmetro, segue sorte normal (Math.random). Toda a lógica sorteia por battleRandom; o Math.random sobra só nos efeitos visuais.
const SEED_URL=(()=>{ if(typeof location==='undefined'||typeof URLSearchParams==='undefined')return null;   // Node (testes da regra) não tem URL
  const v=new URLSearchParams(location.search).get('seed'); return v!==null&&v!==''&&Number.isFinite(Number(v))?Number(v)>>>0:null; })();
function seededRandom(seed){
  let state=seed>>>0;
  return ()=>{
    state=(state+0x6D2B79F5)>>>0;
    let value=Math.imul(state^(state>>>15),state|1);
    value^=value+Math.imul(value^(value>>>7),value|61);
    return ((value^(value>>>14))>>>0)/4294967296;
  };
}
const all=()=>[...U.p,...U.e,...U.clones];
function mkUnit(id,side,slot,row,depth,m,d=N[id]){
  const hp=Math.round(d.hp*m);
  return {id,off:{x:0,y:0},d,side,slot,row,depth,max:hp,hp,atk:d.atk*m,def:d.def,cd:0,armedSkill:null,chaseUsed:false,comboUsed:false,stunned:false,shield:0,shM:0,shR:0,nc:0,dot:null,alive:true,state:null};
}
function iniciaCombate(missao,formacao){
  foe=missao;
  U={
    p:formacao.map((u,i)=>{ const unit=mkUnit(u.id,'p',i,u.row,u.depth,1); if(Number.isFinite(u.hp))unit.hp=Math.max(1,Math.min(unit.max,Math.round(u.hp))); return unit; }),
    e:foe.team.map(([id,row,depth,mod],i)=>{ const unit=mkUnit(id,'e',i,row,depth,foe.mult); if(mod?.hp){ unit.max=unit.hp=Math.round(unit.max*mod.hp); } if(mod?.atk)unit.atk*=mod.atk; return unit; }),
    clones:[]
  };
  chakra={p:CHAKRA_START,e:CHAKRA_START};
  round=0; maxCombo=0; hitsR={p:0,e:0}; curSide='p'; chainOpenJ=false; expChaseCk=false;
  fieldA=null; mark=null;
  if(acad)acad.done=false;
  if(prova)provaApply();
  if(expB&&typeof expApplyStart==='function')expApplyStart();
}
const team=s=>U[s].concat(U.clones.filter(u=>u.side===s)), foes=u=>team(u.side==='p'?'e':'p').filter(x=>x.alive);
const livingClones=u=>U.clones.filter(c=>c.owner===u&&c.alive);
function summonClones(owner,sk){
  const group=livingClones(owner), side=team(owner.side);
  for(const c of group){ c.expires=round+sk.duration; c.hp=c.max; mostra(c); }
  const rows=[owner.row,...[0,1,2].filter(r=>r!==owner.row)];
  for(const depth of [0,1,2])for(const row of rows){
    if(group.length===sk.clones)return group;
    if(side.some(u=>u.alive&&u.row===row&&u.depth===depth))continue;
    const d={name:'Clone de vento',el:owner.d.el,c:owner.d.c,size:.78,
      normal:{name:'Palma de Vento',target:'front',mult:1},
      hp:Math.round(owner.max*.35),atk:owner.atk*.35,def:owner.def,dodge:owner.d.dodge};
    const c=mkUnit('utsushic',owner.side,owner.slot,row,depth,1,d);
    c.owner=owner; c.summonedRound=round; c.expires=round+sk.duration; U.clones.push(c); group.push(c); side.push(c);
    BUS.emit('nasce',{c}); mostra(c);   // a tela monta o clone quando tocar (telaOn 'nasce')
  }
  return group;
}
// clone some (regra): morto, sem estado, sai da marca; a tela anima o sumiço (telaOn 'some'). Sai de U.clones só em recolheClones
function vanishClone(c){
  const wasMark=mark===c;
  c.alive=false; c.hp=0; c.dot=null; c.state=null; limpaChamas(c);
  if(wasMark)mark=null;
  BUS.emit('some',{c,wasMark}); mostra(c);
}
function cell(row,depth){return{x:[470,370,270][depth]+(1-row)*16,y:[424,478,532][row]};}   // casa no campo de BATALHA (pos em state.js)
const BATTLE_GAP=14;   // cada time recua um pouco da linha do meio: mais espaço entre os ninjas na luta (a Formação não muda)
function pos(u){const c=cell(u.row,u.depth); return{x:u.side==='p'?c.x-BATTLE_GAP:1152-c.x+BATTLE_GAP,y:c.y};}

// Somente campos que a regra altera. As unidades mantêm a identidade e a tela
// mantém seus próprios campos (pose, nós DOM, posição interpolada e cópia da HUD).
const CAMPOS_COMBATE=[
  'hp','cd','armedSkill','chaseUsed','comboUsed','stunned','shield','shM','shR',
  'nc','subRound','dot','alive','state','seal','blind','sleep','burn','burnDmg','chg','power','solto','sR','expires'
];
function capturaCombate(){
  const unidades=all().map(u=>[u,CAMPOS_COMBATE.map(k=>k==='dot'&&u.dot?{...u.dot}:u[k])]);
  return {unidades,clones:U.clones.slice(),chakra:{...chakra},round,maxCombo,
    hitsR:{...hitsR},curSide,mark,fieldA:fieldA&&{...fieldA},chainOpenJ,expChaseCk,desafio:acad?.done};
}
function restauraCombate(foto){
  for(const [u,valores] of foto.unidades)CAMPOS_COMBATE.forEach((k,i)=>{
    u[k]=k==='dot'&&valores[i]?{...valores[i]}:valores[i];
  });
  U.clones=foto.clones.slice();
  ({round,maxCombo,curSide,mark,chainOpenJ,expChaseCk}=foto);
  chakra={...foto.chakra};
  hitsR={...foto.hitsR};
  fieldA=foto.fieldA&&{...foto.fieldA};
  if(acad)acad.done=foto.desafio;
}
