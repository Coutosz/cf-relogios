# Design system — CF Relógios

Guia da identidade visual e dos componentes da loja. Os tokens ficam em
`src/app/globals.css` (bloco `@theme` do Tailwind v4) e viram utilitários automaticamente
(`bg-ink`, `text-gold`, `border-line`, `ease-luxe`…). Os **nomes** dos tokens são um contrato
compartilhado com o painel administrativo; os **valores** podem evoluir aqui.

Direção: preto profundo, marfim quente e um único acento dourado champanhe. Linhas finas
herdadas do mostrador (trilho de minutos, índices, ponteiros), muito espaço negativo, tipografia
editorial de alto contraste e fotografia de estúdio escura. Nada de gradientes chamativos, sombras
pesadas ou ícones genéricos de "loja".

## Cor

| Token | Valor | Uso |
| --- | --- | --- |
| `ink` | `#0b0b0b` | Fundo principal |
| `ink-2` | `#151515` | Seções alternadas, cartões, drawer |
| `ink-3` | `#1c1b1a` | Superfícies elevadas, fundo de campos |
| `line` | `#2a2927` | Divisórias finas (decorativas) |
| `line-strong` | `#3a3835` | Divisórias de destaque, borda do botão secundário |
| `control` | `#75716b` | Contorno de campos, checkbox, rádio, seletor de quantidade |
| `gold` | `#c6a76a` | Acento: preço no PIX, foco, estado ativo, números-chave |
| `gold-soft` | `#d8c08f` | Hover sobre dourado |
| `gold-deep` | `#8f7646` | Traços finos decorativos — **não usar em texto** |
| `ivory` | `#f3f0e9` | Texto principal, botão primário |
| `mist` | `#929292` | Texto de apoio, rótulos |
| `success` | `#7fa88b` | Confirmações |
| `danger` | `#d27a6c` | Erros |

Contraste medido (WCAG 2.2):

| Texto / elemento | sobre `ink` | sobre `ink-2` | sobre `ink-3` |
| --- | --- | --- | --- |
| `ivory` | 17,3:1 | 16,1:1 | 15,1:1 |
| `gold` | 8,6:1 | 8,0:1 | 7,5:1 |
| `mist` | 6,3:1 | 5,9:1 | 5,5:1 |
| `success` | 7,4:1 | 6,9:1 | 6,5:1 |
| `danger` | 6,3:1 | 5,9:1 | 5,5:1 |
| `control` (contorno, mín. 3:1) | 4,1:1 | 3,8:1 | 3,6:1 |

`ink` sobre `gold` (botão dourado) = 8,6:1; `ink` sobre `ivory` (botão primário) = 17,3:1.
`line` e `line-strong` ficam abaixo de 3:1 de propósito: são apenas decorativos — nunca são a
única pista de que algo é clicável ou de um estado. Opacidades como `text-mist/80` só em texto
grande ou complementar.

Regras:
- O dourado é escasso: preço no PIX, foco, item ativo, um detalhe por bloco. Nunca em parágrafos.
- Estados nunca dependem só de cor: erro = ícone + texto; selecionado = borda dourada + marca.
- Seleção de texto: fundo dourado, texto `ink`.

## Tipografia

Fontes servidas pelo próprio site via `next/font` (sem requisição ao Google em tempo de execução,
compatível com a CSP `font-src 'self'`), configuradas em `src/app/layout.tsx`:

- **Bodoni Moda** (`--font-display` → `font-serif`) — serifa didone de alto contraste com eixo de
  tamanho óptico; títulos `h1–h3`, peso 400, `letter-spacing: -0.018em`, `text-wrap: balance`.
- **Instrument Sans** (`--font-text` → `font-sans`) — corpo, navegação, comércio, números.

Escala (fluida com `clamp`):

| Utilitário | Tamanho | Entrelinha | Uso |
| --- | --- | --- | --- |
| `text-display-xl` | 46 → 112 px | 0,96 | Título do hero |
| `text-display-lg` | 38 → 76 px | 1,02 | Título de página |
| `text-display-md` | 30 → 48 px | 1,08 | Título de seção |
| `text-display-sm` | 24 → 32 px | 1,15 | Subtítulo, nome do produto em blocos |
| `text-micro` + `.eyebrow` | 11 px, caixa-alta, `0.24em` | 1,2 | Sobretítulos |
| `.label` | 12 px, caixa-alta, `0.14em` | — | Rótulos de campo e de filtro |
| corpo | 15–16 px | 1,6–1,75 | Texto corrido (`.prose-cf` para textos longos) |

- Preços e quantidades usam `.tabular` (algarismos tabulares e alinhados).
- Itálico da serifa é o único recurso de ênfase em títulos (ex.: "O tempo, *com presença.*").
- Linha de leitura: `--container-prose` (40rem) para textos legais e institucionais.

## Espaço e layout

- Contêiner: `mx-auto max-w-[var(--container-page)] px-5 lg:px-8` (88rem).
- Ritmo vertical entre seções: `mt-24 lg:mt-36`; topo de página `pt-10 lg:pt-16`.
- Grades responsivas usam `grid-cols-[minmax(0,1fr)]` no mobile e `min-w-0` nos filhos para que
  textos longos e campos não estourem a largura (testado em 375 px).
- Área de toque mínima de 40–48 px (campos `h-12`, botões `h-10/h-12/h-14`).
- Cantos retos em todo o sistema (exceto o ícone do app); bordas de 1 px.

## Movimento

| Token | Valor | Uso |
| --- | --- | --- |
| `ease-luxe` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entradas, drawer, revelações |
| `ease-precise` | `cubic-bezier(0.65, 0, 0.35, 1)` | Movimentos mecânicos, shimmer |
| `duration-micro` | 160 ms | Hover, cor, borda |
| `duration-ui` | 280 ms | Botões, sublinhado que se desenha |
| `duration-reveal` | 720 ms | Revelação ao rolar |

Padrões (todos em CSS, em `globals.css`):
- Entrada da home: `.enter-image`, `.enter-rise`, `.enter-fade`, `.enter-line`, com atraso
  escalonado por `--i`. Grade de produtos: `.enter-card`.
- `<Reveal>` (`src/components/ui/reveal.tsx`): só esconde o que começa **abaixo** da dobra e
  depois que o JavaScript carrega — sem JS tudo aparece.
- Transições de página com `ViewTransition` do React 19 (`enter/exit="page"`); o cabeçalho tem
  `view-transition-name: site-header` e não se move; troca de filtros do catálogo usa `grid-swap`.
- Drawer, menu, busca e tela cheia da galeria: `<dialog>` nativo com `@starting-style`.
- Galeria: lupa no desktop, zoom por teclado na tela cheia.
- Sacola: ícone "pulsa" (`.cart-bump`) ao adicionar.

`prefers-reduced-motion: reduce` desliga todas as animações e transições (inclusive as de
página) — todo o conteúdo fica visível de imediato. Não há `loading.tsx` nas rotas da loja: o
streaming do Next esconderia o conteúdo para quem navega sem JavaScript.

## Som

Opcional, **desligado por padrão**, controlado pelo botão "Sons da interface" no cabeçalho
(`aria-pressed`, preferência salva em `localStorage` → `cf-sound-v1`). Sintetizado com Web Audio
(`src/components/sound/engine.ts`) — nenhum arquivo de áudio, nenhuma requisição.

| Evento | Som | Onde |
| --- | --- | --- |
| `tick` | estalo curto de escape | quantidade na sacola, avanço de etapa no checkout |
| `add` | clique de coroa + nota | adicionar à sacola |
| `confirm` | carrilhão de duas notas | pedido enviado |

Toca apenas em resposta a uma ação do visitante (`playSound(cue)` em `src/components/sound/store.ts`);
com movimento reduzido o `tick` é suprimido.

## Componentes base (`src/components/ui`)

| Componente | Props principais | Notas |
| --- | --- | --- |
| `Button`, `ButtonLink`, `buttonClasses()` | `variant` `primary` \| `gold` \| `secondary` \| `ghost`; `size` `sm` \| `md` \| `lg`; `block`, `icon`, `loading`, `loadingLabel` | Caixa-alta com tracking; brilho sutil no hover dos preenchidos; `loading` mostra o `Loader` com rótulo acessível |
| `IconButton` | `label` (obrigatório) | Nome acessível vem de `label` |
| `Input`, `Textarea`, `Select` | `label`, `hint`, `error`, `optional`, `trailing` | `aria-invalid` + `aria-describedby`; erro com ícone e texto |
| `Checkbox` | `label`, `error` | Input nativo desenhado; marca dourada |
| `Badge` | `tone` `gold` \| `neutral` \| `muted` \| `success` \| `danger` | Etiqueta com borda fina |
| `PriceBlock`, `PixBadge` | `priceCents`, `pixPriceCents`, `pixEligible`, `pixDiscountBps`, `size` | Só formata valores calculados no servidor |
| `Sheet` | `open`, `onClose`, `title`, `side` `right` \| `left` \| `center` \| `full`, `footer` | `<dialog>` modal: foco preso, Esc fecha, foco volta ao gatilho |
| `toast()` + `Toaster` | `tone` `success` \| `info` \| `error` | Região `aria-live` |
| `Loader` | `size`, `label` | Ponteiro que percorre 12 índices |
| `Skeleton` | `className` | Shimmer `ink-2 → ink-3` |
| `Reveal` | `as`, `delay` | Ver "Movimento" |
| Ícones (`icons.tsx`) | `size` | Traço de 1,25 px, `aria-hidden` |

Componentes da loja (`src/components/store`): cabeçalho, rodapé (com identificação do
fornecedor via `supplierLabels()`), drawer e página da sacola (`CartView`), card e grade de
produto, galeria, compra (variantes, estoque, adicionar), catálogo guiado por URL (funciona sem
JS), checkout em quatro etapas, documento legal, formulários de newsletter e LGPD.

## Acessibilidade

- Meta: WCAG 2.2 AA. Verificado com axe-core (0 violações nas páginas principais), teclado e
  leitores de tela (rótulos e marcos).
- Foco visível em todo elemento interativo: contorno dourado de 1 px com afastamento de 3 px;
  campos ganham borda + sombra dourada.
- Marcos: `header`, `nav` (com `aria-label`), `main`, `footer`, avisos da loja em
  `<aside aria-label="Avisos da loja">`. Link "Pular para o conteúdo".
- Imagens de produto com `alt` descritivo; fotos ilustrativas marcadas como tal na interface.
- Preços: o valor no PIX e o valor no cartão aparecem sempre em texto, nunca só por cor.
- Formulários: mensagem de erro ligada ao campo (`aria-describedby`); no checkout a validação
  roda ao sair do campo e, ao avançar, o primeiro campo inválido recebe foco. Newsletter e LGPD
  funcionam também sem JavaScript (server actions).

## Marca

Componentes em `src/components/brand`:
- `Wordmark` — logotipo "CF RELÓGIOS" desenhado a partir da Bodoni Moda (licença OFL), com o
  acento do Ó substituído por um ponteiro dauphine facetado; `tone="duo"` (letras na cor atual,
  ponteiro dourado) ou `mono`.
- `Monogram` — "CF" com o F encaixado no C dentro de um anel de mostrador (índices em 12, 3, 6, 9;
  duplo no 12). `cut="small"` reforça os traços para ≤ 32 px. `Lockup` = monograma + logotipo.
- Motivos: `MinuteTrack` (trilho de minutos como divisória), `HandMark` (ponteiro), `DialArc`
  (arco com índices como fundo discreto).

Uso: área de respiro mínima = altura do C ao redor do monograma; logotipo nunca menor que
96 px de largura; sobre fundo escuro em marfim + dourado, sobre foto use a versão `mono` em marfim.
Não esticar, não aplicar sombra, não trocar o ponteiro por um acento tipográfico.

Arquivos gerados (não editar à mão):

```bash
# 1) Contornos do logotipo e do monograma → src/components/brand/glyphs.ts
#    (requer Python com fontTools; o .woff2 é o que o next/font baixa para .next/**/media)
python tools/render/brand/build_logo.py <arquivo BodoniModa .woff2>

# 2) Favicon, ícone do app e imagem de compartilhamento
#    → src/app/icon.svg, src/app/apple-icon.png (180 px), src/app/opengraph-image.png (1200×630)
node tools/render/brand/build_assets.mjs
```

A imagem de compartilhamento usa `public/brand/hero-desktop.webp`; rode o passo 2 de novo depois
de renderizar o hero (veja [fotografia.md](./fotografia.md)).

## Texto e tom

- Português do Brasil, frases curtas, sem superlativos vazios.
- **Nada inventado**: sem especificações, prazos, garantias, avaliações, depoimentos, números
  ou história que não existam nos dados. Quando falta um dado, a interface diz isso.
- Dados do fornecedor vêm de `src/config/store.ts`; enquanto não preenchidos aparecem como
  "PREENCHER", destacados, para que nunca sejam publicados por engano.
- O aviso "Ambiente de demonstração: produtos, imagens, preços e fretes são ilustrativos." aparece
  enquanto a loja estiver em modo demonstração.
