# Execução do Rank Simples e Justo v1 (v1.2) — registro por passo

> **Status geral:** passos 0 a 5, 8, 9 e 10 concluídos (código). Passo 6 (testes) e passo 7 (piloto) pendentes.
> Este arquivo divide `docs/rank/rank_v1_implementacao.md` em passos e serve de diário de execução.
> Regra: um passo só muda para `Concluído` quando a verificação do passo passar.

## Legenda de status

| Status | Significado |
| --- | --- |
| `Pendente` | Ainda não começou |
| `Em andamento` | Alteração iniciada, sem verificação final |
| `Concluído` | Feito e verificado |
| `Bloqueado` | Depende de decisão (seção 11 do plano) |
| `Pulado` | Fora do escopo por decisão registrada |

## Modelo de registro de cada passo

```md
### Passo N — <nome> (Status: Pendente)

- **Objetivo:**
- **Arquivos:**
- **O que foi feito:**
- **Limitações / riscos:**
- **Decisões tomadas:**
- **Verificação:**
- **Data / responsável:**
```

---

## Visão geral dos passos

| Passo | Nome | Depende de | Status |
| --- | --- | --- | --- |
| 0 | Decisões abertas | — | Concluído |
| 1 | Modelos, colunas e migração | 0 (parcial) | Concluído |
| 2 | Regra central (`rank_rules.py`) | 1 | Concluído |
| 3 | Concessão de pontos pela regra nova | 2 | Concluído |
| 4 | Estorno por `action_id` | 2 | Concluído |
| 5 | Rotas `summary`, `boost` e `get_rank.py` | 1, 2 | Concluído |
| 6 | Testes e checklist de validação | 1–5 | Pendente |
| 7 | Piloto por filial (opcional) | 6 | Pulado |
| 8 | Boost próprio para usuário comum | 5 | Concluído |
| 9 | Boost de atraso global | 2, 8 | Concluído |
| 10 | Ajuste boost dias e boost atraso dinâmico | 9 | Concluído |

---

## Passo 0 — Decisões abertas

**Status:** Concluído (15/12/2026)

- **Objetivo:** fechar as 6 decisões da seção 11 do plano antes de codar.
- **Arquivos:** `docs/rank/rank_v1_implementacao.md` (seção 11), este arquivo.
- **O que foi feito:** decisões fechadas com a sugestão padrão do plano (ver abaixo).
- **Decisões tomadas:**
  1. `rule_version`: pontos antigos recebem `"v1.0"` no backfill; pontos novos usam `"v1.2"`.
  2. Autor sem ponto no mês entra no grupo de ativos (`N + 1`) para o cálculo do primeiro boost.
  3. `meta_batida`: `true` com pelo menos 1 semana na meta.
  4. Boost de dias: olha todos os pontos do autor no dia anterior, sem filtrar filial.
  5. Piloto: **sem flag**. O v1.2 vale para todas as filiais (Passo 7 pulado).
  6. Diferença negativa: usa valor absoluto na faixa de esforço.
- **Limitações:** mudar uma decisão depois exige ajuste em pontos já gravados ou em consultas.
- **Verificação:** decisões registradas aqui e no código (`LEGACY_RULE_VERSION`, `extra_user_id`).

---

## Passo 1 — Modelos, colunas e migração

**Status:** Concluído (15/12/2026)

- **Objetivo:** criar a estrutura de dados do v1 sem mudar a regra de cálculo.
- **Arquivos:**
  - Novo: `app/models/rank_boost.py` (`RankBoostSnapshot`)
  - Alterado: `app/models/rank.py` (5 campos em `Point_Rank`; modelos de resposta `Point_RankRead`, `RankRuleDescription`, `RankSummaryUser`, `RankSummaryResponse`, `RankPointRead`, `RankBoostUser`, `RankBoostResponse`)
  - Alterado: `app/database/migrations.py` (`ensure_rank_v1_columns`)
  - Alterado: `main.py` (chama `ensure_rank_v1_columns(engine)` no startup)
  - Novo: `sql/migration_rank_v1.sql`
- **O que foi feito:**
  - `Point_Rank` ganhou `base_value`, `effort_factor`, `boost`, `streak_boost`, `rule_version`.
  - `RankBoostSnapshot` com índice único `(local_id, reference_date, user_id)`.
  - `ensure_rank_v1_columns`: adiciona colunas que faltam, faz backfill do legado (`base_value = value`, `effort_factor = 1.0`, `boost = 0`, `streak_boost = 0`, `rule_version = 'v1.0'`) e cria `rank_boost_snapshot`.
  - SQL manual em `sql/migration_rank_v1.sql` espelha a migração.
- **Limitações / riscos:**
  - A migração **não foi executada no banco real**; só foi validada por compilação/import.
  - `rule_version` é adicionada sem default no banco: linhas antigas ficam nulas e viram `'v1.0'` no backfill; o ORM grava `'v1.2'` nos pontos novos.
  - Snapshot repetido antes de criar o índice único faria a criação da constraint falhar (não ocorre em banco novo).
- **Verificação:** `compileall` e import dos módulos OK.
- **Data / responsável:** 15/12/2026

---

## Passo 2 — Regra central (`rank_rules.py`)

**Status:** Concluído (15/12/2026)

- **Objetivo:** concentrar toda a regra v1 em um arquivo só.
- **Arquivo:** novo `app/routers/rank/rank_rules.py`.
- **O que foi feito:**
  - Constantes `RULE_VERSION = "v1.2"`, `LEGACY_RULE_VERSION = "v1.0"`, nomes das 7 ações, `STREAK_CATEGORIES`, `POINT_RULES` (descrição fixa das ações).
  - Funções: `effort_factor_for_difference`, `effort_factor_for_cost`, `is_admin_user`, `streak_boost_for_count`, `categories_on_day`, `streak_boost_for_user`, `reference_friday`, `active_users`, `_compute_weekly_snapshot`, `weekly_boost_for_user`, `round_point`, `compute_point_value`, `award_point`, `reverse_points_by_action`.
  - Regra de data: sexta de referência anterior ao dia 1 do mês → boost 0.
  - Snapshot usa pontos do mês até o fim da sexta de referência; `extra_user_id` inclui o autor sem ponto no mês (`N + 1`).
  - Snapshots já gravados na semana não são recalculados; ao entrar um autor novo, só o snapshot dele é criado.
- **Limitações / riscos:**
  - `award_point` não faz `commit`; cada chamador faz o commit.
  - `User.admin` é lido do banco.
  - Concorrência: dois cadastros iguais na mesma filial podem passar pela validação antes do commit.
  - `weekly_boost_for_user` usa a data de hoje (não a data do ponto) para achar a sexta vigente.
- **Verificação:** script temporário em SQLite em memória (removido depois) passou com faixas de esforço, arredondamento `5 × 1,5 × 1,5 × 1,06 = 11,9`, mínimo 1,0, boost de atraso 80/56/40/0 → 0/30/50/100, gate de admin, anti-duplicidade por `action_id` e por filial, streak 3 categorias → 6%.
- **Data / responsável:** 15/12/2026

---

## Passo 3 — Concessão de pontos pela regra nova

**Status:** Concluído (15/12/2026)

- **Objetivo:** fazer todos os pontos passarem por `award_point`.
- **Arquivos:**
  - `app/routers/approval_utils.py` (`award_action_points` aceita `effort_value` e chama `award_point`)
  - `app/routers/conference/admin_conference.py` (passa `diference`; bloqueio 4 olhos)
  - `app/routers/damaged/admin_damaged.py` (passa `cost_total`; bloqueio 4 olhos)
  - `app/routers/task/points.py` (`award_point`; item usa `difference`; conclusão fator 1,0)
  - `app/routers/shelflife/create_shelflife.py` (`award_point`, base 5)
  - `app/routers/shelflife/edit_shelftlife.py` (`award_point`, base 1)
  - `app/routers/receipt/edit_receipt.py` (`award_point`, base 10, 1 por filial/dia)
  - `app/routers/receipt/admin_receipt.py` (`award_point` com autor `receipt.user_id`)
- **O que foi feito:** todos os pontos dos 8 arquivos agora usam `award_point`; 4 olhos aplicado antes de mudar `approval_status` (403 se o autor tentar aprovar/reprovar o próprio cadastro).
- **Limitações / riscos:**
  - Rotas não exercitadas via HTTP (sem banco/autenticação de teste).
  - 4 olhos vale também para reprovação, não só aprovação.
  - Em `admin_conference`/`admin_damaged`, o admin que também é autor do cadastro não consegue aprovar o próprio cadastro.
- **Verificação:** compilação e import OK; lógica de `award_point` testada no Passo 2.
- **Data / responsável:** 15/12/2026

---

## Passo 4 — Estorno por `action_id`

**Status:** Concluído (15/12/2026)

- **Objetivo:** apagar o ponto certo quando o cadastro de origem é excluído.
- **Arquivos:**
  - `app/routers/conference/delete_conference.py`
  - `app/routers/damaged/delete_damaged.py`
  - `app/routers/shelflife/delete_shelflife.py`
- **O que foi feito:** os 3 deletes usam `reverse_points_by_action` por `action_id` (conferência, avaria; criar e editar vencimento). Dados para o log são guardados antes do `session.delete`. A validação por janela (`delete=True`) saiu desses deletes.
- **Limitações / riscos:**
  - `delete_shelflife.py`: a resposta mudou de um objeto `HTTPException` (retorno antigo quebrado) para `{"message": "Shelflife id N deleted successfully"}`.
  - `delete_conference.py` e `delete_damaged.py` mantêm a checagem de permissão existente.
  - Não testado via HTTP.
- **Verificação:** compilação e import OK.
- **Data / responsável:** 15/12/2026

---

## Passo 5 — Rotas `summary`, `boost` e ajuste de `get_rank.py`

**Status:** Concluído (15/12/2026)

- **Objetivo:** expor o ranking e o boost atual como descrito em `rank_v1.md`.
- **Arquivos:**
  - Novos: `app/routers/rank/rank_service.py` (helpers comuns), `app/routers/rank/get_rank_summary.py`, `app/routers/rank/get_rank_boost.py`
  - Alterados: `app/routers/rank/__init__.py` (summary e boost registrados antes das rotas dinâmicas), `app/routers/rank/get_rank.py` (`response_model=list[Point_RankRead]`, exclui autores admin)
- **O que foi feito:**
  - `GET /rank/summary?month=AAAA-MM&local_id=`: só admin (403); mês inválido 400; total, total sem boost, por ação, posição por filial, boosts atuais, multiplicador, categorias de ontem (contagem), `meta_batida` (≥1 semana, meta 150) e `usuarios_ativos`.
  - `GET /rank/boost?month=AAAA-MM&local_id=`: só admin (403); boost atual de cada usuário, categorias de ontem (lista), pontos com `ponto_base`, `fator_esforco`, `ponto_original_sem_boost`, `boost_atraso_pct`, `boost_dias_pct`, `ponto_final`, `descricao`, `descricao_boost`, `calculo`, `regra` (versão), e bloco `regras` com as 7 ações.
  - Legado (`base_value` nulo): tratado como v1.0, base = `value`, fator 1,0, sem boost; `calculo` mostra "(legado, sem boost)".
  - Consulta cria o snapshot da semana sob demanda e faz `commit`.
- **Limitações / riscos:**
  - `boost_atual`/`boost_atraso_vigente` usam a semana de hoje, mesmo quando `month` é um mês passado.
  - Rotas não exercitadas via HTTP (sem banco/autenticação de teste).
  - O `commit` das rotas persiste apenas snapshots criados na consulta.
- **Verificação:** compilação e import OK.
- **Data / responsável:** 15/12/2026

---

## Passo 6 — Testes e checklist de validação

**Status:** Pendente (depende dos Passos 1–5)

- **Objetivo:** provar os 10 itens da seção 10 do plano no banco/ambiente real.
- **Arquivo sugerido:** `tests/test_rank_v1.py` (pytest) ou script/requests.
- **O que foi feito:** parte dos itens 1, 2, 3, 4, 5 e 6 foi coberta pelo script temporário em SQLite (ver Passo 2); itens de HTTP, estorno e rotas ainda não.
- **Limitações / riscos:**
  - O projeto não tem testes automáticos hoje.
  - Itens não cobertos ainda: 3.1 (4 olhos via HTTP), 7 (estorno), 8 (rotas/JSON), 9 (compatibilidade das rotas antigas), 10 (comparação de ranking).
- **Verificação:** rodar os 10 itens e colar o resultado resumido aqui.
- **Data / responsável:**

---

## Passo 7 — Piloto por filial (opcional)

**Status:** Pulado (15/12/2026)

- **Objetivo:** rodar o v1 em uma filial por 30 dias sem mudar o ranking das outras.
- **O que foi feito:** não implementado. Decisão do Passo 0: v1.2 ligado para todas as filiais.
- **Limitações / riscos:** não há flag `RANK_V1_LOCALS`; para comparar cenários, usar `summary` sem boost × com boost.
- **Verificação:** —
- **Data / responsável:** 15/12/2026

---

## Passo 8 — Boost próprio para usuário comum

**Status:** Concluído (15/12/2026)

- **Objetivo:** permitir que o usuário comum veja o próprio boost atual e o detalhamento completo dos seus pontos pelo `GET /rank/boost`, incluindo o boost da semana vigente.
- **Arquivos:**
  - Alterados: `app/models/rank.py` (`RankWeekBoost` e `semana` em `RankBoostUser`), `app/routers/rank/get_rank_boost.py`.
  - Documentação: `docs/rank/rank_v1_rotas_frontend.md`, `docs/rank/rank_v1.md`, `README.md` (raiz), este arquivo; descrição da rota no OpenAPI (`/docs`).
- **O que foi feito:**
  - `GET /rank/boost` continua permitido para admin (vê todos, filtro opcional `local_id`).
  - Usuário comum (não admin) recebe somente o próprio registro em `usuarios` (1 item). Se não tiver ponto no mês, o registro vem com `total: 0`, `pontos: []`, posição após os usuários com ponto e boosts atuais calculados.
  - Para usuário comum, o `local_id` da query é ignorado e vale a filial do cadastro (`User.local`).
  - Novo bloco `semana` em cada usuário: `vigente`, `inicio`, `fim`, `sexta_referencia`, `boost_atraso`, `congelado_em`, `pontos_semana`, `total_semana`.
  - Admin que tiver `admin == 1` no banco também é tratado como admin, mesmo que o token não traga a flag.
  - Rota descrita no Swagger (`/docs`) com resumo, descrição de acesso e respostas documentadas.
- **Limitações / riscos:**
  - O bloco `semana` usa a semana de hoje, mesmo quando `month` é um mês passado.
  - A rota cria e faz commit do snapshot da semana sob demanda quando ainda não existe (inclusive para usuário sem pontos).
  - Não testado via HTTP real; testado chamando a função da rota direto em SQLite.
- **Verificação:** `compileall` OK; script temporário em SQLite passou: admin vê 2 usuários; usuário comum vê só o próprio registro; `local_id` enviado por usuário comum é ignorado (`local_id=1` → resposta com filial 3); boost de atraso 100% e `semana` com `vigente: true`, `pontos_semana`, `congelado_em`; usuário sem pontos recebe registro zerado com `posicao` após os demais.
- **Data / responsável:** 15/12/2026

---

## Passo 9 — Boost de atraso global

**Status:** Concluído (16/12/2026)

- **Objetivo:** calcular o boost de atraso em todas as filiais juntas (grupo global), não mais por filial. A posição no ranking e o boost de dias continuam como estão.
- **Arquivos:**
  - Alterados: `app/routers/rank/rank_rules.py` (`_compute_weekly_snapshot`, `weekly_boost_for_user`, `award_point`), `app/routers/rank/get_rank_boost.py`, `app/routers/rank/get_rank_summary.py`.
  - Alterados: `app/models/rank_boost.py` (`RankBoostSnapshot` sem `local_id`), `app/database/migrations.py` (`ensure_rank_v1_columns`), `sql/migration_rank_v1.sql`.
  - Documentação: `docs/rank/rank_v1.md`, `docs/rank/rank_v1_implementacao.md`, `docs/rank/rank_v1_rotas_frontend.md`, `docs/rank/rank_v1_execucao.md`, `README.md`.
- **O que foi feito:**
  - `_compute_weekly_snapshot(session, ref_friday, extra_user_id=None)` soma os pontos do mês de todas as filiais, de usuários não admin. O líder global tem boost 0; os demais usam `100 × (maior_total − seu_total) / maior_total`.
  - `RankBoostSnapshot` perdeu `local_id`; índice único agora é `(reference_date, user_id)`.
  - `weekly_boost_for_user(session, user_id, today=None)` não recebe mais filial. Chamadas em `award_point`, `/rank/summary` e `/rank/boost` atualizadas.
  - `ensure_rank_v1_columns` descarta a tabela antiga `rank_boost_snapshot` quando ela tem `local_id` e cria a nova (snapshots são derivados e recriados sob demanda).
  - Filtros `local_id` das rotas continuam filtrando a lista de usuários, mas não mudam o boost de atraso.
- **Limitações / riscos:**
  - Snapshots já gravados por filial são perdidos na migração; o próximo acesso recria o snapshot global da semana.
  - A posição no ranking continua por filial; só o boost de atraso é global.
- **Decisões tomadas:** a pedido do usuário, o boost de atraso passou a ser global.
- **Verificação:** `compileall` OK; teste temporário em SQLite (removido depois) com dois usuários de filiais diferentes (filial 1 com 100 pontos na sexta 11/12, filial 3 com 0) passou: usuário da filial 1 com boost 0 e usuário da filial 3 com boost 100; 2 snapshots globais criados para 11/12; tabela sem `local_id`. Não testado via HTTP real.
- **Data / responsável:** 16/12/2026

---

## Passo 10 — Ajuste do boost de dias e boost de atraso dinâmico

**Status:** Concluído (16/12/2026)

- **Objetivo:** aumentar o boost de dias para até 30% (6% por categoria) e tornar o boost de atraso dinâmico, recalculado com os totais atuais do mês.
- **Arquivos:**
  - Alterado: `app/routers/rank/rank_rules.py` (`streak_boost_for_count`, `weekly_boost_for_user`, novo `_dynamic_atraso_boost`).
  - Documentação: `docs/rank/rank_v1.md`, `docs/rank/rank_v1_rotas_frontend.md`, `README.md`.
- **O que foi feito:**
  - `streak_boost_for_count`: 3 categorias = 18%, 4 = 24%, 5 = 30% (6% por categoria).
  - `_dynamic_atraso_boost`: calcula o boost com os totais atuais do mês (grupo global), em vez de usar o snapshot congelado. `weekly_boost_for_user` passou a retornar esse valor, mantendo o snapshot para `congelado_em` e `pontos_semana`.
- **Limitações / riscos:**
  - O snapshot semanal continua sendo criado sob demanda para `congelado_em`; seu `boost` não é mais usado.
  - A cada ponto, o boost pode variar conforme o ranking atual.
- **Verificação:** `compileall` OK; teste em SQLite confirmou dinâmico (A 100 pts → 0; B 0 pts → 100; após B ganhar 200 pts, A → 50 e B → 0) e streak counts [0,0,0,18,24,30].
- **Data / responsável:** 16/12/2026

---

## Passo 11 — Atualização da documentação OpenAPI (`/docs`)

**Status:** Concluído (16/12/2026)

- **Objetivo:** refletir no Swagger/OpenAPI as alterações do rank (boost global, boost de dias 6% por categoria até 30%, boost de atraso dinâmico, regra de estoque 2 pontos, acesso de usuário comum ao `/rank/boost`).
- **Arquivos:**
  - Alterados: `app/routers/rank/get_rank.py`, `app/routers/rank/get_rank_boost.py`, `app/routers/rank/get_rank_summary.py`.
- **O que foi feito:**
  - Adicionados `summary` e `description` aos endpoints de `get_rank.py`.
  - Atualizada a `description` de `/rank/boost` para citar boost global dinâmico, boost de dias 6% por categoria e regra de estoque (2 pontos).
  - Atualizados os docstrings de `/rank/boost` e `/rank/summary`.
- **Limitações / riscos:**
  - Não validado via HTTP (sem banco PostgreSQL ativo); apenas compilação.
- **Verificação:** `compileall` OK.
- **Data / responsável:** 16/12/2026

---

## Registro de problemas encontrados

| Data | Passo | Problema | Decisão / correção | Status |
| --- | --- | --- | --- | --- |
| 15/12/2026 | 2 | Snapshot do boost recalculava e duplicava linhas quando um autor novo entrava no grupo (`extra_user_id`). | `_compute_weekly_snapshot` ignora usuários que já têm snapshot na semana e só cria para os novos. | Corrigido |
| 15/12/2026 | 5 | `delete_shelflife.py` retornava um objeto `HTTPException` como corpo. | Passou a retornar `{"message": ...}`. | Corrigido |

## Referências

- Plano: `docs/rank/rank_v1_implementacao.md`
- Especificação: `docs/rank/rank_v1.md`
- Análise geral: `PLANO_RANK.md`
