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
| App das clientes (`.cliapp`) | Bodoni Moda 500–700 | Jost 400–700 |
| Painel (`estudio.html`) | Cormorant Garamond 500–700 | Montserrat 400–700 |

**Diferença conhecida:** o painel usa outro par de letras que a app. Para ficar tudo igual, o painel deve passar para Bodoni Moda + Jost (mudar o link das fontes e a regra `.cliapp` em `style.css` para valer também no painel).
- Números com algarismos alinhados (`font-variant-numeric: lining-nums`).
- Títulos `h1–h3`: peso 700, `line-height` ≈ 1.05. Rótulos pequenos: maiúsculas com `letter-spacing` ≈ .14em.

## 5. Forma e espaço
- Cantos: caixas e cartões 20 px; campos 12–14 px; botões e "pílulas" (filtros, seletor de língua) 999 px; carimbos e avatares redondos (50%).
- Alvos de toque com pelo menos 44 px de altura.
- Margens laterais de 16 px em ecrãs pequenos; sem barra de deslocamento lateral.

## 6. Componentes
- **Botão principal (`button`):** em forma de pílula (999 px), fundo preto, texto branco, 44 px de altura mínima. **Botão secundário (`button.alt`):** fundo transparente com contorno de 1,5 px. Efeito de mola ao carregar.
- **Caixas (`.box`):** fundo `--card`, cantos 20 px, sombra suave, 16 px de margem interior.
- **Cartão fidelidade (`.lcard`):** 6 visitas; 5 carimbos e a 6.ª com −50% (`.st.off50`). Carimbos 3 por linha, barra de progresso (`.pbar`). Quando a próxima visita tem desconto, o cartão fica preto (`.win`).
- **Calendário:** verde (livre), amarelo (poucas vagas), vermelho (cheio), cinzento (fechado).
- **Números-resumo (`.kpi`):** número grande na letra de títulos, rótulo pequeno por baixo. O mais importante fica preto.
- **Navegação em baixo (`.tbar`):** barra de vidro flutuante com botão central de "Marcar".
- **Seletor de língua (`.langb`):** pílula no canto de cima, à esquerda no painel.
- **Estados vazios:** frase curta e calma ("Ainda sem…", "Ninguém…"), com o passo seguinte quando faz sentido.

## 7. Movimento
- Entrada dos títulos e do logótipo; blocos que aparecem ao fazer scroll (`.rvh`, `.rvi`); carimbos que "carimbam"; ecrã de carregamento em esqueleto (skeleton); galeria com zoom.
- Durações curtas (≈ 150–500 ms), curva suave com ligeira mola.
- Com `prefers-reduced-motion`, sem animação.
- Evitar: animações de scroll em 3D, vídeos de fundo, efeitos pesados.

## 8. Texto
- Português de Portugal, simples, tratamento por "tu" (app e painel). Espanhol latino-americano ("reserva", "clienta").
- Botões com verbo claro ("Marcar agora", "Guardar", "Concluir").

## 9. Regras técnicas
- HTML, CSS e JavaScript simples; sem frameworks. Estilos em `style.css`, lógica comum em `common.js`.
- Subir a versão `CACHE` em `sw.js` a cada publicação.
- Traduções: `i18n.js` + `i18n-es.js` (app), `i18n-painel.js` + `i18n-painel-es.js` (painel).
- Segredos só nos Secrets do Supabase; no site só a chave publicável.
