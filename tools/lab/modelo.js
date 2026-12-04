// tools/lab/modelo.js — Gravador do Laboratório: MODELO PURO (sem DOM, sem relógio, sem sorteio).
// Guarda a cena gravada e responde "onde está cada ator no instante t". A tela (gravador.js) só lê daqui.
// Mesma cena + mesmo t = mesmo resultado, sempre (teste: node tools/lab/test_modelo.js).
//
// Formato da cena (JSON exportado, lido por tools/lab/resumo.py):
//   atores:  [{id, ninja, lado:'p'|'e', fila, prof, x, y, flip}]   x,y = pé na posição de luta (pos() do jogo)
//   trilhas: {atorId: [amostra...]} ordenadas por t (ms da linha do tempo)
//     amostra = {t, x, y, h, anim, af, f, modo:'anim'|'quadro', animT0, flip, arrasto, salto?}
//       x,y = pé NO CHÃO (sombra); h = altura no ar em px (0 = no chão; Shift no gravador). Na tela o corpo fica em y-h
//       anim/af/f: nome da anim do jogo, passo na sequência (u.af) e quadro do atlas (u.frame); são a mesma regra do drawFrame
//       modo 'anim' = a anim toca sozinha desde animT0; 'quadro' = quadro segurado
//       arrasto = o mouse estava segurando o ator; salto = reposicionado com a gravação pausada (corte, não movimento)
//   marcas:  [{t, tipo:'contato'|'nota', ator, texto}]
//   tomadas: [{n, ator, t0, t1, velRec, amostras, em}]   histórico de cada passada de gravação (punch-in)
(function(raiz){
"use strict";
const FORMATO='formacao-shinobi/lab-gravador', VERSAO=1;

function novaCena({atores, jogoVersao='?', nome='', bg='sakura'}){
  return {formato:FORMATO, versao:VERSAO, nome, criado:new Date().toISOString(), jogoVersao, bg,
    palco:{w:1152,h:648}, atores:atores.map(a=>({...a})), trilhas:{}, marcas:[], tomadas:[]};
}

const clona=c=>JSON.parse(JSON.stringify(c));

// passo e quadro de uma anim (tupla do SH do jogo: [linha, col0, quadros, repete, fps, próxima, pingpong, seq, escala, ox])
// depois de `ms` tocando. Não repete = para no último passo (decisão do dono, 03/12/2026).
// seqN vem do jogo (sprites.js) pra não existir uma segunda cópia da regra.
function passoAnim(a, ms, seqN){
  const n=seqN(a), i=Math.floor(Math.max(0,ms)*a[4]/1000);
  const af=a[3]?i%n:Math.min(i,n-1);
  return {af, f:quadroDoPasso(a,af)};
}
// mesma conta do drawFrame (sprites.js): seq manda; sem seq, pingpong volta pelos quadros
const quadroDoPasso=(a,af)=>a[7]?a[7][af]:af<a[2]?af:2*a[2]-2-af;

// índice da última amostra com t <= alvo (-1 se nenhuma)
function ultimaAte(tr, t){
  let lo=0, hi=tr.length-1, r=-1;
  while(lo<=hi){ const m=(lo+hi)>>1; if(tr[m].t<=t){ r=m; lo=m+1; } else hi=m-1; }
  return r;
}

// estado do ator no instante t. `base(ator,t)` dá a pose de quem ainda não foi gravado (idle no lugar).
// Entre duas amostras a posição é interpolada; o quadro é o da amostra anterior (foi o que estava na tela).
// Depois da última amostra, o ator fica parado nela.
function estadoEm(cena, atorId, t, base){
  const ator=cena.atores.find(a=>a.id===atorId), tr=cena.trilhas[atorId];
  const i=tr?ultimaAte(tr,t):-1;
  if(i<0)return {...base(ator,t), base:true};
  const s=tr[i], p=tr[i+1];
  let x=s.x, y=s.y, h=s.h||0;
  if(p&&!p.salto&&p.t>s.t){ const k=(t-s.t)/(p.t-s.t); x=s.x+(p.x-s.x)*k; y=s.y+(p.y-s.y)*k; h+=((p.h||0)-h)*k; }
  return {x, y, h, anim:s.anim, af:s.af, f:s.f, flip:s.flip, modo:s.modo, animT0:s.animT0, base:false};
}

// punch-in: troca o trecho [t0,t1] da trilha pelas amostras novas (o resto da trilha fica)
function gravaTrecho(cena, atorId, novas, t0, t1, velRec){
  const velha=cena.trilhas[atorId]||[];
  const fica=velha.filter(s=>s.t<t0||s.t>t1);
  const tr=fica.concat(novas.map(s=>({...s})));
  tr.sort((a,b)=>a.t-b.t);   // sort estável: amostras de mesmo t (salto) mantêm a ordem em que foram gravadas
  cena.trilhas[atorId]=tr;
  cena.tomadas.push({n:cena.tomadas.length+1, ator:atorId, t0, t1, velRec, amostras:novas.length, em:new Date().toISOString()});
}

function apagaTrilha(cena, atorId){
  delete cena.trilhas[atorId];
  cena.marcas=cena.marcas.filter(m=>m.ator!==atorId);
}

function marca(cena, m){ cena.marcas.push({t:m.t, tipo:m.tipo, ator:m.ator, texto:m.texto||''}); cena.marcas.sort((a,b)=>a.t-b.t); }

function duracao(cena){
  let d=0;
  for(const tr of Object.values(cena.trilhas))if(tr.length)d=Math.max(d,tr[tr.length-1].t);
  for(const m of cena.marcas)d=Math.max(d,m.t);
  return d;
}

// lista de problemas (vazia = cena válida). Usada ao importar e nos testes.
function valida(cena){
  const e=[];
  if(!cena||cena.formato!==FORMATO)return ['não é uma cena do gravador ('+FORMATO+')'];
  if(cena.versao!==VERSAO)e.push('versão '+cena.versao+' (esperado '+VERSAO+')');
  if(!Array.isArray(cena.atores))return e.concat('sem atores');
  const ids=new Set(cena.atores.map(a=>a.id));
  if(ids.size!==cena.atores.length)e.push('ator repetido');
  for(const [id,tr] of Object.entries(cena.trilhas||{})){
    if(!ids.has(id)){ e.push('trilha de ator inexistente: '+id); continue; }
    for(let i=0;i<tr.length;i++){
      const s=tr[i];
      if(![s.t,s.x,s.y,s.af,s.f,s.h??0].every(Number.isFinite)||(s.h??0)<0){ e.push(id+': amostra '+i+' com número inválido'); break; }
      if(i&&s.t<tr[i-1].t){ e.push(id+': amostras fora de ordem em '+i); break; }
      if(typeof s.anim!=='string'){ e.push(id+': amostra '+i+' sem anim'); break; }
    }
  }
  for(const m of cena.marcas||[])if(!Number.isFinite(m.t)||!ids.has(m.ator))e.push('marca inválida em t='+m.t);
  return e;
}

const LabModelo={FORMATO, VERSAO, novaCena, clona, passoAnim, quadroDoPasso, ultimaAte, estadoEm, gravaTrecho, apagaTrilha, marca, duracao, valida};
if(typeof module!=='undefined'&&module.exports)module.exports=LabModelo; else raiz.LabModelo=LabModelo;
})(typeof globalThis!=='undefined'?globalThis:this);
