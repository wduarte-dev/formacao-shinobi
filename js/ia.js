// IA inimiga por pontuação (lógica pura, sem DOM/som/tempo; roda depois de regra.js e usa o escopo global dela).
// Cada ação/alvo ganha uma NOTA; a dificuldade da missão (foe.ai, 0..1) vira RUÍDO na nota: ai=1 joga sempre a melhor, ai baixo erra mais.
// Só vale pro lado inimigo ('e'); o Auto do jogador continua como era. Ganchos: wants() e pick() em regra.js.
const IA_LIMIAR=.9;         // nota mínima pra gastar o jutsu (base 1 = como era com ai=1)
const IA_RUIDO=1.2;         // amplitude máxima do ruído do jutsu em ai=0
const iaRuido=(ai,amp)=>(battleRandom()*2-1)*(1-Math.min(1,Math.max(0,ai)))*amp;
const iaDanoEst=(a,t,mult,el)=>damageRoll(atkOf(a),defOf(t),elemMul(a,t,el),1,1,mult,1,.5);
const iaMata=(a,t,mult,el)=>iaDanoEst(a,t,mult,el)>=t.hp+t.shield;

// Notas do jutsu. Retorna true se vale armar agora.
function iaQuerJutsu(u,j,ai){
  const fs=foes(u).filter(t=>t.alive);
  if(!fs.length||!(ai>0))return false;   // ai 0 = missão em que o inimigo nunca usa jutsu
  if(j.target==='allies'||j.target==='self')return battleRandom()<ai;   // buff/escudo: sem alvo inimigo pra pontuar, segue o sorteio antigo
  const el=j.el||u.d.el, mult=j.mult||1;
  let nota=1+(chakra[u.side]>=100?.5:0);   // chakra no teto: segurar não rende nada
  nota+=2*(fs.reduce((s,t)=>s+elemMul(u,t,el)-1,0)/fs.length);   // vantagem/desvantagem média do elemento
  if(fs.some(t=>iaMata(u,t,mult,el)))nota+=.6;                   // dá pra finalizar
  if(j.dispel||j.breakAll){ if(fieldA)nota+=fieldA.side!==u.side?.8:-.8; }   // dissipar campo do outro lado vale; dissipar o próprio, não
  if(j.cause)nota+=.2;                                           // abre perseguição
  return nota+iaRuido(ai,IA_RUIDO)>=IA_LIMIAR;
}

// Escolha de alvo do inimigo entre os da fileira mais próxima (mesmo alcance de antes). Retorna undefined = deixa o pick() antigo decidir.
function iaAlvo(u,mode,isJ,fs){
  if(u.side!=='e'||(mode!=='front'&&mode!=='row'))return undefined;
  let cand=[];
  for(const r of [0,1,2].sort((a,b)=>Math.abs(a-u.row)-Math.abs(b-u.row))){ cand=fs.filter(x=>x.row===r); if(cand.length)break; }
  if(cand.length<2)return undefined;
  const ai=foe?.ai??1, mult=(isJ?u.d.jutsu?.mult:u.d.normal?.mult)||1;
  let best=null, bs=-1e9;
  for(const t of cand){
    const s=2*(elemMul(u,t,u.d.el)-1)+(iaMata(u,t,mult,u.d.el)?1.2:0)+.8*(1-t.hp/t.max)+(t.d.jutsu?.heal?.3:0)+iaRuido(ai,1);
    if(s>bs){ bs=s; best=t; }
  }
  return best;
}
