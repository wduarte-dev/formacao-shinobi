#!/usr/bin/env node
// Campo de Provas completo, com as mesmas regras do navegador e sem DOM ou relógio.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const modules=['data','state','regra','tocador','kaen-golpes','prova'];
const context=vm.createContext({});
for(const name of modules){
  const filename=path.join(__dirname,'..','js',name+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}

const simulate=vm.runInContext(`(cfg,cache=false,interrompe=false)=>{
  provaConfig(cfg);
  iniciaCombate(provaFoe(),prova.p);
  let res;
  if(cache){
    const original=resolveAcaoDaVez;
    let calculos=0, tocadas=0, contagemAoReplanejar=null;
    resolveAcaoDaVez=(...args)=>{ calculos++; return original(...args); };
    try{
      const plano=planejaAuto();
      plano.prepara(1);
      if(round!==0||provaEvs.length)throw Error('previsão vazou estado ou eventos');
      const calculosIniciais=calculos;
      const batalha=resolveBatalha(plano.rolar);
      let passo=batalha.next();
      while(!passo.done){
        const {tipo,u,sk,isJ,firstInitiative}=passo.value;
        if(interrompe&&tipo==='preparaRodada'&&round===1){
          plano.prepara(firstInitiative);
          contagemAoReplanejar=calculos;
        }
        if(tipo==='acao'){
          if(interrompe&&tocadas===2)plano.descarta();
          adianta(()=>plano.acao(u,sk,isJ));
          tocadas++;
        }
        passo=batalha.next();
      }
      res=passo.value.res;
      plano.encerra();
      if(calculosIniciais!==tocadas || calculos!==(interrompe?contagemAoReplanejar:tocadas))
        throw Error('as ações previstas devem ser reaproveitadas');
    }finally{ resolveAcaoDaVez=original; }
  }else ({res}=simulaLuta());
  const {copia,...digital}=provaDigital(res);
  return JSON.stringify(digital);
}`,context);

const {copia,...expected}=require('./prova/digital.json').padrao;
const first=simulate({});
assert.deepEqual(JSON.parse(first),expected);
assert.equal(simulate({}),first,'repetir com a mesma semente deve produzir o mesmo resultado');
assert.equal(simulate({},true),first,'Auto deve reproduzir toda a previsão');
assert.equal(simulate({},true,true),first,'descartar a previsão conserva o RNG da luta');
assert.notEqual(simulate({seed:1}),first,'outra semente deve mudar a luta');
for(const seed of [1,2,7,42]){
  assert.equal(simulate({seed},true),simulate({seed}),`replay divergente na semente ${seed}`);
}
console.log('Campo de Provas em Node: '+expected.hash+' ('+expected.acoes+' ações)');
