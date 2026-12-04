// Regressões do fiscal do motor: cada fronteira rejeita uma mudança real e aceita os usos previstos.
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {analisa,violacoes}=require('./lint_motor');
const ninjas=new Set(['kaen','iwao']);
const achados=(arquivo,src)=>analisa(arquivo,src,ninjas).map(({regra,chave})=>[regra,chave]);

test('regra pura não lê DOM, som ou relógio',()=>{
  assert.deepEqual(achados('regra.js',`function golpe(u){
    globalThis['document'].querySelector('#alvo');
    sfx.hit(); setTimeout(()=>{},100);
  }`),[['pureza','document'],['pureza','sfx'],['pureza','setTimeout']]);
  assert.deepEqual(achados('regra.js',`// exemplo com document e sleep()
    function dano(u){return u.documento;} function nota(){return 'window e sfx.hit()';}`),[]);
});

test('comparação com ID de ninja fica fora dos módulos genéricos',()=>{
  assert.deepEqual(achados('combat.js',"if('kaen' === u?.['id']) golpes(); switch(u.id){case 'iwao': break;}"),
    [['ficha','===kaen'],['ficha','case iwao']]);
  assert.deepEqual(achados('combat.js',"if(u.id===t.id || u.d.roteiro==='gigante') registrar();"),[]);
  assert.deepEqual(achados('kaen-dragao.js',"function cine(u){if(u.id==='kaen') toca();}"),[]);
});

test('tela lê estado da vista; regra lê o estado de combate',()=>{
  assert.deepEqual(achados('vista.js',"function posa(u){const {state:s}=u; return u?.['state']||s;}"),
    [['estado','{ state }'],['estado',"u?.['state']"]]);
  assert.deepEqual(achados('vista.js',"function posa(u){const {state}=u.v; return u.v?.state||state;}"),[]);
  assert.deepEqual(achados('regra.js',"function causa(u){return u.state;}"),[]);
});

test('globais novas exigem justificativa associada à declaração',()=>{
  assert.deepEqual(achados('battle.js',`
    const {camada, pos: coord}=opcoes;
    function abrir(){const local=1;}
    if(ativo){var temporaria=1; let interna=2;}
    window.foo=1;
    // global-motor: expõe a vista aos scripts clássicos
    const vistaPartilhada={};
    const Relogio={}; // global-motor: utilizado por battle.js e kit.js
    const separada={};`),
  [['global','camada'],['global','coord'],['global','temporaria'],['global','foo'],['global','separada']]);
});

test('o legado perde a tolerância ao repetir uma ocorrência',()=>{
  const encontrados=analisa('battle.js',"function antiga(u){return u.state;} function nova(u){return u.state;}",ninjas);
  const legado={'battle.js':['estado|antiga|u.state']};
  assert.deepEqual(violacoes(encontrados,legado).map(a=>a.rotina),['nova']);
  assert.equal(violacoes([...encontrados,encontrados[0]],legado).length,2);
});
