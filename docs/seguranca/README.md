# Segurança — CF Relógios

Resumo do modelo de ameaças, dos controles que existem no código e do que precisa ser feito
antes e depois de colocar a loja no ar. Última revisão: auditoria da fase 4 (2026-12-04).

> Este documento descreve controles técnicos. **Não é** certificação, laudo nem declaração de
> conformidade com a LGPD ou com qualquer norma. Itens marcados como **confirmar** dependem de
> verificação com contador, assessoria jurídica ou com o provedor contratado.

Documentos relacionados:
[incidentes.md](./incidentes.md) (resposta a incidentes) ·
[retencao-de-dados.md](./retencao-de-dados.md) (guarda e eliminação) ·
[../arquitetura.md](../arquitetura.md) · [../pagamentos.md](../pagamentos.md)

## 1. Modelo de ameaças (resumo)

**O que protegemos**

| Ativo | Onde | Por quê |
| --- | --- | --- |
| Dados pessoais de clientes: nome, e-mail, celular, **CPF**, endereço | `orders` | Vazamento expõe titulares (LGPD art. 46 e 48) |
| Integridade de pedidos e pagamentos (valor, meio, situação) | `orders`, `payment_events` | Fraude: pedido “pago” sem dinheiro, desconto PIX indevido |
| Estoque | `product_variants` | Reservas abusivas bloqueiam vendas |
| Contas do painel | `admin_users`, `admin_sessions` | Quem entra no painel vê todos os pedidos |
| Segredos (token e assinatura do Mercado Pago, `CRON_SECRET`, `DATABASE_URL`) | variáveis de ambiente | Permitem cobrar, consultar pagamentos ou ler o banco |
| Inscritos na newsletter e solicitações LGPD | `newsletter_subscribers`, `data_subject_requests` | Dados pessoais e prova de consentimento |

**Quem pode atacar**

- Visitante anônimo ou robô: chama server actions e rotas diretamente (sem passar pela interface),
  tenta forçar senha, abusar de formulários, reservar estoque, adivinhar links de pedido.
- Fraudador de pagamento: forja notificações de webhook, paga valor menor, paga pedido PIX com cartão.
- Pessoa da equipe (`staff`) tentando ações reservadas à dona (`owner`).
- Quem obtiver acesso a logs, backups ou ao repositório (o repositório no GitHub é **público**).
- Provedor terceiro comprometido ou indisponível (hospedagem, banco, Mercado Pago, ViaCEP).

**Fronteiras de confiança**: navegador → servidor (tudo que vem do cliente é validado; preços,
estoque e totais são recalculados no servidor); Mercado Pago → webhook (só a assinatura e a
consulta à API valem, o corpo da notificação não); proxy/plataforma → aplicação (cabeçalho
`X-Forwarded-For`, ver `TRUSTED_PROXY_HOPS`).

## 2. Controles implementados

| Tema | Controle | Onde |
| --- | --- | --- |
| Segredos | Só em variáveis de ambiente; `.env*` no `.gitignore` (exceto `.env.example`, sem valores); validação com Zod que mostra só o **nome** da variável inválida; nada de `NEXT_PUBLIC_*` | `src/server/env.ts`, `.gitignore`, teste `tests/unit/security/inventory.test.ts` |
| Produção “falha fechada” | Sem `DATABASE_URL` não sobe; `PAYMENT_PROVIDER=fake` recusado; com Mercado Pago exige `SITE_URL` HTTPS pública | `src/server/env.ts`, `tests/unit/security/env.test.ts` |
| Login do painel | argon2id (19 MiB, 2 iterações); limite por IP (20/15 min) e por e-mail (5/15 min); erro genérico; verificação com hash fictício para e-mail inexistente | `src/server/admin/auth-actions.ts`, `src/server/auth/password.ts` |
| Sessão | Token aleatório de 256 bits no cookie (`HttpOnly`, `SameSite=Strict`, `Secure` e prefixo `__Host-` em produção), só o SHA-256 no banco, validade de 8 h, sessões apagadas ao redefinir senha | `src/server/auth/session.ts`, `scripts/create-admin.ts` |
| Autorização | `requireAdmin()` em toda página, layout, server action e rota do painel; `requireOwner()` para configurações, auditoria e ações destrutivas; o `proxy.ts` só redireciona (UX) | `src/server/auth/session.ts`; teste que **enumera** todas as ações exportadas: `tests/unit/security/inventory.test.ts` e `tests/unit/admin/admin.test.ts` |
| Auditoria | `admin_audit_log` (quem, ação, entidade, quando — sem dados pessoais) | `src/server/auth/session.ts` |
| IDOR em pedidos | `/pedido/{uuid}?t={token}`: token de 256 bits, banco guarda só o SHA-256, comparação em tempo constante, mesma resposta para “não existe” e “token errado”, dados mascarados | `src/server/orders/public.ts` |
| Validação de entrada | Zod em checkout, carrinho, newsletter, LGPD e formulários do painel; ids ligados (`bind`) revalidados no servidor | `src/lib/checkout/schema.ts`, `src/lib/cart/types.ts`, `src/server/**/actions.ts` |
| SQL | Só Drizzle parametrizado; `LIKE` com `\`, `%` e `_` escapados nas buscas | `src/server/catalog/queries.ts`, páginas do painel |
| XSS | React escapa a saída; único `dangerouslySetInnerHTML` é o JSON-LD do produto, com `<` escapado | `src/app/(store)/relogios/[slug]/page.tsx` |
| CSP | Nonce novo por requisição + `'strict-dynamic'`, sem `'unsafe-eval'` em produção, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`. Todas as páginas são renderizadas por requisição (necessário para o nonce) | `src/proxy.ts`, `tests/unit/security/proxy.test.ts` |
| Cabeçalhos | HSTS (produção), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, COOP; `no-store` + `noindex` em `/admin`, `/pedido`, `/checkout`, `/pagamento-teste`, `/newsletter/cancelar`; sem `X-Powered-By` | `next.config.ts`, `src/proxy.ts` |
| CORS | Nenhuma rota envia `Access-Control-Allow-Origin` (negado por padrão) | — |
| CSRF | Server actions: verificação de origem do Next.js + cookie `SameSite=Strict`; upload do painel: `Origin` igual à origem de `SITE_URL` + cookie `SameSite=Strict`; rotas que mudam estado exigem segredo (cron), assinatura (webhook) ou token aleatório (descadastro, só por `POST`) | `src/app/api/admin/products/[id]/images/route.ts` |
| Pagamentos | Webhook: HMAC-SHA256 em tempo constante, `ts` com tolerância de 10 min, pagamento **buscado de novo na API**; valor (centavos), moeda (BRL), meio (PIX) e referência conferidos; idempotência por índice único `(provider, payment_id, status)` na mesma transação; segundo pagamento aprovado vira revisão (cobrança duplicada); nenhum dado de cartão passa pela loja | `src/server/payments/**`, `src/app/api/webhooks/mercadopago/route.ts` |
| Dublê de pagamento | `/pagamento-teste` responde 404 em produção; pedido precisa ser do provedor `fake` e o token conferido | `src/server/payments/fake-checkout.ts` |
| Cron | `Authorization: Bearer ${CRON_SECRET}` comparado em tempo constante; 503 sem segredo | `src/app/api/cron/expire-orders/route.ts` |
| Uploads | Rota própria `POST /api/admin/products/{id}/images` com limite de corpo de 5 MB + margem (Content-Length e stream contado); server actions no limite padrão de 1 MB. Decodificação com sharp (JPEG/PNG/WebP, ≤ 5 MB, ≤ 50 MP), reencode WebP sem EXIF/GPS, nome aleatório, sem SVG; servidos com caminho em lista de permissão, `nosniff`, `CSP: default-src 'none'; sandbox` | `src/app/api/admin/products/[id]/images/route.ts`, `src/server/media/storage.ts`, `src/app/media/[...path]/route.ts` |
| Limite de tentativas | Login, checkout, cotação, cupons inválidos (15 por IP/15 min; depois o código é ignorado), CEP, newsletter, LGPD, descadastro, dublê. Até 2 pedidos aguardando pagamento por e-mail/CPF. IP lido da direita do `X-Forwarded-For` (`TRUSTED_PROXY_HOPS`), IPv6 agrupado por /64, número de chaves limitado | `src/server/security/rate-limit.ts`, `tests/unit/security/rate-limit.test.ts` |
| Logs | Erros registram só nome do erro/HTTP status; tokens, segredos, e-mail e CPF não são logados pelo código da loja (ver risco residual R6) | `src/server/checkout/actions.ts`, `src/server/payments/webhook.ts` |
| Seed de demonstração | Bloqueado com `NODE_ENV=production` **ou** `DEMO_MODE=false` (salvo `ALLOW_DEMO_SEED=true`) | `scripts/seed.ts` |

### Superfície exposta (inventário)

Server actions são endpoints HTTP públicos, mesmo que nenhum botão as chame. O teste
`tests/unit/security/inventory.test.ts` falha quando aparece um arquivo novo com `"use server"`
ou um `route.ts` novo — revise-o e atualize a lista.

| Endpoint | Proteção |
| --- | --- |
| `src/server/cart/actions.ts` (`getCartQuote`, `lookupCep`) | Zod, limite por IP |
| `src/server/checkout/actions.ts` (`placeOrder`, `getPaymentAvailability`) | Zod, limite por IP, recálculo no servidor |
| `src/server/lgpd/actions.ts` (`subscribeNewsletter`, `submitDataRequest`) | Zod, consentimento explícito, honeypot, limite por IP |
| `src/server/payments/fake-actions.ts` | Só fora de produção, token do pedido, limite por IP |
| `src/server/affiliate/actions.ts` (`askAssistant`) | Desligada sem `AFFILIATE_ASSISTANT=true` e as chaves; texto ≤ 300 caracteres, nunca guardado nem registrado; limite por IP (6/10 min) e por dia na loja; saída da IA em JSON validado; só links `https` da Shopee e fotos dos servidores de imagem dela ([`docs/afiliados.md`](../afiliados.md)) |
| `src/server/admin/auth-actions.ts` | Limite por IP e por e-mail, argon2id |
| `src/server/admin/*-actions.ts` (demais) | `requireAdmin()` / `requireOwner()` antes de qualquer leitura de dados |
| `POST /api/admin/products/{id}/images` | `Origin` = `SITE_URL`, `requireAdmin()`, só multipart, corpo ≤ 5 MB + margem |
| `POST /api/webhooks/mercadopago` | Assinatura HMAC + consulta à API |
| `GET/POST /api/cron/expire-orders` | Bearer `CRON_SECRET` |
| `GET/POST /api/newsletter/unsubscribe?token=…` | `GET` só redireciona para `/newsletter/cancelar` (não muda nada); `POST` cancela: token aleatório, limite por IP, resposta sempre igual |
| `GET /media/products/{nome}.webp` | Somente leitura, caminho estrito |

## 3. Checklist de produção

Marque cada item antes de vender de verdade. Nenhum item é feito automaticamente.

**HTTPS e domínio**
- [ ] Domínio com HTTPS válido (renovação automática). `SITE_URL=https://www.<dominio>` sem barra final.
- [ ] HSTS já é enviado em produção com `includeSubDomains; preload`. **Só peça inclusão** em
      hstspreload.org quando todos os subdomínios tiverem HTTPS; sem pedir, `preload` não tem efeito.
- [ ] `TRUSTED_PROXY_HOPS` conforme a infraestrutura: `1` para Vercel/Render/um nginx; `2` se houver
      Cloudflare (ou outro CDN) na frente. A aplicação **não** deve ser exposta diretamente à
      internet sem proxy (sem proxy, o IP do cliente não é confiável e os limites por IP enfraquecem).
      Confirmar no provedor como ele preenche `X-Forwarded-For` (**confirmar**).

**Segredos**
- [ ] Gerar valores novos e fortes (nunca reaproveitar os de desenvolvimento):
      `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` para
      `CRON_SECRET`.
- [ ] `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET` **de produção**, cadastrados só no
      painel de variáveis do provedor de hospedagem. `MERCADOPAGO_SANDBOX=false`.
- [ ] Ninguém cola segredos em issues, PRs, chats ou logs. O repositório é público: se um segredo
      for commitado, **trate como vazado** (ver [incidentes.md](./incidentes.md)) — apagar o commit não basta.
- [ ] Ativar *secret scanning* e *push protection* no GitHub e 2FA em GitHub, hospedagem, banco,
      Mercado Pago e e-mail da loja.

**Banco de dados**
- [ ] `DATABASE_URL` com `sslmode=verify-full` (confere o certificado). Nunca `sslmode=disable` ou
      `no-verify` fora da máquina local.
- [ ] Usuário do banco com privilégios mínimos para a aplicação; usuário separado para migrações, se o provedor permitir.
- [ ] Rodar só `npm run db:migrate` em produção. **Não** rodar `db:seed`/`db:setup` (bloqueado com `DEMO_MODE=false`).
- [ ] `DEMO_MODE=false` quando o catálogo real estiver cadastrado.

**Administração**
- [ ] Criar a conta da dona com `npm run admin:create -- --email … --role owner` (senha digitada no
      prompt, ≥ 12 caracteres, única, guardada em gerenciador de senhas). Contas de equipe com `--role staff`.
- [ ] Remover/desativar contas de teste; conferir `admin_users` antes do lançamento.

**Pagamentos e cron**
- [ ] Webhook de produção cadastrado no Mercado Pago apontando para `{SITE_URL}/api/webhooks/mercadopago`.
- [ ] Cron chamando `POST /api/cron/expire-orders` com `Authorization: Bearer <CRON_SECRET>` (ex.: a cada 10 min).
- [ ] Compra real de valor baixo + estorno para validar o fluxo (ver [pagamentos.md](../pagamentos.md)).
- [ ] Rotina de olhar pedidos “em revisão” (valor/meio divergente, pagamento duplicado, pagamento tardio).

**Infraestrutura**
- [ ] `UPLOAD_DIR` em volume persistente com backup (as fotos enviadas ficam fora de `/public`).
- [ ] **Backups** do banco: automáticos, criptografados, com retenção definida (ver
      [retencao-de-dados.md](./retencao-de-dados.md)) e **teste de restauração** documentado.
- [ ] **Rate limit em várias instâncias**: o limite atual é em memória, por instância. Em serverless
      ou com mais de uma instância, trocar o `store` de `src/server/security/rate-limit.ts` por um
      armazenamento compartilhado (Redis/Upstash), mantendo `rateLimit()`.
- [ ] **Logs**: definir onde ficam, quem acessa e por quanto tempo (o provedor pode registrar URLs
      completas, inclusive o `?t=` dos links de pedido). Ver retenção.
- [ ] **Dependências**: `npm audit --omit=dev` sem achados antes de cada deploy; atualizar Next.js,
      React, drizzle, sharp e pg ao sair correção de segurança (ativar Dependabot/Renovate).

## 4. Riscos residuais conhecidos

| Id | Risco | Mitigação atual / recomendação |
| --- | --- | --- |
| R1 | Reserva abusiva de estoque: pedidos não pagos seguram unidades até expirar | **Mitigado (SEC-09):** expiração padrão de 30 min (configurável), no máx. 2 pedidos aguardando pagamento por e-mail **ou** CPF, 8 pedidos/10 min por IP. Resta: quem varia e-mail, CPF e IP ainda reserva; limitar a quantidade por item conforme o estoque e acompanhar pedidos expirados |
| R2 | Limite em memória não é compartilhado entre instâncias | Ver checklist (Redis/Upstash) |
| R3 | Newsletter sem confirmação por e-mail (*double opt-in*): qualquer pessoa pode inscrever o e-mail de outra | **Em aberto (SEC-10)** até existir provedor de e-mail: implementar a confirmação antes do primeiro envio de e-mail marketing (ver `docs/arquitetura.md`, Pendências) |
| R4 | Descadastro por `GET`: filtros de e-mail que abrem links podem cancelar inscrições | **Resolvido (SEC-11):** o `GET` só mostra a página de confirmação; o `POST` cancela e aceita o um clique da RFC 8058. Ao implementar e-mails, enviar `List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click` |
| R5 | Sem eliminação automática de dados (pedidos não pagos, solicitações LGPD antigas) | Ver [retencao-de-dados.md](./retencao-de-dados.md) |
| R6 | Erros de banco não tratados são registrados pelo Next.js com a consulta e os **parâmetros** (podem conter e-mail/nomes) | Logs com acesso restrito e retenção curta; tratar e registrar só o nome do erro nas ações que manipulam dados pessoais |
| R7 | Token do pedido vai na URL (`?t=`): fica no histórico do navegador, em capturas de tela e possivelmente em logs de acesso do provedor | `Referrer-Policy` impede envio a outros sites; orientar o cliente a não compartilhar o link; retenção curta de logs |
| R8 | `style-src 'unsafe-inline'` na CSP (necessário para estilos inline de animação/imagem) | Scripts continuam presos ao nonce |
| R9 | Bloqueio por e-mail no login (5/15 min) permite que alguém atrase o acesso da dona | Aceito: protege contra força bruta. Em caso de ataque, aguardar a janela ou reiniciar a instância |
| R10 | Limite de corpo de 6 MB valia para **todas** as server actions (por causa do upload do painel) | **Resolvido (SEC-14):** upload em route handler com `requireAdmin()`, `Origin` e limite próprio; server actions de volta ao padrão de 1 MB |
| R11 | Mercado Pago em sandbox em produção marcaria pedidos como pagos sem dinheiro real | Checklist: `MERCADOPAGO_SANDBOX=false` e credenciais de produção; o painel mostra “modo de teste” em Configurações |
| R12 | `npm audit` (só desenvolvimento): `esbuild ≤ 0.24.2` via `drizzle-kit → @esbuild-kit/core-utils`. A falha é no servidor de desenvolvimento do esbuild (`serve`), que esse pacote não usa (só `transform`) | Adicionar em `package.json`: `"overrides": { "@esbuild-kit/core-utils": { "esbuild": "^0.25.0" } }`, rodar `npm install` e conferir `npx drizzle-kit generate` |
| R13 | Busca na Shopee (quando ligada): muitos IPs diferentes podem gastar créditos da IA | Limite diário da loja (`AFFILIATE_ASSISTANT_DAILY_LIMIT`, em memória por instância) + 6 buscas/10 min por IP; definir também um limite de gasto no Console da Anthropic ([`docs/afiliados.md`](../afiliados.md)) |

## 5. Como verificar

```bash
npm test                      # inclui tests/unit/security/** (inventário, CSP, env, rate limit)
npm audit --omit=dev          # dependências de produção
git log -p | grep -nE "APP_USR-|TEST-[0-9]|BEGIN .*PRIVATE KEY|postgres://[^:]+:[^@]+@"   # segredos no histórico
```

Cabeçalhos em produção (com o site no ar):

```bash
curl -sI https://www.<dominio>/ | grep -iE "content-security|strict-transport|x-frame|x-content|referrer|permissions"
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://www.<dominio>/api/cron/expire-orders   # 401
```
