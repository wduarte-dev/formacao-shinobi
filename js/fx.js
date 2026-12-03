// fx.js — partículas e efeitos de elemento (canvas)
"use strict";
let fxDirty=false; const FX=[], BOLT=[], SLN=[], WAVES=[]; const fxcEl=$('fxc'), fxc=fxcEl.getContext('2d'), K=2.5;
if(fxcEl?.style)fxcEl.style.display='none';
const R=(a,b)=>a+Math.random()*(b-a), pk=a=>a[Math.random()*a.length|0];
// teto de partículas: no modo leve nasce menos e o limite é menor
function em(n,f){ const cap=lite?60:260; if(lite)n=Math.ceil(n*.35); for(let i=0;i<n&&FX.length<cap;i++)FX.push(f(i));}
// valores em "unidades de efeito": o K converte para o tamanho do palco
function prt(x,y,dx,dy,vx,vy,g,life,w,h,col,round){return{x:x+dx*K,y:y+dy*K,vx:vx*K,vy:vy*K,g:g*K,life,max:life,w:w*K,h:(h||w)*K,col,round};}
function fxStep(k,elapsed){
  const c=fxc; if(!FX.length&&!BOLT.length&&!SLN.length&&!WAVES.length&&!kazanFxActive()){ if(fxDirty){c.clearRect(0,0,384,216);if(fxcEl?.style)fxcEl.style.display='none';fxDirty=false;} return; }
  if(!fxDirty){ if(fxcEl?.style)fxcEl.style.display=''; fxDirty=true; } c.clearRect(0,0,384,216);
  kazanDraw(c,elapsed);
  for(let i=WAVES.length-1;i>=0;i--){ const w=WAVES[i]; w.t+=k; if(!w.hit&&w.t>=w.crashT){w.hit=true; w.onCrash&&w.onCrash();} if(w.t>=w.end){WAVES.splice(i,1);continue;} drawWave(c,w); }
  for(let i=FX.length-1;i>=0;i--){const p=FX[i]; p.vy+=p.g*k; p.x+=p.vx*k; p.y+=p.vy*k; p.life-=k; if(p.life<=0){FX.splice(i,1);continue;}
    c.globalAlpha=Math.min(1,p.life/p.max*1.6)*(p.round?.7:1); c.fillStyle=p.col;
    if(p.round){c.beginPath();c.arc(p.x/3,p.y/3,p.w/6,0,7);c.fill();}
    else c.fillRect(Math.round((p.x-p.w/2)/3),Math.round((p.y-p.h/2)/3),Math.max(1,Math.round(p.w/3)),Math.max(1,Math.round(p.h/3)));}
  for(let i=BOLT.length-1;i>=0;i--){const b=BOLT[i]; b.life-=k; if(b.life<=0){BOLT.splice(i,1);continue;}
    c.globalAlpha=1; c.strokeStyle=b.col; c.lineWidth=b.lw; c.beginPath(); b.pts.forEach((q,j)=>j?c.lineTo(q[0]/3,q[1]/3):c.moveTo(q[0]/3,q[1]/3)); c.stroke();}
  for(let i=SLN.length-1;i>=0;i--){const l=SLN[i]; l.x+=l.vx*k; l.y+=l.vy*k; l.life-=k; if(l.life<=0){SLN.splice(i,1);continue;}   // linhas de velocidade
    c.globalAlpha=l.a*Math.min(1,l.life/l.max*2); c.fillStyle='#fff'; c.fillRect(l.x|0,l.y|0,l.w,l.h);}
  c.globalAlpha=1;
}
// linhas de velocidade (coordenadas do canvas 384x216): R = horizontais correndo pro lado; L/D = verticais subindo/descendo
function slineFx(state){ const n=lite?9:18, v=state==='R';
  for(let i=0;i<n;i++){ const len=R(30,110), life=R(14,24);
    if(v)SLN.push({x:R(-120,384),y:R(0,216),w:len,h:Math.random()<.3?2:1,vx:R(9,15)*(Math.random()<.5?1:-1),vy:0,life,max:life,a:R(.35,.8)});
    else SLN.push({x:R(0,384),y:R(-120,216),w:Math.random()<.3?2:1,h:len,vx:0,vy:R(9,15)*(state==='L'||state==='V'?-1:1),life,max:life,a:R(.35,.8)}); } }
// rastro de quem foi arremessado: riscos brancos ao longo do caminho (x/y do palco)
function trailFx(x0,y0,x1,y1,state){ const hz=state==='R', n=lite?5:10;
  for(let i=0;i<n;i++){ const f=i/n, x=x0+(x1-x0)*f, y=y0+(y1-y0)*f;
    FX.push(prt(x,y,R(-4,4)*(hz?0:1),R(-14,14)*(hz?1:.3),0,0,0,8+f*10,hz?R(14,30):1.2,hz?1.2:R(14,30),'#ffffffcc')); } }
const PAL={Fogo:['#fff3a0','#ffb327','#e5533d','#8a2424'],'Água':['#ffffff','#9fd4ff','#3d8fe5','#2a5fb0'],Raio:['#ffffff','#fff27a','#e5c33d'],Terra:['#d9b27a','#9a7748','#5a4634'],
  Vento:['#ffffff','#c9f5e2','#5fc9a0'],Sombra:['#c9b4ff','#9a7fe0','#2a2340','#000000'],Névoa:['#ffffff','#d9c8f5','#b79ae0','#7d6aa8'],Gelo:['#ffffff','#c8f1fb','#7fd3e8'],Veneno:['#ead6ff','#a46be0','#6a2d9c'],Neutro:['#fff3d6','#ffbe64','#e8803a','#8c462b'],Som:['#fff3c2','#e8b83a','#e8643a'],'Espaço':['#ffffff','#fff3b0','#f2c14e','#1b2a5c']};
// ondas sonoras desenhadas em código (jutsu com wave): anéis dourados saem do conjurador e cobrem o campo; cada alvo vibra com anéis menores
function soundWave(u,ts){ const a=cur(u), cy=a.y-58*(u.d.size||1), n=lite?3:6, cols=['#ffd34d','#ff9a3c','#fff0b0'];
  const ring=(x,y,size,t,delay,c,bw)=>battleAfter(()=>{ const e=document.createElement('div'); e.className='swave'; e.style.left=x+'px'; e.style.top=y+'px'; if(bw)e.style.setProperty('--b',bw+'px');
    e.style.width=size+'px'; e.style.height=(size*.62)+'px'; e.style.setProperty('--c',c); e.style.setProperty('--t',t+'s'); $('fx').appendChild(e); battleAfter(()=>e.remove(),t*1000+60); },delay/speed);
  for(let i=0;i<n;i++){ ring(a.x,cy,1400,1.2,i*120,cols[i%3],12); ring(a.x,cy,620,.7,i*120+40,cols[(i+1)%3],8); }   // pulsos grandes + médios
  ts.forEach((t,j)=>{ const p=cur(t); for(let k=0;k<(lite?2:4);k++)ring(p.x,p.y-56*(t.d.size||1),210,.5,220+j*40+k*130,cols[k%3],9); });   // alvo vibrando
  em(lite?10:24,()=>prt(a.x,cy,R(-10,10),R(-10,10),R(-3,3),R(-2,2),0,R(18,30),R(3,5),0,pk(cols)));
}
function elFx(u,ts){
  const el=u.d.el, pal=PAL[el], dir=u.side==='p'?1:-1;
  for(const t of ts){ const p=cur(t), x=p.x, y=p.y;
    if(el==='Fogo')em(46,()=>prt(x,y,R(-14,14),-R(0,22),R(-1.8,1.8),R(-4.2,-.6),-.03,R(24,46),R(4,9),0,pk(pal)));
    else if(el==='Água')em(50,()=>prt(x,y,-dir*R(40,95),-R(0,62),dir*R(3,6.5),R(-1,1),.06,R(18,30),R(4,7),0,pk(pal)));
    else if(el==='Raio'){ for(let b=0;b<3;b++){const pts=[]; const bx=x+R(-34,34)*K, ty=y-26*K; for(let k=0;k<=7;k++)pts.push([bx+(x-bx)*k/7+(k<7?R(-10,10)*K:0),ty*k/7]); BOLT.push({pts,life:R(6,13),col:pk(pal),lw:b?1:2});}
      em(22,()=>prt(x,y,0,-26,R(-4.5,4.5),R(-4.5,4.5),0,R(8,16),3,0,pk(pal))); }
    else if(el==='Terra')em(30,()=>prt(x,y,R(-22,22),0,R(-1.3,1.3),R(-6.5,-2.5),.3,R(26,40),R(5,11),0,pk(pal)));
    else if(el==='Vento')em(48,()=>prt(x,y,-dir*R(50,125),-R(0,66),dir*R(6,10),R(-.3,.3),0,R(14,22),R(14,28),2,pk(pal)));
    else if(el==='Sombra'){ em(38,()=>{const a=R(0,6.28),r=R(40,62);return prt(x,y,Math.cos(a)*r,-28+Math.sin(a)*r,-Math.cos(a)*2.5,-Math.sin(a)*2.5,0,R(16,22),R(3,6),0,pk(pal));});
      BOLT.push({pts:[[x-32*K,y-60*K],[x+32*K,y+2*K]],life:9,col:'#ffffff',lw:2},{pts:[[x+32*K,y-60*K],[x-32*K,y+2*K]],life:13,col:'#c9b4ff',lw:2}); }
    else if(el==='Gelo'){ em(18,()=>prt(x,y,R(-28,28),-R(110,175),0,R(7,10),0,R(14,18),4,13,pk(pal))); em(22,()=>prt(x,y,0,-24,R(-3.2,3.2),R(-3.2,3.2),.05,R(26,38),4,0,pk(pal))); }
    else em(34,()=>prt(x,y,R(-28,28),-R(0,46),R(-.5,.5),R(-.9,-.2),0,R(40,64),R(10,19),0,pk(pal),1));
  }
}
// ===== ONDAS DE ÁGUA (Mizuha) desenhadas em código no canvas 384x216: pixel art de verdade, sem bloco quadrado =====
// waveFx(o): o.dir lado do atacante; o.x/o.y = pés do alvo (onda local da perseguição) ou nada (Tsunami: parede na tela toda).
// fases em fração de crashT (quadros de 60fps, já com a velocidade): brota do chão · a parede sobe e avança · a crista curva e DESABA
// (onCrash/w.hit = hora do dano) · a água escoa e some. F/L/back em colunas "pra frente" (espelha quando vem da direita).
const WCOL={foam:'#ffffff',lil:'#d9d2ff',lt:'#9fd4ff',md:'#3d8fe5',dk:'#2a5fb0',dp:'#1d3f86'};
function waveFx(o){ const d=o.dir, loc=o.x!=null, fwd=x=>d>0?x:383-x;
  const w=loc?{t:0,dir:d,crashT:40,end:78,G:Math.min(212,o.y/3+3),F0:fwd(o.x/3)-46,L:o.small?50:62,Hm:o.small?24:58,back:o.small?60:74,pw:2.6,seed:Math.random()*9}
             :{t:0,dir:d,crashT:62,end:118,G:196,F0:40,L:348,Hm:160,back:300,seed:Math.random()*9};
  w.onCrash=o.onCrash; WAVES.push(w);
  // jatos brotando do chão antes da parede (no alvo, ou espalhados no lado inimigo)
  const sp=loc?(lite?2:4):(lite?5:10);
  for(let j=0;j<sp;j++){ const x=loc?o.x+R(-50,50):(d>0?R(560,1120):R(32,592)), y=loc?o.y+R(-6,6):R(470,560); battleAfter(()=>{ if(!battleOn)return;
    em(lite?4:(loc?6:9),()=>prt(x,y,R(-3,3),0,R(-.6,.6),R(loc?-5.5:-7.5,loc?-3:-4.5),.32,R(14,24),R(2,4),R(4,7),pk([WCOL.foam,WCOL.lt,WCOL.md]))); },j*(loc?35:45)/speed); }
  return w; }
const tsunamiFx=(dir,onCrash)=>waveFx({dir,onCrash});
function drawWave(c,w){ const t=w.t/(w.crashT/62), d=w.dir, G=w.G, Hm=w.Hm, L=w.L, F0=w.F0, sc=Hm/160;
  const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
  let H, F, a=1;
  if(t<16){H=ease(t/16)*.16*Hm; F=F0+t/16*.14*L;}
  else if(t<60){const k=ease((t-16)/44); H=(.16+k*.84)*Hm; F=F0+(.14+k*.68)*L;}
  else if(t<74){const k=ease((t-60)/14); H=(1-k*.7)*Hm; F=F0+(.82+k*.126)*L;}   // desaba: cai e avança
  else{const k=ease((t-74)/44); H=.3*Hm*(1-k); F=F0+(.946+k*.057)*L; a=1-k*.85;}
  const col=x=>d>0?x:383-x;
  c.globalAlpha=.82*a;
  for(let x=Math.max(0,Math.floor((F-w.back)/2)*2);x<=Math.min(383,F+2);x+=2){ const dd=F-x; if(dd<0)continue;
    let h=H*Math.max(0,1-Math.pow(dd/w.back,w.pw||1.6)); if(dd<18*sc+4)h*=.82+.18*dd/(18*sc+4);   // mais alta perto da frente, face inclinada
    h+=Math.sin(x*.09+t*.22+w.seed)*2.4*(H/Hm*.8+.2)*Math.max(.5,sc); if(h<2)continue;
    const top=G-h, X=col(x)-(d>0?0:1);
    c.fillStyle=WCOL.dp; c.fillRect(X,top+8*sc+2,2,G-top);
    c.fillStyle=WCOL.dk; c.fillRect(X,top+5*sc+1,2,Math.min(h*.6,40*sc+6));
    for(let b=0;b<3;b++){ const yy=top+10*sc+3+((x*.45+b*23+t*1.4)%Math.max(8,h-6)); if(yy>G-1)continue; c.fillStyle=b?WCOL.md:WCOL.lt; c.fillRect(X,yy|0,2,2); }   // faixas da onda
    c.fillStyle=WCOL.lt; c.fillRect(X,top+2,2,3); c.fillStyle=(x+(t|0))%7<3?WCOL.lil:WCOL.foam; c.fillRect(X,top,2,2.4); }
  if(t>20&&t<80){ const lp=26*Math.max(.45,sc), lip=t<60?ease((t-20)/40)*lp:lp*(1-ease((t-60)/20)), top=G-H*(t<60?1:.9), fall=t<60?0:(t-60)*3.2*Math.max(.45,sc);   // lábio de espuma
    for(let i=0;i<lip;i+=2){ const yy=top+i*i/lip*.5+fall*(i/lip+.3), X=col(Math.min(383,F+i))-(d>0?0:1); if(yy>G)continue; c.fillStyle=i%6<3?WCOL.foam:WCOL.lil; c.fillRect(X,yy|0,2,3); c.fillStyle=WCOL.lt; c.fillRect(X,(yy+3)|0,2,2); } }
  if(!lite&&t>30&&t<74&&(w.t|0)%3===0){ const X=col(F)*3, Y=(G-H)*3; em(3,()=>prt(X,Y,R(-6,6),R(-4,4),d*R(.5,2.4),R(-2.8,-.6),.12,R(14,24),R(2,4),0,pk([WCOL.foam,WCOL.lil,WCOL.lt]))); }
  if(!w.burst&&t>=64){ w.burst=true;   // estouro de espuma quando a crista bate no chão
    const n=Math.round((lite?14:34)*Math.max(.4,sc));
    for(let i=0;i<n;i++){ const X=col(R(F0+.7*L,Math.min(383,F0+1.05*L)))*3; FX.push(prt(X,G*3,R(-4,4),0,R(-2.4,2.4),R(-8,-3)*Math.max(.6,sc),.3,R(20,34),R(3,6),0,pk([WCOL.foam,WCOL.foam,WCOL.lil,WCOL.lt]))); } }
  c.globalAlpha=1; }
// continuação em código dos efeitos desenhados: o sprite é o núcleo; o canvas faz o efeito "nascer" e "morrer" no cenário
// (brota do chão, deixa rastro, respinga no chão) em vez de aparecer e sumir como um bloco recortado
function fxCont(id,name,mv,x,y,tx,ty,w,h,ms,d){ if(!N[id])return; const pal=PAL[N[id].el]||['#fff'], tk=token, later=(f,t)=>battleAfter(()=>{ if(tk===token&&battleOn)f(); },t);
  const n=lite?.4:1, base=ty+h*.32;
  if(mv==='rise'||mv==='surge'){   // brota do chão: terra/água espirrando pra cima e um anel no chão
    em(16*n|0,()=>prt(tx+R(-w*.3,w*.3),base,0,0,R(-1.4,1.4),R(-5.5,-2),.26,R(16,28),R(3,6),0,pk(pal)));
    em(10*n|0,()=>prt(tx,base,R(-6,6),0,R(-4.5,4.5),R(-.5,0),.04,R(12,18),R(6,11),1.6,pk(pal))); }
  else if(mv==='fall'){ later(()=>{ em(18*n|0,()=>prt(tx+R(-w*.3,w*.3),base,0,0,R(-3,3),R(-3.5,-.8),.22,R(14,24),R(3,5),0,pk(pal))); },ms*.55); }
  else if(mv==='slide'||mv==='dive'){ for(let i=1;i<=4;i++)later(()=>{ const f=i/5, px=x+(tx-x)*f, py=y+(ty-y)*f;   // rastro atrás do efeito
      em(5*n|0,()=>prt(px-d*w*.25,py+R(-h*.2,h*.2),0,0,-d*R(.4,1.4),R(-.4,.4),0,R(10,16),R(7,13),1.4,pk(pal))); },ms*.85*i/5);
    if(mv==='dive')later(()=>{ em(16*n|0,()=>prt(tx,base,0,0,R(-3.4,3.4),R(-4,-1),.25,R(14,22),R(3,5),0,pk(pal))); },ms*.8); }
  else if(mv==='drift'||mv==='spin'){ em(14*n|0,i=>{ const g=i/14*6.28; return prt(tx+Math.cos(g)*w*.28,ty+Math.sin(g)*h*.22,0,0,-Math.sin(g)*1.8,Math.cos(g)*.9-1.1,0,R(14,24),R(3,5),0,pk(pal)); }); }
}
// assinatura em código de cada elemento no golpe do jutsu (soma com o sprite e com o elFx): o efeito "anda" pelo campo
function jutsuFx(u,ts){ const el=u.d.el, pal=PAL[el]||['#fff'], dir=u.side==='p'?1:-1, a=cur(u), tk=token, n=lite?.45:1,
    later=(f,t)=>battleAfter(()=>{ if(tk===token&&battleOn)f(); },t/speed);
  if(!ts.length)return;
  if(u.id==='utsushi'){
    for(const t of ts){ const b=cur(t);
      for(let i=0;i<=8;i++)later(()=>{ const f=i/8;
        em(5*n|0,()=>prt(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,R(-10,10),-R(0,8),dir*R(1,4),R(-2,-.5),.06,R(10,22),R(5,12),2,pk(['#d8cbb8','#dbe6ec','#95a4af'])));
      },i*24);
    }
  }else if(el==='Fogo'){   // dragão de brasa: fita de fogo serpenteando do Kaen até o fundo da fileira
    const far=ts.reduce((m,t)=>Math.abs(cur(t).x-a.x)>Math.abs(cur(m).x-a.x)?t:m), b=cur(far), x0=a.x+dir*40, y0=a.y-64;
    for(let i=0;i<=12;i++)later(()=>{ const f=i/12, x=x0+(b.x+dir*30-x0)*f, y=y0+(b.y-60-y0)*f+Math.sin(f*9.4)*26;
      em(7*n|0,()=>prt(x,y,R(-4,4),R(-4,4),dir*R(.2,1.2),R(-1.6,-.2),-.02,R(18,32),R(5,10),0,pk(pal))); },i*24); }
  else if(el==='Vento'){   // tufão: espiral subindo em cada alvo
    for(const t of ts){ const p=cur(t); for(let i=0;i<10;i++)later(()=>{ const g=i*1.3;
      em(4*n|0,()=>prt(p.x+Math.cos(g)*42,p.y-10-i*9,R(-2,2),0,-Math.sin(g)*3,R(-2.4,-1),0,R(12,20),R(10,18),1.6,pk(pal))); },i*34); } }
  else if(el==='Gelo'){   // prisão: estilhaços convergem para o alvo
    for(const t of ts){ const p=cur(t); em(20*n|0,i=>{ const g=i/20*6.28, r=34; return prt(p.x,p.y-60,Math.cos(g)*r,Math.sin(g)*r*.7,-Math.cos(g)*2.6,-Math.sin(g)*1.8,0,13,R(3,5),R(8,12),pk(pal)); }); } }
  else if(el==='Veneno'){   // névoa tóxica: bolhas roxas fervendo e subindo
    for(const t of ts){ const p=cur(t); for(let i=0;i<4;i++)later(()=>em(6*n|0,()=>prt(p.x,p.y-8,R(-22,22),R(-6,4),R(-.4,.4),R(-1.2,-.4),0,R(30,48),R(5,10),0,pk(pal),1)),i*90); } }
  else if(el==='Raio'){   // lâmina trovão: raio extra caindo do céu no alvo
    for(const t of ts){ const p=cur(t), pts=[]; for(let k=0;k<=9;k++)pts.push([p.x+(k<9?R(-14,14)*K:0),(p.y-60)*k/9]); BOLT.push({pts,life:12,col:'#ffffff',lw:2}); } }
}
// cura (Chuva Serena) e escudo (Muralha de Pedra) em código: gotas caindo / pedras subindo na frente de cada aliado
function healRain(a){ const p=cur(a), n=lite?6:16; em(n,()=>prt(p.x+R(-40,40),p.y-170,0,R(-20,20),0,R(5,7),.05,R(14,20),1,R(5,8),pk(['#ffffff','#9fd4ff','#7dffa6']))); }
function stoneWall(a){ const p=cur(a), d=a.side==='p'?1:-1, n=lite?5:12;
  em(n,()=>prt(p.x+d*R(26,46),p.y+4,0,0,R(-.3,.3),R(-4.2,-2.4),.16,R(30,40),R(5,9),R(5,9),pk(PAL.Terra))); dust(a,8); }
// o Gigante de Pedra se desfaz: pedras caem da altura dele e poeira no chão (acompanha o fade do fantasma em ghostFade)
function stoneCrumble(a){ const p=cur(a), n=lite?6:16; em(n,()=>prt(p.x+R(-55,55),p.y-R(40,150),0,0,R(-.6,.6),R(-1,.8),.2,R(26,38),R(5,10),R(5,10),pk(PAL.Terra))); dust(a,lite?5:10); }
// Sprites apoiados no chão compartilham a pilha das unidades e o relógio da batalha.
function spriteNoChao(classe,atlas,{x,y,z,sc=1,flip=false},quadros,onFrame){
  const {src,cw,ch,ax,ay,cols,rows}=atlas;
  const w=cw*sc, h=ch*sc, ox=ax*sc, oy=ay*sc, tk=token;
  const el=document.createElement('div');
  el.className=classe;
  el.style.cssText=`position:absolute;left:${x-ox}px;top:${y-oy}px;width:${w}px;height:${h}px;z-index:${z};background:url(${src}) 0 0/${w*cols}px ${h*rows}px no-repeat;pointer-events:none;image-rendering:pixelated;transform-origin:${ox}px ${oy}px${flip?';transform:scaleX(-1)':''}`;
  $('units').appendChild(el);
  const remove=()=>el.remove();
  let i=0;
  const step=()=>{
    if(i>=quadros.length||tk!==token||!battleOn){ remove(); return; }
    const [frame,ms]=quadros[i++];
    el.style.backgroundPosition=`${-(frame%cols)*w}px ${-Math.floor(frame/cols)*h}px`;
    onFrame?.(frame);
    battleAfter(step,ms/speed,remove);
  };
  step();
  return el;
}
// O Gigante fica na profundidade do centro da formação, em uma camada entre as unidades.
const GIG={src:'spr/iwao_gigante.webp',cw:245,ch:239,ax:122,ay:235,cols:4,rows:4,T:[[0,4,11],[5,9,8],[10,15,10]]};
function gigante(list){
  const al=list.filter(a=>a?.el&&a.v?.alive!==false);
  if(!al.length)return;
  const d=al[0].side==='p'?1:-1, ps=al.map(cur);
  const x=ps.reduce((n,p)=>n+p.x,0)/ps.length-d*14, y=ps.reduce((n,p)=>n+p.y,0)/ps.length;
  const centro=al.reduce((n,a)=>n+a.z,0)/al.length;
  const z=Math.floor(centro/PASSO_CAMADA_CASA)*PASSO_CAMADA_CASA+1;
  const seq=[];
  for(const [f0,f1,fps] of GIG.T)for(let f=f0;f<=f1;f++)seq.push([f,1000/fps]);
  spriteNoChao('gg',GIG,{x,y,z,flip:d<0},seq,f=>{ if(f===10)al.forEach(stoneCrumble); });
  dust(al[0],lite?4:9); shake(.45);
}
// Cada laje tem sua própria camada, logo atrás do ninja que ela protege.
function iwaoLaje(a){
  const f=sockOf(a,'feet'), d=a.side==='p'?1:-1;
  const atlas={src:KIT_FILES.la,cw:256,ch:256,ax:135,ay:229,cols:6,rows:4};
  const tempo=2100, frameMs=1000/9;
  const quadros=Array.from({length:6},(_,i)=>[i,i===5?tempo-i*frameMs:frameMs]);
  const el=spriteNoChao('iwao-laje',atlas,{x:f.x+d*40,y:f.y+4,z:a.z-1,sc:.62},quadros);
  const fade=el.animate([{opacity:1,offset:0},{opacity:1,offset:.75},{opacity:0,offset:1}],{duration:tempo/speed,fill:'forwards'});
  if(timeHeld){ fade.pause(); freezeAnimations.add(fade); }
}
// CARGA do Forte (folha 'la', linha 1, loop): pedrinhas sobem pela luva enquanto ele arma o soco. Âncora = centro do caminho diagonal (121,135) no socket 'hand'
function iwaoCarga(u){ const ms=animMs(u,'atk3'); kitAdd({sheet:'la',row:1,fps:11,loop:true,sc:1,follow:u,sock:'hand',ax:121,ay:135,flip:u.side==='e',delay:ms*.12/1000,dur:ms*.34/1000}); }
// efeitos de terra do Iwao (folha gfx 'te' = IWAO_EFEITOS_TERRA: 0 explosão de pedras, 1 poeira+rachadura, 2 rachaduras radiais, 3 anel de choque; as linhas 1-3 já vêm deitadas no plano)
function iwaoGfx(u,kind,k,t){ if(typeof kitAdd!=='function'||typeof GFXA==='undefined'||!GFXA.terra)return; const f=sockOf(t,'feet'), G=GFXA.terra;
  const add=(row,sc,o)=>kitAdd({sheet:'te',row,fps:12,sc,x:f.x,y:f.y+2,ay:G[row],...(o||{})});
  if(kind==='basico'){ if(!k)add(0,.5,{y:f.y-34}); else add(1,.55); }          // soco direto: pedras estouram; gancho (derruba): poeira e rachadura
  else if(kind==='forte'){ add(1,.85); add(3,.9,{delay:.04}); }                  // Punho de Pedra: impacto + anel de choque no chão do alvo
  else if(kind==='esmagar'){ add(2,.85); add(1,.6,{delay:.05}); } }              // Esmagar: rachaduras radiais + poeira
function auraBurst(u){
  const p=cur(u), pal=PAL[u.d.el]||PAL.Raio;
  dust(u,12);
  em(24,i=>{
    const a=i*2.4, r=R(8,20);
    return prt(p.x,p.y,Math.cos(a)*r,Math.sin(a)*4,Math.cos(a)*1.7,R(-5.5,-2.8),.02,R(18,31),R(2,4),R(5,10),pk(pal));
  });
  for(let j=0;j<(lite?2:4);j++){
    const d=j%2?1:-1, pts=[];
    for(let i=0;i<7;i++)pts.push([p.x+d*(14+i*7)+R(-8,8),p.y-i*19-j*4]);
    BOLT.push({pts,life:7+j*2,col:pal[j%pal.length],lw:j===0?2:1});
  }
}
function spark(t,col,n){const p=cur(t); em(n,()=>prt(p.x,p.y,0,-28,R(-3,3),R(-3.2,1.5),.12,R(10,18),3,0,pk([col,'#ffffff'])));}
function strikeFx(u,t,dy,finisher){
  const p=cur(t), dir=u.side==='p'?1:-1, x=p.x-dir*23, y=p.y+dy, cols=u.d.el==='Vento'?[u.d.c,'#dbe6ec','#fff']:[u.d.c,'#ffcb76','#fff5d6'];
  const o={x,y,dir,flip:dir<0};
  const used=FXUSE[u.id]||{};
  fxSpr(u.id,used.hit,{...o,mv:u.d.el==='Vento'?'slide':'spin',sc:finisher?1.02:.73});
  fxSpr(u.id,used.imp,{...o,sc:finisher?.75:.49,lo:true});
  em(finisher?18:9,()=>prt(x,y,R(-3,3),R(-4,4),dir*R(.6,5),finisher?R(-6.5,-1.5):R(-2.6,2.6),.14,
    R(9,18),finisher?R(2,4):R(4,8),finisher?R(5,9):R(1,2),pk(cols)));
}
function slamFx(t,col){
  const p=cur(t);
  dust(t,16);
  em(24,i=>{
    const a=i*2.4, x=Math.cos(a), y=Math.sin(a);
    return prt(p.x,p.y,x*4,y*2,x*R(3,6),y*1.4-R(.2,1.8),.13,R(11,19),R(4,9),R(1,3),pk([col,'#ffcd82','#fff5d6']));
  });
}


/* ---- efeitos desenhados (lote D de cada ninja): atlas de 288x192 por quadro, 6 linhas ---- */
// gerado de tools/sprites/out/<ninja>_fx.json: nome:[linha, quadros]
const FXA={
 kaen:{c:12,a:{crescent:[0,6],slash:[1,6],dragon:[2,6],meteor:[3,6],impact:[4,6],aura:[5,6]}},
 mizuha:{c:11,a:{jet:[0,11,22],splash:[1,11,22],rain:[2,6,9],wave:[3,11,18],impact:[4,11,22],aura:[5,11,22]}},   // remaster: 11 quadros interpolados por efeito, 3º número = fps (mesma duração de antes). O Tsunami é desenhado em código (tsunamiFx)
 raiden:{c:8,a:{bolt:[0,6],chain:[1,6],burst:[2,6],ground:[3,6],orb:[4,6],spark:[5,5]}},
 iwao:{c:8,a:{dust:[0,7],crack:[1,7],rocks:[2,6],fist:[3,7],dome:[4,7],impact:[5,6]}},
 hiyori:{c:8,a:{blade:[0,6],crescents:[1,6],prison:[2,6],pillar:[3,6],impact:[4,6],aura:[5,6]}},
 fuuka:{c:8,a:{crescent:[0,6],gust:[1,7],tornado:[2,7],whirlwind:[3,7],impact:[4,7],aura:[5,7]}},
 mayoi:{c:8,a:{swarm:[0,7],cloud:[1,7],wave:[2,7],impact:[3,7],aura:[4,6],flash:[5,6]}},
 doku:{c:8,a:{vial:[0,6],burst:[1,6],mist:[2,6],stinger:[3,6],impact:[4,6],aura:[5,6]}},
 poko:{c:8,a:{arc:[0,6],slash:[1,6],buzz:[2,6],reap:[3,6],impact:[4,6],aura:[5,6]}},
 utsushi:{c:8,a:{proj:[0,6],hit:[1,6],jutsu:[2,6],chase:[3,6],impact:[4,6],aura:[5,6]}},
 keshin:{c:8,a:{proj:[0,6],hit:[1,6],jutsu:[2,6],chase:[3,6],impact:[4,6],aura:[5,6]}},
 mestre:{c:8,a:{proj:[0,6],hit:[1,6],jutsu:[2,6],chase:[3,6],impact:[4,6],aura:[5,6]}},
 vulto:{c:8,a:{proj:[0,6],hit:[1,6],jutsu:[2,6],chase:[3,6],impact:[4,6],aura:[5,6]}},
 kazan:{c:8,a:{proj:[0,6],pour:[1,6],wave:[2,6],bigfire:[3,6],impact:[4,6],aura:[5,6]}},
 yugami:{c:8,a:{shard:[0,6],fenda:[1,6],lacre:[2,6],rasgo:[3,6],estouro:[4,6],halo:[5,6]}}
};
// qual efeito cada ninja usa em cada momento: hit = básico, jutsu, chase = perseguição, dodge = esquiva,
// imp = faísca de impacto em todo acerto, aura = em volta do conjurador na hora do selo, proj = projétil que viaja
const FXUSE={kaen:{hit:'slash',jutsu:'dragon',chase:'meteor',imp:'impact',aura:'aura',proj:'crescent'},
  mizuha:{hit:'splash',jutsu:'rain',chase:'wave',imp:'impact',proj:'jet'},   // sem 'aura' no selo: o anel de água foi tirado (dono, 30/11)
  raiden:{hit:'spark',jutsu:'burst',chase:'chain',imp:'orb',aura:'ground',proj:'bolt'},
  iwao:{jutsu:'dome',imp:'impact',aura:'dust',proj:'fist'},   // remaster: hit/chase saíram (efeitos do sheet novo: iwaoGfx); o dome sai quando a laje chegar
  hiyori:{hit:'blade',jutsu:'prison',chase:'pillar',imp:'impact',aura:'aura',proj:'crescents'},
  fuuka:{hit:'gust',jutsu:'tornado',chase:'whirlwind',imp:'impact',aura:'aura',proj:'crescent'},
  mayoi:{hit:'impact',jutsu:'cloud',chase:'swarm',dodge:'cloud',imp:'flash',aura:'aura',proj:'swarm'},
  doku:{hit:'burst',jutsu:'mist',chase:'stinger',imp:'impact',aura:'aura',proj:'vial',psc:.38},   // o frasco do atlas novo enche a célula: escala menor
  poko:{hit:'slash',jutsu:'buzz',chase:'reap',imp:'impact',aura:'aura',proj:'arc'},
  utsushi:{hit:'hit',jutsu:'jutsu',chase:'chase',imp:'impact',aura:'aura',proj:'proj'},
  keshin:{hit:'hit',jutsu:'jutsu',chase:'chase',imp:'impact',aura:'aura'},
  mestre:{hit:'hit',jutsu:'jutsu',chase:'chase',imp:'impact',aura:'aura'},
  vulto:{hit:'hit',jutsu:'jutsu',chase:'chase',imp:'impact',aura:'aura'},
  kazan:{jutsu:'wave',imp:'impact',aura:'aura',proj:'proj',psc:.55},
  yugami:{hit:'fenda',jutsu:'lacre',chase:'rasgo',imp:'estouro',aura:'halo',proj:'shard'}};
// como cada efeito se mexe (nada fica parado feito PNG colado):
// slide = entra deslizando a partir do atacante · dive = desce na diagonal de cima · rise = sobe do chão
// fall = cai de cima · spin = gira leve · float = sobe flutuando · drift = escorrega devagar pra frente
const FXMOVE={pour:'fall',bigfire:'spin',proj:'slide',hit:'slide',jutsu:'rise',chase:'rise',dragon:'slide',wave:'slide',slash:'slide',gust:'slide',crescent:'slide',crescents:'slide',blade:'slide',swarm:'slide',chain:'slide',bolt:'slide',jet:'slide',fist:'slide',
  meteor:'dive',pillar:'rise',crack:'drift',rocks:'rise',prison:'fall',rain:'fall',dome:'rise',tornado:'drift',whirlwind:'spin',
  impact:'spin',orb:'spin',flash:'spin',spark:'spin',aura:'float',dust:'float',ground:'float',cloud:'drift',splash:'rise',vial:'slide',burst:'rise',mist:'drift',stinger:'dive',arc:'slide',shard:'slide',fenda:'slide',lacre:'float',rasgo:'rise',estouro:'spin',halo:'float'};
// toca um efeito do atlas. o: {x,y} centro, flip (inimigo ataca da direita), sc escala, to {x,y} destino (viaja),
// mv tipo de movimento, dir lado do atacante (+1 vem da esquerda), fps. Devolve a duração em ms.
// pré-carga: cada atlas decodificado ocupa ~11-16MB; sem isso o 1º jutsu trava enquanto o navegador decodifica. Guarda as Images pra não serem descartadas.
// Devolve uma Promise; onp(feito,total) alimenta a barra da tela de carregamento.
const KEEP={};
const KAEN_STRIKE_ATLAS='spr/kaen_golpes.png';
function preloadFx(ids,onp){
  const fs=[], keepIds=new Set();
  for(const id of new Set(ids)){
    keepIds.add(id);
    fs.push(`spr/${id}_atlas.png`,`spr/${id}_fx.png`);
    if(N[id]?.jutsu?.clones){ keepIds.add('utsushic'); fs.push('spr/utsushic_atlas.png'); }
    if(id==='kazan')fs.push(...Object.keys(KAZAN_ART).map(kazanArtPath));
    if(id==='kaen')fs.push(KAEN_STRIKE_ATLAS);
    const plan=PLAN_SCENES[N[id]?.jutsu?.fieldFx?.visual];
    if(plan)fs.push(plan.image);
    if(SH[id+'r']){ keepIds.add(id+'r'); fs.push(`spr/${id}r_atlas.png`); }
  }
  const fsSet=new Set(fs);
  for(const k of Object.keys(KEEP))if(!fsSet.has(k)){ try{ KEEP[k].src=''; }catch(e){} delete KEEP[k]; }
  if(typeof clearSpriteCaches==='function')clearSpriteCaches(keepIds);
  const wantHalf=!!(typeof lite!=='undefined'&&lite&&typeof createImageBitmap==='function');
  let n=0; if(onp)onp(0,fs.length);
  return Promise.all(fs.map(f=>{
    const m=/^spr\/([a-z0-9_]+)_atlas\.png$/.exec(f), aid=m&&m[1];
    // se já temos o ImageBitmap pronto na escala desejada, pula recarregar
    if(aid&&SPR_BM[aid]){
      if(SPR_BM[aid].sc===(wantHalf?.5:1)){
        if(typeof SPR_FB!=='undefined'&&SPR_FB[aid]){ try{ SPR_FB[aid].src=''; }catch(e){} delete SPR_FB[aid]; }
        n++; if(onp)onp(n,fs.length); return Promise.resolve();
      }
      if(!wantHalf){ try{ SPR_BM[aid].img?.close?.(); }catch(e){} delete SPR_BM[aid]; }
    }
    if(!KEEP[f]){ const im=KEEP[f]=new Image(); im.src=f; }
    const im=KEEP[f], done=()=>{ n++; if(onp)onp(n,fs.length); };
    return (im.decode?im.decode():Promise.resolve()).catch(()=>{}).then(async()=>{
      if(aid&&typeof SPR_FB!=='undefined'&&SPR_FB[aid]){ try{ SPR_FB[aid].src=''; }catch(e){} delete SPR_FB[aid]; }
      if(aid&&wantHalf&&im.complete&&im.naturalWidth){
        try{
          const bm=await createImageBitmap(im,{resizeWidth:im.naturalWidth>>1,resizeHeight:im.naturalHeight>>1,resizeQuality:'pixelated'});
          if(SPR_BM[aid]?.img?.close)SPR_BM[aid].img.close();
          SPR_BM[aid]={img:bm,sc:.5};
          // solta o bitmap full-res do KEEP no modo leve: corta ~75% da RAM dos atlas no celular
          im.src=''; delete KEEP[f];
        }catch(e){}
      }
    }).then(done);
  }));
}
let fxLive=0;   // quantos efeitos desenhados existem agora; passou do teto, os de baixa prioridade (o.lo) nem nascem
function clearBattleFx(){
  FX.length=BOLT.length=SLN.length=WAVES.length=0;
  fxLive=0;
  $('fx').replaceChildren();
  if(fxDirty){ fxc.clearRect(0,0,384,216); fxDirty=false; }
  if(fxcEl?.style)fxcEl.style.display='none';
  if(typeof kdStopBg==='function')kdStopBg();
  if(typeof kitReset==='function')kitReset();
}
function contactFx(u,fx){
  const p=pos(u), shift=new DOMMatrixReadOnly(getComputedStyle(u.mv).transform), dir=u.side==='p'?1:-1;
  const scale=u.sc*SH.kaen.k, size=256*fx.scale*scale;
  const box=document.createElement('div');
  box.className='fxs kaen-strike-fx';
  box.style.cssText=`left:${p.x+shift.m41+fx.x*scale*dir-size/2}px;top:${p.y+shift.m42+fx.y*scale-size/2}px;width:${size}px;height:${size}px;background-image:url(${KAEN_STRIKE_ATLAS});background-size:${6*size}px ${4*size}px;transform:scaleX(${dir}) rotate(${fx.rotation}rad) scaleY(${fx.flipY?-1:1});image-rendering:pixelated`;
  $('fx').appendChild(box);
  const draw=frame=>{
    if(frame===6){box.remove();return;}
    box.style.backgroundPosition=`${-frame*size}px ${-fx.row*size}px`;
    battleAfter(()=>draw(frame+1),1000/fx.fps/speed);
  };
  draw(0);
}
function fxSpr(id,name,o){ const A=FXA[id]; if(!A||!A.a[name])return 0; if(fxLive>=(lite?3:7)&&o.lo)return 0; if(fxLive>=(lite?5:12))return 0;
  const [r,n,fps0]=A.a[name], sc=o.sc||1, w=288*sc*(o.sx||1), h=192*sc, fps=o.fps||fps0||12, dur=n*1000/fps, tk=token, d=o.dir||1;
  const box=document.createElement('div'), rs=document.createElement('div'), img=document.createElement('div');
  let x=o.x, y=o.y, tx=o.x, ty=o.y, rot=0, rot2=0, s0=.55;
  const mv=o.to?'travel':(o.mv||FXMOVE[name]||'pop');
  if(o.to){tx=o.to.x; ty=o.to.y; s0=.8;}
  else if(mv==='slide'){x-=d*110*sc; tx+=d*26*sc;}
  else if(mv==='dive'){x-=d*140*sc; y-=150*sc; tx+=d*10; ty+=10;}
  else if(mv==='rise'){y+=46*sc; ty-=16*sc; s0=.7;}
  else if(mv==='fall'){y-=90*sc; ty+=6; s0=.85;}
  else if(mv==='surge'){x-=d*190*sc; tx+=d*30*sc; s0=.18;}   // vai brotando e crescendo aos poucos
  else if(mv==='drift'){x-=d*30*sc; tx+=d*50*sc;}
  else if(mv==='float'){y+=18; ty-=40*sc;}
  else if(mv==='spin'){rot=R(-25,25); rot2=rot+d*R(30,60);}
  else {rot=R(-6,6); rot2=rot;}
  // só transform/opacity (compositor): box viaja (translate), rs gira/escala/some, img é o atlas. Nada de left/top animado (layout a cada quadro)
  const ca=o.crop?o.crop[0]:0, hv=o.crop?h*(o.crop[1]-ca):h;   // crop=[a,b]: só a faixa da célula entre a e b (frações da altura); y = centro DA FAIXA
  box.className='fxs'; rs.className='fxr'; img.className='fxi'+(o.crop?' nm':'');
  box.style.cssText=`left:${x-w/2}px;top:${y-hv/2}px;width:${w}px;height:${hv}px`;
  rs.style.cssText=`transform:rotate(${rot}deg) scale(${s0});opacity:0`;
  img.style.cssText=`background-image:url(spr/${id}_fx.png);background-size:${A.c*w}px ${(A.r||6)*h}px`+(o.flip?';transform:scaleX(-1)':'');
  rs.appendChild(img); box.appendChild(rs); $('fx').appendChild(box); fxLive++; void box.offsetWidth;
  if(sc>=.95&&!o.lo&&!o.to)fxCont(id,name,mv,x,y,tx,ty,w,h,dur/speed,d);
  const ms=dur/speed;
  // entra crescendo e vai até o destino durante quase toda a anim; some esmaecendo no fim
  box.style.transition=`transform ${o.linear?ms:ms*.85}ms ${o.linear?'linear':'cubic-bezier(.2,.7,.3,1)'}`;
  rs.style.transition=`transform ${ms*(mv==='surge'?1:.9)}ms ${mv==='surge'?'cubic-bezier(.25,.6,.35,1)':'cubic-bezier(.2,1.4,.4,1)'},opacity ${Math.min(120,ms*.25)}ms`;
  box.style.transform=`translate(${tx-x}px,${ty-y}px)`; rs.style.opacity=1;
  rs.style.transform=`rotate(${rot2}deg) scale(${mv==='travel'?1:1.08})`;
  let f=0;
  const step=()=>{ if(f>=n||tk!==token){box.remove();fxLive--;return;}
    if(!paused){ img.style.backgroundPosition=`${-f*w}px ${-r*h-ca*h}px`; f++;
      if(f===n-1){rs.style.transition=`opacity ${1000/fps/speed*1.4}ms linear,transform ${1000/fps/speed*1.4}ms`; rs.style.opacity=0; rs.style.transform+=' scale(1.06)';} }
    battleAfter(step,1000/fps/speed); };
  step(); return dur; }
// CHUVA NO PLANO (Mizuha): elipse de ondinhas nos PÉS do aliado a, nuvem ACIMA da barra de vida (~158 px acima dos pés), e as gotas entre os dois
// desenhadas em código (o sprite só tem a nuvem e o chão; a chuva é só esticar). Perspectiva oblíqua: ver docs/padrao-remaster.md
function rainPlane(u,a,sc=.9){ const A=FXA[u.id], rn=A&&A.a.rain; if(!rn)return false;
  const p=cur(a), H=192*sc, fps=rn[2]||9, fm=1000/fps/speed, top=p.y-131*sc, gb=.55, cb=.40;   // top = topo da célula inteira com a elipse (68% da altura) nos pés
  const cloudBase=Math.max(.38*H+8,p.y-158), cTop=cloudBase-.38*H;   // base da nuvem acima da barra de vida (que fica ~145 px acima dos pés)
  fxSpr(u.id,'rain',{x:p.x,y:top+(gb+1)/2*H,sc,crop:[gb,1],mv:'pop'});            // chão: ondinhas e respingos
  fxSpr(u.id,'rain',{x:p.x,y:cTop+cb/2*H,sc,crop:[0,cb],mv:'pop'});               // nuvem
  const y0=cloudBase+4, y1=top+gb*H+6, span=y1-y0, wid=.34*288*sc*2, per=[0,4,10,14,8,3];  // gotas por quadro do sprite: a chuva engrossa e some junto
  per.forEach((n,i)=>battleAfter(()=>{ if(!battleOn)return; const k=Math.round(n*(lite?.4:1)); for(let j=0;j<k;j++){
    const d=document.createElement('div'), x=p.x+R(-wid/2,wid/2), len=R(10,22);
    d.style.cssText=`position:absolute;left:${x}px;top:${y0}px;width:2px;height:${len}px;background:linear-gradient(#fff,#a9d6ff);opacity:0;pointer-events:none;will-change:transform,opacity`;
    $('fx').appendChild(d); const an=d.animate([{transform:'translateY(0)',opacity:0},{opacity:.9,offset:.18},{transform:`translateY(${span-len}px)`,opacity:.85,offset:.9},{transform:`translateY(${span-len}px)`,opacity:0}],{duration:R(260,340)/speed,delay:R(0,fm*.7),fill:'forwards'});
    an.onfinish=()=>d.remove(); } },i*fm));
  return true; }
// efeito do ninja u (tipo kind) em cima do alvo t; sobra (dy) sobe ou desce o ponto
function fxAt(u,kind,t,sc,dy,ex){ if(kind==='imp'&&N[u.id]?.warp)warpHit(u,t); const nm=(FXUSE[u.id]||{})[kind]; if(!nm)return 0; const p=cur(t);
  return fxSpr(u.id,nm,{x:p.x+R(-6,6),y:p.y-62+(dy||0)+R(-5,5),flip:u.side==='e',dir:u.side==='p'?1:-1,sc,lo:kind==='imp'||kind==='dodge',...(ex||{})}); }
// projétil desenhado: sai do atacante e viaja até o alvo. Devolve false se o ninja não tem projétil.
// t pode ser um ninja ou um ponto {x,y} (pés); from = ponto de saída opcional (frasco multiplicado). psc = escala do projétil por ninja
function fxShot(u,t,ms,from){ const U_=FXUSE[u.id]||{}, nm=U_.proj; if(!nm)return false; const a=cur(u), b=t.el?cur(t):t, d=u.side==='p'?1:-1;
  return !!fxSpr(u.id,nm,{x:from?from.x:a.x+d*60,y:from?from.y:a.y-70,to:{x:b.x-d*20,y:b.y-66},flip:d<0,dir:d,sc:U_.psc||.75,fps:FXA[u.id].a[nm][1]/(ms/1000),linear:u.id==='kazan'}); }

// ícone de jutsu (estilo barra do NO): recorta o centro do efeito do jutsu e anima os quadros em loop (CSS steps)
function fxIcon(el,id,sz){ const A=FXA[id], nm=(FXUSE[id]||{}).jutsu; if(!A||!nm||!A.a[nm])return false;
  const [r,n]=A.a[nm], e=sz/150, cw=288*e, ch=192*e, ox=(cw-sz)/2, oy=r*ch+(ch-sz)/2;
  el.style.backgroundImage=`url(spr/${id}_fx.png)`; el.style.backgroundSize=`${A.c*cw}px ${(A.r||6)*ch}px`;
  el.style.setProperty('--x0',`${-ox}px`); el.style.setProperty('--x1',`${-ox-n*cw}px`); el.style.backgroundPositionY=`${-oy}px`;
  el.style.backgroundPositionX=`${-ox-Math.floor(n/2)*cw}px`;   // parado (sem chakra/recarga) mostra o quadro do meio
  el.style.animationTimingFunction=`steps(${n})`; el.style.animationDuration=`${n/10}s`;
  return true; }
