# Resposta a incidentes de segurança — CF Relógios

Procedimento para quando algo der errado com dados pessoais, pagamentos, contas ou segredos da loja.
Feito para uma operação pequena (a dona da loja + eventual apoio técnico).

> Este roteiro organiza a resposta; **não substitui** orientação jurídica. Prazos e obrigações abaixo
> citam a LGPD (Lei nº 13.709/2018, art. 48) e o **Regulamento de Comunicação de Incidente de
> Segurança**, aprovado pela **Resolução CD/ANPD nº 15/2024** (DOU de 26/04/2024). Tudo marcado como
> **confirmar** deve ser conferido no texto oficial vigente e com assessoria jurídica antes de ser
> usado — normas da ANPD podem mudar.

## 1. Contatos (PREENCHER)

| Papel | Quem | Contato |
| --- | --- | --- |
| Responsável pela resposta (controladora) | PREENCHER | PREENCHER |
| Encarregado (DPO) ou canal do titular | PREENCHER (ver política de privacidade) | PREENCHER |
| Apoio técnico (desenvolvimento) | PREENCHER | PREENCHER |
| Hospedagem / banco de dados | PREENCHER (provedor) | Suporte do provedor |
| Mercado Pago | Conta da loja | Central de ajuda do Mercado Pago |
| Assessoria jurídica | PREENCHER | PREENCHER |

## 2. O que é um incidente

Qualquer evento confirmado ou suspeito que afete a confidencialidade, integridade ou disponibilidade
de dados pessoais ou da loja. Exemplos: segredo publicado no GitHub; acesso indevido ao painel;
cópia do banco ou de backup; pedido marcado como pago sem pagamento real; notificações de webhook
forjadas; perda de dados; dados de clientes enviados para a pessoa errada.

## 3. Fluxo

```
Detectar → Registrar (hora 0) → Conter → Avaliar risco → Comunicar (se exigido) → Erradicar e recuperar → Lições aprendidas
```

### 3.1 Detectar e registrar
- Fontes: alerta do GitHub (*secret scanning*), aviso do provedor, logs, pedidos “em revisão” estranhos
  no painel, entradas inesperadas em **Admin → Auditoria**, contato de cliente.
- Abra o registro (modelo na seção 6) **imediatamente**, com data e hora em que a loja **tomou
  conhecimento**. Os prazos de comunicação contam a partir da ciência de que o incidente afetou
  dados pessoais (Res. CD/ANPD nº 15/2024, art. 6º, § 1º — **confirmar**).
- Preserve evidências antes de mudar algo: exporte logs do provedor, `admin_audit_log`,
  `payment_events` e capturas de tela. Não apague registros.

### 3.2 Conter (primeiras horas)
Escolha as ações do roteiro específico (seção 5). Em geral:
- Trocar o segredo afetado e invalidar o antigo (o novo valor só no painel de variáveis do provedor).
- Encerrar sessões do painel: `npm run admin:create -- --email <conta>` redefine a senha e apaga as
  sessões da conta; para todas as contas, `DELETE FROM admin_sessions;`.
- Desativar contas suspeitas (`admin_users.active = false`).
- Se necessário, tirar o checkout do ar (`PAYMENT_PROVIDER=none`): a loja continua navegável e o
  checkout informa que o pagamento online não está ativo.

### 3.3 Avaliar o risco
Responda no registro:
1. Quais dados? (nome, e-mail, celular, **CPF**, endereço, histórico de pedidos, e-mails da newsletter,
   mensagens de solicitações LGPD, credenciais do painel). A loja **não** guarda dados de cartão.
2. Quantos titulares? (consulte `orders`, `newsletter_subscribers`, `data_subject_requests`).
3. Os dados ficaram ilegíveis para terceiros (ex.: criptografados) ou foram de fato acessados/copiados?
4. O incidente pode acarretar **risco ou dano relevante** aos titulares?

A Res. CD/ANPD nº 15/2024 (art. 5º — **confirmar** a redação vigente) considera que pode haver risco
ou dano relevante quando o incidente puder afetar significativamente interesses e direitos
fundamentais dos titulares **e** envolver ao menos um destes critérios: dados sensíveis; dados de
crianças, adolescentes ou idosos; **dados financeiros**; **dados de autenticação em sistemas**; dados
protegidos por sigilo; ou dados em larga escala. Na dúvida, trate como relevante e consulte a assessoria.

### 3.4 Comunicar (quando houver risco ou dano relevante)
Base: LGPD art. 48 e Res. CD/ANPD nº 15/2024.

| Para quem | Prazo indicado na Res. 15/2024 | Observações |
| --- | --- | --- |
| **ANPD** | 3 dias úteis da ciência de que o incidente afetou dados pessoais (art. 6º — **confirmar**) | Formulário/peticionamento no site da ANPD (**confirmar** o canal vigente). Informações podem ser complementadas, de forma fundamentada, em até 20 dias úteis da comunicação (art. 6º, § 3º — **confirmar**) |
| **Titulares afetados** | 3 dias úteis da ciência (art. 9º — **confirmar**) | Linguagem simples, de preferência direta e individual (e-mail). Se não for possível, divulgação no site e canais da loja por prazo mínimo definido no art. 9º (**confirmar**). Depois, declarar à ANPD que comunicou e por quais meios (art. 9º, § 4º — **confirmar**) |

- **Agente de tratamento de pequeno porte**: a Res. 15/2024 prevê prazos em dobro para esses
  agentes (art. 6º, § 8º e art. 9º, § 6º — **confirmar**). A loja é operada por pessoa física; se ela
  se enquadra como agente de pequeno porte nos termos da Resolução CD/ANPD nº 2/2022 (inclusive as
  exceções para tratamento de alto risco) precisa ser **confirmado com a assessoria jurídica**.
  Enquanto não confirmado, trabalhe com o prazo simples.
- Conteúdo mínimo da comunicação à ANPD (art. 6º, § 2º — **confirmar** a lista vigente), entre outros:
  descrição e natureza dos dados afetados; número de titulares; medidas de segurança antes e depois
  do incidente; riscos e possíveis impactos; motivos de eventual demora; medidas para reverter ou
  mitigar; data do incidente e da ciência; dados do encarregado e do controlador.
- Mercado Pago: avisar se o incidente envolver a conta, o token de acesso ou fraude de pagamento.
- Se houver crime (invasão, fraude), registrar boletim de ocorrência (**confirmar** orientação jurídica).

Modelo de mensagem ao titular (ajustar ao caso, revisar com a assessoria):

> Assunto: Aviso de incidente de segurança — CF Relógios
>
> Olá, [nome]. Em [data], identificamos [descrição simples do que aconteceu]. Os dados envolvidos
> foram: [lista]. Dados de cartão não são armazenados pela loja e não foram afetados. Já tomamos
> estas medidas: [medidas]. Recomendamos que você [ex.: desconfie de mensagens pedindo pagamento em
> nome da loja]. Dúvidas: [canal]. [Encarregado/contato].

### 3.5 Erradicar e recuperar
- Corrigir a causa (código, configuração, permissão) e cobrir com teste quando for falha de código.
- Restaurar a partir de backup íntegro, se preciso; conferir pedidos/pagamentos do período no painel
  do Mercado Pago (fonte da verdade sobre pagamentos).
- Reativar o checkout só depois de validar o fluxo (ver [../pagamentos.md](../pagamentos.md)).

### 3.6 Lições aprendidas (até 2 semanas depois)
Atualize este documento, o [README de segurança](./README.md) e o registro com causa raiz, o que
funcionou e o que mudou.

## 4. Registro de incidentes
- Registre **todos** os incidentes com dados pessoais, inclusive os que não forem comunicados à ANPD,
  com a justificativa da avaliação de risco. A Res. 15/2024 (art. 10 — **confirmar**) exige manter o
  registro por no mínimo **5 anos** a contar da data do registro.
- Guarde o registro fora do servidor da loja (ex.: pasta privada da dona), sem senhas ou segredos.

## 5. Roteiros específicos

### 5.1 Segredo publicado (GitHub público, log, print)
1. Considere o segredo **comprometido**, mesmo que o commit seja removido em seguida.
2. Gere um novo e troque no provedor: `MERCADOPAGO_ACCESS_TOKEN` (renovar credenciais no painel do
   Mercado Pago), `MERCADOPAGO_WEBHOOK_SECRET` (gerar nova assinatura no painel de Webhooks),
   `CRON_SECRET`, `APP_SECRET`, senha do banco em `DATABASE_URL`.
3. Faça novo deploy e confira que o antigo não funciona mais.
4. Revise o período de exposição: pagamentos/estornos no Mercado Pago, acessos ao banco, chamadas ao cron.
5. Remover do histórico do Git (reescrita) é opcional e não substitui a troca do segredo.

### 5.2 Conta do painel comprometida
1. Redefina a senha (`npm run admin:create -- --email <conta>`) — isso apaga as sessões da conta.
2. Revise **Admin → Auditoria**: alterações de preço, cupons, configurações de PIX, situações de
   pedido, exclusões. Desfaça o que for indevido.
3. Lembre: o painel mostra dados pessoais completos dos pedidos (CPF, endereço, celular) — trate como
   possível acesso a dados pessoais e faça a avaliação da seção 3.3.

### 5.3 Vazamento do banco ou de backup
1. Troque a senha do banco e restrinja o acesso de rede.
2. Descubra o período e as tabelas expostas. `admin_sessions` guarda só hashes de token; senhas do
   painel estão em argon2id (ainda assim, redefina todas).
3. Avalie risco: CPF + nome + endereço tende a ser relevante → comunicação (seção 3.4).

### 5.4 Fraude de pagamento / webhook forjado
1. O webhook só confirma pagamentos após assinatura válida **e** consulta à API do Mercado Pago, e
   confere valor, moeda e meio. Suspeita de fraude = conferir cada pedido “pago” no painel do Mercado Pago.
2. Se a assinatura secreta vazou: roteiro 5.1.
3. Não envie mercadoria de pedidos “em revisão” sem conferir o pagamento no Mercado Pago.

### 5.5 Provedor (hospedagem/banco/Mercado Pago) comunica incidente
1. Registre a comunicação recebida e peça detalhes (dados e período afetados).
2. A loja continua sendo a controladora perante os titulares: faça a avaliação da seção 3.3.

### 5.6 Indisponibilidade ou perda de dados
1. `PAYMENT_PROVIDER=none` se pedidos não puderem ser registrados com segurança.
2. Restaure o último backup íntegro; pagamentos recebidos no intervalo continuam no Mercado Pago e
   chegam de novo pelas notificações ou podem ser conferidos manualmente.

## 6. Modelo de registro

```
ID: INC-AAAA-NN
Ciência (data/hora, como soube):
Ocorrência (data/hora estimada):
Descrição:
Sistemas e dados afetados (categorias):
Nº estimado de titulares:
Contenção (o que e quando):
Avaliação de risco ou dano relevante (sim/não + justificativa, critérios do art. 5º):
Comunicação à ANPD (data, protocolo) ou motivo de não comunicar:
Comunicação aos titulares (data, meio, texto):
Causa raiz:
Correções e prevenção:
Responsável pelo registro:
```
