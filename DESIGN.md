# KHRÔMA · Identidade visual

Guia para qualquer alteração na app das clientes (`index.html`) e no painel do estúdio (`estudio.html`).
Os valores vêm de `style.css`; se o CSS mudar, este ficheiro deve mudar também.

## Ideia
Preto e branco, elegante e simples. A cor vem das fotos dos trabalhos, não da interface.
Pensado primeiro para o telemóvel.

## Cores
| Uso | Valor |
|---|---|
| Texto, botão principal, destaques | `#111111` |
| Fundo da página | `#FBFBFB` |
| Cartões | `#FFFFFF`, contorno `#E7E7E7` |
| Texto secundário | `#707070` |
| Contornos de campos | `#D8D8D8` |
| Alerta (faltas, caução) | `#8A1C1C` |
| Confirmado | texto `#2F6B3A` sobre `#E6F2E8` |

Atenção: em `:root`, a variável `--gold` vale branco. O nome é antigo; não há dourado.

## Letras
| Uso | Letra |
|---|---|
| Títulos, números, preços | **Bodoni Moda** 600 (`--fd`) |
| Texto, botões, campos | **Jost** 400 a 700 (`--fb`) |
| Assinatura | **Great Vibes** (`.sig`), com moderação |

- Espaçamento entre letras: texto e botões `.03em`, títulos `.05em`, preços e números grandes `.06em`.
- Algarismos alinhados (`lining-nums`); em calendários e horas, `tabular-nums`.
- As duas páginas partilham estas regras: ao mudar uma regra de `.cliapp`, incluir `.estapp`.
- Os emails e `privacidade.html` usam outras letras (os emails não carregam bem letras da web).

## Formas
| Elemento | Raio |
|---|---|
| Botões e etiquetas | `999px` (cápsula) |
| Campos | `12px` |
| Cartões (`.box`) | `22px`, `18px` de margem interior, sombra suave |

## Botões
- Principal (`.pk`): preto com texto branco. Um por ecrã, sempre que possível.
- Secundário (`.alt`): branco com contorno preto de `1.5px`.
- Altura mínima de toque: `44px`; largura total (`.big`): `54px`.
- Contorno de foco visível em preto.

## Movimento
- Curto e suave (0,15 a 0,7 s), com `cubic-bezier(.22,.8,.3,1)`.
- Toque num botão: encolhe ligeiramente.
- Tudo o que se mexe respeita `prefers-reduced-motion`.

## Textos
- Português de Portugal, a tratar por «tu».
- Cada texto novo entra também nas traduções (`i18n*.js`).

## Antes de publicar
- Ver a 390 px de largura, sem deslocamento lateral.
- Subir a versão `CACHE` em `sw.js`.
