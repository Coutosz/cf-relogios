# Fotografia de produto — CF Relógios

As fotos atuais da loja são **renderizações 3D ilustrativas** feitas no Blender: relógios
originais, sem marca, sem logotipo e sem texto no mostrador, criados de forma procedural a partir
da descrição de cada produto. A loja informa isso ao cliente ("Imagem ilustrativa" na galeria e
aviso na página do produto enquanto `illustrativeImages` estiver ativo).

## Direção de arte

- Um único estúdio para todos os produtos: fundo infinito quase preto, mesma lente, mesma luz,
  mesmo tratamento de sombra e reflexo — a vitrine fica coerente como um catálogo fotografado.
- Luz: softbox principal alta à esquerda, preenchimento frio e fraco à direita, dois recortes
  laterais (quente/frio) para desenhar a caixa, luz de topo suave, halo discreto no fundo e
  cartões de reflexo (visíveis só nos metais polidos).
- Cor: AgX "Medium High Contrast", sem exposição extra; metais em tons aço, dourado champanhe,
  rosé, grafite e preto.
- Três enquadramentos por produto, retrato 4:5:

| Arquivo | Tomada | Lente / diafragma |
| --- | --- | --- |
| `1.webp` | frontal | 100 mm, f/11 |
| `2.webp` | três quartos | 100 mm, f/8 |
| `3.webp` | detalhe do mostrador | 100 mm, f/4 |

- Hero da home: o modelo "Ébano" em perspectiva, deslocado para o terço direito no desktop
  (lado esquerdo escuro para o título) e para a parte de baixo no mobile.

## Arquivos

| Saída | Tamanho | Limite |
| --- | --- | --- |
| `public/products/<slug>/{1,2,3}.webp` | 1600 × 2000 | ≤ 250 KB |
| `public/brand/hero-desktop.webp` | 2400 × 1200 | ≤ 250 KB |
| `public/brand/hero-mobile.webp` | 1080 × 1440 | ≤ 250 KB |

Slugs: `ebano`, `marfim`, `atlantico`, `basalto`, `linha`, `grafite`, `ambar`, `meia-noite`.
Renderização atual: 24 fotos de produto entre 25 e 98 KB e os dois heros com cerca de 20–26 KB.
O seed (`scripts/seed.ts`) aponta para esses caminhos com `alt` descritivo e o sufixo
"(imagem ilustrativa)".

## Pipeline (`tools/render/`)

| Arquivo | Função |
| --- | --- |
| `products.py` | Definição visual de cada relógio: diâmetro, altura, metal da caixa, luneta, mostrador, índices, trilho de minutos, ponteiros, segundos e pulseira (couro, borracha, malha ou articulada). Cores em RGB linear. |
| `studio.py` | Roda dentro do Blender (5.x, headless): monta o relógio, o estúdio, a câmera e renderiza em Cycles cada tomada como PNG. |
| `render.mjs` | Orquestra: chama o Blender por produto, converte os PNGs para WebP com `sharp` e reduz a qualidade (82 → 62) até caber em 250 KB. |
| `brand/` | Geração do logotipo e dos ícones (veja `docs/design-system.md`). |

### Requisitos

- Blender 5.x. Caminho padrão `D:\Blender\blender.exe`; outro caminho via variável `BLENDER`.
- Node (o `sharp` já é dependência do projeto).
- GPU opcional: o script tenta oneAPI e cai para CPU se não houver. Para forçar CPU, rode o
  `studio.py` diretamente com `--cpu`.
- PNGs intermediários em `RENDER_TMP` (padrão: `<pasta temporária do sistema>/cf-render`).

### Comandos (na raiz do repositório)

```bash
node tools/render/render.mjs                      # todos os produtos + hero (qualidade final)
node tools/render/render.mjs --only ebano,linha   # apenas alguns produtos
node tools/render/render.mjs --hero               # apenas o hero da home
node tools/render/render.mjs --draft              # prévia rápida: 25% do tamanho, 32 amostras
node tools/render/render.mjs --convert-only       # só reconverte os PNGs já renderizados
node tools/render/render.mjs --samples 256 --scale 1   # ajuste fino de qualidade
```

Depois de renderizar o hero, atualize a imagem de compartilhamento:
`node tools/render/brand/build_assets.mjs`.

Uso direto do estúdio (para ajustar luz ou uma tomada específica):

```bash
"D:\Blender\blender.exe" -b --factory-startup -P tools/render/studio.py -- \
  --slug marfim --out <pasta> --shots detail --scale 0.5 --samples 64 [--light 1.2] [--cpu]
```

Atenção: `--draft` escreve as versões pequenas em `public/`. Use-o só para olhar e rode a versão
final antes de fazer commit.

### Adicionar ou alterar um relógio

1. Em `products.py`, copie uma entrada parecida e ajuste as medidas e materiais, sempre sem
   marcas, textos ou formas registradas de terceiros.
2. Inclua o slug em `SLUGS` no `render.mjs`.
3. `node tools/render/render.mjs --only <slug> --draft` para conferir; depois sem `--draft`.
4. Cadastre o produto com as imagens `/products/<slug>/{1,2,3}.webp` (seed ou painel).

## Substituir por fotos reais

Quando houver fotos reais do produto, elas devem substituir as ilustrativas.

**Pelo painel (recomendado):** em `/admin/produtos/<id>`, envie as fotos (de preferência em
retrato 4:5, por exemplo 1600 × 2000). O servidor aceita JPEG, PNG ou WebP (até 5 MB), remove
metadados (EXIF/GPS), reencoda em WebP com no máximo 2000 px e desmarca `illustrativeImages` —
o aviso "Imagem ilustrativa" some daquele produto. O painel avisa enquanto restarem imagens
renderizadas; exclua-as para que a loja mostre só as fotos reais. Revise o texto alternativo de
cada foto.

**Trocando os arquivos em `public/`:** só serve para atualizar as próprias renderizações (mesmo
nome, 1600 × 2000, ≤ 250 KB). Uma foto real colocada ali continuaria marcada como ilustrativa,
porque o indicador `illustrativeImages` só é desmarcado quando uma foto é enviada pelo painel.

Para manter a vitrine coerente com as fotos reais:
- fundo escuro e neutro (preto ou grafite), sem objetos de cena;
- a mesma ordem de tomadas: frontal, três quartos, detalhe;
- produto centralizado, ocupando cerca de 60–70% da altura, com sombra suave;
- ponteiros em uma posição consistente em todas as fotos;
- luz difusa principal de um lado e recortes finos para desenhar a caixa;
- sem marca d'água e sem retoques que mudem cor, acabamento ou tamanho do produto.

O hero da home (`public/brand/hero-*.webp`) pode receber uma foto real no mesmo tamanho; o
desktop precisa de área escura à esquerda para o título e o mobile de área escura no topo.
