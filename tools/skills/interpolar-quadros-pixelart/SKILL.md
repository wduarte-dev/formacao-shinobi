---
name: interpolar-quadros-pixelart
description: Criar quadros intermediários (interpolação por fluxo óptico) entre as poses de um sheet de pixel art com fundo verde, pelo terminal, sem Bitmapflow e sem borrar o contorno. Usar quando o dono pedir Bitmapflow, "interpolar", "mais quadros", "ciclo mais fluido" ou mandar um sheet alinhado de idle/ataque/jutsu/efeito pra suavizar. Também serve pra medir/melhorar o método (benchmark com resposta certa). Não serve pra criar pose nova nem pra movimento muito grande entre duas poses.
---

# Interpolação de quadros de pixel art por terminal (validada 30/11/2026, aprovada pelo dono: "ficou mt foda")

Substitui o Bitmapflow (que dava crash no PC dele). 4 animações + 6 efeitos da Mizuha em ~14 s. Só precisa de `pip install opencv-contrib-python-headless scipy pillow numpy`.

## Uso
```
python3 scripts/interp_flow.py <sheet_alinhado.png> COLS ROWS [--loop] [--fx] [--gif MS] [--out saida]
```
- **Sheet alinhado primeiro** (pés fixos): `tools/sprites/align_sheet.py <sheet> COLS ROWS --anchor feet` (no repo do jogo). Fluxo em sheet desalinhado vira lixo.
- `--loop`: ciclo (idle, ataque que volta pra guarda, dano): cria também o quadro do último pro primeiro.
- `--fx`: efeitos (água, chuva, aura): sem porteiro, mantém gotas soltas. Efeito em tira de 1 linha: `COLS=6 ROWS=1`.
- `--gif MS`: prévia (≈ duração por quadro: ataque 35, jutsu 40, dano 50, efeito 60). **Quem gera o GIF e manda no chat pra aprovação sou eu** (regra do dono, 30/11: "seu trabalho é me mandar no chat e eu aprovar ou não"); não commitar o GIF a menos que ele peça. Pra comparar versões, GIF lado a lado (antes | depois).
- Saída: sheet PNG com células iguais às da entrada (2n-1 quadros, ou 2n com `--loop`) + linha "pose segurada" no relatório.
- Células medem o que a entrada mediu: ninja 400×400, efeito 288×192.

## Sheets ANTIGOS em linhas (várias animações, rótulo, células vazias): `interp_rows.py`
```
python3 scripts/interp_rows.py keshin [--only idle,attack] [--gif]      # um sheet + um GIF por animação em sprites_novos/flow_<ninja>/
python3 scripts/interp_rows.py keshin --fx                              # sheet D: cada linha é um efeito (centra em 288x192)
```
Acha as poses sozinho, pinta o rótulo do topo de verde (senão a faixa escura vira 'fundo'), alinha cada linha, interpola; porteiro mais folgado (12%) porque sheet antigo tem passo grande (muita pose segurada é normal). **Limitação:** efeito de vento desenhado dentro do sprite atravessa a célula vizinha e quebra a detecção (Utsushi `CH`): ficou de fora.

## O que o método faz (e por quê)
1. **Fluxo DIS** (OpenCV) nos dois sentidos, mediana 5. Num benchmark com resposta certa, o RLOF do Bitmapflow foi o PIOR (RLOF, DIS, DeepFlow, TV-L1, RAFT testados); DIS empata com RAFT (rede neural) e é ~25× mais rápido. Não vale instalar PyTorch.
2. **Projeção direta dos pixels** até o instante t, cada pixel inteiro, **sem misturar cor** (misturar dilui o contorno de 1 px: era o "tremor", ele some e volta).
3. **Silhueta no meio do caminho** `(1-t)A + tB ≥ 0,5` suavizada: o corpo muda de forma sem braço fantasma.
4. **Contorno escuro de 1 px restaurado** na borda final.
5. **Porteiro (`--gate 5`)**: projeta A até B e mede o pedaço que não bate. Passou de 5% do corpo → o intermediário vira a pose mais próxima segurada (em vez de quadro picotado) e aparece no relatório. Ex. Mizuha: ataque 10>11 e 11>12, dano 1>2, 3>4, 9>10 (trancos).
Pixel art continua pixel art; key do verde = `key_hard`+`despill` do pipeline (fallback equivalente fora do repo).

## Limites (ser honesto com o dono)
Movimento grande de membro fino entre duas poses não tem solução por fluxo (nem no Bitmapflow): o porteiro segura a pose. Se ele quiser fluidez ali, regerar a animação com passo menor (mais poses). Em sheets parados (idle) o ganho sobre o Bitmapflow é pequeno; em efeitos e trancos é grande.

## Melhorar o método sem olhômetro
`python3 scripts/bench_interp.py <sheet> COLS ROWS [--fx] [--flow dis|rlof|raft]`: tira a pose do meio de cada trio, interpola entre as vizinhas e compara com a real (silhueta, cor, contorno, pedaços soltos). Qualquer ideia nova vira número antes de virar GIF. Resultados 30/11 (v2→v3, médias das 4 animações+6 efeitos): contorno 10,8→3,6 / 39,5→22,6 (−67% / −43%), silhueta efeitos −23%, pedaços soltos efeitos −69%. Não adiantou: RAFT (mesmo número do DIS), fluxo mais fino (FAST pior), mistura de cor, união de máscaras (duplica braço), interseção de máscaras (sumia braço).

## Integração no jogo
Ciclos contínuos (idle, ataque, forte, jutsu, dano) passam; pulo, entrada e poses soltas entram crus. fps do jogo = 2× o fps das poses; contato no quadro = pose×2 (com o intermediário). Detalhes: `formacao-shinobi-ctx/animacao/playbook.md` do repo de contexto.
