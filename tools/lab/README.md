# Laboratório — Gravador de animação

Ferramenta do dono, **fora do jogo** (o `index.html` não carrega nada daqui). O dono mostra **como** quer a animação arrastando os sprites; o Claude escolhe os quadros e faz o ajuste fino no motor.

Modelo das ferramentas profissionais: *Motion Sketch* do After Effects (grava a posição do arrasto a cada quadro, com velocidade de captura) e as *takes* do Character Animator (gravação por camadas: grava um ator enquanto os outros tocam; *punch-in* regrava só um trecho).

## Abrir
```bash
python3 -m http.server 8000
```
Depois, no navegador: `http://localhost:8000/tools/lab/gravador.html` (rodar o comando na raiz do repo).

## Como usar
1. Clique no ninja que vai gravar (elipse amarela).
2. **R** começa a gravar a partir do tempo atual. Arraste o ninja (pode pegar em qualquer lugar do palco).
3. Troque a animação (abas, **1–9**, **↑↓**) ou segure um quadro (clique na faixa, **←→**).
4. **Espaço** pausa **sem sair** da gravação: reposicione e troque o quadro; ao continuar vira um corte na hora.
5. **C** marca o contato; **N** escreve uma nota; **F** vira o ninja.
6. **R** termina. Clique em outro ninja, volte o tempo e grave a 2ª camada (as trilhas gravadas tocam juntas).
7. **Salvar** (fica no navegador) ou **Exportar JSON** (manda pro Claude).

Velocidade da gravação: digite o fator (0,5 = o tempo corre na metade enquanto grava; ao tocar, sai na velocidade real). Animação que não repete para no último quadro.

## Arquivos
| Arquivo | O que faz |
|---|---|
| `modelo.js` | modelo **puro** (sem DOM): cena, trilhas, punch-in, estado no instante t, validação |
| `gravador.html` / `gravador.js` | tela e entrada; lê `SH`/`V2`/`seqN`/`N`/`pos()` do jogo, sem mudar nada nele |
| `resumo.py` | resumo legível de um JSON (trechos de anim, pontos-chave do trajeto por Ramer-Douglas-Peucker, cortes, marcas) |
| `test_modelo.js`, `test_gravador.py` | testes (Node e navegador), no CI |
