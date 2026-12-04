# CF Relógios — guia do projeto

@AGENTS.md

E-commerce premium de relógios (pt-BR, BRL). Next.js 16 (App Router) + TypeScript strict + Tailwind v4 +
Drizzle ORM sobre PostgreSQL (PGlite embutido no desenvolvimento) + Zod + Vitest + Playwright.

## Comandos
- `npm run dev` — servidor de desenvolvimento (http://localhost:3000)
- `npm run db:setup` — aplica migrações e popula o catálogo ilustrativo
- `npm run db:generate` — gera migração SQL após alterar `src/server/db/schema.ts`
- `npm run admin:create -- --email x@y.com` — cria/redefine administrador (senha via prompt ou ADMIN_PASSWORD)
- `npm run typecheck` · `npm run lint` · `npm test` · `npm run test:e2e`

## Arquitetura
```
src/
  app/                 rotas (loja, /admin, /api)
  components/          UI (brand/, ui/, store/, admin/)
  config/store.ts      dados do fornecedor (PREENCHER até receber dados reais)
  lib/                 código puro compartilhado (pricing, money, br, cart store, schemas)
  server/              código exclusivo do servidor (`server-only`)
    db/                schema + cliente (PGlite local / Postgres produção)
    auth/              senha argon2id, sessões admin, requireAdmin()
    catalog/           consultas do catálogo
    cart/              cotação autoritativa do carrinho
    checkout/          criação de pedido
    payments/          provedores de pagamento + webhooks
    security/          rate limit, crypto
  proxy.ts             CSP com nonce por requisição + redirecionamento otimista do /admin
scripts/               migrate, seed, create-admin
drizzle/               migrações SQL geradas
tools/render/          pipeline Blender das fotos ilustrativas
docs/                  documentação (segurança, LGPD, fotografia, deploy)
```

## Regras inegociáveis
- **Servidor é a fonte da verdade** para preços, descontos, frete, estoque e totais. O cliente guarda só ids e quantidades.
- **Dinheiro em centavos (inteiros)**; percentuais em basis points (1000 = 10%).
- **PIX 10%** configurável: aplicado uma vez sobre produtos elegíveis, sem frete por padrão, sem acumular com cupom
  (vale o maior) salvo configuração; revalidado no servidor antes de criar a cobrança.
- **Admin**: `requireAdmin()` no topo de toda página, server action e route handler do admin.
- **Nada inventado**: sem CNPJ, endereço, prazos, garantias, especificações técnicas, depoimentos ou avaliações fictícias.
  Use `PREENCHER` (`src/config/store.ts`). Produtos e fotos do seed são ilustrativos (`DEMO_MODE`).
- **Segredos** só em variáveis de ambiente; nunca em código, logs ou bundles do cliente.
- Acessibilidade AA, `prefers-reduced-motion` respeitado, sons desativados por padrão.
- Esta versão do Next.js tem mudanças incompatíveis: consulte `node_modules/next/dist/docs/` antes de usar uma API.

## Propriedade de arquivos (evita conflitos entre agentes)
| Área | Dono |
|---|---|
| `src/app/(store)/**`, `src/components/{brand,ui,store}/**`, `src/app/globals.css`, `src/app/layout.tsx`, `public/**`, `tools/render/**`, `docs/fotografia.md` | creative-director |
| `src/server/**` (exceto o que for combinado), `src/app/api/**`, `src/app/admin/**`, `src/components/admin/**`, `src/content/**`, `scripts/**`, `drizzle/**`, testes unitários | fullstack-engineer |
| `docs/seguranca/**`, correções de segurança pontuais | security-engineer |
| `tests/e2e/**`, `playwright.config.ts` | qa-engineer |
| `src/lib/**`, `src/proxy.ts`, `next.config.ts`, `CLAUDE.md` | lead (alterações combinadas) |
