// Reconcilia os efeitos persistentes com a última foto reproduzida pelo tocador.
'use strict';

function naCasaVisual(u) {
  if (u.vs || u.hopMotion || u.off?.x || u.off?.y) return false;
  const mv = getComputedStyle(u.mv);
  return (mv.transform === 'none' || new DOMMatrixReadOnly(mv.transform).isIdentity)
    && (mv.translate === 'none' || mv.translate === '0px' || mv.translate === '0px 0px');
}

function reconciliaVista(u) {
  const v = u.v, ui = u.ui;
  if (!v || !ui || !u.el.isConnected) return;

  const armed = !!(v.alive && v.armed);
  const stars = v.alive && v.stunned && !u.d.stationary && naCasaVisual(u);
  kitPersistente(u, 'estrelas', stars, {
    row:2, fps:9, sc:.5, sock:'head', oy:-8, plane:true, pf:.8
  });
  const auraKit = armed && AURA_KIT.has(u.id) && kitReady(kitIM.au);
  const aura = kitPersistente(u, 'auraArmada', auraKit, {
    sheet:'au', row:0, introRow:2, fps:10, sc:.62*(u.d.size||1),
    sock:'feet', oy:2, color:u.d.c, a:.95
  });
  u.el.classList.toggle('armed', armed);
  u.el.classList.toggle('kit-armed', !!aura);
  u.el.classList.toggle('powered', v.alive && !!v.power);

  const seal = armadoPose(u) && !!an_of(u).cast;
  if (seal && u.an === 'idle') {
    setAnim(u,'cast',0,true);
    ui.poseArmada = true;
  } else if (!seal && ui.poseArmada) {
    setAnim(u,'idle');
  }
  if (v.alive && u.d.stationary) {
    if (u.an === 'idle' && v.stunned) setAnim(u,'stun');
    else if (u.an === 'stun' && !v.stunned) setAnim(u,'idle');
  }

  const shield = v.alive && v.shield > 0 ? Math.min(1,v.shield/(v.shM||v.shield)) : 0;
  if (ui.shield !== shield) {
    ui.shield = shield;
    ui.sh.style.transform = `scaleX(${shield})`;
  }
}
