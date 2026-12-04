// sprites.js — atlas/animações (SH, V2), atores, loop de animação (tick)
"use strict";
// SPR[id] = imagem do atlas; SH[id] = célula, âncora dos pés, tamanho do atlas, fator k e tabela de anims
// (anim: nome -> [linha, coluna inicial, quadros, repete, fps, próxima, pingpong]). Todos vêm do registro V2 abaixo.
const SPR={}, SH={};
// atlas v2 (pipeline tools/sprites, gerado de out/<ninja>_atlas.json): nome:[linha, quadros, fps, loop, pingpong, seq?]
// seq (opcional) = ordem dos quadros, repetindo os que devem durar mais (ex.: o Gigante de Pedra do Iwao fica ~2,5s na tela)
// hd = centro do rosto no quadro do idle (enquadra retratos e o corte do jutsu)
const V2={
 kaen:{hd:[96,54],W:3072,H:3200,a:{idle:[0,44,12,1,0],hurt:[2,23,24,0,0,[1,2,3,4,5,6,7,8],0,12],launched:[4,24,12,0,0,null,0,3],knockdown:[5,14,12,0,0,null,12,11],attack:[6,28,24,0,0,[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,20,21,21,22,22,23,23,24,24,25,25,26,26,27,27],0,9],strong:[8,40,24,0,0,[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,21,22,22,23,23,24,24,25,25,26,26,27,27,28,28,29,29,30,30,31,31,32,32,33,33,34,34,35,35,36,36,37,37,38,38,39,39],30,5],jutsu:[10,47,12,0,0,null,0,13],chase:[13,4,12,0,0,null,0,12],rise:[14,8,24,0,0],meteor:[14,11,24,0,0,null,0,8],landing:[15,11,24,0,0,[0,0,1,1,2,2,3,3,4,5,6,7,8,9,10],0,3],guard:[15,12,12,0,0,null,0,14],victory:[16,29,12,0,0,null,0,10],entrada:[18,24,12,0,0,null,0,7],knockback:[2,23,12,0,0,[3,4,5,6,7,8,9,10],0,12],hop:[18,24,16,0,0,[3,1,3],0,7],dodge:[18,24,14,0,0,[3,1,3],0,7],seals:[10,47,12,0,0,[20,20,20,20,20,20,20,20],0,13],stun:[0,44,8,1,0],buff:[0,44,12,0,0]}},
 mizuha:{hd:[91,66],W:3072,H:1600,a:{idle:[0,50,20,1,0],entrada:[3,6,10,0,0,null,0,2],attack:[3,32,40,0,0,null,0,8],jutsu:[5,39,24,0,0,null,0,8],dano:[7,24,24,0,0,null,0,15],hop:[9,3,16,0,0,null,0,7],guard:[0,50,8,0,0,[0,0,0,0]],dodge:[9,3,14,0,0,null,0,7],hurt:[7,24,24,0,0,[2,3,4,5,6,6,6],0,15],seals:[5,39,12,0,0,[10,10,10,10,10,10,10,10],0,8],buff:[5,39,10,0,0,[10,10,10,10,10],0,8],stun:[0,50,8,1,0],victory:[0,50,8,1,1,[0]],defeat:[7,24,8,0,0,[6],0,15],knockback:[7,24,10,0,0,[4,6],0,15],launched:[7,24,10,0,0,[4,6],0,15],knockdown:[7,24,8,0,0,[6,8],0,15],chase:[3,32,40,0,0,null,0,8],chaseUp:[5,39,24,0,0,[26,28,30,32,34,36,38,38,38,38,38,38],0,8]}},
 raiden:{hd:[102,68],H:2080,a:{idle:[0,6,6,1,1],attack:[0,8,12,0,0,null,0,6],strong:[1,7,12,0,0,null,0,6],guard:[2,4,8,0,0,null,0,5],seals:[3,6,12,0,0,null,0,1],jutsu:[3,8,12,0,0,null,0,7],buff:[4,7,10,0,0,null,0,7],stun:[5,4,8,1,0,null,0,6],victory:[6,7,8,1,0,null,0,2],defeat:[7,7,8,0,0,null,0,1],knockback:[8,8,10,0,0],launched:[9,8,10,0,0],knockdown:[10,8,8,0,0],chase:[11,8,12,0,0],hurt:[12,3,10,0,0],dodge:[12,5,12,0,0,null,0,3]}},
 iwao:{hd:[98,69],W:3072,H:2240,a:{idle:[0,50,20,1,0],entrada:[3,6,10,0,0,null,0,2],attack:[3,31,40,0,0,null,0,8],strong:[5,39,36,0,0,null,0,7],jutsu:[7,39,24,0,0,[16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38],0,14],chase:[10,20,20,0,0,null,0,5],dano:[11,24,14,0,0,null,0,9],trip:[13,6,10,0,0,null,0,1],guard:[0,50,8,0,0,[0,0,0,0]],hop:[3,6,16,0,0,[3,0,3],0,2],dodge:[3,6,14,0,0,[3,0,3],0,2],hurt:[11,24,14,0,0,[0,1,2,3,4,5],0,9],knockback:[11,24,10,0,0,[6,7,8,9,10,11],0,9],launched:[11,24,10,0,0,[12,13,14,15,16,17],0,9],knockdown:[11,24,8,0,0,[20,21,22,23],0,9],seals:[7,39,14,0,0,[0,2,4,6,8,10,12,14,16,16,16,16],0,14],buff:[7,39,10,0,0,[32,32,32,32,32],0,14],stun:[0,50,8,1,0],victory:[0,50,8,1,1,[0]],defeat:[11,24,8,0,0,[23],0,9]}},
 fuuka:{hd:[99,65],H:2080,a:{idle:[0,6,6,1,1],attack:[0,7,12,0,0,null,0,6],strong:[1,7,12,0,0,null,0,5],guard:[2,4,8,0,0,null,0,4],hurt:[3,3,10,0,0],dodge:[3,7,12,0,0,null,0,3],seals:[4,6,12,0,0,null,0,2],jutsu:[5,8,12,0,0],buff:[6,5,10,0,0],stun:[6,4,8,1,0,null,0,5],victory:[7,6,8,1,0,null,0,1],defeat:[7,7,8,0,0,null,0,7],knockback:[8,8,10,0,0,null,0,6],launched:[9,8,10,0,0,null,0,6],knockdown:[10,8,8,0,0,null,0,6],chase:[11,8,12,0,0,null,0,6]}},
 hiyori:{hd:[98,63],H:2080,a:{idle:[0,8,6,1,1],attack:[1,8,12,0,0],strong:[2,7,12,0,0],guard:[2,4,8,0,0,null,0,7],hurt:[3,3,10,0,0,null,0,3],dodge:[3,6,12,0,0,null,0,6],seals:[4,6,12,0,0,null,0,4],jutsu:[5,6,12,0,0,null,0,2],buff:[6,5,10,0,0],stun:[6,4,8,1,0,null,0,5],victory:[7,6,8,1,0,null,0,1],defeat:[7,8,8,0,0,null,0,7],knockback:[8,8,10,0,0,null,0,7],launched:[9,8,10,0,0,null,0,7],knockdown:[10,8,8,0,0,null,0,7],chase:[11,8,12,0,0,null,0,7]}},
 mayoi:{hd:[85,65],H:2240,a:{idle:[0,6,6,1,1],attack:[0,7,12,0,0,null,0,6],strong:[1,7,12,0,0,null,0,5],guard:[2,4,8,0,0,null,0,4],hurt:[3,3,10,0,0],dodge:[3,8,12,0,0,null,0,3],seals:[4,6,12,0,0,null,0,3],jutsu:[5,8,12,0,0,null,0,1],buff:[6,6,10,0,0,null,0,1],stun:[6,4,8,1,0,null,0,7],victory:[7,6,8,1,0,null,0,3],defeat:[8,8,8,0,0,null,0,1],knockback:[9,8,10,0,0,null,0,1],launched:[10,8,10,0,0,null,0,1],knockdown:[11,8,8,0,0,null,0,1],chase:[12,8,12,0,0,null,0,1]}},
 doku:{hd:[100,69],H:2080,a:{idle:[0,6,6,1,1],attack:[0,7,12,0,0,null,0,6],strong:[1,7,12,0,0,null,0,5],guard:[2,4,8,0,0,null,0,4],hurt:[3,3,10,0,0],dodge:[3,6,12,0,0,null,0,3],seals:[4,6,12,0,0,null,0,1],jutsu:[4,6,12,0,0,null,0,7],buff:[5,6,10,0,0,null,0,5],stun:[6,4,8,1,0,null,0,3],victory:[6,6,8,1,0,null,0,7],defeat:[7,8,8,0,0,null,0,5],knockback:[8,6,10,0,0,null,0,5],launched:[9,8,10,0,0,null,0,3],knockdown:[10,8,8,0,0,null,0,3],chase:[11,8,12,0,0,null,0,3]}},
 poko:{hd:[108,50],H:2240,a:{idle:[0,5,6,1,1],attack:[0,7,12,0,0,null,0,5],strong:[1,7,12,0,0,null,0,4],guard:[2,4,8,0,0,null,0,3],hurt:[2,3,10,0,0,null,0,7],dodge:[3,6,12,0,0,null,0,2],seals:[4,7,12,0,0],jutsu:[4,8,12,0,0,null,0,7],buff:[5,7,10,0,0,null,0,7],stun:[6,4,8,1,0,null,0,6],victory:[7,7,8,1,0,null,0,2],defeat:[8,8,8,0,0,null,0,1],knockback:[9,8,10,0,0,null,0,1],launched:[10,8,10,0,0,null,0,1],knockdown:[11,8,8,0,0,null,0,1],chase:[12,8,12,0,0,null,0,1]}},
 kazan:{hd:[82,63],H:1920,a:{idle:[0,6,4,1,1,[0,0,0,1,1,2,3,3,4,5,5]],walk:[0,8,12,1,0,null,0,6],dash:[1,7,12,0,0,null,0,6],sit:[2,8,10,0,0,null,0,5],attack:[3,6,10,0,0,null,0,5],attackB:[4,6,10,0,0,[0,1,2,3,3,4,5],0,3],attackC:[5,6,10,0,0,null,0,1],seals:[5,6,12,0,0,null,0,7],jutsu:[6,8,12,0,0,null,0,5],fireball:[7,6,9,0,0,[0,1,2,3,3,4,5],0,5],guard:[8,4,8,0,0,null,0,3],hurt:[8,3,10,0,0,null,0,7],stun:[9,4,8,1,0,null,0,2],victory:[9,6,8,1,0,null,0,6],defeat:[10,8,8,0,0,null,0,4]}},
 utsushic:{hd:[96,55],H:480,a:{idle:[0,6,6,1,1],attack:[0,6,14,0,0,null,0,6],hurt:[1,3,10,0,0,null,0,4],vanish:[1,8,12,0,0,null,0,7]}},
 utsushi:{hd:[96,55],W:3072,H:1760,a:{idle:[0,11,12,1,1],entrada:[0,6,10,0,0,null,0,11],attack:[1,11,28,0,0,null,0,1],attackB:[1,11,28,0,0,null,0,12],attackC:[2,11,28,0,0,null,0,7],strong:[3,13,24,0,0,null,0,2],seals:[3,11,24,0,0,null,0,15],jutsu:[4,15,24,0,0,null,0,10],hurt:[5,5,20,0,0,null,0,9],guard:[5,4,8,0,0,null,0,14],buff:[6,6,10,0,0,null,0,2],stun:[6,4,8,1,0,null,0,8],victory:[6,6,8,1,0,null,0,12],defeat:[7,8,8,0,0,null,0,2],knockback:[7,8,10,0,0,null,0,10],launched:[8,8,10,0,0,null,0,2],knockdown:[8,8,8,0,0,null,0,10],chase1:[9,6,12,0,0,null,0,2],chase2:[9,6,14,0,0,null,0,8],chase3:[9,6,12,0,0,null,0,14],hop:[0,6,16,0,0,[3,0,3],0,11],dodge:[0,6,14,0,0,[3,0,3],0,11]}},
 keshin:{hd:[102,72],W:3072,H:1760,a:{idle:[0,11,12,1,1],entrada:[0,6,10,0,0,null,0,11],attack:[1,11,28,0,0,null,0,1],attackB:[1,11,28,0,0,null,0,12],attackC:[2,11,28,0,0,null,0,7],strong:[3,13,24,0,0,null,0,2],seals:[3,11,24,0,0,null,0,15],jutsu:[4,15,24,0,0,null,0,10],hurt:[5,5,20,0,0,null,0,9],guard:[5,4,8,0,0,null,0,14],buff:[6,6,10,0,0,null,0,2],stun:[6,4,8,1,0,null,0,8],victory:[6,6,8,1,0,null,0,12],defeat:[7,8,8,0,0,null,0,2],knockback:[7,8,10,0,0,null,0,10],launched:[8,8,10,0,0,null,0,2],knockdown:[8,8,8,0,0,null,0,10],chase1:[9,6,12,0,0,null,0,2],chase2:[9,6,14,0,0,null,0,8],chase3:[9,6,12,0,0,null,0,14],hop:[0,6,16,0,0,[3,0,3],0,11],dodge:[0,6,14,0,0,[3,0,3],0,11]}},
 mestre:{hd:[102,72],H:2560,a:{idle:[0,6,6,1,1],attack:[0,6,14,0,0,null,0,6],attackB:[1,6,14,0,0,null,0,4],attackC:[2,6,14,0,0,null,0,2],strong:[3,7,12,0,0],guard:[3,4,8,0,0,null,0,7],hurt:[4,3,10,0,0,null,0,3],dodge:[4,6,12,0,0,null,0,6],seals:[5,6,12,0,0,null,0,4],jutsu:[6,8,12,0,0,null,0,2],buff:[7,6,10,0,0,null,0,2],stun:[8,4,8,1,0],victory:[8,6,8,1,0,null,0,4],defeat:[9,8,8,0,0,null,0,2],knockback:[10,8,10,0,0,null,0,2],launched:[11,8,10,0,0,null,0,2],knockdown:[12,8,8,0,0,null,0,2],chase1:[13,6,12,0,0,null,0,2],chase2:[14,6,14,0,0],chase3:[14,6,12,0,0,null,0,6]}},
 vulto:{hd:[97,39],W:3072,H:1760,a:{idle:[0,54,8,1,0],entrada:[4,27,24,0,0],attack:[6,27,24,0,0],hurt:[8,14,24,0,0],launched:[9,16,12,0,0],knockdown:[10,7,8,0,0],knockback:[8,14,14,0,0],hop:[4,27,16,0,0,[8,1,8]],dodge:[4,27,14,0,0,[8,1,8]],guard:[0,54,8,0,0,[0,0,0,0]],stun:[0,54,8,1,0],seals:[0,54,8,0,0,[0]],jutsu:[0,54,8,0,0,[0]]}},
 yugami:{hd:[102,44],W:3072,H:1280,a:{idle:[0,11,12,1,1],entrada:[0,6,10,0,0,null,0,11],attack:[1,23,24,0,0,null,0,1],strong:[2,13,24,0,0,null,0,8],seals:[3,11,24,0,0,null,0,5],chase:[4,31,24,0,0],stun:[5,4,8,1,0,null,0,15],knockback:[6,8,10,0,0,null,0,3],launched:[6,8,10,0,0,null,0,11],knockdown:[7,8,8,0,0,[0,1,2,3,6,7],0,3],guard:[7,4,8,0,0,null,0,11],hop:[0,6,16,0,0,[3,0,3],0,11],dodge:[0,6,14,0,0,[3,0,3],0,11],jutsu:[3,11,24,0,0,[0,1,2,3,4,5,6,7,8,9,10],0,5]}},
 yugamir:{hd:[105,44],W:3072,H:1440,a:{idle:[0,11,12,1,1],entrada:[0,6,10,0,0,null,0,11],attack:[1,23,24,0,0,null,0,1],strong:[2,13,24,0,0,null,0,8],seals:[3,11,24,0,0,null,0,5],chase:[4,31,24,0,0],guard:[5,4,8,0,0,null,0,15],stun:[6,4,8,1,0,null,0,3],knockback:[6,8,10,0,0,null,0,7],launched:[6,8,10,0,0,null,0,15],knockdown:[7,8,8,0,0,[0,1,2,3,6,7],0,7],unhood:[7,7,10,0,0,null,0,15],rehood:[8,6,10,0,0,null,0,6],hop:[0,6,16,0,0,[3,0,3],0,11],dodge:[0,6,14,0,0,[3,0,3],0,11],jutsu:[3,11,24,0,0,[0,1,2,3,4,5,6,7,8,9,10],0,5]}},
};
// Correções de proporção medidas contra o idle. Vetores seguem os quadros físicos,
// inclusive quando uma sequência repete um quadro. A escala mantém a âncora no chão.
const ATLAS_SCALE={
 raiden:{guard:.94,hurt:.95,defeat:.94},
 fuuka:{stun:.94,defeat:.94,knockback:.95,launched:.95},
 hiyori:{walk:1.05,dash:1.07,attack:1.07,strong:1.06,jutsu:1.06,buff:1.06},
 mayoi:{stun:.95,defeat:.93,knockdown:.95},
 poko:{defeat:[.96,.96,.94,.94,.93,.93,.93,.93]},
 kazan:{walk:1.12,dash:1.07,sit:1.12,attack:1.09,attackB:1.11,attackC:1.09,jutsu:1.09,fireball:1.11,guard:1.09,hurt:1.07,stun:.94,victory:.93,defeat:.95},   // medido pela bigorna (fixa em todos os quadros): idle = 1.0
 utsushi:{dash:1.06},
 keshin:{guard:.96,dodge:.95,stun:.95,defeat:.93},   // hurt e jutsu refeitos (massa igualada no remaster): sem correção
 mestre:{guard:.96,hurt:.94,dodge:.95,jutsu:.93,stun:.95,defeat:.93},
 // yugami/yugamir: atlas refeito no remaster (massa igualada): sem correção
};
// nomes do jogo -> nomes do pipeline; golpes voltam pro idle; sem 'hurt' usa 'guard'
const V2MAP={move:'dash',atk1:'attack',atk2:'jutsu',atk3:'strong',cast:'seals',die:'defeat',down:'knockdown',hurt:'guard'};
const V2BACK=['hop','attack','attackB','attackC','chase3','strong','jutsu','guard','hurt','buff','dodge','landing','unhood','sit','fireball'];
for(const [id,v] of Object.entries(V2)){
  const T={}; for(const [n,[r,f,fps,l,pp,sq0,ox,col0]] of Object.entries(v.a)){ let sq=sq0; const bd=(typeof BADF!=='undefined'&&BADF[id]&&BADF[id][n])||[];   // quadros com defeito (js/badframes.js, gerado pelo audit_atlas.py) ficam de fora
    if(bd.length&&!sq&&!pp){ const ok=[...Array(f).keys()].filter(i=>!bd.includes(i)); if(ok.length>=2)sq=ok; }
    T[n]=[r,col0||0,f,l,fps,V2BACK.includes(n)?'idle':undefined,pp,sq,ATLAS_SCALE[id]?.[n],ox||0]; }   // [1] = col0 (início no meio da fileira, compactação de atlas); [9] = ox
  for(const [g,p] of Object.entries(V2MAP)) if(!T[g]&&T[p])T[g]=T[p];
  if(id==='utsushic'){
    T.birth=[...T.vanish]; T.birth[7]=[7,6,5,4,3,2,1,0]; T.birth[5]='idle';
  }
  SPR[id]=`url(spr/${id}_atlas.png)`;
  SH[id]={cw:192,ch:160,ax:96,ay:150,W:v.W||1536,H:v.H,k:1/3,hd:v.hd||[96,50],anim:T};
}
// forma solta (Yugami sem capuz): outro atlas (<id>r) com os mesmos nomes de anim; u.vsolto (tela) liga a troca, u.solto é da regra
const sid=u=>u.vsolto&&SH[u.id+'r']?u.id+'r':u.id;
const an_of=u=>SH[sid(u)].anim;
// fontes decodificadas dos atlas (SPR_BM: ImageBitmap em 0.5x no modo leve ou 1x; SPR_FB: fallback fora de batalha).
// Sem cache eterno tipo GLIMG: clearSpriteCaches() libera tudo que saiu da luta e chama bm.close() pra devolver VRAM na hora.
const SPR_BM={}, SPR_FB={}, GLTINT=new Map();
function sprReady(im){ return !!(im&&(typeof ImageBitmap!=='undefined'&&im instanceof ImageBitmap||(im.complete&&im.naturalWidth))); }
function sprSource(id){
  if(SPR_BM[id])return SPR_BM[id];
  const f=`spr/${id}_atlas.png`;
  if(typeof KEEP!=='undefined'&&KEEP[f])return {img:KEEP[f],sc:1};
  let im=SPR_FB[id];
  if(!im){ im=SPR_FB[id]=new Image(); im.src=f;
    im.onload=()=>{ for(const a of ACT)if(sid(a)===id)drawFrame(a,true); }; }
  return {img:im,sc:1};
}
function clearSpriteCaches(keepIds){
  const keep=keepIds instanceof Set?keepIds:new Set(keepIds||[]);
  for(const id of Object.keys(SPR_BM)){
    if(keep.has(id))continue;
    try{ SPR_BM[id].img?.close?.(); }catch(e){}
    delete SPR_BM[id];
  }
  for(const id of Object.keys(SPR_FB)){
    if(keep.has(id))continue;
    try{ SPR_FB[id].src=''; }catch(e){}
    delete SPR_FB[id];
  }
  for(const cv of GLTINT.values())if(cv&&cv.width){ cv.width=cv.height=0; }
  GLTINT.clear();
}
function setForm(u,on){ u.vsolto=!!on; const id=sid(u), S=SH[id]; glitchSet(u,u.solto); if(S.anim[u.an])drawFrame(u,true);else setAnim(u,'idle'); }
// DISTORÇÃO DO YUGAMI (canvas, 30/11/2026, pedido do dono: "REALMENTE dar distorção", não cortar o sprite em 3 e mexer o eixo x).
// O quadro atual é redesenhado em faixas de 2 px empurradas por ondas (o corpo dobra), depois em colunas de 3 px com onda vertical, com separação
// de cor (violeta e dourado) e, de vez em quando, um ESTOURO: faixas rasgadas e um bloco do corpo deslocado. Vive num <canvas> DENTRO do u.spr
// (herda escala, tranco e câmera) e o canvas base some (classe .glw). Solto = contínuo; com capuz = só picos (N[id].glitch.burst).
// Padrão pixel art: tudo em px inteiros, ~16 quadros/s (passo duro). Modo leve: 1 camada só e faixas de 4 px.
function glTint(id,im,sx,sy,sw,sh,w,h,color){ const k=id+'|'+sx+'|'+sy+'|'+color; let c=GLTINT.get(k); if(c)return c;
  if(GLTINT.size>64){ const ok=GLTINT.keys().next().value, oc=GLTINT.get(ok); GLTINT.delete(ok); if(oc)oc.width=oc.height=0; }
  c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); x.imageSmoothingEnabled=false;
  x.drawImage(im,sx,sy,sw,sh,0,0,w,h); x.globalCompositeOperation='source-in'; x.fillStyle=color; x.fillRect(0,0,w,h); GLTINT.set(k,c); return c; }
function glitchSet(u,on){ u.glSolto=!!on; u.glNext=0; (u.gl||[]).forEach(c=>c.remove()); u.gl=[]; glSync(u); }
function glSync(u){ if(u.glc&&!u.spr.contains(u.glc))u.glc=u.glx=u.glt=u.gltx=null;   // unidade remontada (nova luta): o canvas velho ficou no sprite antigo
  const want=u.glSolto||(u.glB&&performance.now()<u.glB.t1);
  if(want&&!u.glc){ const S=SH[sid(u)], c=document.createElement('canvas'); c.width=S.cw; c.height=S.ch; c.className='glc'; u.spr.appendChild(c);
    u.glc=c; u.glx=c.getContext('2d'); u.glt=document.createElement('canvas'); u.glt.width=S.cw; u.glt.height=S.ch; u.gltx=u.glt.getContext('2d'); u.spr.classList.add('glw'); u.glLast=0; }
  else if(!want&&u.glc){ u.glc.width=u.glc.height=0; u.glc.remove(); if(u.glt)u.glt.width=u.glt.height=0; u.glc=u.glx=u.glt=u.gltx=null; u.spr.classList.remove('glw'); } }
function glBurst(u,power,ms){ const now=performance.now(); u.glB={t0:now,t1:now+ms,p:power,seed:Math.random()*997}; glSync(u); }
const glRnd=(seed,k)=>{ const x=Math.sin(seed*12.9898+k*78.233)*43758.5453; return x-Math.floor(x); };
function glRender(u,now){
  if(!u.glc){ if(u.glB&&now>=u.glB.t1)u.glB=null; return; }
  if(now-u.glLast<62)return; u.glLast=now;
  const b=u.glB, live=!!b&&now<b.t1;
  if(!u.glSolto&&!live){ u.glB=null; glSync(u); return; }
  const id=sid(u), S=SH[id], src=sprSource(id), im=src.img, sc=src.sc, a=an_of(u)[u.an];
  if(!a||!sprReady(im))return;
  const W=S.cw, H=S.ch, columns=S.W/S.cw, cell=a[1]+(u.frame||0), sx=(cell%columns)*W*sc, sy=(a[0]+Math.floor(cell/columns))*H*sc;
  const t=now/1000, ctx=u.glx, tx=u.gltx;
  let P=u.glSolto?1.7:0, seed=0;
  if(live){ const k=1-(now-b.t0)/(b.t1-b.t0); P+=b.p*(.45+.55*k); seed=b.seed; }
  if(u.glSolto){   // estouro espontâneo a cada ~1-3 s
    if(!u.glNext)u.glNext=now+700+Math.random()*1500;
    if(now>u.glNext){ u.glHit=now+120+Math.random()*140; u.glNext=now+900+Math.random()*1900; u.glSeed=Math.random()*997; }
    if(now<(u.glHit||0)){ P+=2; seed=u.glSeed||1; }
  }
  const step=lite?4:2, rip=P>2.4?Math.min(6,2+Math.floor(P)):0, bands=[];
  for(let i=0;i<rip;i++)bands.push([glRnd(seed,i*3)*H*.88, 5+glRnd(seed,i*3+1)*15, Math.round((glRnd(seed,i*3+2)-.5)*2*(6+4*P))]);
  const gold=lite?null:glTint(id,im,sx,sy,W*sc,H*sc,W,H,'#f2c14e'), violet=lite?null:glTint(id,im,sx,sy,W*sc,H*sc,W,H,'#7a5cff');
  const layers=lite?[[im,sx,sy,sc,0,1]]:[[violet,0,0,1,-Math.round(1+P*1.3),.62],[gold,0,0,1,Math.round(1+P*1.3),.62],[im,sx,sy,sc,0,1]];
  ctx.clearRect(0,0,W,H); ctx.imageSmoothingEnabled=false; tx.imageSmoothingEnabled=false;
  for(const [srcIm,ox,oy,lsc,off,alpha] of layers){
    tx.clearRect(0,0,W,H);
    for(let y=0;y<H;y+=step){
      let dx=1.15*P*(Math.sin(y*.21+t*7)+.6*Math.sin(y*.057-t*4.1)+.4*Math.sin(y*.43+t*13));
      for(const [by,bh,bd] of bands)if(y>=by&&y<by+bh)dx+=bd;
      tx.drawImage(srcIm,ox,oy+y*lsc,W*lsc,step*lsc,Math.round(dx)+off,y,W,step);
    }
    ctx.globalAlpha=alpha; const B=.9*Math.min(P,2.5);
    for(let x=0;x<W;x+=3)ctx.drawImage(u.glt,x,0,3,H,x,Math.round(B*Math.sin(x*.19+t*6.2)+.5*B*Math.sin(x*.07-t*3.3)),3,H);
  }
  if(rip&&!lite&&gold){   // bloco do corpo "saltando" de lugar, em dourado
    const bw=34+glRnd(seed,20)*46, bh=14+glRnd(seed,21)*26, bx=glRnd(seed,22)*(W-bw), by=glRnd(seed,23)*(H-bh);
    ctx.globalAlpha=.85; ctx.drawImage(gold,bx,by,bw,bh,bx+(glRnd(seed,24)-.5)*60,by+(glRnd(seed,25)-.5)*24,bw,bh);
  }
  ctx.globalAlpha=1;
}
// ONDA DE CHOQUE NO PLANO (30/11/2026): no contato dos golpes do Yugami (fxAt 'imp'), o cenário em volta do alvo dobra dentro de uma elipse que cresce
// (~2,5:1, plano oblíquo) e o alvo atingido leva um pico do glitch. Sem shader: o fundo é redesenhado em faixas de 1 px deslocadas, num canvas
// entre o cenário e o fog (então o escurecer da cena e a névoa passam por cima). Com capuz é mais fraco; solto, bem mais forte (N[id].warp).
const WARPS=[]; let warpC=null, warpX=null, warpSrc='', warpImg=null;
function warpEnsure(){ let c=document.getElementById('warp');
  if(!c){ c=document.createElement('canvas'); c.id='warp'; c.width=384; c.height=216; c.style.display='none'; $('cam').insertBefore(c,$('fog')); }
  if(c!==warpC){ warpC=c; warpX=c.getContext('2d'); }
  const src=$('bbg').dataset.bg||''; if(src!==warpSrc){ warpSrc=src; warpImg=new Image(); warpImg.src=src; } }
// pré-carrega e decodifica o fundo da luta (chamado na tela de carregamento: o 1º golpe não decodifica imagem no meio da animação)
function warpPrep(src){ warpSrc=src; warpImg=new Image(); warpImg.src=src; return (warpImg.decode?warpImg.decode():Promise.resolve()).catch(()=>{}); }
function warpHit(u,t){ const w=N[u.id]?.warp; if(!w||typeof battleOn==='undefined'||!battleOn)return;
  const p=u.vsolto?w.solto:w.capuz, tp=cur(t); warpEnsure();
  WARPS.push({x:tp.x/3,y:tp.y/3+4,t0:performance.now(),ms:w.ms||640,p}); if(WARPS.length>4)WARPS.shift();
  if(t.spr)glBurst(t,1.7*p,520); }
let warpLast=0;
function warpStep(now){
  if(!WARPS.length){ if(warpC&&warpC.dataset.on){ warpX.clearRect(0,0,384,216); warpC.dataset.on=''; warpC.style.display='none'; } return; }
  if(now-warpLast<33)return; warpLast=now;   // 30 quadros/s bastam (passo duro de pixel art) e metade do custo
  const img=warpImg; if(!img||!img.complete||!img.naturalWidth)return;
  const ctx=warpX, nw=img.naturalWidth, sc=nw/384, kh=img.naturalHeight/648; if(warpC.style.display==='none')warpC.style.display=''; ctx.clearRect(0,0,384,216); warpC.dataset.on='1';
  for(let i=WARPS.length-1;i>=0;i--){ const w=WARPS[i], k=(now-w.t0)/w.ms; if(k>=1){ WARPS.splice(i,1); continue; }
    const e=1-(1-k)*(1-k), rx=(18+86*Math.sqrt(w.p)*e)*(.55+.45*Math.min(1,w.p)), ry=rx/2.5, A=6*w.p*Math.pow(1-k,1.2);
    // bolha de ar deformado: sobe do chão pela altura do corpo e pega o cenário com detalhe (o chão é liso e não mostraria a dobra).
    // Cada faixa é desenhada só no trecho da elipse (sem clip(): mais barato, principalmente no celular)
    const bx=w.x, by=w.y-26, brx=rx*.95, bry=Math.min(66,brx*.8);
    const y0=Math.max(0,Math.floor(by-bry)), y1=Math.min(216,Math.ceil(by+bry)), st=lite?2:1;
    for(let y=y0;y<y1;y+=st){ const r=(y+st/2-by)/bry, hw=brx*Math.sqrt(Math.max(0,1-r*r)); if(hw<1)continue;
      const x0=Math.max(0,Math.round(bx-hw)), x1=Math.min(384,Math.round(bx+hw)); if(x1<=x0)continue;
      let dx=Math.round(A*(1-.55*Math.abs(r))*(Math.sin(y*.62-now/42)+.5*Math.sin(y*1.7+now/27)));
      dx=Math.min(Math.max(dx,x1-384),x0);   // a fonte não sai da imagem
      ctx.drawImage(img,(x0-dx)*sc,y*3*kh,(x1-x0)*sc,3*kh*st,x0,y,x1-x0,st); }
    ctx.globalAlpha=1-k; ctx.lineWidth=1; ctx.strokeStyle='#f2c14e'; ctx.beginPath(); ctx.ellipse(w.x,w.y,rx,ry,0,0,6.2832); ctx.stroke();
    ctx.strokeStyle='#7a5cff'; ctx.beginPath(); ctx.ellipse(w.x,w.y,rx*.78,ry*.78,0,0,6.2832); ctx.stroke(); ctx.globalAlpha=1; } }
// aquece os caminhos do canvas no começo da luta (JIT, contexto e camada do #warp), pra o 1º golpe não pagar isso no meio da animação
function glWarm(){ if(!all().some(u=>N[u.id]?.warp))return; warpEnsure(); const c=warpX, t0=performance.now();
  c.globalAlpha=.01; if(warpImg&&warpImg.complete&&warpImg.naturalWidth)c.drawImage(warpImg,0,0,384,216); else c.fillRect(0,0,2,2);   // 1º envio do fundo inteiro pra GPU, quase invisível
  c.clearRect(0,0,384,216); c.globalAlpha=1;
  WARPS.push({x:-500,y:-500,t0,ms:30,p:.01}); warpLast=0; warpStep(t0+5); WARPS.length=0; warpStep(t0+40);
  const sc=document.createElement('canvas'); sc.width=sc.height=2; const x=sc.getContext('2d',{willReadFrequently:true});
  for(const u of all())for(const id of [u.id,u.id+'r'])if(SH[id]){ const src=sprSource(id); if(sprReady(src.img)){ x.drawImage(src.img,0,0,1,1,0,0,1,1); x.getImageData(0,0,1,1); } }
  sc.width=sc.height=0; }
// quantos passos tem a anim (pingpong vai e volta sem repetir as pontas)
const seqN=a=>a[7]?a[7].length:a[6]&&a[2]>2?a[2]*2-2:a[2];
// Primeiro passo da entrada com apoio no chão. Os passos anteriores são de voo.
// Quem salta COM sprite (linha 'hop' do atlas: agacha → ar → pouso). Os demais (Kaen) seguem com a pose de idle + arco/squash em código.
const HOP_SPRITE=new Set(['mizuha','keshin','utsushi','iwao','yugami','kaen','vulto']);   // remaster_integra.py registra aqui sozinho
// Atlas com aura do kit durante o preparo do jutsu.
const AURA_KIT=new Set(['kaen','mizuha','utsushi','keshin','iwao','yugami']);   // remaster_integra.py registra aqui sozinho
// JUTSU ARMADO = ninja parado na pose de selo (anim 'cast') até executar (dono: "ele não faz a pose com as mãos quando clico no jutsu"). Vale pra quem está em AURA_KIT
// O reconciliador restaura a pose de selo quando a unidade armada volta ao idle.
const armadoPose=u=>AURA_KIT.has(u.id)&&!!(u.v&&u.v.armed&&u.v.alive)&&!u.vs&&!u.d.stationary;
// Onda desenhada como sprite (lote D): a Onda/Tsunami tocam o sprite, sem a água em código
const SPR_WAVE=u=>!!(FXA[u.id]&&FXA[u.id].a.wave), SPR_WAVE_MS=u=>{const w=FXA[u.id].a.wave; return w[1]*1000/(w[2]||12);};
const ENTRY_GROUND_STEP={kaen:3,mizuha:3,keshin:3,utsushi:3,iwao:3,yugami:3,vulto:3};
const usaRetirada=u=>ENTRY_GROUND_STEP[u.id]!==undefined&&!!an_of(u).entrada;
const RETIRADA_HURT_MS=350;
function iniciaRetirada(u){
  u.retiradaMs=0;
  setAnim(u,'hurt',0,'frame');
}
// Quadros, recuo e fade andam juntos no relógio dos sprites, inclusive no hit-stop.
function animaRetirada(u,dt){
  u.retiradaMs+=dt;
  const ms=u.retiradaMs-RETIRADA_HURT_MS;
  if(ms<0)return;
  const entrada=an_of(u).entrada, total=seqN(entrada);
  const ground=ENTRY_GROUND_STEP[u.id], frameMs=1000/entrada[4];
  const groundMs=(total-ground)*frameMs;
  const p=Math.min(1,Math.max(0,ms-groundMs)/ENTRY_AIR_MS);
  const passo=ms<groundMs?total-1-Math.floor(ms/frameMs):Math.max(0,ground-1-Math.floor(p*ground));
  if(u.an!=='entrada'||u.af!==passo)setAnim(u,'entrada',passo,'frame');
  if(ms<groundMs)return;
  u.retiradaVoo??=preparaSaidaAerea(u,ENTRY_AIR_MS);
  u.retiradaVoo.currentTime=p*ENTRY_AIR_MS;
  u.spr.style.opacity=Math.min(1,(1-p)/.4);
  if(p===1){
    u.retiradaVoo.cancel();
    u.retiradaVoo=null;
    u.retiradaMs=null;
  }
}
// L (rasteira) usa a anim 'trip' quando o atlas tiver; até o sprite chegar, cai na pose de Derrubado. V (Voo) = pose de Lançado.
const stAnim=(u,s)=>s?{R:'knockback',L:an_of(u).trip?'trip':'knockdown',V:'launched',D:'knockdown'}[s]:'idle';
// pose do estado: rasteira (L) SEM a anim 'trip' segura o 1º quadro do derrubado enquanto a unidade está no ar baixo (a parte deitada só toca quando ele cai, no D).
// Antes tocava o derrubado inteiro e o ninja ficava deitado flutuando (dono, 30/11/2026: "só na rasteira ele cai no ar e depois no chão")
function stPose(t,s){ if(s==='L'&&!an_of(t).trip&&an_of(t).knockdown)setAnim(t,'knockdown',0,'frame'); else setAnim(t,stAnim(t,s)); }
// duração real de uma animação (quadros / fps) e o momento do impacto (metade dela, com limites)
const animMs=(u,n)=>{const a=an_of(u)[n]; return a?seqN(a)*1000/a[4]:0;};
const HITF={kaen:{atk2:.7},mizuha:{atk1:.55}};   // mizuha atk1: o lançamento solta a lâmina na pose 9 (quadro 17 de 32)   // fração da anim em que o golpe acontece (jutsu longo do Kaen: o dragão sai na liberação)
const hitAt=(u,n)=>HITF[u.id]?.[n]?animMs(u,n)*HITF[u.id][n]:Math.max(150,Math.min(600,animMs(u,n)*.5));
let ACT=[];                                   // tudo que está sendo animado na tela
function mkSpr(id,scale){ scale*=(N[id]?.size||1); const S=SH[id], e=scale*S.k, spr=document.createElement('div'); spr.className='spr';
  spr.style.cssText=`left:${-S.ax*e}px;top:${-S.ay*e}px;width:${S.cw*e}px;height:${S.ch*e}px;transform-origin:${S.ax*e}px ${S.ay*e}px`;
  const spcv=document.createElement('canvas'); spcv.className='spcv'; spcv.width=S.cw; spcv.height=S.ch;
  spr.appendChild(spcv);
  return {id,spr,spcv,spctx:spcv.getContext('2d'),sc:scale,an:'idle',af:0,at:0,hold:false,retiradaMs:null,retiradaVoo:null,spLastKey:''}; }
function setAnim(u,n,f,hold){
  const anims=an_of(u);
  if(!anims[n])n='idle';
  if(n==='idle'&&u.v?.alive&&u.vs){
    const pose=stAnim(u,u.vs);
    if(anims[pose]){
      if(u.an===pose)return;
      n=pose;
      f=0;
      hold=u.vs==='L'&&!anims.trip?'frame':undefined;
    }
  }
  if(u.ui)u.ui.poseArmada=false;
  u.an=n;
  u.af=(f||0)%seqN(anims[n]);
  u.at=0;
  u.hold=!!hold;
  u.pin=hold==='frame';
  const gb=N[u.id]?.glitch?.burst?.[n];
  if(gb)glBurst(u,gb[0],gb[1]);
  drawFrame(u);
}
// GHOST: anims em que o último quadro tira uma criatura/efeito de dentro do sprite (Gigante de Pedra do Iwao): em vez de sumir de uma vez, um fantasma do quadro anterior some em fade (opacity/transform) e some esfarelando (stoneCrumble em fx.js)
const GHOST={};   // nomes do jogo (V2MAP: cast=seals, atk2=jutsu); ninguém usa hoje (o Gigante do Iwao virou efeito próprio)
function ghostFade(u,scale){ if(typeof battleOn!=='undefined'&&!battleOn||!u.spcv)return; const g=u.spr.cloneNode(false); g.classList.remove('glw'); g.style.scale=scale; g.style.pointerEvents='none';
  const c=document.createElement('canvas'); c.className='spcv'; c.width=u.spcv.width; c.height=u.spcv.height; c.getContext('2d').drawImage(u.spcv,0,0); g.appendChild(c);
  u.spr.parentNode.insertBefore(g,u.spr);
  const an=g.animate([{opacity:1,transform:'translateY(0) scale(1)'},{opacity:0,transform:'translateY(10px) scale(.96)'}],{duration:520,easing:'ease-in',fill:'forwards'}); an.onfinish=()=>{c.width=c.height=0;g.remove();}; battleAfter(()=>{c.width=c.height=0;g.remove();},900);
  if(typeof stoneCrumble==='function')stoneCrumble(u); }
function frameScale(u,name=u.an,frame=u.frame){
  const scale=an_of(u)[name]?.[8];
  return (Array.isArray(scale)?scale[frame]:scale)||1;
}
function spriteOffset(u,[x,y],name=u.an,frame=u.frame){
  const S=SH[sid(u)], e=u.sc*S.k*frameScale(u,name,frame);
  return {x:(x-S.ax)*e*(u.side==='e'?-1:1),y:(y-S.ay)*e};
}
function paintFrame(u,force){
  u._spDirty=false;
  if(!u.spcv||!u.spctx||!u.frameCell)return;
  const id=sid(u), S=SH[id], [cx,ry]=u.frameCell;
  const src=sprSource(id), im=src.img, sc=src.sc;
  if(sprReady(im)){
    const dw=Math.round(S.cw*sc), dh=Math.round(S.ch*sc);
    if(u.spcv.width!==dw||u.spcv.height!==dh){ u.spcv.width=dw; u.spcv.height=dh; force=true; }
    const key=id+'|'+cx+'|'+ry+'|'+dw;
    if(force||u.spLastKey!==key){
      u.spLastKey=key;
      u.spctx.clearRect(0,0,dw,dh);
      u.spctx.imageSmoothingEnabled=false;
      u.spctx.drawImage(im,cx*dw,ry*dh,dw,dh,0,0,dw,dh);
    }
  }else if(im&&!u._spWait){
    u._spWait=1;
    im.addEventListener('load',()=>{ u._spWait=0; paintFrame(u,true); },{once:true});
  }
}
function drawFrame(u,force,deferPaint){
  const id=sid(u), S=SH[id], a=an_of(u)[u.an], e=u.sc*S.k;
  const f=a[7]?a[7][u.af]:u.af<a[2]?u.af:2*a[2]-2-u.af;
  const prevScale=u.spr.style.scale;
  const changed=u.frame!==f||u.frameAnim!==u.an;
  if(a[7]&&u.af===a[7].length-1&&u.af>0&&GHOST[u.id]&&GHOST[u.id][u.an]&&changed)ghostFade(u,prevScale);
  u.frame=f; u.frameAnim=u.an;
  const scale=frameScale(u), cssScale=scale===1?'':String(scale);
  const columns=S.W/S.cw, cell=a[1]+f;
  const cx=cell%columns, ry=a[0]+Math.floor(cell/columns);
  u.frameCell=[cx,ry];
  if(prevScale!==cssScale)u.spr.style.scale=cssScale;
  { const tx=a[9]?`${a[9]*e}px 0px`:''; if(u.spr.style.translate!==tx)u.spr.style.translate=tx; }
  u._spDirty=true;
  if(!deferPaint)paintFrame(u,force);
  if(changed&&u.d?.stationary)kazanPoseChanged(u);
}
function actor(id,scale,x,y,parent,flip){ const a=mkSpr(id,scale), el=document.createElement('div'); el.className='sp'+(flip?' flip':''); el.style.left=x+'px'; el.style.top=y+'px';
  el.appendChild(a.spr); parent.appendChild(el); a.el=el; setAnim(a,'idle',Math.random()*8|0); ACT.push(a); return a; }
// retrato: centraliza o rosto (hd) do 1º quadro de uma anim ('idle' ou 'cast') numa caixa w x h
// FACE[id][anim] = centro do rosto (x,y no quadro 0 da linha), medido do topo da cabeça (tools: ver docs/pipeline-sprites.md "Retratos"); refazer se o atlas mudar
const FACE={kazan:{idle:[82,49],cast:[83,47],idleOffset:9},utsushi:{idle:[111,52],cast:[110,52]},kaen:{idle:[98,54],cast:[85,41]},mizuha:{idle:[82,42],cast:[80,38]},raiden:{idle:[102,53],cast:[101,51]},iwao:{idle:[94,49],cast:[109,81]},fuuka:{idle:[95,50],cast:[98,53]},hiyori:{idle:[96,49],cast:[95,51]},mayoi:{idle:[96,51],cast:[99,52]},doku:{idle:[98,54],cast:[100,52]},poko:{idle:[109,50],cast:[109,49]},yugami:{idle:[102,47],cast:[99,52]},yugamir:{idle:[105,47],cast:[100,49]},keshin:{idle:[102,57],cast:[98,54]},mestre:{idle:[102,57],cast:[98,54]},vulto:{idle:[97,39],cast:[97,39]}};
// Ponto central da cabeça no quadro de idle dos ícones de 32 px.
const ICON_FACE={kaen:[105,53],mizuha:[92,46],raiden:[104,55],iwao:[94,49],fuuka:[105,51],mayoi:[102,52],
  hiyori:[104,49],doku:[101,54],yugami:[104,46],poko:[106,48],utsushi:[108,55],keshin:[105,54],mestre:[105,54],vulto:[97,39],kazan:[85,59]};
// w,h = caixa de referência; se o elemento já está na tela, vale o TAMANHO REAL dele (o CSS pode esticar: inset, height do slot).
// Fora da tela ainda (criado antes do appendChild): enquadra com w,h e refaz no próximo quadro com o tamanho real. Conferência: tools/qa_retratos_mini.py
const FACEZ={kaen:.84};   // zoom por ninja: a cabeça do Kaen é grande (igual à dos golpes), então os enquadramentos padrão cortavam; menor = mais afastado
function portrait(el,id,scale,w,h,an,dy){
  if(el.clientWidth&&el.clientHeight){ w=el.clientWidth; h=el.clientHeight; }
  else if(!el._porLater){ el._porLater=1; requestAnimationFrame(()=>{ el._porLater=0; if(el.isConnected&&el.clientWidth)portrait(el,id,scale,w,h,an,dy); }); }
  const S=SH[id], e=Math.min(scale*0.62,5)*(FACEZ[id]||1)/(N[id]?.size||1), a=an==='icon'?'idle':an||'idle';
  const anData=S.anim[a], cols=S.W/S.cw, col0=anData[1]||0, row=anData[0]+Math.floor(col0/cols), col=col0%cols;
  const F=(an==='icon'&&ICON_FACE[id])||FACE[id]?.[a]||[S.hd[0],S.hd[1]-14];
  const offset=an==='icon'?0:dy??(a==='idle'?FACE[id]?.idleOffset||0:0);
  el.style.backgroundImage=SPR[id]; el.style.backgroundSize=`${S.W*e}px ${S.H*e}px`;
  el.style.backgroundPosition=`${-((col*S.cw+F[0])*e-w/2)}px ${-((row*S.ch+F[1]+offset)*e-h/2)}px`; }

/* ================= LAÇO DE ANIMAÇÃO ================= */
// modo leve automático por tempo real: após 0,8s de aquecimento, mede ~2,5s; média >31 ms/quadro (<32 fps) liga `lite` na hora e salva (antes exigia 220 quadros = 25s a 9fps)
let slowAcc=0, slowN=0, slowWarm=0;
function autoLite(raw){
  if(!battleOn||paused||devFrozen||lite||document.hidden||raw<=0){ slowAcc=slowN=0; if(!battleOn)slowWarm=0; return; }
  const dt=Math.min(250,raw);
  if(slowWarm<800){ slowWarm+=dt; return; }
  slowAcc+=dt; slowN++;
  if(slowAcc>=2500&&slowN>=12){
    if(slowAcc/slowN>31){
      lite=true; save(); document.body.classList.add('lite');
      if(typeof liteUi==='function')liteUi();
    }
    slowAcc=slowN=0;
  }
}
let speed=1, paused=false, frozen=false, battleOn=false, lastT=0;
function tick(ts){
  requestAnimationFrame(tick);
  if(document.hidden){ lastT=ts; return; }
  const elapsed=lastT?ts-lastT:16.7, raw=Math.min(50,elapsed); lastT=ts;
  if(!battleOn&&!ACT.length)return;
  const dt=raw*(battleOn?speed:1);
  if(!(battleOn&&(frozen||paused||devFrozen))){
    for(let i=0;i<ACT.length;i++){
      const u=ACT[i];
      if(u.retiradaMs!=null){ animaRetirada(u,dt); continue; }
      if(u.pin)continue; const a=an_of(u)[u.an], per=1000/a[4]; u.at+=dt*(u.ts??1);   // u.ts: câmera lenta por unidade (ex.: capuz do Yugami)
      while(u.at>=per){ u.at-=per;
        if(u.af<seqN(a)-1)u.af++; else if(a[3])u.af=0; else if(a[5]&&!u.hold){setAnim(u,a[5]);break;} else{u.at=0;break;}
        drawFrame(u,false,true);
        u.onFrame?.(u.frame);
        if(frozen){u.at=0;break;}
      }
      if(u._spDirty)paintFrame(u);
      if(frozen)break;
    }
  }
  if(battleOn){ for(const u of ACT)reconciliaVista(u); }
  if(battleOn&&!paused&&!devFrozen){
    for(let i=0;i<ACT.length;i++){ const u=ACT[i]; if(u.glc||u.glB||u.glSolto)glRender(u,ts); }
    warpStep(ts);
    fxStep(dt/16.7,Math.min(250,elapsed)*speed);
    if(typeof ambTick==='function')ambTick(ts);
  }
  autoLite(elapsed);
}
requestAnimationFrame(tick);

