#!/usr/bin/env node
// IA inimiga por pontuação (js/ia.js) em Node: alvo por nota, jutsu por nota, ruído pela dificuldade `ai`.
'use strict';
const fs=require('fs'), path=require('path'), vm=require('vm'), assert=require('assert/strict');
const ctx={round:1,fieldA:null,foe:{ai:1},chakra:{p:0,e:40},rolls:[],mark:null,
  battleRandom(){ return ctx.rolls.length?ctx.rolls.shift():.5; },
  foes:u=>ctx.alvos.filter(x=>x.alive), expFx:()=>null, unl:()=>null, fieldMul:()=>1, team:()=>[], livingClones:()=>[]};
ctx.alvos=[]; vm.createContext(ctx);
for(const n of ['regra','ia'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',n+'.js'),'utf8')+(n==='ia'?'\n;Object.assign(globalThis,{iaQuerJutsu,iaAlvo});':''),ctx);
const n=(o)=>({side:'p',alive:true,hp:1000,max:1000,shield:0,def:0,atk:100,row:0,depth:0,state:null,d:{el:'Fogo'},...o});
const eu=n({side:'e',atk:100,d:{el:'Fogo',normal:{mult:1},jutsu:{mult:1,cause:'D'}}});
// alvo: finalizável e fraco ao elemento ganha do saudável
const sano=n({row:0}), fraco=n({row:0,hp:50,d:{el:'Vento'}});
assert.equal(ctx.iaAlvo(eu,'front',false,[sano,fraco]),fraco);
assert.equal(ctx.iaAlvo(eu,'front',false,[sano]),undefined);          // um só: deixa o pick antigo
assert.equal(ctx.iaAlvo(n({d:{el:'Fogo'}}),'front',false,[sano,fraco]),undefined);   // lado do jogador não usa
assert.equal(ctx.iaAlvo(eu,'weak',false,[sano,fraco]),undefined);
// jutsu: ai=1 solta com nota base; desvantagem total segura; chakra no teto solta sempre
ctx.alvos=[sano]; ctx.foe.ai=1;
assert.equal(ctx.iaQuerJutsu(eu,eu.d.jutsu,1),true);
ctx.alvos=[n({d:{el:'Água'}})];
assert.equal(ctx.iaQuerJutsu(eu,eu.d.jutsu,1),false);
assert.equal(ctx.iaQuerJutsu(eu,eu.d.jutsu,0),false);   // ai 0 nunca arma
ctx.chakra.e=100; assert.equal(ctx.iaQuerJutsu(eu,eu.d.jutsu,1),true); ctx.chakra.e=40;
// finalizar + dissipar campo do jogador compensam a desvantagem
ctx.alvos=[n({d:{el:'Água'},hp:10})]; assert.equal(ctx.iaQuerJutsu(eu,eu.d.jutsu,1),true);
// ruído: ai baixo pode errar
ctx.alvos=[sano]; ctx.rolls=[0]; assert.equal(ctx.iaQuerJutsu(eu,eu.d.jutsu,.2),false);
ctx.rolls=[1]; assert.equal(ctx.iaQuerJutsu(eu,eu.d.jutsu,.2),true);
console.log('ok test_ia');
