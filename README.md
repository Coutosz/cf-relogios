# CF Relógios — e-commerce premium de relógios

Loja virtual completa para uma relojoaria brasileira (pt-BR, BRL), com identidade visual própria
— direção *relojoaria técnica*: tipografia larga, dados em fonte mono, modo claro e escuro e fotos 3D
padronizadas —, checkout com **10% de desconto no PIX**
calculado e validado no servidor, pagamento hospedado no **Mercado Pago** e painel administrativo protegido.

> **Ambiente de demonstração.** Produtos, preços, fretes e fotos deste repositório são **ilustrativos**:
> as imagens são renders 3D originais (sem marcas de terceiros) e os dados da empresa aparecem como
> `PREENCHER` até serem fornecidos. Nada foi inventado como se fosse real.

<p align="center">
  <img src="docs/img/home-escuro.webp" alt="Página inicial no modo escuro: o relógio Ébano em tela cheia, com preço no PIX e no cartão" width="100%">
</p>

| Catálogo · modo claro | Produto · modo escuro |
|---|---|
| ![Catálogo no modo claro, com filtros de coleção e preço](docs/img/catalogo-claro.webp) | ![Página do relógio Ébano com fotos, giro 360° e preços](docs/img/produto-escuro.webp) |

<p align="center">
  <img src="docs/img/celular-home.webp" alt="Página inicial no celular" width="260">
  &nbsp;
  <img src="docs/img/celular-produto.webp" alt="Página de produto no celular, modo claro" width="260">
</p>

## Destaques

- **Regra do PIX no servidor** — 10% (configurável) aplicado uma única vez sobre os produtos elegíveis, sem
  incidir no frete por padrão e sem acumular com cupons (vale o maior desconto, salvo configuração).
  O total é recalculado a partir do banco antes de criar o pedido e de novo antes da cobrança.
- **Pagamento seguro** — Mercado Pago Checkout Pro (o cartão nunca passa pela loja), webhook com assinatura
  HMAC verificada, consulta do pagamento na API do provedor, conferência de valor/moeda/meio, idempotência
  e prevenção de cobrança duplicada.
- **Estoque consistente** — reserva atômica na criação do pedido, liberação exatamente uma vez em expiração,
  recusa ou cancelamento; pagamento tardio é reconciliado e sinalizado para revisão.
- **Painel administrativo** — produtos, variantes, imagens (upload validado e reprocessado), categorias,
  pedidos com transições de status validadas, cupons, frete por UF, configurações do PIX, LGPD, newsletter
  e trilha de auditoria. Autorização no servidor em todas as páginas, ações e rotas.
- **Segurança** — CSP com nonce por requisição, cabeçalhos de segurança, sessões com token aleatório guardado
  só como hash, Argon2id, limites de tentativas, validação com Zod em toda entrada, uploads re-encodados,
  inventário automatizado de rotas e ações. Detalhes em [`docs/seguranca`](docs/seguranca/README.md).
- **Busca na Shopee com IA (opcional)** — quando o catálogo não tem o relógio, o Claude interpreta o pedido,
  a loja consulta a API oficial de afiliados da Shopee e mostra opções com link de afiliado e aviso claro de
  quem vende (CDC). A IA só escolhe entre dados reais da Shopee; nada é inventado. Detalhes em
  [`docs/afiliados.md`](docs/afiliados.md).
- **LGPD** — coleta mínima, consentimento explícito na newsletter, canal do titular (`/seus-dados`),
  política de privacidade fiel ao que o código faz, retenção e resposta a incidentes documentadas.
- **Experiência** — vitrine no padrão do grande varejo (hero em tela cheia, prateleira com rolagem, faixa de
  campanha), modo claro/escuro sem piscar (cookie lido no servidor), giro 360° do relógio, animações em CSS que
  respeitam `prefers-reduced-motion`, View Transitions, zoom de galeria acessível por teclado, sons sutis
  sintetizados (desligados por padrão), formulários que funcionam sem JavaScript e acessibilidade AA verificada
  com axe-core.

## Tecnologias

| Camada | Escolha |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Server Actions, `proxy.ts`) + React 19 |
| Linguagem | TypeScript (strict) |
| Estilo | Tailwind CSS v4 com tokens próprios (`light-dark()`) · fontes self-hosted: Syncopate (títulos), Archivo (texto), JetBrains Mono (preços e referências) |
| Dados | PostgreSQL via Drizzle ORM · PGlite (Postgres embutido) no desenvolvimento |
| Validação | Zod (compartilhado entre cliente e servidor) |
| Pagamentos | Mercado Pago Checkout Pro (REST) + dublê de testes local |
| IA | Claude (SDK oficial da Anthropic, saída estruturada) + Shopee Affiliate Open API |
| Imagens | sharp (uploads) · Blender (renders ilustrativos, pipeline em `tools/render`) |
| Testes | Vitest (unitários e integração com banco em memória) · Playwright (ponta a ponta) |

## Estrutura

```
src/
  app/(store)/        páginas da loja (home, catálogo, produto, sacola, checkout, pedido, institucionais)
  app/admin/          painel administrativo
  app/api/            webhook do Mercado Pago, cron de expiração, newsletter
  components/         brand · ui (design system) · store · sound · admin
  config/store.ts     identificação do fornecedor (PREENCHER)
  content/legal/      textos legais
  lib/                código puro compartilhado (preços, dinheiro, CPF/CEP, carrinho, schemas)
  server/             código exclusivo do servidor (db, auth, catálogo, carrinho, checkout, pagamentos, admin, afiliados)
  proxy.ts            CSP com nonce + proteção otimista do /admin
drizzle/              migrações SQL
scripts/              migrate · seed · create-admin
tests/                unit · e2e · helpers
tools/render/         pipeline Blender das fotos e geração da marca
docs/                 arquitetura · pagamentos · segurança · design system · fotografia
.claude/agents/       definições dos agentes especialistas usados no desenvolvimento
```

## Rodando localmente

Requisitos: Node.js 22.12+ (sem banco de dados para instalar — o PGlite roda embutido).

```bash
npm install
cp .env.example .env.local          # ajuste: PAYMENT_PROVIDER=fake para testar o fluxo completo
npm run db:setup                    # migrações + catálogo ilustrativo
npm run admin:create -- --email voce@exemplo.com   # cria o administrador (senha pedida no terminal)
npm run dev                         # http://localhost:3000  ·  painel em /admin
```

Com `PAYMENT_PROVIDER=fake`, o checkout leva a uma página de pagamento **de teste** (bloqueada em produção)
onde é possível aprovar, recusar ou deixar o pagamento pendente.

### Qualidade

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # Vitest
npm run test:e2e    # Playwright (sobe `next dev` na porta 3210 com banco próprio, apagado a cada execução)
```

## Variáveis de ambiente

Veja [`.env.example`](.env.example) — nenhum valor real fica no repositório.

| Variável | Para quê |
|---|---|
| `SITE_URL` | Origem pública HTTPS da loja (retorno do pagamento, webhook, SEO) |
| `DATABASE_URL` | PostgreSQL de produção (`sslmode=verify-full`); vazio = PGlite local |
| `DEMO_MODE` | Mostra o aviso de catálogo ilustrativo |
| `PAYMENT_PROVIDER` | `none` · `fake` (só local) · `mercadopago` |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `MERCADOPAGO_SANDBOX` | Credenciais e modo do Mercado Pago |
| `CRON_SECRET` | Protege `/api/cron/expire-orders` |
| `UPLOAD_DIR` | Pasta das imagens enviadas pelo painel |
| `TRUSTED_PROXY_HOPS` | Quantos proxies seus ficam na frente da aplicação (limites por IP) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Opcional: cria o primeiro admin no seed |
| `AFFILIATE_ASSISTANT`, `ANTHROPIC_API_KEY`, `SHOPEE_AFFILIATE_APP_ID`, `SHOPEE_AFFILIATE_SECRET`, `AFFILIATE_ASSISTANT_DAILY_LIMIT` | Opcional: busca na Shopee com link de afiliado ([`docs/afiliados.md`](docs/afiliados.md)) |

## Publicação

Resumo (detalhes e checklist em [`docs/seguranca/README.md`](docs/seguranca/README.md) e
[`docs/pagamentos.md`](docs/pagamentos.md)):

1. Provisionar um PostgreSQL gerenciado e definir `DATABASE_URL`.
2. Definir as variáveis de produção (`SITE_URL` em HTTPS, segredos, credenciais do Mercado Pago, `DEMO_MODE=false`).
3. `npm run build`, `npm run db:migrate` e `npm run admin:create` contra o banco de produção.
4. Configurar o webhook no painel do Mercado Pago para `https://SEU-DOMINIO/api/webhooks/mercadopago`.
5. Agendar `POST /api/cron/expire-orders` com `Authorization: Bearer $CRON_SECRET`.
6. Uploads do painel: usar disco persistente (`UPLOAD_DIR`) ou adaptar `src/server/media/storage.ts` para um
   armazenamento de objetos em plataformas serverless.

## Como foi construído

O projeto foi desenvolvido com o Claude Code coordenando agentes especializados, cada um com área de arquivos
própria para evitar conflitos (definições em [`.claude/agents`](.claude/agents)):
**Creative Director** (marca, design, animação, fotografia), **Full-Stack Engineer** (arquitetura, checkout,
pagamentos, admin), **Security Engineer** (auditoria e correções) e **QA Engineer** (testes ponta a ponta,
responsividade, acessibilidade).

## Licença

Código disponibilizado para avaliação de portfólio. A marca CF Relógios e as imagens são de uso exclusivo do
proprietário.
