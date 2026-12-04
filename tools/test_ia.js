#!/usr/bin/env node
// IA inimiga por pontuação (js/ia.js) em Node: alvo por nota, jutsu por nota, ruído pela dificuldade `ai`.
'use strict';
const fs=require('fs'), path=require('path'), vm=require('vm'), assert=require('assert/strict');
const ctx={round:1,fieldA:null,foe:{ai:1},chakra:{p:0,e:40},rolls:[],mark:null,
  battleRandom(){ return ctx.rolls.length?ctx.rolls.shift():.5; },
  foes:u=>ctx.alvos.filter(x=>x.alive&&x.side!==u.side), expFx:()=>null, unl:()=>null, fieldMul:()=>1, team:()=>[], livingClones:()=>[]};
ctx.alvos=[]; vm.createContext(ctx);
for(const n of ['regra','ia'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',n+'.js'),'utf8')+(n==='ia'?'\n;Object.assign(globalThis,{iaQuerJutsu,iaAlvo,pick});':''),ctx);
const n=(o)=>({side:'p',alive:true,hp:1000,max:1000,shield:0,def:0,atk:100,row:0,depth:0,state:null,d:{el:'Fogo'},...o});
const eu=n({side:'e',atk:100,d:{el:'Fogo',normal:{mult:1},jutsu:{mult:1,cause:'D'}}});
const jogador=n({side:'p',atk:100,d:{el:'Fogo',normal:{mult:1},jutsu:{mult:1,cause:'D'}}});

// 1. Básico e Forte da IA (isJ=false) nunca passam por iaAlvo
const frente=n({row:0,depth:0,hp:1000,d:{el:'Água'}});
const tras=n({row:0,depth:2,hp:10,d:{el:'Vento'}});
assert.equal(ctx.iaAlvo(eu,'front',false,[frente,tras]),undefined);
assert.equal(ctx.iaAlvo(eu,'row',false,[frente,tras]),undefined);

// 2. Simetria 100% entre IA e jogador em pick(..., 'front', false)
ctx.alvos=[frente,tras];
assert.equal(ctx.pick(eu,'front',false),frente);   // não pula tanque na frente pelo fraco atrás
const frenteE=n({side:'e',row:0,depth:0,hp:1000,d:{el:'Água'}});
const trasE=n({side:'e',row:0,depth:2,hp:10,d:{el:'Vento'}});
ctx.alvos=[frenteE,trasE];
assert.equal(ctx.pick(jogador,'front',false),frenteE);

// Clone na frente absorve golpe antes do invocador fraco atrás
const cloneFrente=n({row:0,depth:0,hp:266,max:266,owner:tras,d:{el:'Vento'}});
ctx.alvos=[cloneFrente,tras];
assert.equal(ctx.pick(eu,'front',false),cloneFrente);

// Linha do atacante vazia: escolhe linha mais próxima empatando pra cima (row 0 antes de row 2) e menor depth
const euMeio=n({side:'e',row:1,atk:100,d:{el:'Fogo',normal:{mult:1},jutsu:{mult:1,cause:'D'}}});
const jogMeio=n({side:'p',row:1,atk:100,d:{el:'Fogo',normal:{mult:1},jutsu:{mult:1,cause:'D'}}});
const r0d1=n({row:0,depth:1,hp:1000,d:{el:'Água'}});
const r0d2=n({row:0,depth:2,hp:1,d:{el:'Vento'}});
const r2d0=n({row:2,depth:0,hp:1,d:{el:'Vento'}});
ctx.alvos=[r2d0,r0d2,r0d1];
assert.equal(ctx.pick(euMeio,'front',false),r0d1);
const er0d1=n({side:'e',row:0,depth:1,hp:1000,d:{el:'Água'}});
const er0d2=n({side:'e',row:0,depth:2,hp:1,d:{el:'Vento'}});
const er2d0=n({side:'e',row:2,depth:0,hp:1,d:{el:'Vento'}});
ctx.alvos=[er2d0,er0d2,er0d1];
assert.equal(ctx.pick(jogMeio,'front',false),er0d1);

// 3. Jutsu de alvo único da IA (mode='front', isJ=true) pontua todo o campo
const sano=n({row:0,depth:0,hp:1000,d:{el:'Fogo'}});
const fraco=n({row:2,depth:2,hp:50,d:{el:'Vento'}});
ctx.alvos=[sano,fraco]; ctx.foe.ai=1;
assert.equal(ctx.iaAlvo(eu,'front',true,[sano,fraco]),fraco);
assert.equal(ctx.pick(eu,'front',true),fraco);
assert.equal(ctx.iaAlvo(eu,'front',true,[sano]),undefined);             // um só: deixa o pick antigo
assert.equal(ctx.iaAlvo(jogador,'front',true,[sano,fraco]),undefined);  // lado do jogador não usa
assert.equal(ctx.iaAlvo(eu,'weak',true,[sano,fraco]),undefined);
assert.equal(ctx.iaAlvo(eu,'random',true,[sano,fraco]),undefined);

// Jutsu com elemento próprio (j.el diferente de u.d.el)
const terraComJutsuFogo=n({side:'e',atk:100,d:{el:'Terra',normal:{mult:1},jutsu:{el:'Fogo',mult:1}}});
const alvoRaio=n({row:0,depth:0,hp:1000,d:{el:'Raio'}});     // Terra bate Raio, mas Fogo é neutro em Raio
const alvoVento=n({row:2,depth:2,hp:1000,d:{el:'Vento'}});   // Fogo bate Vento (+25%)
assert.equal(ctx.iaAlvo(terraComJutsuFogo,'front',true,[alvoRaio,alvoVento]),alvoVento);

// 4. Jutsu de linha da IA (mode='row', isJ=true)
const r0a=n({row:0,depth:0,hp:1000,d:{el:'Fogo'}});
const r2a=n({row:2,depth:0,hp:1000,d:{el:'Fogo'}});
const r2b=n({row:2,depth:1,hp:900,d:{el:'Fogo',jutsu:{heal:2}}});
assert.equal(ctx.iaAlvo(eu,'row',true,[r0a,r2a,r2b]),r2b);   // 2 alvos em row 2 vencem 1 alvo em row 0; escolhe o melhor dentro da linha

// 1 alvo finalizável com vantagem vence 2 alvos saudáveis em desvantagem
const r0Desv1=n({row:0,depth:0,hp:1000,d:{el:'Água'}});
const r0Desv2=n({row:0,depth:1,hp:1000,d:{el:'Água'}});
const r2Fin=n({row:2,depth:2,hp:50,d:{el:'Vento'}});
assert.equal(ctx.iaAlvo(eu,'row',true,[r0Desv1,r0Desv2,r2Fin]),r2Fin);

// Ruído em ai baixo pode alternar linha/alvo escolhido
ctx.foe.ai=.2;
ctx.rolls=[0,1,.5];
assert.equal(ctx.iaAlvo(eu,'row',true,[r0a,r2a]),r2a);
ctx.rolls=[1,0,.5];
assert.equal(ctx.iaAlvo(eu,'row',true,[r0a,r2a]),r0a);
ctx.foe.ai=1; ctx.rolls=[];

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
