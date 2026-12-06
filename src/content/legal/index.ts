/**
 * CONTRACT — legal / institutional documents.
 * Content owned by fullstack-engineer (reviewed by security-engineer);
 * rendering owned by creative-director (`src/components/store/legal-document.tsx`).
 *
 * Plain language on purpose: short sentences, one fact each, the legal reference in
 * parentheses. Shorter wording never removes a right or an obligation — every rule of the
 * previous version is still here.
 *
 * Text must be truthful: anything that depends on the store owner (CPF, address, deadlines,
 * warranty, contacts, carriers) uses "PREENCHER" until real data is provided. The texts
 * describe what the code actually does (see docs/arquitetura.md); they do NOT claim legal
 * compliance and must be reviewed by a lawyer/accountant before launch.
 *
 * The store currently sells as PESSOA FÍSICA (no CNPJ): no text may promise nota fiscal.
 * Supplier identification comes from `src/config/store.ts` and adapts to PF/PJ.
 */
import { isFilled, PREENCHER, store, supplierLabels } from "@/config/store";

export type LegalBlock =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "note"; text: string }; // highlighted notice (e.g. "PREENCHER: ...")

export type LegalSection = { id: string; heading: string; blocks: LegalBlock[] };

export type LegalDoc = {
  slug: LegalSlug;
  title: string;
  /** One-paragraph summary shown under the title. */
  summary: string;
  /** ISO date of the last review of the text. */
  updatedAt: string;
  sections: LegalSection[];
};

export const LEGAL_SLUGS = [
  "politica-de-privacidade",
  "termos-de-uso",
  "trocas-e-devolucoes",
  "entrega",
  "pagamento",
] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

const UPDATED_AT = "2026-12-06";
const brand = store.brandName;
const labels = supplierLabels();
const isPf = store.supplier.type === "pf";
const contactEmail = store.contact.email;

function formatAddress(): string {
  const a = store.address;
  const parts = [a.street, a.district, a.city, a.uf, a.cep];
  if (!parts.every(isFilled)) return PREENCHER;
  return `${a.street}, ${a.district}, ${a.city}/${a.uf}, CEP ${a.cep}`;
}

/** Supplier identification (Decreto nº 7.962/2013, art. 2º, I e II). */
const supplierItems = [
  `${labels.name}: ${store.supplier.name}`,
  `${labels.document}: ${store.supplier.document}`,
  `Endereço físico: ${formatAddress()}`,
  `E-mail: ${contactEmail}`,
  `Telefone/WhatsApp: ${store.contact.phone}`,
  `Horário de atendimento: ${store.contact.hours}`,
];

const p = (text: string): LegalBlock => ({ type: "p", text });
const ul = (...items: string[]): LegalBlock => ({ type: "ul", items });
const note = (text: string): LegalBlock => ({ type: "note", text });

const RECEIPT_TEXT =
  "Comprovante da compra: a confirmação do pedido (no link do pedido, com número, itens, valores e endereço de entrega) " +
  "mais o comprovante de pagamento do Mercado Pago.";
const FISCAL_NOTE =
  "PREENCHER: confirmar com um contador, antes do lançamento, a documentação fiscal da venda (se algum documento deve ser emitido " +
  "e se a loja precisa se formalizar, por exemplo como MEI). Este texto não promete emissão de nota fiscal.";

/* ------------------------------------------------------------------ */
/* Política de Privacidade                                             */
/* ------------------------------------------------------------------ */

const privacy: LegalDoc = {
  slug: "politica-de-privacidade",
  title: "Política de Privacidade",
  summary:
    `Quais dados pessoais a ${brand} usa, para quê, com quem compartilha, por quanto tempo guarda ` +
    "e como você exerce seus direitos pela Lei Geral de Proteção de Dados (Lei nº 13.709/2018).",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "controlador",
      heading: "Quem cuida dos seus dados",
      blocks: [
        p(
          isPf
            ? `A ${brand} é operada por uma pessoa física (sem CNPJ). Ela é a controladora dos dados: decide como eles são usados (LGPD, art. 5º, VI).`
            : `A ${brand} é operada pela empresa abaixo, que é a controladora dos dados: decide como eles são usados (LGPD, art. 5º, VI).`,
        ),
        ul(...supplierItems.slice(0, 4)),
      ],
    },
    {
      id: "encarregado",
      heading: "Canal de contato",
      blocks: [
        p("Dúvidas, pedidos e reclamações sobre seus dados: página “Seus dados” (/seus-dados) ou o contato abaixo."),
        ul(`Encarregado (LGPD, art. 41): ${store.dpo.name}`, `E-mail: ${store.dpo.email}`),
        note(
          "PREENCHER: indicar o encarregado. Se a loja for agente de tratamento de pequeno porte e optar por não indicá-lo " +
            "(Resolução CD/ANPD nº 2/2022), informar aqui o canal de contato com o titular. Confirmar com assessoria jurídica.",
        ),
      ],
    },
    {
      id: "dados-tratados",
      heading: "Quais dados usamos e para quê",
      blocks: [
        ul(
          "Nome, e-mail e celular: identificar você e falar sobre o pedido.",
          "CPF: exigido na etiqueta e na declaração de conteúdo do envio, e usado para conferir o pagamento em caso de divergência ou estorno. Não é usado para emitir nota fiscal.",
          "Endereço: calcular o frete e entregar.",
          "Itens, valores, cupom, forma de pagamento e situação do pedido: processar, entregar e atender o pedido e manter o histórico de vendas.",
          "Newsletter (opcional): e-mail, data e versão do texto de consentimento que você aceitou, para enviar novidades e ofertas.",
          "Pedidos sobre seus dados: nome, e-mail, tipo de pedido e sua mensagem, para responder e registrar o atendimento.",
          "Segurança: endereço IP e dados da conexão, só em memória e por pouco tempo, para limitar tentativas abusivas. Eles não ficam gravados no banco de dados.",
        ),
        p(
          "Cartão e PIX: você informa esses dados direto no Mercado Pago. " +
            `A ${brand} não recebe nem guarda esses dados. Recebe só a situação do pagamento, o meio usado (PIX ou cartão), o valor e o número da transação.`,
        ),
        p(
          "Não usamos ferramentas de análise de navegação, pixels de publicidade nem perfis de comportamento. Não tomamos decisões automatizadas sobre você e não vendemos dados.",
        ),
        note(
          "PREENCHER: o provedor de hospedagem pode manter registros de acesso (endereço IP, data e hora). Informar o provedor contratado e por quanto tempo guarda esses registros.",
        ),
      ],
    },
    {
      id: "bases-legais",
      heading: "Bases legais",
      blocks: [
        p("Cada uso tem uma base no art. 7º da LGPD:"),
        ul(
          "Contrato (art. 7º, V): pedido, pagamento, entrega e atendimento.",
          "Obrigação legal (art. 7º, II): guarda dos registros de venda exigidos por lei e resposta a pedidos de titulares.",
          "Exercício de direitos (art. 7º, VI): histórico de pedidos para eventual defesa em processo administrativo ou judicial.",
          "Legítimo interesse (art. 7º, IX): segurança da loja e prevenção de fraude, como o limite de tentativas e a conferência dos pagamentos; e a busca na Shopee, que só acontece quando você pede.",
          "Consentimento (art. 7º, I): newsletter. Você pode revogar quando quiser, sem custo.",
        ),
      ],
    },
    {
      id: "compartilhamento",
      heading: "Com quem compartilhamos",
      blocks: [
        ul(
          "Mercado Pago, que processa os pagamentos: recebe o número e o valor do pedido. Não enviamos CPF, endereço nem telefone. Os dados de pagamento você informa direto a ele, que os trata pela política de privacidade dele.",
          "Correios ou transportadora: nome, endereço, telefone e CPF do destinatário, para a etiqueta e a declaração de conteúdo.",
          "Hospedagem e banco de dados: só para manter a loja no ar.",
          "Anthropic (inteligência artificial) e Shopee, só se você usar a busca “A gente procura na Shopee”: a Anthropic recebe o texto que você digitar, para entender o pedido, e a Shopee recebe só as palavras de busca. Não guardamos esse texto. Não escreva dados pessoais nele.",
          "Contador ou assessoria, quando necessário para obrigações legais.",
          "Autoridades públicas, quando houver obrigação legal ou ordem judicial.",
        ),
        note("PREENCHER: transportadoras, provedor de hospedagem e banco de dados, e contador ou assessoria (se houver)."),
      ],
    },
    {
      id: "transferencia-internacional",
      heading: "Dados fora do Brasil",
      blocks: [
        p(
          "Alguns prestadores, como hospedagem e pagamento, podem guardar dados em servidores fora do Brasil. " +
            "A Anthropic processa o texto da busca na Shopee fora do Brasil, como nos Estados Unidos. " +
            "Nesses casos, a transferência segue as regras do art. 33 da LGPD.",
        ),
        note("PREENCHER: onde os dados ficam guardados (região do provedor de hospedagem e do banco de dados)."),
      ],
    },
    {
      id: "retencao",
      heading: "Por quanto tempo guardamos",
      blocks: [
        ul(
          "Pedidos: pelo tempo exigido por lei e para defesa de direitos. Referência: o Código de Defesa do Consumidor dá 5 anos para pedir reparação de danos (art. 27).",
          "Pedidos não pagos (expirados ou cancelados): até o prazo indicado abaixo.",
          "Newsletter: até você cancelar. Depois, guardamos só o e-mail e as datas de inscrição e cancelamento, para provar a revogação e não enviar de novo, salvo se você pedir a exclusão.",
          "Pedidos sobre seus dados: pelo tempo necessário para comprovar o atendimento.",
        ),
        p("Depois desses prazos, os dados são excluídos ou anonimizados (LGPD, art. 16)."),
        note("PREENCHER: prazos exatos para pedidos pagos, pedidos não pagos e pedidos de titulares, a confirmar com contador e assessoria jurídica."),
      ],
    },
    {
      id: "direitos",
      heading: "Seus direitos",
      blocks: [
        p("Pelo art. 18 da LGPD, você pode pedir a qualquer momento:"),
        ul(
          "Confirmação de que tratamos seus dados e acesso a eles.",
          "Correção de dados incompletos, errados ou desatualizados.",
          "Anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados fora da lei.",
          "Portabilidade dos dados para outro fornecedor.",
          "Eliminação dos dados tratados com seu consentimento, salvo a guarda exigida por lei (art. 16).",
          "Saber com quem compartilhamos seus dados.",
          "Saber que pode não dar consentimento e o que acontece se não der.",
          "Revogação do consentimento.",
        ),
        p(
          "Peça pela página “Seus dados” (/seus-dados) ou pelo e-mail de contato. Podemos confirmar sua identidade antes de atender, para proteger você. " +
            "A confirmação e o acesso podem vir na hora, em formato simplificado, ou em até 15 dias, em declaração completa (LGPD, art. 19).",
        ),
        p("Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD) e aos órgãos de defesa do consumidor."),
      ],
    },
    {
      id: "cookies",
      heading: "Cookies e dados no navegador",
      blocks: [
        ul(
          "Não usamos cookies de publicidade ou de análise nem rastreadores de terceiros.",
          "Tema claro ou escuro: se você usar o botão de tema, a escolha fica no cookie cf_theme por 1 ano. É um cookie funcional, sem dados pessoais, que só serve para abrir o site no tema escolhido.",
          "Sacola (produtos e quantidades) e preferência de som: ficam no armazenamento local do seu navegador. A sacola só chega até nós quando você finaliza um pedido; a preferência de som não sai do navegador.",
          "Para apagar tudo isso, limpe os dados do site no seu navegador.",
          "O painel administrativo usa um cookie de sessão necessário, só para quem administra a loja. Clientes não recebem esse cookie.",
          "No pagamento, o site do Mercado Pago usa os próprios cookies, pela política dele.",
          `Se você abrir um link da Shopee, o site dela usa os próprios cookies, inclusive para registrar que a visita veio da ${brand} (link de afiliado).`,
        ),
      ],
    },
    {
      id: "seguranca",
      heading: "Segurança",
      blocks: [
        ul(
          "Conexão criptografada (HTTPS) em todas as páginas.",
          "Dados de cartão são digitados só no Mercado Pago e nunca passam pelos servidores da loja.",
          "Cada pedido tem um link de acompanhamento com código secreto. Não compartilhe esse link.",
          "O painel administrativo tem acesso restrito, senha guardada com hash, limite de tentativas e registro das alterações.",
          "Fotos enviadas ao painel são convertidas e perdem os metadados, como a localização.",
        ),
        p(
          "Nenhum sistema é imune a falhas. Se houver um incidente de segurança que possa causar risco ou dano relevante a você, " +
            "avisaremos a ANPD e as pessoas afetadas (LGPD, art. 48).",
        ),
      ],
    },
    {
      id: "menores",
      heading: "Menores de idade",
      blocks: [p("Compras só por maiores de 18 anos ou com a assistência dos responsáveis legais. Não coletamos de propósito dados de crianças.")],
    },
    {
      id: "alteracoes",
      heading: "Mudanças nesta política",
      blocks: [
        p(
          "Podemos atualizar esta política quando a loja ou a lei mudar. A data da última versão fica no topo da página. " +
            "Mudanças relevantes serão destacadas no site e, quando a base for o consentimento, pediremos um novo consentimento.",
        ),
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Termos de Uso                                                       */
/* ------------------------------------------------------------------ */

const terms: LegalDoc = {
  slug: "termos-de-uso",
  title: "Termos de Uso",
  summary:
    `Regras para usar o site e comprar na ${brand}: quem vende, como funcionam pedido, preços, pagamento, entrega e atendimento. ` +
    "Nada aqui limita os direitos do Código de Defesa do Consumidor.",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "fornecedor",
      heading: "Quem vende",
      blocks: [
        p(
          isPf
            ? `A ${brand} é operada por uma pessoa física (sem CNPJ), identificada pelo CPF como exige o art. 2º do Decreto nº 7.962/2013:`
            : `A ${brand} é operada pela empresa abaixo, identificada como exige o art. 2º do Decreto nº 7.962/2013:`,
        ),
        ul(...supplierItems),
      ],
    },
    {
      id: "aceite",
      heading: "Aceite",
      blocks: [
        p(
          "Ao finalizar um pedido, você declara que leu e aceita estes termos, a Política de Privacidade e as políticas de Trocas e Devoluções, Entrega e Pagamento. " +
            "Compras só por maiores de 18 anos ou com a assistência dos responsáveis legais.",
        ),
      ],
    },
    {
      id: "produtos",
      heading: "Produtos e fotos",
      blocks: [
        ul(
          "Publicamos só especificações técnicas confirmadas. O que não foi confirmado não aparece.",
          "Fotos ilustrativas são indicadas na página do produto. Cores e acabamentos podem variar conforme a tela.",
          "Marcas de terceiros citadas pertencem aos seus titulares.",
        ),
      ],
    },
    {
      id: "precos-estoque",
      heading: "Preços e estoque",
      blocks: [
        ul(
          "Preços em reais (R$). Vale o valor do resumo do pedido, conferido pelo servidor na finalização, com frete e descontos separados.",
          "Se preço, estoque ou desconto mudar enquanto você finaliza, o pedido não é criado e o resumo é atualizado para você conferir de novo.",
          "Ao criar o pedido, as unidades ficam reservadas até o prazo de pagamento. Sem pagamento confirmado nesse prazo, o pedido expira e as unidades voltam ao estoque.",
        ),
      ],
    },
    {
      id: "pedido",
      heading: "Como funciona o pedido",
      blocks: [
        ul(
          "Antes de pagar, você vê o resumo (produtos, quantidades, frete, descontos e total) e pode corrigir seus dados (Decreto nº 7.962/2013, art. 4º).",
          "Ao finalizar, o pedido recebe um número (por exemplo, CF-000123) e você segue para pagar no Mercado Pago.",
          "O link do pedido, com código secreto, confirma o recebimento e mostra a situação, inclusive o código de rastreio depois do envio.",
          "O pedido é confirmado quando o Mercado Pago aprova o pagamento.",
        ),
        p(RECEIPT_TEXT),
        note(FISCAL_NOTE),
      ],
    },
    {
      id: "cupons",
      heading: "Cupons e descontos",
      blocks: [
        ul(
          "Um cupom por pedido, dentro da validade, do valor mínimo e do limite de usos.",
          "Por padrão, o desconto do PIX não soma com cupom: vale o maior, calculado no resumo.",
          "Descontos não valem para o frete, salvo indicação no resumo do pedido.",
        ),
      ],
    },
    {
      id: "uso-do-site",
      heading: "Uso do site",
      blocks: [
        p(
          "Não é permitido usar o site para fins ilegais, tentar acessar áreas restritas, atrapalhar o funcionamento da loja ou automatizar compras e consultas em massa. " +
            "Textos, fotos e identidade visual da loja não podem ser copiados sem autorização.",
        ),
      ],
    },
    {
      id: "arrependimento-garantia",
      heading: "Desistência e garantia",
      blocks: [
        p(
          "Você pode desistir em até 7 dias depois de receber (CDC, art. 49) e tem 90 dias de garantia legal para produtos duráveis (CDC, art. 26). " +
            "Os detalhes estão em Trocas e Devoluções.",
        ),
      ],
    },
    {
      id: "atendimento",
      heading: "Atendimento",
      blocks: [
        p(
          `E-mail ${contactEmail} ou telefone/WhatsApp ${store.contact.phone}. ` +
            "Respondemos em até 5 dias (Decreto nº 7.962/2013, art. 4º, parágrafo único).",
        ),
      ],
    },
    {
      id: "legislacao",
      heading: "Lei e foro",
      blocks: [
        p(
          "Valem as leis brasileiras, em especial o Código de Defesa do Consumidor (Lei nº 8.078/1990), o Decreto nº 7.962/2013 e a LGPD. " +
            "Nada aqui limita direitos do consumidor. Fica garantido a você o foro do seu domicílio.",
        ),
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Trocas e Devoluções                                                 */
/* ------------------------------------------------------------------ */

const returns: LegalDoc = {
  slug: "trocas-e-devolucoes",
  title: "Trocas, Devoluções e Arrependimento",
  summary:
    "Como desistir em até 7 dias depois de receber, como usar a garantia legal de 90 dias e como funcionam a devolução e o reembolso.",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "arrependimento",
      heading: "Desistência em 7 dias",
      blocks: [
        p(
          "Em compras pela internet, você pode desistir em até 7 dias corridos a partir do recebimento, sem justificar (CDC, art. 49). " +
            "Devolvemos tudo o que foi pago, frete incluído, com atualização (CDC, art. 49, parágrafo único).",
        ),
        ul(
          "Peça pelo mesmo canal da compra ou pelo e-mail/WhatsApp de atendimento, com o número do pedido (Decreto nº 7.962/2013, art. 5º).",
          "Confirmamos o recebimento do seu pedido de desistência e enviamos as instruções de devolução.",
          "O envio de volta é pago pela loja.",
          "Devolva o produto com os acessórios e, se possível, na embalagem original.",
        ),
        note("PREENCHER: como será a devolução (código de postagem reversa, transportadora ou outro meio) e o endereço de devolução."),
      ],
    },
    {
      id: "reembolso",
      heading: "Reembolso",
      blocks: [
        ul(
          "PIX: o Mercado Pago devolve o valor para a conta de origem do pagamento.",
          "Cartão: pedimos o estorno ao Mercado Pago logo após a desistência, para a cobrança não ser lançada ou ser estornada (Decreto nº 7.962/2013, art. 5º, § 3º). O prazo para aparecer na fatura depende do emissor do cartão.",
        ),
        note("PREENCHER: em quanto tempo a loja pede o reembolso depois de receber o produto devolvido."),
      ],
    },
    {
      id: "garantia-legal",
      heading: "Garantia legal (90 dias)",
      blocks: [
        p(
          "Relógio é produto durável: você tem 90 dias para reclamar de defeitos (CDC, art. 26, II). " +
            "O prazo conta da entrega para defeitos aparentes e, para defeitos ocultos, de quando o defeito aparecer (CDC, art. 26, §§ 1º e 3º).",
        ),
        p(
          "Se o defeito não for resolvido em até 30 dias, você escolhe: troca por outro produto em perfeito estado, devolução do valor pago " +
            "atualizado ou abatimento proporcional do preço (CDC, art. 18, § 1º).",
        ),
      ],
    },
    {
      id: "garantia-contratual",
      heading: "Garantia contratual",
      blocks: [
        p("Uma garantia extra da loja ou do fabricante, se houver, soma-se à garantia legal e não a substitui (CDC, art. 50)."),
        note("PREENCHER: se existe garantia contratual, prazo e condições (o que cobre e como acionar)."),
      ],
    },
    {
      id: "avarias",
      heading: "Produto danificado ou diferente",
      blocks: [
        p(
          "Se a embalagem chegar violada ou o produto vier danificado ou diferente do pedido, fale com a gente o quanto antes, com o número do pedido. " +
            "Fotos da embalagem e do produto ajudam, mas não são condição para o atendimento.",
        ),
      ],
    },
    {
      id: "outras-trocas",
      heading: "Outras trocas",
      blocks: [note("PREENCHER: se a loja aceita troca por gosto ou modelo depois do prazo de desistência, e em quais condições.")],
    },
    {
      id: "contato",
      heading: "Como pedir",
      blocks: [ul(`E-mail: ${contactEmail}`, `Telefone/WhatsApp: ${store.contact.phone}`, `Horário: ${store.contact.hours}`)],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Entrega                                                             */
/* ------------------------------------------------------------------ */

const shipping: LegalDoc = {
  slug: "entrega",
  title: "Entrega e Frete",
  summary: "Como o frete é calculado, onde entregamos, prazos e rastreio. Valor e prazo do frete aparecem no checkout antes do pagamento.",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "calculo",
      heading: "Cálculo do frete",
      blocks: [
        ul(
          "O frete é calculado pelo estado (UF) do endereço de entrega, a partir do CEP.",
          "O valor aparece no resumo antes do pagamento. Se ainda não entregamos no seu estado, o checkout avisa e o pedido não é criado.",
          "Frete grátis acima de um valor mínimo, quando houver, aparece na sacola e no checkout.",
          "Entregamos só em endereços no Brasil.",
        ),
      ],
    },
    {
      id: "prazos",
      heading: "Prazos",
      blocks: [
        p("O prazo de postagem começa depois da confirmação do pagamento. O prazo estimado por estado, quando informado, aparece no checkout."),
        note("PREENCHER: prazo de postagem depois do pagamento e prazos de entrega por região. Não publicar prazos que não possam ser cumpridos."),
      ],
    },
    {
      id: "transportadoras",
      heading: "Transportadora e documentos",
      blocks: [
        p(
          isPf
            ? "Como a loja vende como pessoa física, o envio leva declaração de conteúdo e etiqueta com nome, endereço e CPF do destinatário. Por isso pedimos o CPF no checkout."
            : "O envio leva a documentação exigida pela transportadora, com nome, endereço e CPF do destinatário. Por isso pedimos o CPF no checkout.",
        ),
        note("PREENCHER: transportadoras usadas (por exemplo, Correios) e se o envio tem seguro."),
      ],
    },
    {
      id: "acompanhamento",
      heading: "Rastreio",
      blocks: [
        p("Depois do envio, o código de rastreio aparece na página do pedido (o link com código secreto que você recebe ao finalizar). Guarde esse link."),
        note("PREENCHER: e-mails de confirmação e de envio ainda não estão ativos. Informar aqui quando estiverem."),
      ],
    },
    {
      id: "recebimento",
      heading: "Ao receber",
      blocks: [
        ul(
          "Confira a embalagem. Se estiver violada ou danificada, registre com a transportadora quando possível e fale com a gente com o número do pedido.",
          "Os 7 dias para desistir contam a partir do recebimento (veja Trocas e Devoluções).",
        ),
        note("PREENCHER: o que acontece se não houver ninguém para receber, se o endereço estiver errado ou se a transportadora devolver o pacote (novas tentativas, reenvio e custos)."),
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Pagamento                                                           */
/* ------------------------------------------------------------------ */

const payment: LegalDoc = {
  slug: "pagamento",
  title: "Formas de Pagamento",
  summary: "PIX com desconto nos produtos elegíveis ou cartão, sempre no ambiente do Mercado Pago. A loja não recebe nem guarda dados de cartão.",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "pix",
      heading: "PIX",
      blocks: [
        ul(
          "Desconto nos produtos elegíveis, no percentual mostrado na sacola e no checkout (10% na configuração padrão da loja).",
          "Por padrão, o desconto do PIX não vale para o frete. O resumo do pedido mostra sobre o que ele foi calculado.",
          "Por padrão, não soma com cupom: vale o maior desconto, calculado no resumo do pedido.",
          "Você paga no Mercado Pago, por QR Code ou copia e cola. Para manter o desconto, o pedido precisa ser pago com PIX.",
        ),
      ],
    },
    {
      id: "cartao",
      heading: "Cartão",
      blocks: [
        ul(
          "O pagamento é feito no ambiente do Mercado Pago (Checkout Pro), que define os meios mostrados nessa etapa.",
          "Parcelas e eventuais juros aparecem no Mercado Pago antes de você confirmar.",
          `Os dados do cartão são digitados só no Mercado Pago. A ${brand} não recebe nem guarda número, validade ou código de segurança.`,
        ),
        note("PREENCHER: número máximo de parcelas e se há parcelamento sem juros (e até quantas parcelas)."),
      ],
    },
    {
      id: "prazo",
      heading: "Prazo para pagar",
      blocks: [
        ul(
          "As unidades ficam reservadas até o prazo mostrado na página do pedido. Sem confirmação nesse prazo, o pedido expira e elas voltam ao estoque.",
          "Se o pagamento for confirmado depois do prazo, retomamos o pedido se ainda houver estoque. Se não houver, falamos com você para combinar uma solução ou devolver todo o valor.",
          "Pagamento recusado cancela o pedido. Você pode fazer outro pedido quando quiser.",
        ),
      ],
    },
    {
      id: "confirmacao",
      heading: "Confirmação e comprovante",
      blocks: [
        p("A situação do pedido muda sozinha quando o Mercado Pago confirma o pagamento. Consulte pelo link do pedido."),
        p(RECEIPT_TEXT),
        note(FISCAL_NOTE),
      ],
    },
    {
      id: "estornos",
      heading: "Estornos",
      blocks: [
        p(
          "Reembolsos por desistência, cancelamento ou defeito são feitos pelo Mercado Pago, no mesmo meio usado no pagamento. Detalhes em Trocas e Devoluções.",
        ),
      ],
    },
  ],
};

export const legalDocs: Record<LegalSlug, LegalDoc> = {
  "politica-de-privacidade": privacy,
  "termos-de-uso": terms,
  "trocas-e-devolucoes": returns,
  entrega: shipping,
  pagamento: payment,
};
