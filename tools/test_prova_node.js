#!/usr/bin/env node
// Campo de Provas completo, com as mesmas regras do navegador e sem DOM ou relógio.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const modules=['data','state','regra','tocador','kaen-golpes','kaen-dragao','kazan','combat','prova'];
const context=vm.createContext({});
for(const name of modules){
  const filename=path.join(__dirname,'..','js',name+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}

const simulate=vm.runInContext(`cfg=>{
  provaConfig(cfg);
  foe=provaFoe();
  U={
    p:prova.p.map((u,i)=>mkUnit(u.id,'p',i,u.row,u.depth,1)),
    e:foe.team.map(([id,row,depth],i)=>mkUnit(id,'e',i,row,depth,foe.mult)),
    clones:[],
  };
  round=0; maxCombo=0; fieldA=null; mark=null; curSide='p';
  hitsR={p:0,e:0}; chainOpenJ=false;
  provaApply();
  const {res}=simulaLuta();
  const {copia,...digital}=provaDigital(res);
  return JSON.stringify(digital);
}`,context);

const {copia,...expected}=require('./prova/digital.json').padrao;
const first=simulate({});
assert.deepEqual(JSON.parse(first),expected);
assert.equal(simulate({}),first,'repetir com a mesma semente deve produzir o mesmo resultado');
assert.notEqual(simulate({seed:1}),first,'outra semente deve mudar a luta');
console.log('Campo de Provas em Node: '+expected.hash+' ('+expected.acoes+' ações)');
