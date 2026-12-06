# Busca na Shopee com link de afiliado

Quando o cliente busca um relógio que a loja não tem, aparece embaixo de "Nenhum relógio encontrado"
o bloco **"A gente procura na Shopee"**. O cliente descreve o relógio, e a loja mostra até 6 opções da
Shopee com o **link de afiliado** da loja. Se ele comprar, a loja recebe comissão da Shopee.

Vem **desligado**. Só aparece quando estiver configurado (veja "Como ligar").

## Como funciona

É um fluxo fixo com duas consultas à IA, não um robô que decide sozinho o que fazer:

1. **Claude (IA da Anthropic) lê o pedido** ("quero um digital preto até 200 reais") e devolve as
   palavras de busca, a faixa de preço e um resumo. Se não for um relógio, a busca para aí.
2. **A loja consulta a API oficial de afiliados da Shopee** com essas palavras e aplica a faixa de preço.
3. **Claude separa o que é relógio de verdade** entre os resultados (tira pulseira, caixa, bateria) e
   ordena. Ele só devolve os códigos dos produtos.

Tudo o que aparece na tela (nome, preço, foto, loja) vem da Shopee. A IA não escreve texto de produto,
então não tem como inventar característica, preço ou avaliação.

Código: `src/server/affiliate/` (fluxo, Shopee, Claude e a ação do formulário) e
`src/components/store/affiliate-assistant.tsx` (tela). Testes: `tests/unit/affiliate/`.

## O que o cliente vê (transparência, CDC)

Antes dos resultados aparece este aviso:

> **Vendido e entregue pela Shopee, não pela CF Relógios.** Preço, prazo, troca e garantia são da Shopee
> e do vendedor. Se você comprar pelo link, a CF Relógios ganha uma comissão. O preço para você é o mesmo.

Cada card mostra a etiqueta "Shopee", o preço do momento da busca e abre a Shopee em outra aba. O link leva
`rel="sponsored"`, a marcação que o Google pede para links pagos.

## Como ligar

1. **Conta de afiliado da Shopee:** cadastre-se em affiliate.shopee.com.br e espere a aprovação.
   Leia as regras do programa, para saber onde você pode divulgar e como.
2. **Chaves da Shopee:** no painel de afiliado, abra **Open API** e copie o **App ID** e o **Secret**.
3. **Chave da Anthropic:** em console.anthropic.com, crie uma conta, adicione créditos e gere uma
   **API key** em *API Keys*.
4. **Variáveis de ambiente** (na hospedagem ou no `.env.local`):
   ```
   AFFILIATE_ASSISTANT=true
   ANTHROPIC_API_KEY=...
   SHOPEE_AFFILIATE_APP_ID=...
   SHOPEE_AFFILIATE_SECRET=...
   AFFILIATE_ASSISTANT_DAILY_LIMIT=200
   ```
5. Reinicie a loja, busque algo que não existe no catálogo (ex.: "relógio digital") e teste.

> **Confira com a documentação da Shopee.** O código usa a consulta `productOfferV2` e os campos
> `itemId`, `productName`, `priceMin`, `priceMax`, `imageUrl`, `shopName` e `offerLink`, e assina cada
> pedido com `SHA256(AppId + Timestamp + Payload + Secret)`. A documentação completa só abre no painel
> depois da aprovação. Se algum nome mudou, a busca não mostra nada (ela falha fechada) e o ajuste fica
> em `src/server/affiliate/shopee.ts`.

## Custos

- **Shopee:** a API de afiliados não cobra.
- **Anthropic:** cobra por uso. Cada busca faz 2 chamadas ao modelo **Claude Opus 5.5**
  (US$ 4 por milhão de tokens de entrada e US$ 20 por milhão de saída), em esforço baixo e com textos
  curtos. Acompanhe o gasto real em console.anthropic.com → *Usage* e defina um limite de gasto lá.
- **Limites da loja:** 6 buscas a cada 10 minutos por visitante e `AFFILIATE_ASSISTANT_DAILY_LIMIT`
  buscas por dia na loja inteira (padrão 200).
- **Trocar de modelo:** o nome fica em `ASSISTANT_MODEL`, em `src/server/affiliate/claude.ts`.
  Um modelo menor, como o Claude Haiku 5.5 (`claude-haiku-5-5`), custa menos. Ele não aceita o
  `fallbacks` (modelo reserva quando a IA recusa um pedido): retire `betas` e `fallbacks` das duas
  chamadas se trocar.

## Privacidade e segurança

- O texto do cliente vai para a Anthropic (para entender o pedido) e só as palavras de busca vão para a
  Shopee. A loja **não guarda e não registra** esse texto, nem em log de erro. A política de privacidade
  já explica isso.
- O campo avisa: "Não escreva dados pessoais".
- O texto do cliente e os títulos da Shopee vão para a IA marcados como dados, e a IA só pode responder
  num formato fixo (JSON validado). Quem tentar "dar ordens" à IA só muda o que aparece para si mesmo, e
  sempre produtos reais da Shopee, filtrados de novo pela IA.
- Só entram links `https` de domínios `shopee.com.br`. Fotos só dos servidores de imagem da Shopee, e
  servidas pela própria loja (o navegador do cliente não fala com a Shopee até ele clicar).
- A chave da Anthropic e o Secret da Shopee ficam só em variáveis de ambiente, nunca no código.

## E a SHEIN?

A SHEIN Brasil **não oferece API nem feed de produtos** para afiliados. Os links são gerados um a um, à mão,
no "Centro de Afiliados", e só valem para produtos escolhidos lá. Automatizar isso exigiria raspar o site
(*scraping*), o que fere os termos e pode derrubar a conta de afiliado. Por isso ficou de fora. Se a SHEIN
abrir uma API ou um feed (direto ou por uma rede de afiliados), dá para criar um segundo fornecedor ao lado
de `shopee.ts`.
