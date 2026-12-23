# TaskFlow

TaskFlow é um Kanban colaborativo. Você arrasta um card e quem está com o mesmo quadro aberto vê a mudança na hora; se quiser, a IA sugere prioridade, estimativa e subtarefas.

O projeto tem uma API em Fastify, um front-end em Next.js e um banco PostgreSQL, cada um publicado em um serviço separado.

- **Aplicação:** https://task-flow-mu-snowy.vercel.app
- **API:** https://task-flow-0q7l.onrender.com ([`/health`](https://task-flow-0q7l.onrender.com/health))

> A API roda em plano gratuito e hiberna após 15 minutos sem tráfego. O primeiro acesso depois disso pode levar cerca de 1 minuto.

![Demo: duas sessões lado a lado com card em tempo real, drag-and-drop, rollback e análise por IA](./docs/demo.gif)

*Dois usuários no mesmo quadro, em ambiente local: criação e movimentação de card via WebSocket, rollback após falha de rede simulada e análise por IA.*

## Funcionalidades

- **Autenticação JWT** com cadastro e login (senha com hash bcrypt, token válido por 1 dia).
- **Workspaces com RBAC:** papéis `ADMIN`, `MEMBER` e `VIEWER`, verificados na API em cada operação.
- **Quadro Kanban** com colunas, cards, drag-and-drop e ordenação fracionada.
- **Optimistic Updates** ao mover cards, com rollback automático se a API recusar ou a rede falhar.
- **Tempo real via WebSocket:** mudanças em cards aparecem para todos que estão com o quadro aberto.
- **Análise de cards por IA:** prioridade, estimativa em horas e de 1 a 6 subtarefas, com saída estruturada e validada.

Algumas operações já existem na API, mas ainda não têm tela: adicionar membros, editar e excluir cards, e renomear, reordenar e excluir colunas.

## Stack

| Camada | Tecnologias |
|---|---|
| **Back-end** | Node.js ≥ 24, TypeScript 7, Fastify 5, Prisma 6, PostgreSQL, Zod 4, `@fastify/jwt` 10, `@fastify/websocket` 11, `@fastify/cors` 11, bcryptjs 3, OpenAI API via `fetch` nativo |
| **Front-end** | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4, TanStack Query 5, `@dnd-kit` (core 6, sortable 10) |
| **Testes** | Playwright 1.66 |
| **Infra** | Vercel (front-end), Render (API), Neon (PostgreSQL) |

## Arquitetura

```mermaid
flowchart LR
    subgraph browser["Navegador"]
        ui["Next.js + dnd-kit"]
        query["TanStack Query<br/>cache e optimistic update"]
        ws["Cliente WebSocket"]
        ui <--> query
        ws -->|"invalida o cache"| query
    end

    subgraph vercel["Serviço 1: Vercel"]
        next["App Next.js"]
    end

    subgraph render["Serviço 2: Render"]
        controller["Controller<br/>valida com Zod"]
        service["Service<br/>regras e RBAC"]
        repository["Repository<br/>Prisma"]
        ai["AiService"]
        rooms["Salas WebSocket<br/>em memória"]
        controller --> service
        service --> repository
        service --> ai
        service -->|"board:updated"| rooms
    end

    subgraph neon["Serviço 3: Neon"]
        db[("PostgreSQL")]
    end

    openai["OpenAI API"]

    next -->|"HTML e JS"| ui
    query -->|"HTTPS + JWT"| controller
    rooms <-->|"WSS"| ws
    repository --> db
    ai --> openai
```

### Movimentação otimista, rollback e broadcast

```mermaid
sequenceDiagram
    autonumber
    participant A as Aba A
    participant API as API Fastify
    participant DB as PostgreSQL
    participant B as Aba B

    Note over A,B: As duas abas estão na sala WebSocket do workspace
    A->>A: onMutate: cancela queries, guarda snapshot e move o card na tela
    A->>API: PATCH /cards/:cardId/move
    API->>DB: Busca o card e o papel do usuário

    alt Permitido
        API->>DB: UPDATE de columnId e position
        par Broadcast para a sala
            API-->>A: WS board:updated
        and
            API-->>B: WS board:updated
        end
        API-->>A: 200 OK
        B->>API: GET /workspaces/:workspaceId
        API-->>B: Estado atual do quadro
    else 403 ou erro de rede
        API--xA: 403 ou sem resposta
        A->>A: onError: restaura o snapshot e mostra o erro
    end

    A->>API: onSettled: GET /workspaces/:workspaceId
    API-->>A: Estado atual do quadro
```

### Análise de card por IA

```mermaid
sequenceDiagram
    autonumber
    participant C as Cliente
    participant API as API Fastify
    participant DB as PostgreSQL
    participant AI as OpenAI API
    participant R as Sala WebSocket

    C->>API: POST /cards/:cardId/analyze
    API->>DB: Busca o card e o papel do usuário

    alt Não é ADMIN nem MEMBER
        API-->>C: 403, sem chamada à OpenAI
    else Permitido
        API->>AI: Chat Completions com json_schema strict (limite de 15 s)
        AI-->>API: JSON com prioridade, estimativa e subtarefas
        API->>API: safeParse com Zod
        alt Falha, timeout ou resposta fora do contrato
            API-->>C: 502, nada é gravado
        else Resposta válida
            API->>DB: Atualiza o card e troca as subtarefas em uma operação atômica
            API-->>R: board:updated
            API-->>C: 200 com o card atualizado
        end
    end
```

## Decisões técnicas e trade-offs

Aqui explico o porquê das principais escolhas e o que cada uma custa.

### Ordenação com `position` em `Float`

Cards novos entram no fim da coluna com passo de `1000`. Ao mover, a nova posição é a média entre os vizinhos, ou `next - 1000` no topo e `prev + 1000` no fim. Cada movimentação custa um único `UPDATE`, sem renumerar a coluna.

**Trade-off:** inserções repetidas no mesmo vão dividem o intervalo ao meio até esgotar a precisão do `Float`. Falta uma reindexação periódica por coluna. O cálculo está em [`front-end/lib/kanban.ts`](./front-end/lib/kanban.ts); a API valida permissão e destino, mas aceita a posição enviada.

### Salas WebSocket em memória, com evento leve

A API guarda um `Map<workspaceId, Set<client>>` e envia só `{ type: "board:updated", workspaceId }`. Quem recebe invalida o cache, e o TanStack Query busca o quadro de novo. Não há estado parcial para mesclar no cliente, ao custo de um `GET` por cliente a cada mudança.

**Trade-off:** funciona com **uma instância** da API. Com duas ou mais, clientes em instâncias diferentes não receberiam os eventos uns dos outros. O caminho para escalar é publicar os eventos em Redis Pub/Sub e deixar cada instância repassá-los às suas conexões.

### Token do WebSocket na query string

A API nativa `new WebSocket()` não permite definir o header `Authorization`, então o JWT vai em `?token=`. O servidor valida o token e a participação no workspace antes de incluir a conexão na sala.

**Trade-off:** URLs podem acabar em logs de servidores e proxies. Alternativas mais seguras são um cookie `HttpOnly`, que exige tratar CSRF e domínios diferentes, ou um ticket de uso único e curta duração, emitido por uma rota autenticada.

### Optimistic Update com o PostgreSQL como fonte da verdade

| Etapa | O que acontece |
|---|---|
| `onMutate` | `cancelQueries` evita que uma busca antiga sobrescreva a tela, um snapshot é guardado e o card é movido |
| `onError` | O snapshot é restaurado |
| `onSettled` | `invalidateQueries` busca o estado real, com sucesso ou erro |

Dois detalhes só apareceram testando: `networkMode: 'always'` faz a mutation falhar, e o rollback rodar, também offline; e `keepalive: true` conclui o envio se a página for recarregada logo após soltar o card. O quadro também é buscado de novo quando o WebSocket conecta, para cobrir mudanças ocorridas durante o carregamento.

### Duas camadas de validação na IA

1. A requisição usa `json_schema` com `strict: true`, que restringe o **formato** da resposta.
2. O retorno passa por `safeParse` com Zod, que também verifica **limites** ausentes do schema enviado: até 100 horas, de 1 a 6 subtarefas e de 2 a 120 caracteres cada.

Uma saída fora do contrato vira `502`, e não `400`, porque a falha é do serviço externo e não de quem chamou a API. O RBAC é checado **antes** da chamada paga, e `AbortSignal.timeout(15_000)` evita requisições presas.

| Situação | Status |
|---|---|
| `OPENAI_API_KEY` ou `OPENAI_MODEL` ausente | `503` |
| Falha de rede, timeout, erro da OpenAI ou resposta inválida | `502` |
| O modelo se recusa a analisar o card | `422` |

**Trade-off:** reanalisar um card substitui todas as subtarefas dele.

### Camadas com injeção de dependência manual

`Controller` valida a entrada e monta a resposta HTTP, `Service` concentra regras e permissões, e `Repository` isola o Prisma. As dependências são passadas por construtor nos arquivos `*.routes.ts`, sem container, o que basta para este tamanho de projeto.

O TypeScript roda em modo `strict` com `verbatimModuleSyntax`, que exige `import type` para o que só existe em tempo de compilação. Alguns arquivos ainda contornam a regra com `@ts-ignore`, um débito listado abaixo.

## API

Exceto onde indicado, as rotas exigem `Authorization: Bearer <token>`. Quem não participa do workspace recebe `403`.

| Método | Rota | Descrição | ADMIN | MEMBER | VIEWER |
|---|---|---|:-:|:-:|:-:|
| `GET` | `/workspaces/:workspaceId` | Quadro completo | Sim | Sim | Sim |
| `POST` | `/workspaces/:workspaceId/members` | Adiciona membro por e-mail | Sim | Não | Não |
| `POST` | `/workspaces/:workspaceId/columns` | Cria coluna | Sim | Sim | Não |
| `PATCH` | `/columns/:columnId` | Renomeia ou reposiciona coluna | Sim | Sim | Não |
| `DELETE` | `/columns/:columnId` | Exclui coluna e seus cards | Sim | Sim | Não |
| `POST` | `/columns/:columnId/cards` | Cria card | Sim | Sim | Não |
| `PATCH` | `/cards/:cardId` | Edita card | Sim | Sim | Não |
| `PATCH` | `/cards/:cardId/move` | Move card | Sim | Sim | Não |
| `DELETE` | `/cards/:cardId` | Exclui card | Sim | Sim | Não |
| `POST` | `/cards/:cardId/analyze` | Analisa card com IA | Sim | Sim | Não |
| `GET` (WebSocket) | `/ws/workspaces/:workspaceId?token=<jwt>` | Eventos do quadro | Sim | Sim | Sim |

Rotas que não dependem do papel no workspace:

| Método | Rota | Descrição | Acesso |
|---|---|---|---|
| `GET` | `/health` | Status da API | Público |
| `POST` | `/auth/register` | Cria conta e retorna o token | Público |
| `POST` | `/auth/login` | Autentica e retorna o token | Público |
| `GET` | `/auth/me` | Dados do usuário | Autenticado |
| `GET` | `/workspaces` | Workspaces do usuário | Autenticado |
| `POST` | `/workspaces` | Cria workspace; o autor vira `ADMIN` | Autenticado |

## Como rodar localmente

**Pré-requisitos:** Node.js 24 ou superior e npm. O PostgreSQL pode ser o servidor local do próprio Prisma (`npm run db:dev`) ou qualquer outra instância.

### 1. Variáveis de ambiente

`back-end/.env`:

```dotenv
DATABASE_URL="postgres://usuario:senha@localhost:5432/taskflow"
JWT_SECRET="troque-por-um-segredo-com-16-caracteres-ou-mais"

# Opcionais
PORT=3333
CORS_ORIGIN="http://localhost:3000"
OPENAI_API_KEY="sua-chave"
OPENAI_MODEL="modelo-com-suporte-a-structured-outputs"
```

`front-end/.env.local`:

```dotenv
NEXT_PUBLIC_API_URL="http://localhost:3333"
```

Sem as variáveis da OpenAI, tudo funciona, exceto a análise por IA.

### 2. API

```bash
cd back-end
npm ci
npm run db:dev              # opcional: PostgreSQL local do Prisma; use outro terminal e copie a DATABASE_URL exibida
npm run build               # gera o Prisma Client
npx prisma migrate deploy   # aplica as migrations existentes
npm run dev                 # http://localhost:3333
```

Para criar uma migration depois de alterar o schema, use `npm run db:migrate`.

> Se o banco do `prisma dev` responder `prepared statement "s0" already exists`, reinicie-o com `npx prisma dev stop default` e `npx prisma dev start default`.

### 3. Front-end

```bash
cd front-end
npm ci
npm run dev                 # http://localhost:3000
```

### 4. Teste end-to-end

Com a API e o front-end rodando:

```bash
cd front-end
npx playwright install chromium   # só na primeira vez
npx playwright test
npx playwright test --headed      # com o navegador visível
```

O teste cobre cadastro, criação de workspace, colunas e card, drag-and-drop e persistência após recarregar. Ele grava no banco configurado na API e não remove o que cria, então use um banco de desenvolvimento.

<details>
<summary>Regravar o GIF de demonstração</summary>

Requer `ffmpeg`. O script só aceita `localhost` e, ao final, exibe o comando que gera `docs/demo.gif`.

```bash
cd front-end
node e2e/record-demo.mjs          # sem IA
node e2e/record-demo.mjs --ai     # inclui a análise: faz uma chamada paga à OpenAI
```

</details>

## Estrutura de pastas

```text
.
├── back-end/
│   ├── prisma/               # schema e migrations
│   ├── src/
│   │   ├── config/           # validação das variáveis de ambiente
│   │   ├── errors/           # AppError
│   │   ├── lib/              # Prisma Client e salas WebSocket
│   │   ├── middlewares/      # autenticação JWT
│   │   ├── modules/
│   │   │   ├── ai/           # integração com a OpenAI
│   │   │   ├── auth/
│   │   │   ├── cards/
│   │   │   ├── columns/
│   │   │   ├── realtime/     # rota WebSocket
│   │   │   └── workspaces/   # inclui assertWorkspaceRole
│   │   ├── app.ts            # plugins, erros e rotas
│   │   └── server.ts
│   ├── neon.ts               # configuração do projeto Neon
│   └── prisma.config.ts
├── front-end/
│   ├── app/                  # páginas: workspaces, login e quadro
│   ├── e2e/                  # teste Playwright e gravação da demo
│   ├── lib/                  # cliente HTTP, cálculo de posição e tipos
│   └── playwright.config.ts
└── docs/
    └── demo.gif
```

## Deploy

| Serviço | Diretório | Build | Start |
|---|---|---|---|
| **API** (Render) | `back-end` | `npm ci && npm run build` | `npm start` |
| **Front-end** (Vercel) | `front-end` | `npm run build` | Gerenciado pela Vercel |
| **Banco** (Neon) | – | – | – |

Na API, `npm run build` executa `prisma generate`, e `npm start` aplica as migrations pendentes e inicia o servidor com `tsx`, sem etapa de transpilação. O build não verifica tipos; para isso, use `npx tsc --noEmit`.

**Variáveis de produção**

| Serviço | Variável | Observação |
|---|---|---|
| API | `NODE_ENV` | `production` |
| API | `DATABASE_URL` | Conexão direta do Neon, sem pooler, porque as migrations rodam no start |
| API | `JWT_SECRET` | Mínimo de 16 caracteres, diferente do local |
| API | `CORS_ORIGIN` | URL do front-end; aceita várias, separadas por vírgula |
| API | `OPENAI_API_KEY`, `OPENAI_MODEL` | Opcionais; habilitam a análise por IA |
| Front-end | `NEXT_PUBLIC_API_URL` | URL da API **sem barra no final** |

`NEXT_PUBLIC_API_URL` é gravada no bundle durante o build, então alterá-la exige um novo deploy. O endereço do WebSocket é derivado dela: `http` vira `ws` e `https` vira `wss`.

## Próximos passos

O que eu faria a seguir:

- Editar e concluir subtarefas, sem sobrescrevê-las ao reanalisar o card com IA.
- Telas para o que hoje só existe na API: membros, edição e exclusão de cards e colunas.
- Reconexão automática do WebSocket.
- Emitir `board:updated` também nas operações de coluna; hoje só as de card notificam.
- Rate limiting, principalmente em `/auth` e na análise por IA.
- Reindexação periódica de `position`.
- Redis Pub/Sub para rodar mais de uma instância da API.
- Banco isolado para os testes E2E e testes unitários do cálculo de posição e do RBAC.
- Substituir os `@ts-ignore` restantes por `import type`.
