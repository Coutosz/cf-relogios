/**
 * Demonstration catalog for CF Relógios.
 *
 * IMPORTANT — these are ILLUSTRATIVE placeholders, not real products:
 *  - Names, prices and stock are examples to exercise the store; replace them in the admin panel.
 *  - Photos are original 3D renders (no third-party brands) — see docs/fotografia.md.
 *  - Technical specs are intentionally left empty: they must only be filled with data
 *    confirmed by the supplier (movement, water resistance, dimensions, etc.).
 *  - Descriptions talk about the visual design of the illustration only.
 */

export type SeedCategory = { slug: string; name: string; description: string; position: number };

export type SeedProduct = {
  slug: string;
  name: string;
  category: string;
  priceCents: number;
  featured: boolean;
  shortDescription: string;
  description: string;
  variants: { name: string; sku: string; stock: number }[];
};

export const IMAGE_WIDTH = 1600;
export const IMAGE_HEIGHT = 2000;
export const IMAGES_PER_PRODUCT = 3;

export const seedCategories: SeedCategory[] = [
  {
    slug: "classicos",
    name: "Clássicos",
    description: "Linhas sóbrias e proporções atemporais para acompanhar qualquer ocasião.",
    position: 1,
  },
  {
    slug: "esportivos",
    name: "Esportivos",
    description: "Presença marcante, leitura imediata e construção pensada para o dia a dia.",
    position: 2,
  },
  {
    slug: "minimalistas",
    name: "Minimalistas",
    description: "O essencial, desenhado com precisão. Nada além do que importa.",
    position: 3,
  },
  {
    slug: "assinatura",
    name: "Assinatura",
    description: "Tons quentes e acabamentos refinados que traduzem a identidade CF.",
    position: 4,
  },
];

export const seedProducts: SeedProduct[] = [
  {
    slug: "ebano",
    name: "Ébano",
    category: "classicos",
    priceCents: 129_000,
    featured: true,
    shortDescription: "Mostrador negro profundo, caixa em tom dourado e pulseira de couro preta.",
    description:
      "Ébano nasce do contraste: um mostrador negro de acabamento profundo emoldurado por uma caixa em tom dourado. Índices finos e ponteiros alongados preservam a leitura limpa, enquanto a pulseira de couro preta completa uma composição elegante e discreta.",
    variants: [{ name: "Padrão", sku: "CF-EBA-01", stock: 6 }],
  },
  {
    slug: "marfim",
    name: "Marfim",
    category: "classicos",
    priceCents: 119_000,
    featured: true,
    shortDescription: "Mostrador marfim, caixa em tom aço e pulseira de couro marrom.",
    description:
      "Marfim aposta na suavidade de um mostrador claro e quente, combinado a uma caixa em tom aço polido. A pulseira em couro marrom traz calor ao conjunto — um clássico para usar todos os dias.",
    variants: [{ name: "Padrão", sku: "CF-MAR-01", stock: 8 }],
  },
  {
    slug: "atlantico",
    name: "Atlântico",
    category: "esportivos",
    priceCents: 159_000,
    featured: true,
    shortDescription: "Mostrador azul profundo, luneta graduada e pulseira em tom aço.",
    description:
      "Atlântico traduz a energia do oceano em um desenho robusto: mostrador azul profundo, luneta graduada e pulseira articulada em tom aço. Ponteiros generosos garantem leitura rápida em qualquer luz.",
    variants: [{ name: "Padrão", sku: "CF-ATL-01", stock: 5 }],
  },
  {
    slug: "basalto",
    name: "Basalto",
    category: "esportivos",
    priceCents: 139_000,
    featured: false,
    shortDescription: "Caixa em tom grafite, mostrador preto e pulseira de borracha.",
    description:
      "Basalto tem a força das rochas vulcânicas: caixa em tom grafite, mostrador preto fosco e pulseira de borracha. Um esportivo monocromático, contido e contemporâneo.",
    variants: [{ name: "Padrão", sku: "CF-BAS-01", stock: 4 }],
  },
  {
    slug: "linha",
    name: "Linha",
    category: "minimalistas",
    priceCents: 89_000,
    featured: true,
    shortDescription: "Mostrador branco, caixa fina em tom aço e duas opções de pulseira.",
    description:
      "Linha reduz o relógio à sua essência: mostrador branco, caixa de perfil fino e marcações mínimas. Disponível com pulseira de malha em tom aço ou couro preto.",
    variants: [
      { name: "Pulseira de malha em tom aço", sku: "CF-LIN-01", stock: 7 },
      { name: "Pulseira de couro preta", sku: "CF-LIN-02", stock: 3 },
    ],
  },
  {
    slug: "grafite",
    name: "Grafite",
    category: "minimalistas",
    priceCents: 95_000,
    featured: false,
    shortDescription: "Mostrador grafite, caixa preta e pulseira de couro preta.",
    description:
      "Grafite é o minimalismo em tom sobre tom: mostrador grafite acetinado, caixa preta e pulseira de couro preta. Discreto à primeira vista, memorável no detalhe.",
    variants: [{ name: "Padrão", sku: "CF-GRA-01", stock: 0 }],
  },
  {
    slug: "ambar",
    name: "Âmbar",
    category: "assinatura",
    priceCents: 189_000,
    featured: true,
    shortDescription: "Mostrador champanhe, caixa e pulseira em tom dourado.",
    description:
      "Âmbar é a peça-assinatura da CF: mostrador champanhe de brilho suave, caixa e pulseira em tom dourado. Uma presença luminosa, pensada para momentos que pedem destaque.",
    variants: [{ name: "Padrão", sku: "CF-AMB-01", stock: 3 }],
  },
  {
    slug: "meia-noite",
    name: "Meia-Noite",
    category: "assinatura",
    priceCents: 179_000,
    featured: true,
    shortDescription: "Mostrador azul-noite, caixa em tom rosé e pulseira de couro azul-marinho.",
    description:
      "Meia-Noite combina o azul mais escuro do céu com o calor de uma caixa em tom rosé. A pulseira de couro azul-marinho fecha uma composição sofisticada e noturna.",
    variants: [{ name: "Padrão", sku: "CF-MNT-01", stock: 5 }],
  },
];

/**
 * EXAMPLE shipping fees per state, only to exercise the checkout in demo mode.
 * They are NOT the store's real fees — configure the real ones in Admin → Frete.
 * Delivery estimates are left empty on purpose (never promise unconfirmed deadlines).
 */
export const demoShippingByRegion: Record<string, { ufs: string[]; priceCents: number }> = {
  sudeste: { ufs: ["SP", "RJ", "MG", "ES"], priceCents: 2_990 },
  sul: { ufs: ["PR", "SC", "RS"], priceCents: 3_490 },
  centroOeste: { ufs: ["DF", "GO", "MT", "MS"], priceCents: 3_990 },
  nordeste: { ufs: ["BA", "SE", "AL", "PE", "PB", "RN", "CE", "PI", "MA"], priceCents: 4_490 },
  norte: { ufs: ["PA", "AP", "AM", "RR", "AC", "RO", "TO"], priceCents: 4_990 },
};
