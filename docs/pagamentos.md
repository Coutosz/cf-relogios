# Pagamentos — Mercado Pago Checkout Pro

A loja usa o **Checkout Pro** do Mercado Pago via API REST (sem SDK): o cliente é redirecionado
para o ambiente do Mercado Pago, paga com PIX ou cartão e volta para a página do pedido.
A loja **nunca** recebe dados de cartão. O fluxo interno (idempotência, estoque, revisão) está em
[arquitetura.md](./arquitetura.md).

Código: `src/server/payments/` (`mercadopago.ts`, `signature.ts`, `webhook.ts`, `core.ts`,
`status.ts`, `fake.ts`) e `src/app/api/webhooks/mercadopago/route.ts`.

## Variáveis de ambiente

| Variável | Uso |
| --- | --- |
| `PAYMENT_PROVIDER` | `mercadopago` (real/sandbox), `fake` (dublê local, bloqueado em produção) ou `none` |
| `MERCADOPAGO_ACCESS_TOKEN` | Access Token da aplicação (teste ou produção). Só no servidor |
| `MERCADOPAGO_WEBHOOK_SECRET` | “Assinatura secreta” dos Webhooks da aplicação |
| `MERCADOPAGO_SANDBOX` | `true` força o modo teste (usa `sandbox_init_point` e marca o pedido como teste). Também é ativado se o token começar com `TEST-` |
| `SITE_URL` | Origem pública HTTPS. Usada em `back_urls`, `notification_url` e SEO |
| `CRON_SECRET` | Protege `POST /api/cron/expire-orders` |

O checkout só fica disponível com `PAYMENT_PROVIDER=mercadopago` **e** token **e** segredo do
webhook configurados (`getPaymentAvailability()`); caso contrário a loja mostra que o pagamento
online não está ativo.

## O que a loja envia ao Mercado Pago

`POST https://api.mercadopago.com/checkout/preferences` com `Authorization: Bearer <token>` e
`X-Idempotency-Key: <chave de idempotência gerada para o pedido>`:

- **um item**: `id = CF-000123`, `title = "Pedido CF-000123 — CF Relógios"`, `quantity = 1`,
  `currency_id = BRL`, `unit_price = total do pedido` (já com frete e descontos);
- `external_reference = <id do pedido>` (UUID) — é por ele que o webhook encontra o pedido;
- `back_urls` (success/pending/failure) → `/pedido/{id}?t={token}`;
- `notification_url = {SITE_URL}/api/webhooks/mercadopago` e `auto_return = approved` —
  **somente** quando `SITE_URL` é HTTPS público (o Mercado Pago não aceita localhost);
- `payment_methods.excluded_payment_types`:
  - pedido PIX: `credit_card`, `debit_card`, `ticket`, `prepaid_card`, `atm`;
  - pedido cartão: `bank_transfer`, `ticket`, `atm`;
- `payment_methods.installments`: cartão = `maxInstallments` das configurações (1 a 24; vazio = 1);
  PIX = 1. `default_installments = 1`;
- `expires = true`, `expiration_date_from = agora`, `expiration_date_to = expiresAt do pedido`.

Dados pessoais do comprador (CPF, endereço, telefone) **não** são enviados.

## Webhook

Endpoint: `POST {SITE_URL}/api/webhooks/mercadopago`

1. Sem `data.id` na query (formato IPN legado `?topic=…&id=…`) → `200 {status: "ignored"}`.
2. Valida `x-signature` (`ts=…,v1=…`): manifesto `id:{data.id};request-id:{x-request-id};ts:{ts};`
   (partes ausentes são omitidas; `data.id` alfanumérico vai para minúsculas), HMAC-SHA256 hex
   com o segredo, comparação em tempo constante. `ts` aceito em segundos ou milissegundos, com
   tolerância de 10 minutos. Falha → `401`.
3. Tipo diferente de `payment` → `200 ignored`.
4. `GET https://api.mercadopago.com/v1/payments/{id}` — o corpo da notificação nunca é usado.
   Pagamento inexistente → `200 ignored`.
5. `applyPaymentUpdate()` → `200 {status: "applied" | "duplicate" | "ignored"}`.
6. Erro de rede/banco → `500` (o Mercado Pago tenta de novo). Provedor não configurado → `503`.

Nada de token, segredo, e-mail ou CPF é registrado em log.

## Configuração — sandbox (teste)

1. Em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app), crie a aplicação
   (produto **Checkout Pro**) e copie as **credenciais de teste** (Access Token).
2. Crie as **contas de teste** (vendedor e comprador) na própria aplicação.
3. A loja precisa de uma URL **HTTPS pública** para receber notificações (por exemplo, um túnel
   HTTPS apontando para o servidor local). Defina `SITE_URL` com essa URL.
4. Em **Webhooks → Configurar notificações**, cadastre `{SITE_URL}/api/webhooks/mercadopago`,
   marque o evento **Pagamentos** e copie a **assinatura secreta**.
5. `.env.local`:
   ```
   PAYMENT_PROVIDER=mercadopago
   MERCADOPAGO_ACCESS_TOKEN=<access token de teste>
   MERCADOPAGO_WEBHOOK_SECRET=<assinatura secreta>
   MERCADOPAGO_SANDBOX=true
   SITE_URL=https://<sua-url-publica>
   ```
6. Faça um pedido em janela anônima, logado no Mercado Pago com o **comprador de teste**.

### Cartões de teste (documentação oficial)

| Bandeira | Número | CVV | Validade |
| --- | --- | --- | --- |
| Mastercard (crédito) | 5480 8328 0103 3311 | 123 | 11/30 |
| Visa (crédito) | 4235 6477 2802 5682 | 123 | 11/30 |
| American Express (crédito) | 3753 651535 56885 | 1234 | 11/30 |
| Elo (débito) | 5067 7667 8388 8311 | 123 | 11/30 |

O **nome do titular** define o resultado: `APRO` aprovado, `CONT` pendente, `OTHE` recusado
(erro geral), `FUND` saldo insuficiente, `SECU` código de segurança inválido, `EXPI` validade,
`FORM` erro de formulário, `CALL` autorização. Para `APRO`/`OTHE` a documentação usa o CPF de
teste 123.456.789-09.

Roteiro mínimo:
- cartão `APRO` → pedido `paid`;
- cartão `OTHE` → pedido `cancelled` e estoque devolvido;
- cartão `CONT` → continua `pending_payment`;
- PIX → fica pendente (a documentação diz que meios offline ficam “pendente” no teste);
- reenviar a mesma notificação (painel → histórico de notificações) → resposta `duplicate`;
- pedido expirado + pagamento aprovado depois → pedido `paid` com estoque re-reservado ou em revisão.

Sem credenciais, use o dublê local: `PAYMENT_PROVIDER=fake` e a página
`/pagamento-teste/{id}?t={token}` (aviso “AMBIENTE DE TESTE — nenhum valor é cobrado”).

## Configuração — produção

1. Ative as **credenciais de produção** da aplicação seguindo o processo do painel do Mercado Pago.
2. Cadastre o webhook de **produção** com a URL definitiva e copie a assinatura secreta.
3. Ambiente:
   ```
   NODE_ENV=production
   PAYMENT_PROVIDER=mercadopago
   MERCADOPAGO_ACCESS_TOKEN=<access token de produção>
   MERCADOPAGO_WEBHOOK_SECRET=<assinatura secreta de produção>
   MERCADOPAGO_SANDBOX=false
   SITE_URL=https://www.<dominio>
   CRON_SECRET=<aleatório, ≥ 24 caracteres>
   ```
4. Agende `POST /api/cron/expire-orders` (ex.: a cada 10 min) com
   `Authorization: Bearer <CRON_SECRET>`. Sem o cron, a expiração continua acontecendo de forma
   preguiçosa nas visitas.
5. Faça uma compra real de valor baixo e estorne pelo painel do Mercado Pago para validar o fluxo
   completo, inclusive o estorno chegando como `refunded`.
6. Estornos e cancelamentos de pagamento são feitos **no Mercado Pago**; no painel da loja o
   status `refunded` só registra o que já foi feito lá.

## Confirmado × não confirmado na documentação oficial

Verificado em 2026-12-04 nas páginas de desenvolvedores do Mercado Pago (referência de
preferências, webhooks, credenciais, meios de pagamento, testes do Checkout Pro) e no validador
de assinatura do SDK oficial para Node.

**Confirmado**
- Endpoint `POST /checkout/preferences` com Bearer; campos `items` (`id`, `title`, `quantity`,
  `currency_id`, `unit_price`), `back_urls`, `auto_return: "approved"`, `notification_url`,
  `external_reference`, `payment_methods.excluded_payment_types`, `payment_methods.installments`
  (máximo de parcelas; a API recusa fora de 1–36), `expires`, `expiration_date_from/to` (ISO 8601).
- `notification_url` precisa ser HTTPS (sem localhost) e tem precedência sobre a URL configurada
  em Suas integrações.
- “Dinheiro em conta” **não pode ser excluído** dos meios de pagamento — por isso a checagem de
  meio do PIX no servidor e o fluxo de revisão.
- Webhook: cabeçalho `x-signature` com `ts` e `v1`; manifesto
  `id:[data.id_url];request-id:[x-request-id_header];ts:[ts_header];` com `data.id` da query;
  omitir valores ausentes; `data.id` alfanumérico em minúsculas; HMAC-SHA256 em hexadecimal com a
  assinatura secreta; o SDK compara em tempo constante e responde 401 em assinatura inválida.
- Responder `200`/`201`; o Mercado Pago espera 22 s e reenvia a cada 15 min se não houver resposta.
- Corpo da notificação de pagamento: `type: "payment"`, `action`, `data.id`; detalhes devem ser
  obtidos em `GET /v1/payments/{id}`.
- O Access Token de teste começa com `APP_USR` (página de credenciais atual); contas de teste
  ficam na aplicação.
- Cartões e nomes de titular de teste listados acima.
- PIX aparece como `payment_method_id = "pix"`; `bank_transfer` é um `payment_type_id` da API
  de pagamentos.

**Não confirmado (validar no sandbox antes de produção)**
- Se as notificações enviadas para a `notification_url` da preferência trazem `x-signature`
  (a documentação afirma isso para os Webhooks configurados em Suas integrações). Se chegarem sem
  assinatura, o webhook responde 401: nesse caso, remova `notification_url` de
  `buildPreferenceBody` e use só a URL cadastrada no painel.
- Valor da tolerância de `ts` (o SDK tem opção de tolerância, a documentação não define um valor;
  a loja usa 10 min) e se `ts` vem em segundos ou milissegundos (os exemplos mostram os dois; a
  loja aceita ambos).
- Lista completa de `payment_type_id` aceitos em `excluded_payment_types`
  (consultar `GET /v1/payment_methods` com o token da conta) e se excluir `bank_transfer` remove
  o PIX do Checkout Pro.
- Uso de `sandbox_init_point` com as credenciais de teste atuais (`APP_USR`): a página de testes
  não menciona. O prefixo `TEST-` é de credenciais antigas; a loja usa `MERCADOPAGO_SANDBOX=true`.
- Comportamento do PIX no sandbox (a página do Checkout Pro diz que fica pendente; outra página
  do Checkout API diz que aprova automaticamente).
- Lista completa de `status`/`status_detail` (a referência mostra só exemplos). A loja mapeia
  `approved`, `pending`, `in_process`, `authorized`, `in_mediation`, `rejected`, `cancelled`,
  `refunded` e `charged_back`; qualquer outro é ignorado (resposta `200 ignored`, pedido inalterado).
- `source_news=webhooks` na `notification_url` (só `source_news=ipn` está documentado; a loja não usa).

## Pendências

- Validar no sandbox os itens “não confirmados” acima.
- Envio de e-mails (confirmação do pedido, envio, respostas LGPD) — ainda não implementado.
- Conciliação ao voltar do Mercado Pago (consultar o `payment_id` da `back_url` na página do
  pedido) como reforço caso uma notificação se perca.
- Rate limit em memória: trocar por armazenamento compartilhado se houver várias instâncias.
- Parcelamento: definir `maxInstallments` e se haverá parcelas sem juros (configuração na conta
  Mercado Pago) e atualizar a página “Formas de Pagamento”.
- Documentação fiscal da venda (pessoa física, sem CNPJ): confirmar com contador.
