# Lari — Controle de Gastos

Bot de Telegram para controle de gastos em cartão de crédito compartilhado entre várias pessoas. O usuário cadastra seus cartões e quem os usa; depois disso, basta descrever um gasto em texto livre que o bot extrai os dados (valor, parcelas, responsável, banco) via LLM e registra.

Fluxo de conversa completo (cadastro e registro de gasto) documentado em [`FLUXO_DO_USUARIO.md`](./FLUXO_DO_USUARIO.md).

## Stack

- **Node.js 22** + **TypeScript**
- **Express** — recebe o webhook do Telegram
- **Prisma** + **PostgreSQL** (hospedado no [Neon](https://neon.tech)) — persistência
- **Groq SDK** (`openai/gpt-oss-20b`) — extração estruturada dos dados do gasto a partir da mensagem
- **Telegram Bot API** — canal de conversa com o usuário

## Arquitetura

```
src/
  app.ts, server.ts     — bootstrap do Express
  db/prisma.ts           — client do Prisma

  routes/webhook.ts      — recebe o POST do Telegram, delega pro flows/chat.ts

  flows/                 — lógica de conversação
    chat.ts               — orquestrador: decide entre continuar cadastro,
                            rodar um comando ou registrar gasto
    onboarding.ts          — máquina de estados do cadastro e dos comandos
                            (/cartao, /limite, /responsavel, /perfil)
    gastos.ts              — registro de gasto (Fluxo 2)

  repositories/           — acesso a dados por entidade
    banks.ts, responsibles.ts, conversationState.ts

  integrations/            — APIs externas
    telegram.ts             — envio de mensagens
    llm.ts                  — extração de dados do gasto via Groq

  utils/texto.ts           — parsing de texto (sim/não, dia do mês, valores em R$)
  types/                    — tipos compartilhados (gasto.ts, onboarding.ts)
```

O estado de uma conversa em andamento (`ConversationState`, tabela `conversation_states`) é persistido no banco por `chatId` — cada mensagem do Telegram chega como uma request HTTP separada e stateless, então o progresso do cadastro/comando precisa sobreviver entre requests.

## Modelo de dados

```
User             → dono do cadastro (identificado pelo telegramChatId)
Bank             → catálogo de bancos/cartões (compartilhado entre usuários)
BankUser         → vínculo cartão + usuário (dia de fechamento, vencimento)
CreditLimit      → limite total de um BankUser (1:1)
Responsible      → pessoa que usa o cartão (pertence a um User)
ResponsibleLimit → limite individual de um Responsible dentro de um CreditLimit
Expense          → gasto registrado, vinculado a Bank + Responsible
ConversationState→ estado de uma conversa em andamento (cadastro ou comando)
```

Schema completo em [`prisma/schema.prisma`](./prisma/schema.prisma).

## Comandos do bot

Além do cadastro inicial (disparado pela primeira mensagem de um chat novo), um usuário já cadastrado pode usar:

| Comando | O que faz |
|---|---|
| `/cartao` | Adiciona um novo banco/cartão |
| `/limite` | Redefine o limite total de um cartão e, opcionalmente, o limite individual de cada responsável |
| `/responsavel` | Adiciona novas pessoas à lista de responsáveis |
| `/perfil` | Atualiza o dia de fechamento/vencimento de um cartão existente |

Comandos interrompem qualquer etapa em andamento (exceto o cadastro inicial, que precisa ser concluído antes de existir uma conta pra editar).

## Rodando localmente

Pré-requisitos: Node 22+, uma instância PostgreSQL (o projeto usa Neon), uma chave da API do Groq e um token de bot do Telegram (via [@BotFather](https://t.me/BotFather)).

1. Copie as variáveis de ambiente para um `.env` na raiz:

   ```
   DATABASE_URL=       # connection string do Postgres
   GROQ_API_KEY=        # console.groq.com/keys
   TELEGRAM_API=         # token gerado pelo BotFather
   ```

2. Instale as dependências e aplique as migrations:

   ```bash
   npm install
   npx prisma migrate deploy
   ```

3. Suba o servidor em modo desenvolvimento:

   ```bash
   npm run dev
   ```

4. Aponte o webhook do Telegram para `https://<seu-host>/webhook` (em desenvolvimento local, use um túnel como `ngrok`).

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Sobe o servidor com hot-reload (`tsx watch`) |
| `npm run build` | Compila TypeScript para `dist/` |
| `npm start` | Roda a versão compilada (`dist/server.js`) |
| `npx prisma migrate dev` | Cria e aplica uma nova migration (ambiente interativo) |
| `npx prisma migrate deploy` | Aplica migrations pendentes (ambiente não-interativo/produção) |
| `npx prisma studio` | Explorador visual do banco |

## Deploy

O `Dockerfile` faz build em dois estágios (compila TS, depois copia só `dist/` + `node_modules` pra imagem final) e espera `DATABASE_URL`, `GROQ_API_KEY` e `TELEGRAM_API` como variáveis de ambiente injetadas em runtime (não ficam embutidas na imagem).
