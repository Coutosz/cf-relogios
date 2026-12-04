/**
 * CONTRACT — legal / institutional documents.
 * Content owned by fullstack-engineer (reviewed by security-engineer);
 * rendering owned by creative-director (`src/app/(store)/[legal pages]`).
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

const UPDATED_AT = "2026-12-04";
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
  "O comprovante da compra é a confirmação do pedido (disponível no link do pedido, com número, itens, valores e endereço de entrega) " +
  "junto com o comprovante de pagamento emitido pelo Mercado Pago.";
const FISCAL_NOTE =
  "PREENCHER: a documentação fiscal da venda (se e qual documento deve ser emitido, e a eventual necessidade de formalização, por exemplo como MEI) " +
  "deve ser confirmada com um contador antes do lançamento. Este texto não promete emissão de nota fiscal.";

/* ------------------------------------------------------------------ */
/* Política de Privacidade                                             */
/* ------------------------------------------------------------------ */

const privacy: LegalDoc = {
  slug: "politica-de-privacidade",
  title: "Política de Privacidade",
  summary:
    `Como a ${brand} trata os seus dados pessoais: quais dados usamos, para quê, com quem compartilhamos, por quanto tempo guardamos ` +
    "e como você exerce seus direitos previstos na Lei Geral de Proteção de Dados (Lei nº 13.709/2018).",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "controlador",
      heading: "Quem é o responsável pelos seus dados",
      blocks: [
        p(
          isPf
            ? `A ${brand} é, no momento, operada por uma pessoa física (sem CNPJ). Essa pessoa é a controladora dos dados pessoais tratados nesta loja, ou seja, quem decide como eles são usados (LGPD, art. 5º, VI):`
            : `A ${brand} é operada pela empresa identificada abaixo, que é a controladora dos dados pessoais tratados nesta loja (LGPD, art. 5º, VI):`,
        ),
        ul(...supplierItems.slice(0, 4)),
      ],
    },
    {
      id: "encarregado",
      heading: "Encarregado e canal de contato",
      blocks: [
        p(
          "Dúvidas, pedidos e reclamações sobre dados pessoais podem ser enviados pela página “Seus dados” (/seus-dados) ou para o contato abaixo:",
        ),
        ul(`Encarregado (LGPD, art. 41): ${store.dpo.name}`, `E-mail: ${store.dpo.email}`),
        note(
          "PREENCHER: indicar o encarregado ou, se a loja se enquadrar como agente de tratamento de pequeno porte e optar por não indicá-lo " +
            "(Resolução CD/ANPD nº 2/2022), informar aqui o canal de comunicação com o titular. Confirmar com assessoria jurídica.",
        ),
      ],
    },
    {
      id: "dados-tratados",
      heading: "Quais dados tratamos e para quê",
      blocks: [
        p("Ao fazer um pedido:"),
        ul(
          "Nome completo, e-mail e celular — para identificar você, confirmar o pedido e falar com você sobre ele.",
          "CPF — exigido na documentação de envio (declaração de conteúdo e etiqueta de envio) e usado para identificar o comprador na conferência do pagamento, por exemplo em caso de divergência ou estorno. Não é usado para emissão de nota fiscal.",
          "Endereço de entrega — para calcular o frete e entregar o produto.",
          "Itens, valores, cupom, forma de pagamento e situação do pedido — para processar, entregar e atender o pedido e manter o histórico de vendas.",
        ),
        p(
          "Pagamento: os dados do cartão (número, validade, código de segurança) e os dados do PIX são informados por você diretamente no ambiente do Mercado Pago. " +
            `A ${brand} não recebe nem armazena esses dados; recebe apenas a situação do pagamento, o meio usado (PIX ou cartão), o valor e o identificador da transação.`,
        ),
        p("Newsletter (opcional): seu e-mail, a data e a versão do texto de consentimento que você aceitou, para enviar novidades e ofertas."),
        p(
          "Solicitações sobre seus dados: nome, e-mail, tipo de pedido e a mensagem que você escrever, para responder à solicitação e registrar o atendimento.",
        ),
        p(
          "Segurança: o endereço IP e dados técnicos da conexão são usados temporariamente, em memória, para limitar tentativas abusivas (por exemplo, " +
            "muitas tentativas de compra ou de acesso em pouco tempo). Eles não são gravados no banco de dados da loja.",
        ),
        p(
          "O carrinho e a preferência de som ficam salvos apenas no seu navegador (armazenamento local) e só chegam até nós quando você finaliza um pedido.",
        ),
        p(
          "Não usamos ferramentas de análise de navegação, pixels de publicidade ou perfis de comportamento, não tomamos decisões automatizadas sobre você e não vendemos dados pessoais.",
        ),
        note(
          "PREENCHER: o provedor de hospedagem pode manter registros de acesso (endereço IP, data e hora). Informar o provedor contratado e o prazo de guarda desses registros.",
        ),
      ],
    },
    {
      id: "bases-legais",
      heading: "Bases legais",
      blocks: [
        p("Tratamos dados pessoais com base nas hipóteses do art. 7º da LGPD:"),
        ul(
          "Execução de contrato e procedimentos preliminares (art. 7º, V): pedido, pagamento, entrega e atendimento.",
          "Cumprimento de obrigação legal ou regulatória (art. 7º, II): guarda dos registros de venda exigidos por lei e resposta às solicitações de titulares.",
          "Exercício regular de direitos (art. 7º, VI): manutenção do histórico de pedidos para eventual defesa em processos administrativos ou judiciais.",
          "Legítimo interesse (art. 7º, IX): segurança da loja e prevenção de fraudes e abusos, como limite de tentativas e conferência dos pagamentos recebidos.",
          "Consentimento (art. 7º, I): newsletter. Você pode revogar o consentimento a qualquer momento, sem custo.",
        ),
      ],
    },
    {
      id: "compartilhamento",
      heading: "Com quem compartilhamos",
      blocks: [
        ul(
          "Mercado Pago, que processa os pagamentos: recebe o número e o valor do pedido. Não enviamos seu CPF, endereço ou telefone; os dados de pagamento você informa diretamente ao Mercado Pago, que os trata conforme a política de privacidade dele.",
          "Transportadoras ou Correios: nome, endereço, telefone e CPF do destinatário, necessários para a etiqueta e a declaração de conteúdo.",
          "Provedores de hospedagem e banco de dados que mantêm a loja no ar, apenas para essa finalidade.",
          "Contador ou assessoria, quando necessário para obrigações legais.",
          "Autoridades públicas, quando houver obrigação legal ou ordem judicial.",
        ),
        note("PREENCHER: transportadoras utilizadas, provedor de hospedagem e banco de dados, e contador/assessoria (se houver)."),
      ],
    },
    {
      id: "transferencia-internacional",
      heading: "Transferência internacional",
      blocks: [
        p(
          "Alguns prestadores de serviço (por exemplo, hospedagem e processamento de pagamentos) podem armazenar dados em servidores fora do Brasil. " +
            "Quando isso ocorrer, a transferência deve seguir as hipóteses do art. 33 da LGPD.",
        ),
        note("PREENCHER: informar onde os dados ficam armazenados (região do provedor de hospedagem e do banco de dados)."),
      ],
    },
    {
      id: "retencao",
      heading: "Por quanto tempo guardamos",
      blocks: [
        ul(
          "Pedidos: pelo tempo necessário para cumprir obrigações legais e para a defesa de direitos. Como referência, o Código de Defesa do Consumidor prevê prazo de 5 anos para a reparação de danos (art. 27).",
          "Pedidos não pagos (expirados ou cancelados): ficam no histórico da loja até o prazo definido abaixo.",
          "Newsletter: até você cancelar. Depois do cancelamento guardamos apenas o e-mail e as datas de inscrição e cancelamento, para comprovar a revogação e não voltar a enviar mensagens, salvo se você pedir a exclusão.",
          "Solicitações sobre dados pessoais: pelo tempo necessário para comprovar o atendimento.",
        ),
        p("Ao fim desses prazos, os dados são excluídos ou anonimizados (LGPD, art. 16)."),
        note(
          "PREENCHER: prazos exatos de guarda de pedidos pagos, pedidos não pagos e solicitações de titulares, a confirmar com contador e assessoria jurídica.",
        ),
      ],
    },
    {
      id: "direitos",
      heading: "Seus direitos",
      blocks: [
        p("Pelo art. 18 da LGPD, você pode pedir, a qualquer momento:"),
        ul(
          "Confirmação de que tratamos seus dados e acesso a eles.",
          "Correção de dados incompletos, inexatos ou desatualizados.",
          "Anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a lei.",
          "Portabilidade dos dados a outro fornecedor.",
          "Eliminação dos dados tratados com base no consentimento, ressalvadas as hipóteses de guarda previstas em lei (art. 16).",
          "Informação sobre com quem compartilhamos seus dados.",
          "Informação sobre a possibilidade de não fornecer consentimento e as consequências da negativa.",
          "Revogação do consentimento.",
        ),
        p(
          "Faça seu pedido pela página “Seus dados” (/seus-dados) ou pelo e-mail de contato. Podemos pedir uma confirmação de identidade antes de atender, para proteger você. " +
            "A confirmação de existência e o acesso podem ser fornecidos em formato simplificado imediatamente ou por declaração completa em até 15 dias (LGPD, art. 19).",
        ),
        p("Você também pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD) e aos órgãos de defesa do consumidor."),
      ],
    },
    {
      id: "cookies",
      heading: "Cookies e armazenamento no navegador",
      blocks: [
        ul(
          "A loja não usa cookies de publicidade nem de análise e não instala ferramentas de rastreamento de terceiros.",
          "O carrinho (produtos e quantidades) e a preferência de som ficam no armazenamento local do seu navegador. Você pode apagá-los a qualquer momento limpando os dados do site no navegador.",
          "O painel administrativo usa um cookie de sessão estritamente necessário, apenas para as pessoas que administram a loja. Ele não é criado para clientes.",
          "Ao pagar, você é direcionado ao ambiente do Mercado Pago, que usa os próprios cookies conforme a política dele.",
        ),
      ],
    },
    {
      id: "seguranca",
      heading: "Segurança",
      blocks: [
        ul(
          "Conexão criptografada (HTTPS) em todas as páginas.",
          "Os dados de cartão são digitados apenas no ambiente do Mercado Pago e nunca passam pelos servidores da loja.",
          "Cada pedido tem um link de acompanhamento com um código secreto. Não compartilhe esse link.",
          "O acesso ao painel administrativo é restrito, protegido por senha armazenada com hash e limite de tentativas, e as alterações ficam registradas.",
          "Fotos enviadas ao painel são convertidas e têm os metadados (como localização) removidos.",
        ),
        p(
          "Nenhum sistema é totalmente imune a falhas. Se ocorrer um incidente de segurança que possa causar risco ou dano relevante a você, " +
            "comunicaremos a ANPD e os titulares afetados, conforme o art. 48 da LGPD.",
        ),
      ],
    },
    {
      id: "menores",
      heading: "Menores de idade",
      blocks: [
        p(
          "As compras devem ser feitas por maiores de 18 anos ou com a assistência dos responsáveis legais. Não coletamos intencionalmente dados de crianças.",
        ),
      ],
    },
    {
      id: "alteracoes",
      heading: "Alterações nesta política",
      blocks: [
        p(
          "Podemos atualizar esta política para refletir mudanças na loja ou na legislação. A data da última atualização fica no topo da página. " +
            "Mudanças relevantes serão destacadas no site e, quando a base legal for o consentimento, pediremos um novo consentimento.",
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
    `Regras para usar o site e comprar na ${brand}: quem vende, como funciona o pedido, preços, pagamento, entrega e atendimento. ` +
    "Estes termos não limitam nenhum direito garantido pelo Código de Defesa do Consumidor.",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "fornecedor",
      heading: "Quem vende",
      blocks: [
        p(
          isPf
            ? `A ${brand} é operada por uma pessoa física (sem CNPJ), identificada abaixo conforme o art. 2º do Decreto nº 7.962/2013, que exige a identificação do fornecedor pelo CPF ou CNPJ:`
            : `A ${brand} é operada pela empresa identificada abaixo, conforme o art. 2º do Decreto nº 7.962/2013:`,
        ),
        ul(...supplierItems),
      ],
    },
    {
      id: "aceite",
      heading: "Aceite e capacidade",
      blocks: [
        p(
          "Ao finalizar um pedido, você declara ter lido e aceito estes termos, a Política de Privacidade e as políticas de Trocas e Devoluções, Entrega e Pagamento. " +
            "As compras devem ser feitas por maiores de 18 anos ou com a assistência dos responsáveis legais.",
        ),
      ],
    },
    {
      id: "produtos",
      heading: "Produtos, fotos e especificações",
      blocks: [
        ul(
          "Fazemos o possível para descrever cada produto com precisão. As especificações técnicas publicadas são apenas as que foram confirmadas; quando um dado não foi confirmado, ele não é exibido.",
          "Produtos com fotos ilustrativas são sinalizados na página. Cores e acabamentos podem variar conforme a tela do dispositivo.",
          "Marcas de terceiros eventualmente mencionadas pertencem aos respectivos titulares.",
        ),
      ],
    },
    {
      id: "precos-estoque",
      heading: "Preços e estoque",
      blocks: [
        ul(
          "Os preços estão em reais (R$). O valor que vale é o exibido no resumo do pedido, conferido pelo servidor no momento da finalização, com frete e descontos discriminados.",
          "Se o preço, o estoque ou uma regra de desconto mudar enquanto você finaliza a compra, o pedido não é criado e o resumo é atualizado para você conferir de novo.",
          "Ao criar o pedido, as unidades ficam reservadas até o prazo de pagamento informado. Se o pagamento não for confirmado nesse prazo, o pedido expira e as unidades voltam ao estoque.",
        ),
      ],
    },
    {
      id: "pedido",
      heading: "Como funciona o pedido",
      blocks: [
        ul(
          "Antes de pagar, você vê o resumo com produtos, quantidades, frete, descontos e total, e pode corrigir seus dados (Decreto nº 7.962/2013, art. 4º).",
          "Ao finalizar, o pedido recebe um número (por exemplo, CF-000123) e você é levado ao pagamento no ambiente do Mercado Pago.",
          "A página do pedido, acessada pelo link com código secreto, confirma o recebimento do pedido e mostra a situação atualizada, inclusive o código de rastreio após o envio.",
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
          "Um cupom por pedido, dentro da validade, do valor mínimo e do limite de usos informados.",
          "Por padrão, o desconto do PIX não se soma ao cupom: vale o maior dos dois descontos, calculado automaticamente no resumo.",
          "Descontos não se aplicam ao frete, salvo indicação expressa no resumo do pedido.",
        ),
      ],
    },
    {
      id: "uso-do-site",
      heading: "Uso do site",
      blocks: [
        p(
          "Não é permitido usar o site para fins ilícitos, tentar acessar áreas restritas, interferir no funcionamento da loja ou automatizar compras e consultas em massa. " +
            "Textos, fotos e identidade visual da loja não podem ser reproduzidos sem autorização.",
        ),
      ],
    },
    {
      id: "arrependimento-garantia",
      heading: "Arrependimento, trocas e garantia",
      blocks: [
        p(
          "Você pode desistir da compra em até 7 dias a contar do recebimento (CDC, art. 49) e tem a garantia legal de 90 dias para produtos duráveis (CDC, art. 26). " +
            "Os detalhes estão na página Trocas e Devoluções.",
        ),
      ],
    },
    {
      id: "atendimento",
      heading: "Atendimento",
      blocks: [
        p(
          `Fale com a gente pelo e-mail ${contactEmail} ou pelo telefone/WhatsApp ${store.contact.phone}. ` +
            "Respondemos às manifestações em até 5 dias (Decreto nº 7.962/2013, art. 4º, parágrafo único).",
        ),
      ],
    },
    {
      id: "legislacao",
      heading: "Legislação e foro",
      blocks: [
        p(
          "Estes termos seguem a legislação brasileira, em especial o Código de Defesa do Consumidor (Lei nº 8.078/1990), o Decreto nº 7.962/2013 e a LGPD. " +
            "Nada aqui limita direitos do consumidor previstos em lei. Fica assegurado ao consumidor o foro do seu domicílio.",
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
    "Como desistir da compra em até 7 dias após o recebimento, como acionar a garantia legal de 90 dias e como funcionam o envio de volta e o reembolso.",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "arrependimento",
      heading: "Direito de arrependimento (7 dias)",
      blocks: [
        p(
          "Em compras feitas pela internet, você pode desistir em até 7 dias corridos a contar do recebimento do produto, sem precisar justificar (CDC, art. 49). " +
            "Os valores pagos, incluindo o frete, são devolvidos integralmente e atualizados (CDC, art. 49, parágrafo único).",
        ),
        ul(
          "Peça a desistência pelo mesmo canal usado na compra ou pelo e-mail/WhatsApp de atendimento, informando o número do pedido (Decreto nº 7.962/2013, art. 5º).",
          "Confirmaremos o recebimento do pedido de desistência e enviaremos as instruções para a devolução.",
          "O custo do envio de volta é da loja.",
          "Pedimos que o produto seja devolvido com seus acessórios e, se possível, na embalagem original.",
        ),
        note("PREENCHER: como será feita a devolução (código de postagem reversa, transportadora ou outro meio) e o endereço de devolução."),
      ],
    },
    {
      id: "reembolso",
      heading: "Reembolso",
      blocks: [
        ul(
          "PIX: o valor é devolvido pelo Mercado Pago para a conta de origem do pagamento.",
          "Cartão: solicitamos o estorno ao Mercado Pago imediatamente após a desistência, para que a cobrança não seja lançada ou seja estornada (Decreto nº 7.962/2013, art. 5º, § 3º). O prazo para o estorno aparecer na fatura depende do emissor do cartão.",
        ),
        note("PREENCHER: prazo em que a loja se compromete a solicitar o reembolso após receber o produto devolvido."),
      ],
    },
    {
      id: "garantia-legal",
      heading: "Garantia legal (90 dias)",
      blocks: [
        p(
          "Relógios são produtos duráveis. Você tem 90 dias para reclamar de defeitos (CDC, art. 26, II), contados da entrega para defeitos aparentes " +
            "e a partir do momento em que o defeito ficar evidente, no caso de vício oculto (CDC, art. 26, §§ 1º e 3º).",
        ),
        p(
          "Se o defeito não for resolvido em até 30 dias, você pode escolher entre a troca por outro produto em perfeitas condições, a devolução do valor pago " +
            "atualizado ou o abatimento proporcional do preço (CDC, art. 18, § 1º).",
        ),
      ],
    },
    {
      id: "garantia-contratual",
      heading: "Garantia contratual",
      blocks: [
        p("Se houver garantia adicional oferecida pela loja ou pelo fabricante, ela complementa a garantia legal e não a substitui (CDC, art. 50)."),
        note("PREENCHER: existência, prazo e condições da garantia contratual (por exemplo, o que é coberto e como acioná-la)."),
      ],
    },
    {
      id: "avarias",
      heading: "Produto com avaria ou diferente do pedido",
      blocks: [
        p(
          "Se a embalagem chegar violada ou o produto estiver danificado ou diferente do pedido, fale com a gente o quanto antes informando o número do pedido. " +
            "Fotos da embalagem e do produto ajudam a resolver mais rápido, mas não são condição para o atendimento.",
        ),
      ],
    },
    {
      id: "outras-trocas",
      heading: "Trocas fora desses casos",
      blocks: [note("PREENCHER: se a loja aceitará trocas por gosto ou modelo após o prazo de arrependimento, e em quais condições.")],
    },
    {
      id: "contato",
      heading: "Como solicitar",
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
  summary:
    "Como o frete é calculado, para onde entregamos, prazos e acompanhamento do pedido. O valor e o prazo do frete aparecem no checkout antes do pagamento.",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "calculo",
      heading: "Cálculo do frete",
      blocks: [
        ul(
          "O frete é calculado pelo estado (UF) do endereço de entrega, a partir do CEP informado no checkout.",
          "O valor do frete aparece no resumo do pedido antes do pagamento. Se a loja ainda não entregar no seu estado, o checkout avisa e o pedido não é criado.",
          "Quando houver frete grátis acima de um valor mínimo, a condição é mostrada no carrinho e no checkout.",
          "Entregamos apenas em endereços no Brasil.",
        ),
      ],
    },
    {
      id: "prazos",
      heading: "Prazos",
      blocks: [
        p(
          "O prazo de postagem começa a contar após a confirmação do pagamento. O prazo estimado de entrega por estado, quando informado, aparece no checkout.",
        ),
        note("PREENCHER: prazo de postagem após a confirmação do pagamento e prazos de entrega por região. Não publicar prazos que não possam ser cumpridos."),
      ],
    },
    {
      id: "transportadoras",
      heading: "Transportadoras e documentação de envio",
      blocks: [
        p(
          isPf
            ? "Como a loja vende como pessoa física, os envios seguem com declaração de conteúdo e etiqueta de envio, que exigem nome, endereço e CPF do destinatário. Por isso o CPF é solicitado no checkout."
            : "Os envios seguem com a documentação exigida pela transportadora, que inclui nome, endereço e CPF do destinatário. Por isso o CPF é solicitado no checkout.",
        ),
        note("PREENCHER: transportadoras utilizadas (por exemplo, Correios) e se o envio tem seguro."),
      ],
    },
    {
      id: "acompanhamento",
      heading: "Acompanhamento",
      blocks: [
        p(
          "Depois do envio, o código de rastreio aparece na página do pedido (o link com código secreto que você recebe ao finalizar a compra). Guarde esse link.",
        ),
        note("PREENCHER: envio de e-mails de confirmação e de envio ainda não está ativo. Informar aqui quando estiver."),
      ],
    },
    {
      id: "recebimento",
      heading: "No recebimento",
      blocks: [
        ul(
          "Confira a embalagem. Se estiver violada ou danificada, registre a ocorrência com a transportadora quando possível e fale com a gente informando o número do pedido.",
          "O prazo de 7 dias para desistência começa a contar do recebimento (veja Trocas e Devoluções).",
        ),
        note("PREENCHER: o que acontece em caso de ausência do destinatário, endereço incorreto ou devolução pela transportadora (novas tentativas, reenvio e custos)."),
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
  summary:
    "Pague com PIX, com desconto nos produtos elegíveis, ou com cartão, sempre no ambiente seguro do Mercado Pago. A loja não recebe nem armazena dados de cartão.",
  updatedAt: UPDATED_AT,
  sections: [
    {
      id: "pix",
      heading: "PIX",
      blocks: [
        ul(
          "Pagamentos via PIX têm desconto sobre os produtos marcados como elegíveis, no percentual exibido no carrinho e no checkout (10% na configuração padrão da loja).",
          "Por padrão, o desconto do PIX não se aplica ao frete; o resumo do pedido sempre mostra sobre o que ele foi calculado.",
          "Por padrão, o desconto do PIX não se soma a cupons: vale o maior desconto, calculado automaticamente no resumo do pedido.",
          "O pagamento é feito no Mercado Pago, por QR Code ou código copia e cola. O pedido precisa ser pago com PIX para manter o desconto do PIX.",
        ),
      ],
    },
    {
      id: "cartao",
      heading: "Cartão",
      blocks: [
        ul(
          "O pagamento com cartão é feito no ambiente do Mercado Pago (Checkout Pro). Os meios exibidos nessa etapa são definidos pelo Mercado Pago.",
          "O número de parcelas disponível é mostrado no Mercado Pago antes da confirmação, com eventuais juros informados por ele.",
          `Os dados do cartão são digitados apenas no Mercado Pago. A ${brand} não recebe nem armazena número, validade ou código de segurança do cartão.`,
        ),
        note("PREENCHER: número máximo de parcelas e se há parcelamento sem juros (e até quantas parcelas)."),
      ],
    },
    {
      id: "prazo",
      heading: "Prazo para pagar",
      blocks: [
        ul(
          "As unidades do pedido ficam reservadas até o prazo de pagamento informado na página do pedido. Sem confirmação nesse prazo, o pedido expira e as unidades voltam ao estoque.",
          "Se o pagamento for confirmado depois do prazo, retomamos o pedido quando ainda houver estoque. Se não houver, entramos em contato para combinar uma solução ou o reembolso integral.",
          "Pagamentos recusados cancelam o pedido. Você pode fazer um novo pedido a qualquer momento.",
        ),
      ],
    },
    {
      id: "confirmacao",
      heading: "Confirmação e comprovante",
      blocks: [
        p("A situação do pedido é atualizada automaticamente quando o Mercado Pago confirma o pagamento e pode ser consultada pelo link do pedido."),
        p(RECEIPT_TEXT),
        note(FISCAL_NOTE),
      ],
    },
    {
      id: "estornos",
      heading: "Estornos",
      blocks: [
        p(
          "Reembolsos de desistência, cancelamento ou defeito são feitos pelo Mercado Pago, no mesmo meio usado no pagamento. Veja os detalhes em Trocas e Devoluções.",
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
