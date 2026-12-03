// main.js — ligação dos botões e inicialização
"use strict";
function leave(to){cancelBattleWork(); setDevFreeze(false); setPaused(false); battleOn=false; if(typeof ambStop==='function')ambStop(); if(typeof kdVideoRelease==='function')kdVideoRelease(); musStop(); ambSndStop(); show(to); musMenu();}
function toggleDevFreeze(){ if(dev&&battleOn)setDevFreeze(!devFrozen); }
document.addEventListener('keydown',e=>{
  if(e.repeat||!dev||!battleOn)return;
  const tecla=e.key.toLowerCase();
  if(tecla==='f'){ e.preventDefault(); toggleDevFreeze(); }
  if(tecla==='r'&&voltaRodada())e.preventDefault();
});
$('sBattle').addEventListener('click',e=>{
  if(devFrozen&&!e.target.closest('#bQuit')){e.preventDefault(); e.stopImmediatePropagation();}
},true);
$('bPause').onclick=()=>setPaused(!paused);
$('bSpeed').onclick=()=>{speed=speed===1?2:speed===2?.5:1; $('bSpeed').textContent=speed+'x';};
$('bAuto').onclick=()=>{mudaAuto(); $('bAuto').classList.toggle('on',autoP); $('bAuto').setAttribute('aria-pressed',autoP);};
$('bQuit').onclick=()=>{ const to=expB?'sExp':acad?'sAcad':'sMap'; if(expB)expCancelBattle(); leave(to); };
$('ovB').onclick=()=>{ const to=expB?'sExp':acad?'sAcad':'sMap'; expB=null; leave(to); };
$('ovA').onclick=()=>startBattle(); $('ovN').onclick=()=>{foeIx=Math.min(FOES.length-1,foeIx+1); startBattle();};
// log minimizável: ▼ desce (só a última linha aparece), ▲ sobe; lembra a escolha
function logMin(on){$('log').classList.toggle('min',on); $('logT').classList.toggle('min',on); $('logT').textContent=on?'▲':'▼'; try{localStorage.setItem('shinobi-logmin',on?'1':'');}catch(e){}}
$('logT').onclick=()=>logMin(!$('log').classList.contains('min'));
try{logMin(localStorage.getItem('shinobi-logmin')==='1');}catch(e){}
