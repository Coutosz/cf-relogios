# Design system — CF Relógios

Direção **"Relojoaria técnica"**: a loja se apresenta como uma ficha técnica impressa — grade de
12 colunas com fios finos, seções numeradas ("01 — Coleção"), dados em fonte mono e as fotos dos
relógios em "placas" escuras de estúdio. Paleta mantida: preto, marfim, dourado champanhe e cinza,
com textura de grão e luz radial no lugar de cinza chapado. Tema claro e escuro.

Os tokens ficam em `src/app/globals.css` (bloco `@theme` do Tailwind v4) e viram utilitários
automaticamente (`bg-ink`, `text-gold`, `border-line`, `ease-luxe`…). Os **nomes** dos tokens são
um contrato compartilhado com o painel administrativo; os **valores** podem evoluir aqui.

O que evitamos de propósito (cara de "site feito por IA"): título em serifa itálica dourada,
hero centralizado com dois botões, cartões cinza arredondados com sombra, vidro fosco, manchas de
gradiente, tudo surgindo com fade, textos de enchimento e emojis.

## Glossário rápido

| Termo | O que é |
| --- | --- |
| **Token** | Um valor com nome (ex.: `--color-gold`). Muda-se o valor num lugar só e o site todo acompanha. |
| **Tema claro / escuro** | As cores de cada token têm duas versões. O site segue o sistema do visitante até ele usar o botão de tema; a escolha fica no cookie `cf_theme`. |
| **`light-dark()`** | Função de CSS que escolhe entre o valor claro e o escuro conforme o tema do elemento. |
| **Fio (hairline)** | Linha de 1 px usada como divisória. É o principal recurso gráfico do sistema. |
| **Placa (`.plate`)** | Caixa escura onde ficam as fotos. Fica escura nos dois temas, como o fundo do estúdio. |
| **Eixo de largura (`wdth`)** | A Archivo é uma fonte variável: além do peso, ela "estica". Títulos usam a largura expandida (125%). |
| **Mono** | Fonte de largura fixa (JetBrains Mono). Usada em preços, referências, rótulos e no relógio, para os números alinharem. |
| **Contraste AA** | Regra de acessibilidade (WCAG): texto normal precisa de contraste ≥ 4,5:1 com o fundo; texto grande e contornos ≥ 3:1. |
| **Movimento reduzido** | Preferência do sistema operacional (`prefers-reduced-motion`). Quando ligada, o site não anima. |
| **View Transition** | Recurso do navegador que anima a troca de página. Aqui leva a foto do card até a página do produto. |
| **Scroll-driven** | Animação ligada à rolagem (CSS `animation-timeline: view()`), sem JavaScript. |
| **Turntable / 360°** | Sequência de 36 renders, um a cada 10°, que o visitante gira arrastando. |

## Cor

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `ink` | `#f3f0e9` | `#0b0b0b` | Fundo base |
| `ink-2` | `#ebe7de` | `#121110` | Camada: drawer, faixas |
| `ink-3` | `#faf8f3` | `#1a1917` | Campos de formulário, superfícies elevadas |
| `line` | `#dcd6ca` | `#2a2825` | Fios de 1 px (decorativos) |
| `line-strong` | `#c4bdaf` | `#3d3a35` | Fios de destaque, borda do botão secundário |
| `control` | `#857e72` | `#77726a` | Contorno de campos, checkbox, rádio (≥ 3:1) |
| `gold` | `#7a5f2c` | `#c6a76a` | Acento em **texto**: preço no PIX, números de seção, foco |
| `gold-soft` | `#5f4920` | `#d8c08f` | Hover do acento |
| `gold-deep` | `#c6a76a` | `#8f7646` | Fios e marcas douradas — **não usar em texto** |
| `ivory` | `#0b0b0b` | `#f3f0e9` | Texto principal, botão primário |
| `mist` | `#5e5a53` | `#929292` | Texto de apoio, rótulos |
| `success` | `#3f6b4c` | `#7fa88b` | Confirmações |
| `danger` | `#a4402f` | `#d27a6c` | Erros |

Fixos (iguais nos dois temas): `night` `#0b0b0b` (fundo das placas), `paper` `#f3f0e9` (texto
sobre placa), `brass` `#c6a76a` (fios e marcas sobre placa, luz radial).

No tema claro o dourado de texto escurece para `#7a5f2c`: o champanhe `#c6a76a` sobre marfim
tem só 1,9:1 e não passaria no AA.

Contraste medido (WCAG 2.2), texto sobre `ink` / `ink-2` / `ink-3`:

| Texto | Claro | Escuro |
| --- | --- | --- |
| `ivory` | 17,3 · 16,0 · 18,5 | 17,3 · 16,6 · 15,4 |
| `gold` | 5,3 · 4,9 · 5,7 | 8,6 · 8,2 · 7,6 |
| `mist` | 6,0 · 5,6 · 6,5 | 6,3 · 6,1 · 5,7 |
| `success` | 5,4 · 5,0 · 5,8 | 7,4 · 7,1 · 6,6 |
| `danger` | 5,5 · 5,1 · 5,9 | 6,3 · 6,1 · 5,6 |
| `control` (contorno, mín. 3:1) | 3,5 · 3,3 · 3,8 | 4,1 · 4,0 · 3,7 |

Botão primário: `ink` sobre `ivory` = 17,3:1 nos dois temas. Sobre placa: `paper` 17,3:1, `brass`
8,6:1. `line` e `line-strong` ficam abaixo de 3:1 de propósito: são decorativos e nunca são a
única pista de que algo é clicável ou de um estado.

Regras:
- O dourado é escasso: preço no PIX, número da seção, foco, item ativo. Nunca em parágrafos.
- Estados nunca dependem só de cor: erro = ícone + texto; selecionado = preenchimento invertido.
- Placas fixam `color-scheme: dark`. Como uma variável CSS resolve `light-dark()` no elemento em
  que é **declarada**, os tokens temáticos são declarados de novo em `[data-theme], .plate`
  (bloco logo depois de `:root` em `globals.css`). Ao mudar um valor no `@theme`, mude lá também.

### Tema

- Sem cookie: o site segue `prefers-color-scheme` só com CSS (`color-scheme: dark light`).
- Com o botão (`ThemeToggle`, ao lado da busca): grava `cf_theme=light|dark` (1 ano,
  `SameSite=Lax`) e troca `data-theme` no `<html>` na hora. O servidor lê o cookie em
  `src/app/layout.tsx` e já envia `<html data-theme>` — sem piscar e sem script inline (a CSP
  continua estrita). O ícone é desenhado pelo CSS a partir do tema ativo.
- O painel administrativo fica sempre escuro (`data-theme="dark"` em `src/app/admin/layout.tsx`).
- Textura: grão gerado por um filtro SVG (`--grain`, alfa 5% no escuro, 9% no claro), luz radial
  quente atrás das placas (`.halo`) e vinheta nas fotos (`.plate-vignette`).

## Tipografia

Duas famílias, servidas pelo próprio site via `next/font` (sem requisição ao Google em tempo de
execução, compatível com `font-src 'self'`), configuradas em `src/app/layout.tsx`. Ambas sob a
**SIL Open Font License 1.1** (uso comercial e embutido permitidos).

- **Archivo** (variável: peso + largura `wdth` 62–125) — `font-sans` e `font-display`. A
  hierarquia vem da **largura**: títulos em 125% (expandida), botões em 112%, texto corrido em 100%.
- **JetBrains Mono** — `font-mono`: preços, referências, rótulos, especificações, o relógio.

| Classe / utilitário | Aparência | Uso |
| --- | --- | --- |
| `.display-xl` + `.hero-word` | 125%, 600, caixa-alta; o tamanho preenche a largura da coluna (`100cqi / --fit`) | Palavra "Relógios" da home |
| `text-display-lg` + `.caps-x` | 36 → 72 px, caixa-alta expandida | Título de página (`PageHeader`) |
| `text-display-md` + `.caps-x` | 28 → 48 px | Título de seção (`SectionHeading`) |
| `.title-x` | expandida, **caixa mista** | Nomes de produto (nomes próprios mantêm acentos e maiúsculas) |
| `.eyebrow` | mono 11 px, caixa-alta, `0.08em` | Índices "01 — Coleção", rótulos de dados |
| `.label` | mono 11,5 px, caixa-alta | Rótulos de campo e de filtro |
| `.num` | mono, algarismos tabulares, zero cortado | Preços, quantidades, datas, SKU |
| `.prose-cf` | 16 px, entrelinha 1,7, marcadores em fio dourado | Textos legais |

Nomes de produto nunca usam `text-transform: uppercase`: os testes leem o texto visível e o nome
precisa aparecer como está no catálogo.

## Grade e layout

- `.sheet-frame`: coluna central de até 90rem com margens de 1,25rem (mobile) / 2,5rem (≥ lg).
- Grade de 12 colunas a partir de `lg` (`lg:grid-cols-12`), com colunas alinhadas entre seções
  (ex.: conteúdo em 7 colunas e resumo em 4, começando na 9ª).
- Seções numeradas com `SectionHeading` (fio que se desenha ao rolar + "01 — Rótulo" + título).
  `PageHeader` abre as páginas internas.
- Grade de produtos em fios (`ProductGrid`): cada célula tem fio à esquerda e no topo, como um
  índice impresso; 2 / 3 / 4 colunas (ou 2 / 3 ao lado dos filtros).
- Tabelas de dados (`dl` com rótulo mono de 6,5rem + valor) para fornecedor, frete, especificações,
  resumo do contrato, pedido.
- Marcas de corte (`.cropmarks`) aparecem no hover/foco das placas de produto.
- Cantos retos em todo o sistema (exceto o ícone do app); bordas de 1 px; sem sombras.
- Áreas de toque de 40–56 px (campos `h-12`, botões `h-10/h-12/h-14`).

## Movimento

Tudo em `transform`/`opacity`/`clip-path`, curto, interrompível. **Com movimento reduzido nada
anima** — o conteúdo aparece pronto.

| Token | Valor | Uso |
| --- | --- | --- |
| `ease-luxe` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entradas, drawer, morph |
| `ease-precise` | `cubic-bezier(0.65, 0, 0.35, 1)` | Movimentos mecânicos (tema, dica de arrasto) |
| `ease-escape` | `cubic-bezier(0.2, 0.9, 0.25, 1.3)` | Ponteiro de segundos, ímã do botão |
| `duration-micro` / `ui` / `reveal` | 160 / 280 / 640 ms | Hover · botões · revelações |

Padrões (CSS em `globals.css`, salvo indicação):
- **Entrada** (≈ 1,1 s, começa na primeira pintura, nunca bloqueia clique): `.enter-type` dentro
  de `.enter-mask` (a linha sobe da própria linha de base), `.enter-plate`, `.enter-rise`,
  `.enter-fade`, `.enter-stroke`; atraso escalonado por `--i`.
- **Mostrador vivo** (`LiveRing` na foto da home, `HeaderClock` "BRASÍLIA hh:mm:ss" no cabeçalho,
  `StoppedDial` no 404): ponteiro de segundos na hora de Brasília. Some com movimento reduzido.
- **Revelação ao rolar**: `.reveal` e `.reveal-rule` (scroll-driven). Sem suporte do navegador,
  tudo aparece normalmente. Só em blocos abaixo da dobra.
- **Morph card → produto**: `<ViewTransition name="watch-<slug>" share="morph">` no card e no
  palco da galeria (`transition-names.ts`); um nome por página.
- **Troca de página**: `ViewTransition` (`enter/exit="page"`); o cabeçalho não se move; filtros do
  catálogo usam `grid-swap`.
- **CTA magnético** (`Magnetic`): o botão principal da home se inclina até 6 px na direção do
  ponteiro. Só mouse/trackpad, desligado com movimento reduzido.
- **Visualizador 360°** (`Turntable`): só se move quando o visitante arrasta ou usa as setas.
- Drawer, menu, busca e tela cheia da galeria: `<dialog>` nativo com `@starting-style`.
- Sacola: ícone "pulsa" (`.cart-bump`) ao adicionar.

Não há `loading.tsx` nas rotas da loja: o streaming do Next esconderia o conteúdo de quem navega
sem JavaScript.

## Som

Opcional, **desligado por padrão**, controlado por "Sons da interface" no **rodapé** e no menu do
celular (`aria-pressed`, preferência em `localStorage` → `cf-sound-v1`). Sintetizado com Web Audio
(`src/components/sound/engine.ts`) — nenhum arquivo de áudio, nenhuma requisição.

| Evento | Som | Onde |
| --- | --- | --- |
| `tick` | estalo curto de escape | quantidade na sacola, avanço de etapa no checkout |
| `add` | clique de coroa + nota | adicionar à sacola |
| `confirm` | carrilhão de duas notas | pedido enviado |

Só toca em resposta a uma ação do visitante; com movimento reduzido o `tick` é suprimido.

## Componentes

`src/components/ui`:

| Componente | Props principais | Notas |
| --- | --- | --- |
| `Button`, `ButtonLink`, `buttonClasses()` | `variant` `primary` \| `gold` \| `secondary` \| `ghost`; `size`; `block`, `icon`, `loading` | Caixa-alta a 112%; hover troca o preenchimento; ícone avança 1 passo |
| `IconButton` | `label` (obrigatório) | Nome acessível vem de `label` |
| `Input`, `Textarea`, `Select`, `Checkbox` | `label`, `hint`, `error`, `optional` | `aria-invalid` + `aria-describedby`; erro com ícone e texto |
| `Badge` | `tone` | Carimbo mono com fio fino |
| `PriceBlock`, `PixBadge` | `priceCents`, `pixPriceCents`, `pixEligible`, `pixDiscountBps`, `size` | Só formata valores calculados no servidor; na página do produto mostra a economia no PIX |
| `ThemeToggle` | — | "Usar tema claro" / "Usar tema escuro" |
| `Magnetic` | `strength` | Ver Movimento |
| `Sheet` | `open`, `onClose`, `title`, `side` | `<dialog>` modal: foco preso, Esc fecha, foco volta ao gatilho |
| `toast()` + `Toaster` | `tone` | Região `aria-live` |
| `Loader`, `Skeleton` | — | Ponteiro em 12 passos; shimmer |
| Ícones (`icons.tsx`) | `size` | Traço de 1,25 px, `aria-hidden` |

`src/components/store`: `SiteHeader` (logotipo, relógio, busca, tema, sacola), `SiteFooter`
(newsletter, navegação numerada, pagamento, sons, fornecedor), `PageHeader`/`SectionHeading`,
`ProductCard`/`ProductGrid`, `CollectionTile`/`CollectionRow`, `TrustList`, `Gallery` + `Turntable`,
`ProductPurchase`, `CatalogView` (guiado por URL, funciona sem JS), `CartView`/drawer,
`CheckoutForm` (4 etapas + resumo do contrato), `LegalDocument`, formulários de newsletter e LGPD,
`NotFoundView`.

`src/components/brand`: `Wordmark`, `Monogram`, `Lockup`, `HeaderClock`, `LiveRing`, `StoppedDial`.

## Marca

- **Logotipo** "CF RELÓGIOS": Archivo expandida (wdth 125, peso 600), espaçamento próprio; o acento
  do Ó é um índice de mostrador inclinado para 1 hora (dourado na versão `duo`).
- **Monograma**: desenhado só com peças de mostrador — o C é um anel de horas aberto entre 1h30 e
  4h30; o F é um índice (haste), um braço que sai pela abertura e um ponteiro apontando para as 3.
  Versão `display` com trilho de minutos; `cut="small"` (≤ 32 px) com traços mais grossos.
- Respiro mínimo: altura do F ao redor do monograma; logotipo nunca menor que 96 px de largura.
  Sobre foto, use marfim (`tone="mono"`). Não esticar, não aplicar sombra.

Arquivos gerados (não editar à mão):

```bash
# 1) Contornos do logotipo e do monograma → src/components/brand/glyphs.ts
#    (requer Python com fontTools; o .woff2 é o da Archivo que o next/font baixa para .next/**/media)
python tools/render/brand/build_logo.py <arquivo Archivo .woff2>

# 2) Favicon, ícone do app e imagem de compartilhamento
#    → src/app/icon.svg, src/app/apple-icon.png (180 px), src/app/opengraph-image.png (1200×630)
node tools/render/brand/build_assets.mjs
```

A imagem de compartilhamento usa `public/brand/hero-desktop.webp`; rode o passo 2 de novo depois
de renderizar o hero (veja [fotografia.md](./fotografia.md)).

## Acessibilidade

- Meta: WCAG 2.2 AA nos **dois temas** (tabela acima).
- Foco visível em todo elemento interativo: contorno de 1 px com afastamento; campos ganham borda.
- Marcos: `header`, `nav` "Principal", `main`, `footer` com `nav` "Rodapé", avisos em
  `<aside aria-label="Avisos da loja">`. Link "Pular para o conteúdo".
- Visualizador 360° é um `slider` ARIA ("Vista 360° de {nome}", valor em graus), operável por
  teclado (setas, Page Up/Down, Home, End).
- Imagens de produto com `alt`; renders marcados como ilustrativos na interface.
- Preços: PIX e cartão sempre em texto, nunca só por cor.
- Formulários: erro ligado ao campo; no checkout o primeiro campo inválido recebe foco.
  Newsletter e LGPD funcionam sem JavaScript.

## Texto e tom

- Português do Brasil, frases curtas e diretas, sem superlativos vazios.
- **Nada inventado**: sem especificações, prazos, garantias, avaliações, depoimentos ou números
  que não existam nos dados. Quando falta um dado, a interface diz isso.
- Dados do fornecedor vêm de `src/config/store.ts`; enquanto não preenchidos aparecem como
  "PREENCHER", destacados, para que nunca sejam publicados por engano.
- Textos legais (`src/content/legal`) em linguagem simples, com a referência da lei entre
  parênteses. Encurtar nunca remove direito ou obrigação.
- O aviso de demonstração aparece enquanto a loja estiver em modo demonstração.
