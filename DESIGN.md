# DESIGN.md · KHRÔMA Nail & Beauty

Guia do desenho da app das clientes (`index.html`) e do painel do estúdio (`estudio.html`).
Serve para que qualquer pedido novo saia coerente com o que já existe.
Descreve o que está hoje no código; onde há diferenças entre a app e o painel, estão assinaladas.

## 1. Princípios
- **Preto e branco.** Sem dourado nem cores de marca. Cores só com função: verde, amarelo e vermelho nos dias do calendário (livre, poucas vagas, cheio) e vermelho escuro para erros.
- **Primeiro o telemóvel.** Quem usa está no telemóvel, muitas vezes de pé. Poucos passos, botões grandes, texto legível.
- **Simples e elegante.** Muito espaço em branco, uma ação principal por ecrã.
- **Movimento discreto.** Serve para guiar (entradas, carimbos, botões), nunca para enfeitar. Tudo respeita `prefers-reduced-motion`.
- **Duas línguas na app (PT, ES e EN) e duas no painel (PT, ES).** Todo o texto novo passa pelos ficheiros `i18n*.js`.

## 2. Marca
- Logótipo: `logo/khroma-preto.png` (preto sobre fundo branco). Assinatura manuscrita (`.sig`): Great Vibes.
- Carimbo do cartão: `logo/carimbo.png`.

## 3. Cores (variáveis em `style.css`, `:root`)
| Variável | Valor | Uso |
|---|---|---|
| `--ink` / `--blk` / `--foil` | `#111111` | texto, botões principais, carimbos |
| `--mute` | `#646464` | texto secundário |
| `--line` | `#d8d8d8` | linhas e contornos |
| `--beige` | `#E2E2E2` | fundos suaves |
| `--card` / `--wht` | `#FBFBFB` | cartões |
| `--gold` | `#FFFFFF` | (nome antigo) é branco; usado para texto sobre preto |
| `--warn` | `#8a1c1c` | erros e avisos |
Fundo da página: branco. Caixas com sombra muito suave.

## 4. Tipos de letra
| Onde | Títulos e números grandes (`--fd`) | Texto (`--fb`) |
|---|---|---|
| App (`.cliapp`) e painel (`.estapp`) | Bodoni Moda 500–700 | Jost 400–700 |

A app e o painel usam as mesmas letras (Bodoni Moda + Jost).
- Números com algarismos alinhados (`font-variant-numeric: lining-nums`).
- Títulos `h1–h3`: peso 700, `line-height` ≈ 1.05. Rótulos pequenos: maiúsculas com `letter-spacing` ≈ .14em.

## 5. Forma e espaço
- Cantos: caixas e cartões 20 px; campos 12–14 px; botões e "pílulas" (filtros, seletor de língua) 999 px; carimbos e avatares redondos (50%).
- Alvos de toque com pelo menos 44 px de altura.
- Margens laterais de 16 px em ecrãs pequenos; sem barra de deslocamento lateral.

## 6. Componentes
- **Botão principal (`button`):** em forma de pílula (999 px), fundo preto, texto branco, 44 px de altura mínima. **Botão secundário (`button.alt`):** fundo transparente com contorno de 1,5 px. Efeito de mola ao carregar.
- **Caixas (`.box`):** fundo `--card`, cantos 20 px, sombra suave, 16 px de margem interior.
- **Cartão fidelidade (`.lcard`):** 6 visitas; 5 carimbos e a 6.ª com desconto (percentagem do painel) (`.st.off50`). Carimbos 3 por linha, barra de progresso (`.pbar`). Quando a próxima visita tem desconto, o cartão fica preto (`.win`).
- **Calendário:** verde (livre), amarelo (poucas vagas), vermelho (cheio), cinzento (fechado).
- **Números-resumo (`.kpi`):** número grande na letra de títulos, rótulo pequeno por baixo. O mais importante fica preto.
- **Navegação em baixo (`.tbar`):** barra de vidro flutuante com botão central de "Marcar".
- **Seletor de língua (`.langb`):** pílula no canto de cima, à esquerda no painel.
- **Estados vazios:** frase curta e calma ("Ainda sem…", "Ninguém…"), com o passo seguinte quando faz sentido.

## 7. Movimento
- Entrada dos títulos e do logótipo; blocos que aparecem ao fazer scroll (`.rvh`, `.rvi`); carimbos que "carimbam"; ecrã de carregamento em esqueleto (skeleton); galeria com zoom.
- **Quanto mais vezes se vê, mais rápido.** Painel ≈ 200 ms (o Andy usa-o dezenas de vezes por dia); app ≈ 250–400 ms; só o cartão fidelidade e a confirmação da marcação têm animação de festa (até ≈ 1,7 s).
- Curvas suaves de saída (`cubic-bezier(.22,.8,.3,1)`), nunca lineares. As coisas aparecem a partir do sítio de onde vêm e movem-se pouco (8–12 px).
- Só se anima `transform` e `opacity`. Nada fica a piscar ou a pulsar sem fim.
- Com `prefers-reduced-motion`, sem animação.
- Evitar: animações de scroll em 3D, vídeos de fundo, efeitos pesados.

- **Movimento de marca (app):** a unha que se enche enquanto carrega (`.ldr`, nunca atrasa); a gota de verniz ao confirmar (`.drop`); os serviços que caem em cascata ao abrir um grupo (`.casc`); os desenhos dos cartazes que se movem a outra velocidade ao deslizar (`--px`).

## 8. Texto
- Português de Portugal, simples, tratamento por "tu" (app e painel). Espanhol latino-americano ("reserva", "clienta").
- Botões com verbo claro ("Marcar agora", "Guardar", "Concluir").

## 9. Regras técnicas
- HTML, CSS e JavaScript simples; sem frameworks. Estilos em `style.css`, lógica comum em `common.js`.
- Subir a versão `CACHE` em `sw.js` a cada publicação.
- Traduções: `i18n.js` + `i18n-es.js` (app), `i18n-painel.js` + `i18n-painel-es.js` (painel).
- Segredos só nos Secrets do Supabase; no site só a chave publicável.

## 10. Desenhos
- Estilo de gravura a tinta preta, traço grosso e fino, sem cinzentos nem texto; ficheiros em `desenhos/` (serviços `s-*`, ecrãs vazios `v-*`, emails `email/*.png`).
- As unhas são amendoadas e pretas quando estão pintadas, brancas quando faltam.

## 11. Rever antes de publicar
1. Fotografar todos os ecrãs da app e do painel (320 e 390 px; PT, ES e EN) com dados de teste.
2. Contraste de pelo menos 4,5:1 no texto pequeno; nenhum texto abaixo de 11 px.
3. Zonas de toque com 40–44 px, mesmo quando o desenho é mais pequeno.
4. Nada fora da margem e nenhum botão tapado, invisível ou da cor do fundo.
5. Classes de CSS novas com o nome do bloco à frente (ex.: `.paint .pb`), para não estragarem outras partes.
6. Testar com «reduzir movimento» ligado.
7. Carregar em todos os botões e preencher todos os formulários, na app e no painel, também com erros de propósito e com os valores reais do estúdio (ex.: almoço 00:00–01:00). O aviso tem de dizer o que está errado.
