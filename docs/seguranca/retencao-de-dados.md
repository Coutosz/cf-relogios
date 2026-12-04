# Retenção e eliminação de dados — CF Relógios

Quanto tempo cada categoria de dado fica guardada, por quê, e o que acontece depois.
Base: LGPD art. 6º, III (necessidade), art. 15 e 16 (término do tratamento e eliminação, com as
exceções de guarda), art. 18 (direitos do titular).

> **Prazos legais marcados como “confirmar” precisam ser validados com contador e assessoria
> jurídica** antes de serem publicados na política de privacidade
> (`src/content/legal/index.ts`, seção “Por quanto tempo guardamos”, hoje com `PREENCHER`).
> Os “prazos propostos” são sugestões técnicas de minimização, não exigência legal.
> Este documento não é parecer jurídico nem declaração de conformidade.

## 1. Inventário e prazos

| Categoria | Onde | Dados pessoais | Finalidade / base legal | Prazo | Situação no código |
| --- | --- | --- | --- | --- | --- |
| Pedidos pagos (inclui enviados, entregues, estornados) | `orders`, `order_items`, `payment_events` | Nome, e-mail, celular, CPF, endereço, itens e valores | Execução de contrato; obrigação legal; defesa em processos (art. 7º, II, V, VI) | **Confirmar**. Referências a avaliar: prazo de 5 anos do CDC para reparação de danos (art. 27) e prazos fiscais/tributários aplicáveis a vendas por pessoa física (**confirmar com contador**) | Guardado sem prazo; sem rotina automática. Anonimização manual pela dona no painel (pedidos finalizados) |
| Pedidos não pagos (expirados ou cancelados sem pagamento) | `orders`, `order_items` | Mesmos dados acima | Procedimentos preliminares do contrato (art. 7º, V) e prevenção a fraude | **Prazo proposto**: anonimizar dados de contato e endereço após 90 dias (manter número, data, itens e valores para estatística) — **confirmar** | Guardado sem prazo; sem rotina automática. Anonimização manual pela dona no painel |
| Eventos de pagamento | `payment_events` | Nenhum dado pessoal direto (id do pagamento, situação, valor, meio) | Conciliação, prova de pagamento | Mesmo prazo do pedido | — |
| Notas internas do pedido | `orders.admin_notes` | Podem conter e-mail de quem operou o painel e o que for digitado | Operação | Mesmo prazo do pedido. **Não** escrever CPF, telefone ou dados de terceiros nas notas | — |
| Newsletter (ativa) | `newsletter_subscribers` | E-mail, data e versão do consentimento, token de descadastro | Consentimento (art. 7º, I; prova art. 8º, § 2º) | Até o titular cancelar | Implementado |
| Newsletter (cancelada) | `newsletter_subscribers` | E-mail, datas de inscrição e cancelamento | Provar a revogação e não reenviar (legítimo interesse/obrigação de respeitar a revogação) | Enquanto necessário para não reenviar; eliminar a pedido do titular (painel: excluir inscrito, só dona) — **confirmar** o prazo de guarda da prova de consentimento | Exclusão manual no painel |
| Solicitações de titulares (LGPD) | `data_subject_requests` | Nome, e-mail, mensagem | Cumprir art. 18 e provar o atendimento | **Prazo proposto**: 5 anos após a conclusão — **confirmar** | Guardado sem prazo; concluir/recusar só pela dona no painel |
| Contas do painel | `admin_users` | Nome e e-mail da equipe, hash argon2id da senha, último acesso | Controle de acesso | Enquanto a pessoa tiver acesso; desativar ao sair da equipe e excluir quando não houver mais vínculo com a auditoria | Desativação manual |
| Sessões do painel | `admin_sessions` | Hash do token, id do usuário | Autenticação | 8 horas; expiradas são apagadas a cada novo login | Implementado |
| Auditoria do painel | `admin_audit_log` | Id do usuário (sem dados de clientes) | Segurança e rastreabilidade | **Prazo proposto**: 5 anos — **confirmar** | Guardado sem prazo |
| Registro de incidentes | Fora do sistema (ver [incidentes.md](./incidentes.md)) | Pode conter dados de titulares afetados | Res. CD/ANPD nº 15/2024, art. 10 | Mínimo de 5 anos do registro (**confirmar** no texto vigente) | Processo manual |
| Limite de tentativas (IP) | Memória do servidor | IP (ou prefixo /64), hash do e-mail no login | Segurança (legítimo interesse) | Até 1 hora (maior janela) ou reinício da instância | Implementado, não vai para o banco |
| Logs de acesso da hospedagem | Provedor | IP, data/hora, URL (pode incluir `?t=` do link do pedido) | Segurança; Marco Civil da Internet | O art. 15 da Lei nº 12.965/2014 exige 6 meses para provedor de aplicação constituído como **pessoa jurídica**; para a loja operada por pessoa física, **confirmar** obrigação e prazo. Definir no provedor e informar na política | Depende do provedor (PREENCHER) |
| Logs da aplicação | Provedor | Mensagens de erro; erros de banco não tratados podem incluir parâmetros de consulta | Diagnóstico | **Prazo proposto**: 30 a 90 dias, acesso restrito | Depende do provedor |
| Backups do banco | Provedor | Cópia de todas as tabelas | Continuidade | **Prazo proposto**: rotação de 30 dias; dados eliminados no banco somem dos backups quando a cópia expira (informar isso ao titular quando pedir eliminação) | PREENCHER |
| Fotos de produto enviadas | `UPLOAD_DIR` | Nenhum (EXIF/GPS removidos no envio) | Catálogo | Enquanto o produto existir; apagadas ao excluir a imagem/produto | Implementado |
| Carrinho e preferência de som | `localStorage` do navegador do cliente | Ids de variantes e quantidades | Funcionamento da loja | Até o cliente limpar o navegador | Fica só no dispositivo |
| Dados de cartão | Mercado Pago | — | — | A loja **não** recebe nem guarda | — |

## 2. Eliminação e anonimização

**Excluir/anonimizar — implementado no painel (somente dona, com auditoria):**

- **Pedido:** *Admin → Pedidos → detalhe → “Excluir / anonimizar dados pessoais”*
  (`anonymizeOrder` em `src/server/admin/order-actions.ts`). Disponível só para pedidos em
  situação final (`delivered`, `cancelled`, `expired`, `refunded`). Substitui `customer_name`,
  `customer_email`, `customer_phone`, `customer_cpf`, `ship_cep`, `ship_street`, `ship_number`,
  `ship_complement` e `ship_district` por valores neutros; mantém itens, valores, eventos de
  pagamento, cidade e UF para a contabilidade; grava `anonymized_at`, invalida o link do pedido
  (`?t=`) e registra `order.anonymize` na auditoria. As **notas internas não são alteradas**:
  revise-as e apague dados pessoais digitados nelas. Antes de anonimizar, confira se há obrigação
  legal de guarda; se houver, informe ao titular que os dados ficam guardados até o fim do prazo
  (LGPD art. 16, I). Se um pagamento tardio chegar para um pedido anonimizado, ele fica em
  revisão (não há endereço para entrega).
- **Newsletter:** *Admin → Newsletter → excluir* (`deleteSubscriber`, auditado como `newsletter.delete`).
- **Solicitação LGPD:** *Admin → LGPD* — só a dona conclui (`done`), recusa ou reabre uma
  solicitação (`updateDataRequestStatus`, auditado como `lgpd_request.<situação>`); a equipe pode
  apenas marcar “aberta” ou “em andamento”.

**Pendente (não implementado)** — recomendação ao responsável pelo back-end:

1. Rotina agendada (mesmo mecanismo do cron de expiração, protegida por `CRON_SECRET`) que, após
   os prazos confirmados:
   - anonimiza pedidos `expired`/`cancelled` sem pagamento, com a mesma regra da ação do painel;
   - apaga solicitações LGPD concluídas há mais que o prazo definido;
   - apaga sessões expiradas (hoje só ao fazer login).
2. Atualizar a política de privacidade com os prazos confirmados e com o provedor/região de hospedagem.

## 3. Atendimento ao titular (art. 18)

- Canal: página **/seus-dados** (gera protocolo `LGPD-000001`) e **Admin → LGPD** para acompanhar.
- Confirmar a identidade antes de entregar ou apagar dados (ex.: responder somente para o e-mail
  usado no pedido).
- Prazos de resposta: a LGPD (art. 19, II) prevê declaração completa em até 15 dias da
  requisição para confirmação de existência ou acesso — **confirmar** a aplicação a cada tipo de pedido.
- Nenhum e-mail é enviado automaticamente pela loja ainda: as respostas são manuais.
