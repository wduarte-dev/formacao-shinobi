// Verifica o motor lendo a sintaxe dos scripts clássicos, sem executar o jogo.
'use strict';
const {readFileSync, readdirSync}=require('node:fs');
const {join}=require('node:path');
const {parse}=require('acorn');

const PURAS=new Set(['regra.js','state.js','ia.js','combos.js']);
const TELA=new Set(['battle.js','cine.js','combat.js','fx.js','kaen-dragao.js','kazan.js',
  'kit.js','sprites.js','tocador.js','vista.js']);
const GENERICOS=new Set([...PURAS,...TELA].filter(file=>!['kaen-dragao.js','kazan.js'].includes(file)));
const BROWSER=new Set(['document','window','navigator','localStorage','sessionStorage','HTMLElement',
  'getComputedStyle','Image','Audio','sfx','$','classList','style','setTimeout','clearTimeout',
  'setInterval','clearInterval','requestAnimationFrame','cancelAnimationFrame','performance','Date',
  'sleep','battleAfter','animMs','hitstop','gate','setAnim','fl','upd','speed']);
const COMPARACOES=new Set(['===','!==','==','!=']);
const GLOBAIS=new Set(['globalThis','window','self']);

function* nos(node,parent=null,local=false,rotina='<topo>'){
  yield {node,parent,local,rotina};
  const funcao=['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression','StaticBlock'].includes(node.type);
  const nomeRotina=node.id?.name||(parent?.type==='VariableDeclarator'?parent.id.name:undefined);
  const childRotina=funcao&&nomeRotina?nomeRotina:rotina;
  for(const value of Object.values(node)){
    for(const child of Array.isArray(value)?value:[value]){
      if(child?.type)yield* nos(child,node,local||funcao,childRotina);
    }
  }
}

function nome(node){
  if(node?.type==='Identifier')return node.name;
  if(node?.type==='Literal'&&typeof node.value==='string')return node.value;
}
function propriedade(node){
  if(node?.type==='ChainExpression')node=node.expression;
  if(node?.type!=='MemberExpression')return;
  if(!node.computed||node.property.type==='Literal')return nome(node.property);
}
function* nomesDeclarados(pattern){
  switch(pattern.type){
    case 'Identifier': yield pattern.name; break;
    case 'AssignmentPattern': yield* nomesDeclarados(pattern.left); break;
    case 'RestElement': yield* nomesDeclarados(pattern.argument); break;
    case 'ObjectPattern':
      for(const p of pattern.properties)yield* nomesDeclarados(p.type==='Property'?p.value:p);
      break;
    case 'ArrayPattern':
      for(const el of pattern.elements)if(el)yield* nomesDeclarados(el);
  }
}
const opcoes={ecmaVersion:'latest',sourceType:'script',locations:true};

function fichas(source){
  for(const {node} of nos(parse(source,opcoes))){
    if(node.type==='VariableDeclarator'&&node.id.name==='N'&&node.init?.type==='ObjectExpression'){
      return new Set(node.init.properties.map(p=>nome(p.key)).filter(Boolean));
    }
  }
  throw Error('Cadastro N não encontrado em js/data.js');
}

function analisa(file,source,ninjas){
  const comments=[];
  const program=parse(source,{...opcoes,onComment:comments});
  const avisos=[];
  const justificada=node=>comments.some(c=>/^\s*global-motor:\s*\S/.test(c.value)&&(
    (c.start>=node.end&&c.loc.start.line===node.loc.end.line)||
    (c.loc.end.line===node.loc.start.line-1&&!source.slice(c.end,node.start).trim()
      &&!source.slice(source.lastIndexOf('\n',c.start-1)+1,c.start).trim())
  ));
  for(const {node,parent,local,rotina} of nos(program)){
    const aponta=(origem,regra,chave)=>avisos.push({file,line:origem.loc.start.line,regra,chave,rotina});
    const prop=node.type==='MemberExpression'?propriedade(node):undefined;
    if(PURAS.has(file)){
      const referencia=node.type==='Identifier'&&!(parent?.type==='MemberExpression'&&parent.property===node&&!parent.computed)
        &&!(parent?.type==='Property'&&parent.key===node&&!parent.computed&&!parent.shorthand);
      if(referencia&&BROWSER.has(node.name))aponta(node,'pureza',node.name);
      if(prop&&BROWSER.has(prop)&&(GLOBAIS.has(nome(node.object))||['classList','style'].includes(prop))){
        aponta(node,'pureza',prop);
      }
      if(node.async||node.type==='AwaitExpression')aponta(node,'pureza','async/await');
    }
    if(TELA.has(file)&&prop==='state'&&propriedade(node.object)!=='v'){
      aponta(node,'estado',source.slice(node.start,node.end).replace(/\s/g,''));
    }
    if(GENERICOS.has(file)&&node.type==='BinaryExpression'&&COMPARACOES.has(node.operator)){
      const [id,valor]=node.left.type==='Literal'?[node.right,node.left]:[node.left,node.right];
      if((propriedade(id)==='id'||id.name==='id')&&valor.type==='Literal'&&ninjas.has(valor.value)){
        aponta(node,'ficha',node.operator+valor.value);
      }
    }
    if(GENERICOS.has(file)&&node.type==='SwitchStatement'&&(propriedade(node.discriminant)==='id'||node.discriminant.name==='id')){
      for(const item of node.cases){
        if(item.test?.type==='Literal'&&ninjas.has(item.test.value))aponta(item,'ficha','case '+item.test.value);
      }
    }
    if(TELA.has(file)&&(node.type==='VariableDeclarator'||node.type==='AssignmentExpression')){
      const {id,left,init,right}=node, pattern=id||left, objeto=init||right;
      if(pattern.type==='ObjectPattern'&&propriedade(objeto)!=='v'){
        for(const p of pattern.properties){
          if(nome(p.key)==='state'&&(!p.computed||p.key.type==='Literal'))aponta(p,'estado','{ state }');
        }
      }
    }
    if(node.type==='VariableDeclaration'&&(parent?.type==='Program'||node.kind==='var'&&!local)&&!justificada(node)){
      for(const declaration of node.declarations){
        for(const id of nomesDeclarados(declaration.id))aponta(declaration,'global',id);
      }
    }
    if(node.type==='ClassDeclaration'&&parent?.type==='Program'&&!justificada(node))aponta(node,'global',node.id.name);
    if(node.type==='AssignmentExpression'&&GLOBAIS.has(nome(node.left.object))){
      const id=propriedade(node.left);
      if(id&&!justificada(parent?.type==='ExpressionStatement'?parent:node))aponta(node,'global',id);
    }
  }
  return avisos;
}

function chaveLegado({regra,chave,rotina}){
  return regra==='global'?regra+'|'+chave:[regra,rotina,chave].join('|');
}

function violacoes(avisos,legado){
  const restantes=new Map();
  for(const [file,entradas] of Object.entries(legado)){
    for(const entrada of entradas){
      const chave=file+'|'+entrada;
      restantes.set(chave,(restantes.get(chave)||0)+1);
    }
  }
  return avisos.filter(aviso=>{
    if(aviso.regra==='pureza')return true;
    const id=aviso.file+'|'+chaveLegado(aviso), n=restantes.get(id)||0;
    if(!n)return true;
    restantes.set(id,n-1);
    return false;
  });
}

function inspeciona(dir){
  const ninjas=fichas(readFileSync(join(dir,'data.js'),'utf8'));
  return readdirSync(dir).filter(file=>file.endsWith('.js')).sort().flatMap(file=>{
    try{return analisa(file,readFileSync(join(dir,file),'utf8'),ninjas);}
    catch(error){throw Error('js/'+file+' — '+error.message);}
  });
}

const mensagens={
  pureza:'dependência da apresentação na regra',
  estado:'a tela deve usar a vista ou o evento',
  ficha:'use dados da ficha ou um gancho para o ninja',
  global:'reduza o escopo ou justifique com // global-motor: motivo'
};

if(require.main===module){
  const avisos=inspeciona(join(__dirname,'..','js'));
  const legado=JSON.parse(readFileSync(join(__dirname,'lint_motor_legado.json'),'utf8'));
  const erros=violacoes(avisos,legado);
  for(const {file,line,regra,chave} of erros)console.error(`js/${file}:${line} [${regra}] ${chave} — ${mensagens[regra]}`);
  if(erros.length)process.exitCode=1;
  else console.log('Fiscal do motor: nenhuma violação nova.');
}

module.exports={analisa,inspeciona,violacoes,chaveLegado};
