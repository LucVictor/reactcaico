# Plano de Padronização — Caicó Estoque (Frontend)

Objetivo: **toda a lógica em inglês** (arquivos, pastas, símbolos, tipos, comentários de código e logs técnicos) e **todos os textos visuais em português (pt-BR)**.

> Este documento é um planejamento. Nenhuma alteração de código foi feita ainda.

---

## 1. Mapa do sistema (situação atual)

### 1.1 Stack e entrypoints

| Item          | Onde                                                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Stack         | React 19 + TypeScript 5.8 + Vite 7 + Tailwind v4 + Flowbite React + Zustand + React Router v7 + Axios + Recharts/Chart.js + Day.js |
| Entrada       | `index.html` → `src/main.tsx` → `src/App.tsx` → `src/routes.tsx`                                                                   |
| Tema          | `src/theme/*` (ThemeProvider, ThemeEffects, ThemeMenuItems, themes, theme.css — 1.349 linhas)                                      |
| API           | `src/api.ts` (axios + interceptors) e `fetch` direto em `authStore.ts`/`ProtectedImage.tsx`                                        |
| Estado global | `src/pages/authStore.ts` (Zustand) e `src/pages/localEstoque.tsx`                                                                  |

### 1.2 Tamanho

- **76 arquivos TS/TSX**, ~**27,9 mil linhas**.
- 54 arquivos contêm identificadores em português; **27 arquivos são mistos** (PT + EN no mesmo arquivo).
- 439 declarações (const/let/function/interface/type) com nome em português.
- 138 comentários em português × 25 em inglês.
- ~70 endpoints de API escritos **inline** espalhados por ~50 arquivos.
- 32 usos de `alert()` / `confirm()` nativos do navegador.

### 1.3 Rotas (38 entradas em `src/routes.tsx`)

- Públicas: `/login`, `/vencimentos/visualizar` (esta última sem `protected`).
- Operador: `/`, `/avarias`, `/ferramentas-estoque`, `/conferencias`, `/ocorrencias`, `/vencimentos`, `/profile`, `/metas`, `/metas/conferencia`, `/metas/avarias`, `/tarefas`, `/tasks` (duplicada), `/recebimento`, `/pontos`, `/checklist`, `/auditoria`, `/task/export`.
- Admin (`adminOnly`): `/admin/tasks`, `/admin/aprovacoes`, `/admin/avarias`, `/admin/erp-json`, `/admin/usuarios`, `/admin/logs`, `/admin/lgpd`, `/admin/contestacoes`, `/admin/incidentes`, `/admin/receipt`, `/admin/checklist`, `/admin/pontos`, `/admin/rank`, `/admin/rank/boost`, `/admin/rank/analise`, `/admin/conferencia/analise`, `/admin/metas`, `/task/admin/export`.
- Catch-all 404.
- Todas as telas são embrulhadas em `<Layout pagina={<Page />} />` repetidamente.

### 1.4 Domínios / páginas (arquivo → linhas)

| Domínio                  | Arquivos principais                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vencimentos (Shelf life) | `pages/vencimentos/{index,cadastrar,editar,visualizar}.tsx` (~1.000 L)                                                                                      |
| Avarias (Damaged)        | `pages/avarias/{index,cadastrar,grafico,relatorio,tabelaRelatorio}.tsx` (~1.100 L) + `admin/avarias` (1.080 L)                                              |
| Conferências             | `pages/conferencias/*` (~600 L) + `admin/conference` (626 L) + `admin/conferenceWeekly` (755 L — código morto)                                              |
| Metas/Targets            | `pages/metas/*` (~900 L) + `admin/target` (333 L)                                                                                                           |
| Ocorrências              | `pages/ocorrencias/index.tsx` (1.240 L)                                                                                                                     |
| Recebimento              | `pages/recebimento/*` (~1.950 L) + `admin/receipt` (1.335 L)                                                                                                |
| Pontos/Rank              | `pages/rank/index.tsx` (1.005 L); admin: `admin/rank`, `admin/rank/boost`, `admin/points/{index,analise}` (~2.600 L)                                        |
| Tarefas/Aprovações       | `pages/tasks`, `pages/taskExport`, `utils/taskExport.ts`, `admin/tasks`, `admin/aprovacoes` (~3.100 L)                                                      |
| Checklist                | `pages/checklist/*` (~650 L) + `admin/checklist` (670 L)                                                                                                    |
| Stock tools              | `pages/stockTools/index.tsx` (1.116 L)                                                                                                                      |
| Auditoria                | `pages/auditoria/index.tsx`                                                                                                                                 |
| Perfil/Login             | `pages/profile/index.tsx`, `pages/login/index.tsx`                                                                                                          |
| Admin diversos           | `admin/{users,logs,lgpd,contestacoes,incidentes,external}` (~2.400 L)                                                                                       |
| Globais                  | `layout`, `warning`, `parabens`, `Mailbox`, `protect`, `authStore`, `localEstoque`; `components/{Approval,HighValueAlert,ProtectedImage,TaskExportButtons}` |

### 1.5 Problemas encontrados

**Idioma misturado**

- Código em PT: `carregarDados`, `buscar`, `enviarCadastro`, `mesSelecionado`, `totalPaginas`, `erro`, `dados`, `avariasPagina`, etc.
- Arquivos/pastas em PT: `vencimentos/`, `avarias/`, `conferencias/`, `ocorrencias/`, `recebimento/`, `auditoria/`, `metas/`, `admin/aprovacoes/`, `admin/avarias/`, `admin/contestacoes/`, `admin/incidentes/`, `cadastrar.tsx`, `editar.tsx`, `visualizar.tsx`, `grafico.tsx`, `tabela.tsx`, `relatorio.tsx`, `analise.tsx`, `parabens.tsx`, `localEstoque.tsx`.
- Pastas/arquivos EN: `components/`, `pages/rank`, `pages/login`, `pages/profile`, `pages/tasks`, `pages/checklist`, `admin/target`, `admin/receipt`, `utils/taskExport.ts`.
- Rotas misturadas: PT (`/pontos`, `/vencimentos`, `/avarias`, `/conferencias`, `/ocorrencias`, `/recebimento`, `/metas`, `/tarefas`, `/auditoria`, `/admin/usuarios`, `/admin/aprovacoes`, `/admin/contestacoes`, `/admin/incidentes`) e EN (`/profile`, `/tasks`, `/checklist`, `/admin/tasks`, `/admin/rank`, ...), além de duplicata `/tarefas` + `/tasks`.
- Textos visuais EN restantes: `Edit` (`vencimentos/index.tsx`), `Quantity System` (`admin/checklist`), `Upload ERP` (`admin/external/erp-upload.tsx`), `User ID` (`admin/points`, `admin/rank/boost`), `aria-label="Loading..."` (`avarias/index.tsx`, `avarias/cadastrar.tsx`), `alt="User profile"` (`layout.tsx`).
- Comentários em PT misturados com código EN (ex.: `rank/index.tsx`, `api.ts`).
- `console.warn` de sessão em PT em `api.ts`.

**Arquitetura / legibilidade**

- Stores dentro de `pages/` (`authStore.ts`, `localEstoque.tsx`), não em uma camada própria.
- `authStore` acessa a API com `fetch` próprio, duplicando responsabilidade do `api.ts`.
- Endpoints inline em cada página (difícil manter e sem tipos compartilhados).
- Componentes globais em `pages/` (`layout`, `warning`, `parabens`, `Mailbox`, `protect`).
- Helpers duplicados: `formatarQuantidade` (4×), `formatarMoeda` (5×), `formatarData` (5×), `criarFiltrosPadrao` (2×), `numeroCsv` (2×), `escapeHtml` (2×).
- `<Layout pagina={...} />` repetido em 36 rotas.
- DTOs da API em PT (`usuarios`, `posicao`, `nome`, `local_id`, `sou_eu`, `calculado_em`) — **contrato do backend, não renomear**.
- Código morto (não alcançado de `main.tsx`): `pages/admin/conferenceWeekly/index.tsx`, `pages/checklist/ChecklistPrint.tsx`, `pages/metas/graficoAvariasMetas.tsx`, `pages/selecionarEstoque.tsx`.
- `alert()`/`confirm()` nativos (32×) para feedback e confirmação.

---

## 2. Regras de padronização (contrato do projeto)

### 2.1 Nomenclatura de arquivos e pastas

| Tipo           | Padrão                                             | Exemplo                              |
| -------------- | -------------------------------------------------- | ------------------------------------ |
| Página         | `src/pages/<domain>/index.tsx`                     | `src/pages/damages/index.tsx`        |
| Subpágina/rota | `src/pages/<domain>/<kebab-case>.tsx`              | `src/pages/expirations/view.tsx`     |
| Componente     | `src/components/<PascalCase>.tsx`                  | `DamageReportTable.tsx`              |
| Hook           | `src/hooks/use<Name>.ts`                           | `useLocalStock.ts`                   |
| Store Zustand  | `src/store/<domain>Store.ts`                       | `authStore.ts`, `localStockStore.ts` |
| Serviço de API | `src/services/<domain>.ts`                         | `damages.ts`, `receipts.ts`          |
| Tipos          | `src/types/<domain>.ts` (ou `types.ts` local)      | `rank.ts`                            |
| Utilitário     | `src/utils/<camelCase>.ts`                         | `format.ts`, `apiError.ts`           |
| Constantes     | `src/constants/<SCREAMING>.ts` ou UPPER_SNAKE_CASE | `ITEMS_PER_PAGE`                     |

### 2.2 Identificadores (sempre inglês)

- `camelCase` para variáveis/funções, `PascalCase` para tipos/componentes, `UPPER_SNAKE_CASE` para constantes.
- Booleanos com prefixo `is/has/can/should` (`isLoading`, `hasError`).
- Handlers de evento `handleX`; callbacks `onX`.
- Funções de dados: `fetchX` (rede), `loadX` (carregar estado), `saveX`, `submitX`, `deleteX`.
- Sem abreviações PT: `quantidade → quantity`, `codigo → code`, `descricao → description`, `dif → difference`, `qtd → quantity`.
- Tipos sem prefixo `I` e com sufixo `Props` para props (`DamageProductProps`).
- Nomes de campos vindos da API **permanecem iguais** ao contrato (DTO fiel).

### 2.3 Textos e mensagens

- Texto visível ao usuário: **pt-BR** (labels, títulos, placeholders, `aria-label`, `title`, `alt`, mensagens de sucesso/erro, textos de CSV/PDF/impressão).
- Mensagens de erro técnicas de `console.*`: inglês.
- Datas/moeda/números: helpers únicos em `src/utils/format.ts` com locale `pt-BR`.

### 2.4 Comentários e documentação

- Comentários no código: **inglês** (recomendado; ver decisão 2).
- Documentação em `docs/` e `DOCUMENTACAO_FRONTEND.md`: continua em português.

### 2.5 Camada de API

- Nenhuma página chama `api.get("/...")` diretamente.
- Criar `src/services/<domain>.ts` com funções em inglês e tipos de resposta/DTO, mantendo as URLs reais do backend (`/shelflife/`, `/damaged/`, `/receipt/`, `/rank/anonimizado`, etc.).
- `src/lib/api.ts` concentra axios, interceptors e tratamento 401.

---

## 3. Plano de execução por fases

Cada fase termina com `npx tsc -b`, `npm run lint` e teste manual das telas afetadas. Trabalhar em branch dedicada (`chore/standardize-en-code-pt-ui`) com commits pequenos (1 domínio por commit). **Toda mudança, por menor que seja, só é considerada concluída após passar pelo gate de testes da seção 4.**

### Fase 0 — Base e limpeza (baixo risco)

1. Remover código morto: `admin/conferenceWeekly/index.tsx`, `checklist/ChecklistPrint.tsx`, `metas/graficoAvariasMetas.tsx`, `selecionarEstoque.tsx`.
2. Unificar rota duplicada `/tarefas` → `/tasks` (ou redirecionar `/tarefas` para `/tasks`).
3. Extrair wrapper de rota: `AppLayout` em `App.tsx` (remover `<Layout pagina={...}>` de 36 linhas de `routes.tsx`).
4. Mover stores: `pages/authStore.ts` → `src/store/authStore.ts`; `pages/localEstoque.tsx` → `src/store/localStockStore.ts` (renomear `LocalDeEstoqueStore` → `LocalStockStore`, `idLocal` → `localId`, `setLocal` → `setLocalStock`).
5. Mover componentes globais: `layout.tsx` → `components/AppLayout.tsx`, `protect.tsx` → `components/ProtectedRoute.tsx`, `warning.tsx` → `components/WarningBar.tsx`, `parabens.tsx` → `components/CongratsRank.tsx`, `Mailbox.tsx` → `components/Mailbox.tsx`.
6. Renomear `src/pages/login`, `src/pages/profile` (mantêm) e `src/routes.tsx` imports.
7. Criar `scripts/verify.mjs` + scripts npm de verificação (ver seção 4.1) e script de alcançabilidade de imports (4.2).
8. (Opcional recomendado) Instalar `vitest` + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom` e criar `npm run test` / `npm run test:run` (ver seção 4.3).

**Testes da Fase 0:** `npm run verify:imports` (4.2) lista exatamente os 4 arquivos mortos e nenhum outro; após remoção, lista vazia; `npm run typecheck`, `npm run lint`, `npm run build`; subir app e testar login → `/pontos`, refresh (F5) em `/pontos` e `/vencimentos`, logout, rota `/tarefas` redirecionando, e o roteador protegido (usuário comum em `/admin/*` volta para `/`).

### Fase 1 — Renomear pastas e arquivos de páginas

| Atual                                                 | Novo                                         |
| ----------------------------------------------------- | -------------------------------------------- |
| `pages/avarias/`                                      | `pages/damages/`                             |
| `pages/avarias/index.tsx`                             | `pages/damages/index.tsx`                    |
| `pages/avarias/cadastrar.tsx`                         | `pages/damages/create.tsx`                   |
| `pages/avarias/grafico.tsx`                           | `pages/damages/chart.tsx`                    |
| `pages/avarias/relatorio.tsx`                         | `pages/damages/report.tsx`                   |
| `pages/avarias/tabelaRelatorio.tsx`                   | `pages/damages/reportTable.tsx`              |
| `pages/conferencias/`                                 | `pages/conferences/`                         |
| `pages/conferencias/{cadastrar,grafico,tabela}.tsx`   | `pages/conferences/{create,chart,table}.tsx` |
| `pages/vencimentos/`                                  | `pages/expirations/`                         |
| `pages/vencimentos/{cadastrar,editar,visualizar}.tsx` | `pages/expirations/{create,edit,view}.tsx`   |
| `pages/vencimentos/visualizar.css`                    | `pages/expirations/view.css`                 |
| `pages/ocorrencias/`                                  | `pages/occurrences/`                         |
| `pages/recebimento/`                                  | `pages/receipt/`                             |
| `pages/recebimento/photoGallery.tsx`                  | `pages/receipt/PhotoGallery.tsx`             |
| `pages/auditoria/`                                    | `pages/audit/`                               |
| `pages/metas/`                                        | `pages/targets/`                             |
| `pages/metas/avariasMetas.tsx`                        | `pages/targets/DamageTargets.tsx`            |
| `pages/metas/conferenciaCalendario.tsx`               | `pages/targets/ConferenceCalendar.tsx`       |
| `pages/metas/weeklyConference.tsx`                    | `pages/targets/WeeklyConference.tsx`         |
| `pages/admin/aprovacoes/`                             | `pages/admin/approvals/`                     |
| `pages/admin/avarias/`                                | `pages/admin/damages/`                       |
| `pages/admin/contestacoes/`                           | `pages/admin/contests/`                      |
| `pages/admin/incidentes/`                             | `pages/admin/incidents/`                     |
| `pages/admin/points/analise.tsx`                      | `pages/admin/points/analytics.tsx`           |
| `pages/checklist/index.tsx`                           | `pages/checklist/index.tsx` (mantém)         |

**Testes da Fase 1:** renomear com `git mv` (em renames só de caixa, ex.: `photoGallery.tsx` → `PhotoGallery.tsx`, fazer em 2 passos no Windows: `git mv x tmp && git mv tmp X`). Após cada domínio renomeado rodar `npm run verify` (4.1); o `verify:imports` precisa acusar 0 imports quebrados e 0 divergências de caixa. Abrir cada rota afetada (tabela 4.5) conferindo que o CSS importado (`view.css`) continua carregando e que não há tela branca/erro no console. `git status` deve mostrar renames (`R`), não exclusões + adições soltas.

### Fase 2 — Renomear símbolos (por domínio)

Dicionário-base PT → EN:

| PT                                                                                                                                                                           | EN                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| carregar / carregarDados / carregarTudo                                                                                                                                      | load / loadData / loadAll                                                                                                                                             |
| buscar / busca                                                                                                                                                               | fetch / search                                                                                                                                                        |
| salvar                                                                                                                                                                       | save                                                                                                                                                                  |
| enviar / enviarCadastro / enviarTudo                                                                                                                                         | submit / submitForm / submitAll                                                                                                                                       |
| excluir / deletar                                                                                                                                                            | delete                                                                                                                                                                |
| cadastrar / criar                                                                                                                                                            | create                                                                                                                                                                |
| editar                                                                                                                                                                       | edit                                                                                                                                                                  |
| abrir / fechar                                                                                                                                                               | open / close                                                                                                                                                          |
| selecionar / selecionado                                                                                                                                                     | select / selected                                                                                                                                                     |
| filtrar / filtro                                                                                                                                                             | filter                                                                                                                                                                |
| ordenar / ordenados                                                                                                                                                          | sort / sorted                                                                                                                                                         |
| dados                                                                                                                                                                        | data                                                                                                                                                                  |
| lista / listar / itens                                                                                                                                                       | list / items                                                                                                                                                          |
| erro / aviso / mensagem / sucesso                                                                                                                                            | error / warning / message / success                                                                                                                                   |
| usuario(s) / usuarioAtual                                                                                                                                                    | user(s) / currentUser                                                                                                                                                 |
| produto(s) / quantidade / código / descrição / observação                                                                                                                    | product(s) / quantity / code / description / notes                                                                                                                    |
| vencimento(s) / avaria(s) / conferência(s) / ocorrência(s) / recebimento / tarefa(s) / aprovação(ões) / contestação(ões)                                                     | expiration(s) / damage(s) / conference(s) / occurrence(s) / receipt / task(s) / approval(s) / contestation(s)                                                         |
| meta/metas / filial / unidade / local                                                                                                                                        | target(s) / branch / unit / local                                                                                                                                     |
| período / mês / semana / hoje / dataInicio / dataFim                                                                                                                         | period / month / week / today / startDate / endDate                                                                                                                   |
| totalPaginas / itensPorPagina                                                                                                                                                | totalPages / itemsPerPage                                                                                                                                             |
| formatarQuantidade / formatarMoeda / formatarData                                                                                                                            | formatQuantity / formatCurrency / formatDate                                                                                                                          |
| criarFiltrosPadrao / numeroCsv                                                                                                                                               | createDefaultFilters / csvNumber                                                                                                                                      |
| pagina(s) / página                                                                                                                                                           | page(s)                                                                                                                                                               |
| tela / componente / propriedades (Props)                                                                                                                                     | screen / component / props                                                                                                                                            |
| selecionarEstoque / localEstoque                                                                                                                                             | selectStock / localStock                                                                                                                                              |
| parabens                                                                                                                                                                     | congrats                                                                                                                                                              |
| meses / DIAS_SEMANA / NOME_CATEGORIA                                                                                                                                         | MONTHS / WEEKDAYS / CATEGORY_NAME                                                                                                                                     |
| ITENS_POR_PAGINA / PAGE_SIZE                                                                                                                                                 | ITEMS_PER_PAGE                                                                                                                                                        |
| AdminAprovacoes / AdminAvarias / AdminContestacoesPage / AdminIncidentesPage                                                                                                 | AdminApprovalsPage / AdminDamagesPage / AdminContestsPage / AdminIncidentsPage                                                                                        |
| IndexVencimentos / IndexAvarias / IndexConferencias / IndexMetas / IndexPoints / IndexProfile                                                                                | ExpirationsPage / DamagesPage / ConferencesPage / TargetsPage / PointsPage / ProfilePage                                                                              |
| LogsPagina / PointsPagina / OcorrenciasPage / ChecklistSemana / Auditoria                                                                                                    | LogsPage / PointsAdminPage / OccurrencesPage / WeeklyChecklistPage / AuditPage                                                                                        |
| RelatorioAvarias / ProdutoAvariaProps / ProdutoConferidoProps / CadastrarAvaria / EditarVencimento / TabelaDinamica / Contestacao / NovaOcorrenciaModal / VerificacaoUsuario | DamageReport / DamageProductProps / CheckedProductProps / CreateDamageForm / EditExpirationForm / DynamicTable / Contestation / NewOccurrenceModal / UserVerification |
| preco / custo / valor / ativo / inativo                                                                                                                                      | price / cost / value / active / inactive                                                                                                                              |
| resposta / retorno / requisicao                                                                                                                                              | response / result / request                                                                                                                                           |
| inicio / fim / primeira / ultima                                                                                                                                             | start / end / first / last                                                                                                                                            |
| pendente(s) / lida(s) / não lidas                                                                                                                                            | pending / read / unread                                                                                                                                               |
| confirmar / confirmarAcao / confirmarLote / confirmarOk                                                                                                                      | confirm / confirmAction / confirmBatch / confirmAcknowledgment                                                                                                        |
| marcarComoLida / enviarFoto / alterarSenha / validarNovaSenha / validarSenha                                                                                                 | markAsRead / uploadPhoto / changePassword / validateNewPassword / validatePassword                                                                                    |
| dataInicial / dataFinal / dataInicio / dataFim                                                                                                                               | initialDate / finalDate / startDate / endDate                                                                                                                         |
| mesSelecionado / semanaAtual / diaSemana / fimDeSemana / hojeFormatado                                                                                                       | selectedMonth / currentWeek / weekday / weekend / formattedToday                                                                                                      |
| termo / chave / alvo / tipo / origem / situacao                                                                                                                              | term / key / target / type / origin / status                                                                                                                          |
| grafico / tabela / relatorio                                                                                                                                                 | chart / table / report                                                                                                                                                |

Arquivos com maior densidade (prioridade): `rank/index.tsx` (88 ident.), `admin/rank/boost.tsx` (83), `admin/aprovacoes/index.tsx` (77), `admin/checklist/index.tsx` (71), `checklist/index.tsx` (68), `ocorrencias/index.tsx` (63), `admin/avarias/index.tsx` (62), `admin/conferenceWeekly` (62 — será removido), `admin/users/index.tsx` (60), `recebimento/index.tsx` (56), `avarias/index.tsx` (53), `admin/contestacoes/index.tsx` (52), `stockTools/index.tsx` (47), `metas/conferenciaCalendario.tsx` (46), `avarias/cadastrar.tsx` (44), `tasks/index.tsx` (43), `conferencias/tabela.tsx` (42), `vencimentos/editar.tsx` (41), `admin/receipt/index.tsx` (40), `admin/conference/index.tsx` (38).

Mais 21 arquivos com menor densidade completam os 54 arquivos.

**Testes da Fase 2:** um arquivo por commit. Após cada arquivo: `npm run verify` + `rg -n "nomeAntigo" src` vazio + smoke manual da página (carrega dados, filtros, paginação, envio de formulário). Como o `tsc` está com `strict`, `noUnusedLocals` e `noUnusedParameters`, rename errado/parcial quebra o typecheck na hora. Para símbolos exportados/importados entre arquivos (componentes, tipos, constantes), o `verify:imports` + `tsc` acusam qualquer import órfão; rodar o teste de render da rota se a Fase 0.8 estiver ativa.

### Fase 3 — Serviços de API tipados

Criar `src/services/` e substituir chamadas inline:

- `auth.ts` (login, logout, logoutAll, changePassword, uploadPhoto)
- `profile.ts`, `locals.ts`, `warnings.ts`, `messages.ts`
- `shelflife.ts` (`/shelflife/`)
- `damages.ts` (`/damaged/`)
- `conferences.ts` (`/conference/`, `/target/conference`)
- `tasks.ts` (`/task/`, `/task/admin/`)
- `receipts.ts` (`/receipt/`)
- `rank.ts` (`/rank/anonimizado`, `/rank/points/{month}`, `/rank/boost`, `/rank/contestacoes`)
- `occurrences.ts` (`/stock-occurrences/`)
- `stockTools.ts` (`/stock-tools/`)
- `audit.ts` (`/audit/`), `logs.ts` (`/logs/`, `/admin/*`)
- `externalErp.ts` (`/external/erp/json/*`)

`authStore` passa a usar `services/auth.ts` e `services/profile.ts`.

**Testes da Fase 3:** teste unitário por serviço com axios mockado checando método, URL, params e body exatamente iguais aos da chamada inline antiga (contrato); `npm run verify:imports -- --no-inline-api` = 0 ocorrências de `api.get/post/put/patch/delete` fora de `src/services` e `src/lib/api.ts`; smoke das páginas conferindo na aba Network que as mesmas requisições (URL/params) continuam sendo feitas e que o interceptor de 401 segue deslogando.

### Fase 4 — Deduplicação e utilitários

- `src/utils/format.ts`: `formatQuantity`, `formatCurrency`, `formatDate`, `csvNumber`, `escapeHtml` (substituir as 6 cópias).
- `src/utils/apiError.ts`: `getApiError`, `describeValueGuardError`.
- `src/constants/pagination.ts`: `ITEMS_PER_PAGE`.
- `src/hooks/usePagination.ts` (opcional) para reduzir repetição em tabelas.
- Revisar `ChecklistSemana` × `AdminChecklist` para extrair componentes/hook comuns.

**Testes da Fase 4:** antes de apagar as cópias antigas, criar testes de `src/utils/format.ts` com os mesmos casos de borda (null, undefined, 0, decimais, pt-BR, datas inválidas) e comparar saída a saída com as funções antigas; smoke das telas que usam os helpers (`admin/avarias`, `avarias`, `admin/aprovacoes`, `admin/rank/boost`, `stockTools`) conferindo valores formatados. `npm run verify` + `test:run`.

### Fase 5 — Textos visuais (EN → PT)

| Arquivo                                      | Texto                     | Novo                 |
| -------------------------------------------- | ------------------------- | -------------------- |
| `pages/vencimentos/index.tsx`                | `Edit` (sr-only)          | `Editar`             |
| `admin/checklist/index.tsx`                  | `Quantity System`         | `Quantidade Sistema` |
| `admin/external/erp-upload.tsx`              | `Upload ERP`              | `Importar ERP`       |
| `admin/points/index.tsx`                     | `User ID`                 | `ID do usuário`      |
| `admin/rank/boost.tsx`                       | `User ID`                 | `ID do usuário`      |
| `avarias/index.tsx`, `avarias/cadastrar.tsx` | `aria-label="Loading..."` | `Carregando...`      |
| `pages/layout.tsx`                           | `alt="User profile"`      | `Foto do usuário`    |

`Menu` e demais termos já em PT-BR permanecem.

**Testes da Fase 5:** busca automática pelos termos EN (`Quantity System`, `Upload ERP`, `User ID`, `Loading...`, `User profile`, `>Edit<`) retornando 0 em `src/`; inspeção visual das telas listadas; `npm run verify` + `test:run`.

### Fase 6 — Rotas (decisão necessária)

- Opção A (recomendada): manter URLs atuais; corrigir apenas a duplicata `/tarefas` → `/tasks` (com redirect).
- Opção B: padronizar URLs canônicas em inglês (`/points`, `/expirations`, `/damages`, `/conferences`, `/occurrences`, `/receipts`, `/targets`, `/checklist`, `/audit`, `/admin/users`, ...) com `<Navigate>` das rotas antigas para as novas (preserva favoritos/links existentes).

**Testes da Fase 6:** teste unitário de redirect (rota antiga → nova, se Opção B); abrir cada URL diretamente e dar **F5** (garantir que refresh em rota protegida não desloga nem dá 404); clicar em todos os itens de menu/dropdown; conferir que o `navigate(...)` do código aponta para os caminhos novos.

### Fase 7 — Guardrails e documentação

- Atualizar `README.md`, `DOCUMENTACAO_FRONTEND.md` e docs em `docs/` (nomes de arquivos/rotas alterados).
- Adicionar seção de convenções (2.1–2.4) ao README.
- ESLint: regras de `naming-convention` (opcional), `no-restricted-syntax` para banir `alert`/`confirm` (se migrar para componentes).
- CI/local: `tsc -b`, `lint`, `format:check`, `build`.

**Testes da Fase 7:** `npm run verify`, `npm run format:check`, `npm run test:run`, `npm run build` + `npm run preview` abrindo todas as rotas da tabela 4.5. Confirmar que o build gera um bundle novo (hash diferente do atual) — validar que o `dist/` publicado corresponde ao código testado.

### Fase 8 — Substituir `alert()`/`confirm()` (opcional, posterior)

Unificar feedback em componente de toast e diálogo de confirmação com mensagens pt-BR.

**Testes da Fase 8:** `npm run verify:imports -- --no-native-dialogs` = 0; teste manual de cancelar/confirmar em ações destrutivas (excluir vencimento, finalizar recebimento, reabrir) garantindo que cancelar não chama a API; `test:run` + smoke.

---

## 4. Testes e verificação por mudança

Nenhuma renomeação/movimentação é considerada concluída sem passar pelo gate abaixo. O objetivo é pegar **import quebrado, arquivo não encontrado, divergência de maiúsculas/minúsculas e export ausente** antes de chegar ao deploy (no Windows um import com caixa errada funciona; no servidor Linux quebra).

### 4.1 Gate obrigatório (rodar após CADA alteração, antes de cada commit)

Scripts novos em `package.json`:
| Script | Comando | O que garante |
|---|---|---|
| `typecheck` | `tsc -b` | tipos, imports/exports inexistentes, variáveis não usadas (`noUnusedLocals`/`noUnusedParameters`) |
| `lint` | `eslint .` | regras de hooks, vars, boas práticas |
| `verify:imports` | `node scripts/verify-imports.mjs` | imports relativos resolvidos, caixa correta, código morto (seção 4.2) |
| `build` | `tsc -b && vite build` | Rollup falha se algum import não for resolvido; gera bundle |
| `verify` | `npm run typecheck && npm run lint && npm run verify:imports && npm run build` | atalho único do gate |
| `format:check` | `prettier . --check` | formatação (usar antes de fechar a fase) |

**Definition of Done de cada mudança/commit:**

1. `npm run verify` verde (0 erros).
2. Em rename/remoção: busca pelo nome antigo em `src/` retorna 0 (`rg -n "nomeAntigo" src`).
3. Smoke manual da(s) rota(s) afetada(s) (tabela 4.5): sem tela branca, sem erro no console, sem request 404/500 inesperado.
4. `git diff --stat` revisado (sem arquivos inesperados; renames aparecendo como `R`).
5. `npm run test:run` verde (se a Fase 0.8 estiver adotada).

### 4.2 Script `scripts/verify-imports.mjs` (checagens automatizadas)

- Percorre todos os `.ts/.tsx` de `src/`, resolve cada import relativo (`./`, `../`) aceitando `.ts`, `.tsx`, `.css`, `.json` e `index.tsx`.
- **Falha (exit 1)** se: (a) import aponta para arquivo inexistente; (b) **a caixa do caminho diverge do nome real do arquivo** (checagem case-sensitive comparando com `readdir`); (c) o mesmo módulo é importado com grafias diferentes no projeto; (d) importação circular (warning configurável).
- Lista **arquivos não alcançados** a partir de `src/main.tsx` (whitelist: `src/vite-env.d.ts`) — usado para validar a remoção de código morto na Fase 0.
- Flags para fases posteriores:
  - `--no-inline-api`: falha se houver `api.get/post/put/patch/delete` fora de `src/services/**` e `src/lib/api.ts` (Fase 3).
  - `--no-native-dialogs`: falha se houver `alert(` ou `confirm(` (Fase 8).
  - `--no-pt-identifiers`: falha se aparecer identificador da lista PT do dicionário (Fase 2 em diante).
  - `--en-ui-check`: procura termos EN conhecidos em strings/JSX (Fase 5).
- Relatório legível (`arquivo:linha — problema`) e exit code ≠ 0 quando houver falha.

### 4.3 Testes unitários e de render (recomendado, Fase 0.8)

- Instalar `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`; configurar `test: { environment: "jsdom", setupFiles: ["./src/test/setup.ts"] }` no `vite.config.ts`; scripts `test` (watch) e `test:run`.
- Cobertura mínima planejada:
  - `utils/format.test.ts` — `formatQuantity`, `formatCurrency`, `formatDate`, `csvNumber`, `escapeHtml` com casos de borda (null, undefined, 0, decimais, pt-BR, datas inválidas), comparando com o comportamento das cópias antigas antes de removê-las (Fase 4).
  - `services/*.test.ts` — axios mockado (`vi.mock`): método, URL, params e body iguais ao contrato do backend (Fase 3).
  - `store/authStore.test.ts` — `setUserFromToken` (válido/expirado/inválido), `checkTokenValidity`, `loadProfile` com 401 limpando sessão.
  - `components/ProtectedRoute.test.tsx` — autenticado renderiza; sem sessão → `/login`; `adminOnly` com não-admin → `/`.
  - `routes.test.tsx` — renderiza cada rota com usuário autenticado e API mockada, garantindo que nenhuma quebra por import/render (smoke automatizado das 37 rotas).
  - Testes de redirect de rota (Fase 6, se Opção B).

### 4.4 Testes por fase (resumo)

| Fase                | Teste automatizado                                            | Teste manual                                                                                          |
| ------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 0 — limpeza/stores  | `verify:imports` (4 mortos → 0), `verify`, `test:run`         | login → `/pontos`; F5 em rota protegida; logout; `/tarefas` → `/tasks`; não-admin em `/admin/*` → `/` |
| 1 — pastas/arquivos | `verify:imports` (0 quebrados/0 caixa), `verify`              | abrir cada rota renomeada; CSS (`view.css`) carregando; console limpo                                 |
| 2 — símbolos        | `tsc` + `lint` + `verify` por arquivo; `rg` nome antigo vazio | página carrega dados, filtros, paginação, submit                                                      |
| 3 — services        | testes de contrato com axios mockado; `--no-inline-api` = 0   | Network com URL/params/body idênticos; 401 continua deslogando                                        |
| 4 — utils/dedup     | testes de formatação comparando com cópias antigas            | valores formatados nas telas que usam os helpers                                                      |
| 5 — textos          | busca EN = 0                                                  | inspeção visual das telas listadas                                                                    |
| 6 — rotas           | testes de redirect (se Opção B)                               | URL direta + F5 em cada rota; menu/dropdown; `navigate()` atualizados                                 |
| 7 — docs/guardrails | `verify` + `test:run` + `format:check` + `build`/`preview`    | todas as rotas da tabela 4.5 no preview; hash do bundle novo                                          |
| 8 — dialogs         | `--no-native-dialogs` = 0; testes cancelar/confirmar          | cancelar não chama API; confirmar executa e mostra toast pt-BR                                        |

### 4.5 Smoke test manual — checklist de rotas (repetir nas rotas afetadas por cada fase)

Para cada tela: página abre sem tela branca; console sem erro; dados carregam (200); F5 mantém sessão (token válido); nenhuma requisição em loop.

| Rota                                                                                  | Perfil   | Validar                                                             |
| ------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------- |
| `/login`                                                                              | público  | login válido redireciona `/pontos`; inválido mostra erro PT         |
| `/` e `/vencimentos`                                                                  | operador | lista, cadastrar, editar, excluir                                   |
| `/vencimentos/visualizar`                                                             | público  | abre sem token                                                      |
| `/avarias`                                                                            | operador | lista, filtros, cadastrar, relatório                                |
| `/conferencias`                                                                       | operador | lista, cadastrar, gráfico                                           |
| `/ocorrencias`                                                                        | operador | lista, filtros, nova ocorrência                                     |
| `/recebimento`                                                                        | operador | busca produto, fotos, finalizar/reabrir                             |
| `/pontos`                                                                             | operador | ranking (`usuarios`), pontos do mês, boost, histórico, contestações |
| `/metas`, `/metas/conferencia`, `/metas/avarias`                                      | operador | indicadores e calendário                                            |
| `/checklist`                                                                          | operador | semana atual, marcar itens, imprimir                                |
| `/ferramentas-estoque`                                                                | operador | listagens, exportar/imprimir                                        |
| `/auditoria`                                                                          | operador | busca por código do produto                                         |
| `/tasks` (`/tarefas` redireciona) e `/task/export`                                    | operador | lista, itens, exportação CSV/PDF                                    |
| `/profile`                                                                            | operador | dados, foto, trocar senha                                           |
| `/admin/users`, `/admin/logs`, `/admin/lgpd`                                          | admin    | listar/paginar/ações                                                |
| `/admin/tasks`, `/admin/aprovacoes`                                                   | admin    | listar, aprovar/reprovar, ERP                                       |
| `/admin/avarias`, `/admin/contestacoes`, `/admin/incidentes`                          | admin    | listar, filtros, modais                                             |
| `/admin/receipt`, `/admin/checklist`                                                  | admin    | listar, ações                                                       |
| `/admin/pontos`, `/admin/rank`, `/admin/rank/boost`, `/admin/rank/analise`            | admin    | listar, revisar, exportar                                           |
| `/admin/conferencia/analise`, `/admin/metas`, `/admin/erp-json`, `/task/admin/export` | admin    | telas e ações                                                       |
| rota inexistente                                                                      | —        | 404 em PT                                                           |

### 4.6 Política de bloqueio

- Se qualquer passo do gate falhar, corrigir ou reverter **antes** de passar para o próximo arquivo/domínio; nunca acumular renames quebrados.
- Rodar `npm run verify` + `npm run test:run` antes de cada push e antes do deploy; validar o build publicado (o problema do `/pontos` em produção foi causado justamente por bundle antigo publicado, não pelo código local).

---

## 5. Decisões pendentes

1. **URLs das rotas**: manter as atuais (PT) ou criar canônicas em EN com redirect? (recomendo manter atuais + remover duplicata `/tarefas`).
2. **Comentários de código**: traduzir todos para inglês ou manter PT? (recomendo inglês).
3. **Textos visuais**: manter literais pt-BR inline (mais simples) ou centralizar mensagens reutilizáveis em `src/constants/messages.ts`? (recomendo inline + constantes para mensagens repetidas).
4. **Remover código morto** (4 arquivos listados) e a rota duplicada `/tarefas`? (recomendo sim).
5. **Migrar `alert()`/`confirm()` nativos** para componentes (Fase 8)?
6. **Adotar Vitest + Testing Library** (Fase 0.8) agora ou só o gate `verify` + smoke manual? (recomendo adotar desde o início).
7. **Contrato da API**: confirmado que endpoints e nomes de campos em PT (ex.: `usuarios`, `local_id`, `nome`, `posicao`, `sou_eu`) **não** serão renomeados; apenas o front cria tipos/serviços com nomes em inglês.

---

## 6. Ordem sugerida e estimativa

| Fase | Escopo                                                                   | Gate de teste                              | Estimativa |
| ---- | ------------------------------------------------------------------------ | ------------------------------------------ | ---------- |
| 0    | Limpeza, stores, componentes globais, wrapper de rota, `verify` + Vitest | `verify`, `test:run`, smoke inicial        | 0,5–1 dia  |
| 1    | Renomear pastas/arquivos (~35 arquivos)                                  | `verify:imports`, `verify`, smoke por rota | 0,5–1 dia  |
| 2    | Renomear símbolos em 54 arquivos (~440 declarações)                      | `verify` + `rg` por arquivo + smoke        | 3–5 dias   |
| 3    | Camada `services/` (~18 módulos, ~70 endpoints)                          | testes de contrato + `--no-inline-api`     | 1–2 dias   |
| 4    | Utilitários e deduplicação                                               | testes de `format` + smoke                 | 0,5–1 dia  |
| 5    | Textos EN → PT (7 pontos)                                                | busca EN = 0 + visual                      | 0,5 dia    |
| 6    | Rotas (se Opção B)                                                       | testes de redirect + F5 manual             | 0,5–1 dia  |
| 7    | Docs, lint e build final                                                 | `verify` + `test:run` + `preview`          | 0,5 dia    |
| 8    | Toasts/confirm (opcional)                                                | `--no-native-dialogs` + testes             | 1–2 dias   |

**Total estimado:** 7–13 dias de trabalho, sem mudança de comportamento visível (exceto os textos EN→PT), com gate de verificação em cada arquivo alterado.
