// Teste do modelo do Gravador (sem navegador): node tools/lab/test_modelo.js
"use strict";
const fs=require('fs'), path=require('path'), assert=require('assert');
const M=require('./modelo.js');
// seqN de verdade, lido do jogo (uma regra só: se o jogo mudar, o teste acompanha)
const src=fs.readFileSync(path.join(__dirname,'../../js/sprites.js'),'utf8');
const linha=src.match(/const seqN=[^\n]*;/); assert(linha,'seqN não encontrado em js/sprites.js');
const seqN=new Function(linha[0]+' return seqN;')();

let ok=0; const t=(nome,fn)=>{ fn(); ok++; };

// anims de mentira no formato do SH: [linha, col0, quadros, repete, fps, próxima, pingpong, seq]
const IDLE=[0,0,4,1,10], ATK=[1,0,5,0,10], SEQ=[2,0,3,0,10,null,0,[0,0,1,2]], PP=[3,0,4,0,10,null,1];

t('anim que repete dá a volta', ()=>{
  assert.deepStrictEqual(M.passoAnim(IDLE,0,seqN),{af:0,f:0});
  assert.deepStrictEqual(M.passoAnim(IDLE,450,seqN),{af:0,f:0});   // 4 passos a 10 fps: 400 ms volta ao 0
});
t('anim que não repete para no último quadro', ()=>{
  assert.deepStrictEqual(M.passoAnim(ATK,10000,seqN),{af:4,f:4});
});
t('seq e pingpong seguem a regra do drawFrame', ()=>{
  assert.deepStrictEqual(M.passoAnim(SEQ,250,seqN),{af:2,f:1});
  assert.strictEqual(seqN(PP),6);
  assert.deepStrictEqual(M.passoAnim(PP,500,seqN),{af:5,f:1});
});

const atores=[{id:'p11',ninja:'raiden',lado:'p',fila:1,prof:1,x:100,y:400,flip:false},{id:'e10',ninja:'vulto',lado:'e',fila:1,prof:0,x:700,y:400,flip:true}];
const base=(a,tm)=>({x:a.x,y:a.y,anim:'idle',...M.passoAnim(IDLE,tm,seqN),flip:a.flip,modo:'anim'});
const am=(tm,x,y,extra)=>({t:tm,x,y,anim:'idle',af:0,f:0,modo:'anim',animT0:0,flip:false,arrasto:true,...extra});

t('sem trilha o ator fica na casa', ()=>{
  const c=M.novaCena({atores});
  const e=M.estadoEm(c,'p11',300,base);
  assert.strictEqual(e.base,true); assert.strictEqual(e.x,100);
});
t('posição interpola entre amostras e segura depois da última', ()=>{
  const c=M.novaCena({atores});
  M.gravaTrecho(c,'p11',[am(0,100,400),am(1000,300,200)],0,1000,1);
  const meio=M.estadoEm(c,'p11',500,base);
  assert.strictEqual(meio.x,200); assert.strictEqual(meio.y,300);
  assert.strictEqual(M.estadoEm(c,'p11',5000,base).x,300);
});
t('altura (pulo) interpola separada do chão; sem h = no chão', ()=>{
  const c=M.novaCena({atores});
  M.gravaTrecho(c,'p11',[am(0,100,400),am(500,200,400,{h:120}),am(1000,300,400,{h:0})],0,1000,1);
  const e=M.estadoEm(c,'p11',250,base);
  assert.strictEqual(e.y,400); assert.strictEqual(e.h,60); assert.strictEqual(e.x,150);
  assert.strictEqual(M.estadoEm(c,'p11',1000,base).h,0);
  c.trilhas.p11[1].h=-5; assert.ok(M.valida(c).length);
});
t('salto (gravação pausada) não interpola: é corte', ()=>{
  const c=M.novaCena({atores});
  M.gravaTrecho(c,'p11',[am(0,100,400),am(500,100,400),am(500,600,400,{salto:true}),am(1000,600,400)],0,1000,1);
  assert.strictEqual(M.estadoEm(c,'p11',499,base).x,100);
  assert.strictEqual(M.estadoEm(c,'p11',500,base).x,600);
});
t('punch-in troca só o trecho regravado', ()=>{
  const c=M.novaCena({atores});
  M.gravaTrecho(c,'p11',[am(0,0,0),am(100,1,0),am(200,2,0),am(300,3,0)],0,300,1);
  M.gravaTrecho(c,'p11',[am(150,9,9),am(250,9,9)],150,250,0.5);
  assert.deepStrictEqual(c.trilhas.p11.map(s=>s.t),[0,100,150,250,300]);
  assert.strictEqual(c.tomadas.length,2); assert.strictEqual(c.tomadas[1].velRec,0.5);
});
t('mesma cena + mesmo t = mesmo estado (inclusive depois de exportar/importar)', ()=>{
  const c=M.novaCena({atores});
  M.gravaTrecho(c,'p11',[am(0,100,400),am(333,180,350),am(900,600,410)],0,900,1);
  const d=M.clona(JSON.parse(JSON.stringify(c)));
  for(const tm of [0,17,333,334,600,899,900,2000])assert.deepStrictEqual(M.estadoEm(c,'p11',tm,base),M.estadoEm(d,'p11',tm,base));
});
t('marcas, duração e apagar trilha', ()=>{
  const c=M.novaCena({atores});
  M.gravaTrecho(c,'p11',[am(0,0,0),am(800,0,0)],0,800,1);
  M.marca(c,{t:1200,tipo:'contato',ator:'p11'}); M.marca(c,{t:400,tipo:'nota',ator:'e10',texto:'voa'});
  assert.deepStrictEqual(c.marcas.map(m=>m.t),[400,1200]);
  assert.strictEqual(M.duracao(c),1200);
  M.apagaTrilha(c,'p11');
  assert.strictEqual(c.trilhas.p11,undefined); assert.strictEqual(c.marcas.length,1);
});
t('valida pega arquivo quebrado', ()=>{
  const c=M.novaCena({atores});
  assert.deepStrictEqual(M.valida(c),[]);
  assert.ok(M.valida({formato:'x'}).length);
  c.trilhas.p11=[am(10,0,0),am(5,0,0)];
  assert.ok(M.valida(c).some(e=>e.includes('fora de ordem')));
  c.trilhas={zz:[am(0,0,0)]};
  assert.ok(M.valida(c).some(e=>e.includes('inexistente')));
});

console.log(`test_modelo (gravador): ${ok} ok`);
