"""Invariantes da vista de combate. Uso: python3 tools/test_invariantes.py [pasta_de_capturas]."""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CAPTURAS = Path(sys.argv[1]) if len(sys.argv) > 1 else None


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=ROOT)) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1152, "height": 648}, service_workers="block")
    origin = f"http://127.0.0.1:{server.server_port}"
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin + "/")
               else route.fulfill(status=200, body=""))
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin)
    page.evaluate("""async () => {
      run=()=>{};
      loadSfx=()=>{};
      placed=[{id:'kaen',row:1,depth:0},{id:'raiden',row:0,depth:1}];
      FOES[0].team=[['keshin',1,0],['iwao',0,1]];
      startBattle2();
      await kitLoad(['kaen','raiden','keshin','iwao']);
    }""")
    page.wait_for_function("all().every(u=>sprReady(sprSource(u.id).img))")
    page.evaluate("""async () => {
      const check=(ok,message)=>{ if(!ok)throw Error(message); };
      const frames=async(n=3)=>{ for(let i=0;i<n;i++)await new Promise(requestAnimationFrame); };
      const cssAura=u=>Number(getComputedStyle(u.el.querySelector('.aura')).opacity);
      const [kaen,raiden]=U.p, [keshin,iwao]=U.e;

      lite=true;
      document.body.classList.add('lite');
      adianta(()=>{ keshin.stunned=true; mostra(keshin); });
      await frames();
      check(!keshin.ui.estrelas,'a estrela não pode antecipar a foto da paralisia');
      tocaTudo();
      await frames();
      const estrela=keshin.ui.estrelas;
      check(estrela?.follow===keshin&&estrela.sock==='head'&&kitList.includes(estrela),
        'a estrela segue a cabeça do inimigo paralisado');
      check(!kaen.ui.estrelas&&!iwao.ui.estrelas,'a paralisia só marca a unidade afetada');
      const inicio=estrela.age;
      await frames(14);
      check(Math.floor(estrela.age*estrela.fps)>Math.floor(inicio*estrela.fps),'a estrela avança os quadros');
      check(kitList.filter(e=>e.follow===keshin&&e.row===2&&e.sheet==='fx').length===1,'estrela única');

      keshin.mv.style.transition='none';
      keshin.mv.style.transform='translate(30px,0px)';
      await frames();
      check(!keshin.ui.estrelas&&!kitList.includes(estrela),'a estrela sai junto com a saída da casa');
      keshin.mv.style.transform='';
      await frames();
      check(keshin.ui.estrelas&&keshin.ui.estrelas!==estrela,'a estrela retorna enquanto durar a paralisia');

      chakra.p=chakra.e=100;
      check(prepareJutsu(kaen,kaen.d.jutsu),'armou Kaen');
      check(prepareJutsu(raiden,raiden.d.jutsu),'armou Raiden');
      check(prepareJutsu(iwao,iwao.d.jutsu),'armou Iwao');
      adianta(()=>{ iwao.shield=40; iwao.shM=80; mostra(iwao); });
      await frames();
      check(iwao.ui.sh.style.transform==='scaleX(0)','a barra não antecipa o escudo');
      tocaTudo();
      await frames();
      check(kaen.ui.auraArmada?.follow===kaen&&iwao.ui.auraArmada?.follow===iwao,
        'a aura do kit pertence ao lançador de cada lado');
      check(kaen.an==='cast'&&iwao.an==='cast', 'pose de selo durante o preparo');
      check(cssAura(kaen)===0&&cssAura(iwao)===0,'aura do kit sem duplicar a aura CSS');
      check(cssAura(raiden)===1&&Number(getComputedStyle(raiden.el.querySelector('.aura i')).opacity)>0,
        'aura de reserva visível no modo leve');
      check(iwao.ui.sh.style.transform==='scaleX(0.5)','escudo parcial a partir da foto');
      drawJ();

    }""")
    if CAPTURAS:
        CAPTURAS.mkdir(parents=True, exist_ok=True)
        page.locator("#stage").screenshot(path=CAPTURAS / "grupo-a-estados.png")
    page.evaluate("""async () => {
      const check=(ok,message)=>{ if(!ok)throw Error(message); };
      const frames=async(n=3)=>{ for(let i=0;i<n;i++)await new Promise(requestAnimationFrame); };
      const cssAura=u=>Number(getComputedStyle(u.el.querySelector('.aura')).opacity);
      const [kaen,raiden]=U.p, [keshin,iwao]=U.e;

      const aura=kaen.ui.auraArmada;
      adianta(()=>commitJutsu(kaen));
      await frames();
      check(kaen.ui.auraArmada===aura,'jutsu ainda armado na foto aguarda a reprodução');
      tocaTudo();
      await frames();
      check(!kaen.ui.auraArmada&&!kitList.includes(aura)&&cssAura(kaen)===0,
        'a preparação acaba quando o jutsu é consumido');
      check(kaen.an==='idle','pose de preparo liberada');
      refundJutsu(raiden);
      const estrelaAtual=keshin.ui.estrelas;
      keshin.stunned=false; mostra(keshin);
      hurt(iwao,99999,'dot',{pierce:true});
      await frames();
      check(cssAura(raiden)===0,'estorno remove a aura CSS');
      check(!keshin.ui.estrelas&&!kitList.includes(estrelaAtual),'o fim da paralisia remove a estrela');
      check(!iwao.ui.auraArmada&&iwao.ui.sh.style.transform==='scaleX(0)','nocaute remove aura e barra');

      poseEstado(keshin,'V');
      const quadro=keshin.af;
      setAnim(keshin,'idle');
      check(keshin.an==='launched'&&keshin.af===quadro,'Voo conserva a pose e o quadro em pedidos de idle');
      poseEstado(keshin,null);
      check(keshin.an==='idle','somente a saída do Voo restaura o idle');

      // Um quadro atrasado não prolonga a faísca. A pausa continua congelando o efeito.
      const avancaKit=ms=>{ cancelAnimationFrame(kitFrame); kitTick(kitLast+ms); };
      await impactFx(keshin,{pow:1.9,air:true,stop:0});
      const faisca=kitList.find(e=>e.sheet==='br'&&e.row===0);
      avancaKit(120);
      check(faisca&&kitList.includes(faisca),'a faísca chegou a ser desenhada');
      const idade=faisca.age;
      setPaused(true);
      avancaKit(700);
      check(faisca.age===idade,'a pausa não envelhece a faísca');
      setPaused(false);
      avancaKit(500);
      check(!kitList.includes(faisca)&&kitCv.style.display==='none',
        'a faísca some no primeiro quadro depois de sua duração, mesmo com quadros atrasados');

      await impactFx(keshin,{pow:1.9,air:true,stop:0});
      const nova=kitList.find(e=>e.sheet==='br'&&e.row===0);
      kitLast=nova.born-600;
      avancaKit(720);
      check(nova.age<.13&&kitList.includes(nova),'a faísca nova não herda o atraso anterior ao impacto');
      const temPixels=()=>kitCtx.getImageData(0,0,kitCv.width,kitCv.height).data.some(Boolean);
      check(kitScale===.5&&temPixels(),'o canvas leve tem pixels do impacto');
      kitReset();
      check(!temPixels(),'limpar em modo leve apaga todo o canvas, inclusive no lado inimigo');

      // Contador fixo de hits por grupo: respeita a fila do tocador, lados invertidos, crescimento e troca de rodada.
      const stg=$('stage').getBoundingClientRect(), meio=stg.left+stg.width/2;
      const hpEl=$('hitsP'), heEl=$('hitsE');
      check(hitsR.p===0&&hitsR.e===0&&!hpEl.classList.contains('vis')&&!heEl.classList.contains('vis'),
        'contadores começam ocultos com zero hits');
      adianta(()=>{ curSide='p'; hurt(keshin,10,''); });
      check(vHits.p===0&&!hpEl.classList.contains('vis'),'contador de hits não antecipa o evento da fila');
      tocaTudo();
      check(vHits.p===1&&hpEl.classList.contains('vis')&&hpEl.textContent==='1 Hit',
        '1º hit do jogador já exibe 1 Hit');
      check(hpEl.getBoundingClientRect().left>=meio,'hits do jogador ficam no canto direito (lado que apanha)');
      check(!heEl.classList.contains('vis'),'contador do inimigo permanece oculto em 0');

      curSide='e'; hurt(kaen,10,''); tocaTudo();
      check(heEl.classList.contains('vis')&&heEl.textContent==='1 Hit'&&hpEl.textContent==='1 Hit',
        'hits do inimigo aparecem na esquerda sem apagar os do jogador');
      check(heEl.getBoundingClientRect().right<=meio,'hits do inimigo ficam no canto esquerdo');

      curSide='p'; hurt(keshin,10,'dot'); hurt(raiden,10,'',{friendly:true}); tocaTudo();
      check(hitsR.p===1&&hpEl.textContent==='1 Hit','DoT e fogo amigo (Confusão) não somam no contador');

      for(let i=2;i<=10;i++)hurt(keshin,1,'');
      tocaTudo();
      check(hpEl.textContent==='10 Hit'&&hpEl.classList.contains('t10')&&!hpEl.classList.contains('t15'),
        '10 hits ativa faixa laranja (.t10)');
      check($('hband').textContent==='MAIS DE 10 COMBO'&&$('hband').classList.contains('on'),
        'faixa de 10 combo aparece no múltiplo de 10');
      comboLine('Teste',1,'kaen','e');
      await frames(1);
      const hbR=$('hband').getBoundingClientRect(), hpR=hpEl.getBoundingClientRect(), clR=$('clist').getBoundingClientRect();
      check(hbR.bottom<=hpR.top+1,'faixa MAIS DE N COMBO fica acima do contador sem sobrepor');
      check(clR.top>=hpR.bottom-1,'barrinhas de perseguição ficam abaixo do contador sem sobrepor');
      $('clist').innerHTML='';

      for(let i=11;i<=15;i++)hurt(keshin,1,'');
      tocaTudo();
      check(hpEl.textContent==='15 Hit'&&hpEl.classList.contains('t15'),'15 hits ativa faixa .t15');
      for(let i=16;i<=20;i++)hurt(keshin,1,'');
      curSide='e'; for(let i=2;i<=20;i++)hurt(kaen,1,'');
      tocaTudo();
      check(hitsScale(1)<hitsScale(10)&&hitsScale(10)<hitsScale(15)&&hitsScale(15)<hitsScale(20)&&hitsScale(20)===1.65,
        'escala cresce até o teto 1.65 em 20 hits');
      for(const el of [hpEl,heEl]){
        const r=el.getBoundingClientRect();
        check(r.left>=stg.left&&r.right<=stg.right&&r.top>=stg.top&&r.bottom<=stg.bottom,
          `${el.id} no teto 20 Hit deve caber inteiro dentro do palco: ${JSON.stringify(r)}`);
      }

      adianta(()=>resolveInicioRodada());
      check(vHits.p===20&&hpEl.classList.contains('vis'),'troca de rodada aguarda a marca do tocador para zerar');
      tocaTudo();
      check(vHits.p===0&&vHits.e===0&&!hpEl.classList.contains('vis')&&!heEl.classList.contains('vis'),
        'troca de rodada zera e oculta ambos os contadores');

      hitsR={p:7,e:3};
      restauraTelaCombate();
      check(hpEl.classList.contains('vis')&&hpEl.textContent==='7 Hit'&&heEl.classList.contains('vis')&&heEl.textContent==='3 Hit',
        'restauração de rodada reconstrói os contadores pelos hits salvos');
    }""")
    assert not errors, errors
    browser.close()

print("Vista: estrelas, auras, poses de preparo, escudos e duração das faíscas OK.")
