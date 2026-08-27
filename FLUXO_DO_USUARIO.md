# Fluxo do Usuário — Lari (Controle de Gastos)

Bot conversacional via Telegram para controle de gastos compartilhados entre várias pessoas no mesmo cartão.

Existem dois fluxos principais:

1. **Cadastro inicial** (onboarding) — configura usuário, cartões e pessoas que usam cada cartão.
2. **Registro de gasto** — uso do dia a dia, envio de mensagens livres descrevendo compras.

> ⚠️ **Status atual**: apenas o fluxo 2 (registro de gasto) está implementado (`src/routes/webhook.ts`). O fluxo 1 (cadastro) descrito abaixo ainda é especificação, não código.

---

## Fluxo 1 — Cadastro inicial

| # | Passo | O bot pergunta / faz | O que é salvo |
|---|-------|----------------------|----------------|
| 1 | Início | Usuário manda mensagem para iniciar o cadastro | — |
| 2 | Nome | Pergunta o nome do usuário | `User.name` |
| 3 | Bancos/cartões | Pergunta quais bancos ele usa, listando os `Bank` já existentes no banco de dados (permite escolher um existente ou cadastrar um novo) | `Bank` (se novo) |
| 4 | Dados do cartão | Para cada banco escolhido, pergunta dia de fechamento e dia de vencimento | `BankUser.closingDate`, `BankUser.paymentDueDate` (vincula `bankId` + `userId`) |
| 5 | Limite do cartão | Pergunta se quer definir um limite de gasto para esse cartão | `CreditLimit.limit` (vinculado ao `bankUserId`) — opcional |
| 6 | Pessoas do cartão | Pergunta quem mais usa esse cartão; a cada nova pessoa informada, cria um responsável | `Responsible` (nome + `userId` do dono do cadastro) |
| 7 | Limite por pessoa | Pergunta se quer definir um limite individual para algum responsável | `ResponsibleLimit.limit` (vincula `responsibleId` + `creditLimitId`) — opcional, só faz sentido se o passo 5 criou um `CreditLimit` |
| 8 | Fim do cadastro | Confirma o cadastro e libera o fluxo de registro de gastos | — |

**Observações sobre o passo 7**: um `ResponsibleLimit` só pode existir se já existir um `CreditLimit` para aquele cartão (relação obrigatória no schema). Se o usuário pular o passo 5, o bot precisa deixar claro que não é possível definir limite por pessoa sem antes definir o limite total do cartão — ou perguntar o limite total nesse momento.

---

## Fluxo 2 — Registro de gasto (dia a dia)

| # | Passo | O que acontece |
|---|-------|-----------------|
| 1 | Usuário envia mensagem livre descrevendo uma compra (ex: "gastei 50 reais no mercado no nubank, parcelado em 2x") |
| 2 | `extrairGasto` (LLM) interpreta o texto e extrai: descrição, valor, se é parcelado, número de parcelas, responsável e banco |
| 3 | `salvarGasto` grava o gasto vinculado ao `Bank` e ao `Responsible` identificados |
| 4 | Bot responde confirmando o registro (ou avisa erro se não conseguiu interpretar) |

---

## Mapeamento para o schema (`prisma/schema.prisma`)

```
User            → dono do cadastro (quem interage com o bot)
Bank            → banco/cartão (catálogo geral)
BankUser        → vínculo cartão + usuário (dia de fechamento, vencimento)
CreditLimit     → limite total de um BankUser (1:1)
Responsible     → pessoa que usa o cartão (pertence a um User)
ResponsibleLimit→ limite individual de um Responsible dentro de um CreditLimit
Expense         → gasto registrado, vinculado a Bank + Responsible
```

---

## Pendências / decisões em aberto

- **Resolução do responsável no fluxo 2**: o nome extraído pela LLM (`responsavel`) precisa bater exatamente (case-insensitive) com um `Responsible` já cadastrado para aquele usuário; se não bater (ex: "eu paguei" em vez do nome), o bot pede pra descrever de novo listando os nomes válidos. Dá pra melhorar passando a lista de responsáveis como contexto pro prompt da LLM.

## Implementação

Ambos os fluxos já estão implementados. Estrutura do código:

```
src/
  routes/webhook.ts        → recebe a mensagem do Telegram
  flows/chat.ts             → decide: continuar cadastro, iniciar cadastro ou registrar gasto
  flows/onboarding.ts       → máquina de estados do Fluxo 1
  flows/gastos.ts           → Fluxo 2
  repositories/             → acesso a dados (banks, responsibles, conversationState)
  integrations/             → Telegram e LLM (Groq)
  utils/texto.ts            → parsing de sim/não, dia do mês, valores em R$
```

O estado do cadastro em andamento (`ConversationState`, tabela `conversation_states`) é persistido no banco por `chatId`, já que cada mensagem do Telegram chega como uma request HTTP separada e stateless.
