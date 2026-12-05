# Arquitetura — CF Relógios

Visão do back-end: fluxo de dados, regra do PIX, idempotência e ciclo de vida do estoque.
Para a configuração do Mercado Pago, veja [pagamentos.md](./pagamentos.md).

## Camadas

| Camada | Onde | Responsabilidade |
| --- | --- | --- |
| Rotas e páginas | `src/app/**` | Loja (`(store)`), painel (`admin`), APIs (`api`), mídia (`media`), dublê de pagamento (`pagamento-teste`) |
| Regras puras | `src/lib/**` | Preço (`pricing.ts`), dinheiro em centavos (`money.ts`), validação do checkout (`checkout/schema.ts`), CPF/CEP/UF (`br.ts`) |
| Servidor | `src/server/**` | Banco (Drizzle), catálogo, carrinho, checkout, pedidos, pagamentos, admin, LGPD, segurança |
| Conteúdo | `src/content/**` | Textos legais e de consentimento |

Convenções: dinheiro sempre em **centavos inteiros**; percentuais em **pontos-base** (1000 = 10%);
datas em UTC no banco e exibidas em `America/Sao_Paulo`. Todo preço exibido ou cobrado é
recalculado no servidor — o navegador só envia `variantId` e quantidade.

## Fluxo de compra

```
Carrinho (localStorage)
  └─ getCartQuote() → quoteCart()  ── recalcula preços, estoque, frete por UF, cupom e PIX no servidor
       - cupons inválidos: no máx. 15 por IP a cada 15 min; passado o limite, códigos de cupom
         desse IP são ignorados (cotação sem cupom, status "invalid") — a cotação não é bloqueada
Checkout (form)
  └─ placeOrder() [server action]
       1. rate limit por IP (8 pedidos / 10 min)
       2. checkoutSchema (erros por campo)
       3. expira pedidos vencidos (preguiçoso, no máx. a cada 30 s)
       4. quoteCart() de novo → recusa se: item removido, estoque curto (cartChanged),
          frete indisponível, UF ≠ CEP, cupom inválido, total ≠ expectedTotalCents (cartChanged)
       5. UMA transação:
            - trava por CPF e por e-mail (pg_advisory_xact_lock) e recusa se o cliente já tem
              2 pedidos aguardando pagamento não vencidos (mesmo e-mail OU mesmo CPF), com
              mensagem para concluir o pagamento ou esperar a expiração
            - insere o pedido (snapshot de preços em pricingSnapshot, hash SHA-256 do token
              de acesso, chave de idempotência, expiresAt = agora + orderExpirationMinutes,
              padrão 30 min, configurável no painel)
            - insere os itens (snapshot de nome, variante, SKU e preço)
            - baixa o estoque com UPDATE condicional (stock >= qtd) por item
            - incrementa usedCount do cupom respeitando maxUses (UPDATE condicional)
          qualquer falha → rollback completo; falta de estoque/cupom → cartChanged
       6. cria o checkout no provedor (com a chave de idempotência)
            - sucesso: grava a referência e a URL e devolve redirectUrl
            - falha: cancela o pedido e devolve o estoque e o uso do cupom
Pagamento (Mercado Pago ou dublê)
  └─ notificação → applyPaymentUpdate()   (único ponto que muda pedido por pagamento)
Página do pedido /pedido/{id}?t={token}
  └─ getPublicOrder() → compara o hash do token em tempo constante, expira se vencido,
     devolve dados mascarados (e-mail e CEP) e isTestPayment
```

O token de acesso do pedido (32 bytes aleatórios) só existe no link entregue ao cliente;
o banco guarda apenas o SHA-256. A URL do dublê de pagamento (que contém o token) não é gravada.

## Regra do PIX

Implementada em `src/lib/pricing.ts` (`calculatePricing`), configurável em **Admin → Configurações**:

- Desconto padrão de **10%** (`pixDiscountBps = 1000`), só sobre produtos com `pixEligible = true`.
- **Não** incide sobre o frete (`pixAppliesToShipping = false`).
- **Não** se soma a cupons (`pixStacksWithCoupon = false`): o cliente recebe o **maior** dos dois
  descontos. O resumo mostra os dois totais (PIX e cartão) para o cliente comparar.
- Frete grátis (se configurado) usa o subtotal dos produtos **antes** dos descontos.

Garantia no pagamento: um pedido PIX só é confirmado se o pagamento recebido for
`payment_method_id = pix` / `payment_type_id = bank_transfer`. Se o cliente pagar um pedido PIX
com outro meio (por exemplo saldo em conta, que o Mercado Pago não permite excluir), o valor e o
meio não batem com o pedido → o pedido **não** é marcado como pago e fica **em revisão** no painel.
A dona pode confirmar manualmente em **Pedidos → detalhe → Confirmar pagamento revisado**.

## Pagamentos e idempotência

`applyPaymentUpdate(provider, payment)` (`src/server/payments/core.ts`):

1. Mapeia o status do provedor (`approved` → aprovado; `pending`/`in_process`/`authorized` →
   pendente; `rejected`/`cancelled` → falhou; `refunded`/`charged_back` → estornado;
   `in_mediation` → disputa). Status desconhecido → ignorado.
2. Abre transação e trava o pedido (`SELECT … FOR UPDATE`) pelo `external_reference`.
3. Insere em `payment_events` com `ON CONFLICT DO NOTHING` — o índice único
   `(provider, provider_payment_id, status)` garante que cada evento seja aplicado **uma vez**.
   Como a inserção está na mesma transação da mudança do pedido, uma falha não deixa evento
   “órfão”: a próxima tentativa do provedor é processada.
4. Confere valor (centavos), moeda (BRL), meio (regra do PIX) e referência. Divergência →
   o pedido não é pago, recebe `needsReview` e uma nota em `adminNotes`.
5. Aplica a transição:
   - aprovado + `pending_payment` → `paid`;
   - aprovado + `expired`/`cancelled` (pagamento tardio) → tenta **re-reservar** o estoque e marca
     `paid` **sempre** (pedido pago nunca se perde); sem estoque, fica em revisão com nota;
   - aprovado em pedido já pago com outro `payment_id` → revisão (possível cobrança duplicada);
   - falhou + `pending_payment` → `cancelled` e devolve o estoque (tentativas antigas não cancelam);
   - estornado → `refunded`, devolve o estoque se ainda não enviado, revisão;
   - disputa → revisão.

Webhook do Mercado Pago (`/api/webhooks/mercadopago`): valida a assinatura `x-signature`
(HMAC-SHA256, comparação em tempo constante, `ts` com no máximo 10 min), **busca o pagamento na
API** (o corpo da notificação nunca é usado como verdade) e chama `applyPaymentUpdate`.
Respostas: 401 assinatura inválida; 200 processado/ignorado/duplicado; 500 erro transitório
(o Mercado Pago tenta de novo); 503 se não configurado. Tokens e dados pessoais nunca são logados.

Dublê local (`PAYMENT_PROVIDER=fake`, bloqueado em produção): `/pagamento-teste/{id}?t={token}`
com os botões Aprovar / Recusar / Manter pendente, que passam pelo **mesmo** `applyPaymentUpdate`.

## Ciclo de vida do estoque

```
                takeStock (UPDATE … WHERE stock >= qtd)
 [disponível] ─────────────────────────────────────────▶ [reservado no pedido pending_payment]
      ▲                                                        │
      │ releaseOrderStock (uma única vez)                      │ pagamento aprovado
      │  ◀── expirado (cron / preguiçoso)                      ▼
      │  ◀── recusado / cancelado no provedor            [vendido: paid → preparing → shipped → delivered]
      │  ◀── cancelado no painel                               │
      │  ◀── estornado antes do envio                          │
      │                                                        │
      └── reserveOrderStock (tudo ou nada) ◀── pagamento tardio de pedido expirado/cancelado
```

- **Liberação exatamente uma vez:** `releaseOrderStock` faz `UPDATE orders SET stock_released = true
  WHERE id = ? AND stock_released = false` e só devolve as unidades (e o uso do cupom) se essa linha
  mudou. Expiração, recusa, cancelamento e estorno podem concorrer sem duplicar estoque.
- **Re-reserva:** `reserveOrderStock` baixa todos os itens ou nenhum; em caso de sucesso volta
  `stock_released = false`.
- **Expiração:** `expireStaleOrders()` move `pending_payment` vencidos (sem `needsReview`) para
  `expired` e libera o estoque. Roda de forma preguiçosa (checkout, página do pedido, lista de pedidos
  do painel) e pelo cron `POST /api/cron/expire-orders` com `Authorization: Bearer ${CRON_SECRET}`
  (comparação em tempo constante; `GET` também é aceito para Vercel Cron). Pedidos em revisão
  nunca expiram sozinhos.

## Painel administrativo

- `requireAdmin()` em todas as páginas, ações e rotas do admin; `requireOwner()` para
  configurações, auditoria e ações destrutivas (excluir produto/categoria/cupom/variante/imagem,
  cancelar/estornar pedido, confirmar pagamento revisado, anonimizar pedido, excluir inscrito da
  newsletter, concluir/rejeitar ou reabrir solicitação LGPD). O `proxy.ts` também redireciona
  `/admin/*` sem cookie de sessão.
- Login com argon2id, limite por IP (20/15 min) e por e-mail (5/15 min), erro genérico e hash
  fictício para não revelar se o e-mail existe. Sessão: token aleatório no cookie
  (`httpOnly`, `sameSite=strict`), só o hash no banco.
- Transições de pedido validadas no servidor (`src/server/orders/transitions.ts`):
  `pending_payment → cancelled`; `paid → preparing → shipped → delivered`;
  `paid/preparing → refunded` (o reembolso em si é feito no Mercado Pago).
- Toda mutação grava `admin_audit_log` (quem, ação, entidade, quando — sem dados pessoais).
- Imagens: enviadas por `POST /api/admin/products/{id}/images` (rota própria, não server action:
  confere `Origin` = `SITE_URL`, `requireAdmin()`, só multipart, corpo limitado a 5 MB + margem
  contando o stream; formulário HTML simples, responde 303 para o produto com `?imagem=<resultado>`).
  As server actions ficam no limite padrão de 1 MB do Next.
  Decodificadas com sharp (JPEG/PNG/WebP, ≤ 5 MB, ≤ 50 MP), reencodadas em WebP
  (máx. 2000 px, sem EXIF/GPS), nome aleatório em `UPLOAD_DIR/products`, servidas por
  `/media/products/{nome}.webp` com validação estrita do caminho, `nosniff` e cache imutável.
  Enviar uma foto real desmarca `illustrativeImages` do produto.

## LGPD

- Newsletter: consentimento explícito (checkbox), versão do texto gravada
  (`NEWSLETTER_CONSENT_VERSION`), inscrição idempotente (mesma resposta para e-mail novo ou
  existente). Descadastro pelo link `/api/newsletter/unsubscribe?token=…`: o `GET` **não muda nada**
  (leitores de link e filtros de e-mail abrem links sozinhos) e só redireciona para
  `/newsletter/cancelar?token=…` (noindex, sem referrer), cuja confirmação faz `POST` na mesma rota.
  `POST` com o token na query também atende o descadastro em um clique dos clientes de e-mail
  (RFC 8058). A resposta é sempre a mesma, exista ou não o token.
- Solicitações de titulares (`/seus-dados`): validação, limite por IP, protocolo `LGPD-000001`,
  acompanhamento no painel; a equipe move para "em andamento", só a dona conclui/rejeita.
- Exclusão/anonimização no painel (só a dona, auditado): anonimizar os dados pessoais de um pedido
  finalizado (entregue, cancelado, expirado ou estornado) — nome, e-mail, telefone, CPF e endereço
  viram marcadores, itens/totais/cidade/UF ficam, o link do pedido deixa de funcionar — e excluir
  um inscrito da newsletter. Detalhes em `docs/seguranca/retencao-de-dados.md`.

## Pendências

- **E-mail transacional:** nenhum e-mail é enviado ainda (confirmação de pedido, newsletter,
  respostas LGPD). Depende de escolher um provedor de e-mail.
- **SEC-10 — confirmação dupla (double opt-in) da newsletter:** hoje a inscrição vale assim que o
  formulário é enviado, então alguém pode inscrever o e-mail de outra pessoa. Fica em aberto até
  existir o provedor de e-mail: gravar a inscrição como pendente, enviar um link de confirmação
  com token aleatório (só o hash no banco, validade curta) e só enviar novidades após a
  confirmação; inscrições pendentes não confirmadas são apagadas após alguns dias.
- **Rate limit compartilhado** quando houver mais de uma instância (ver abaixo).

## Rate limit

Em memória, por instância (`src/server/security/rate-limit.ts`). Suficiente para uma instância;
com várias instâncias/serverless, trocar por um armazenamento compartilhado (Redis/Upstash)
mantendo a assinatura `rateLimit()`.
