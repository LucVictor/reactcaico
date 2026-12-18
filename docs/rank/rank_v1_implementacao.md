# Plano de implementação — Rank Simples e Justo v1 (v1.2)

> **Status:** plano de implementação. **Nada foi implementado.** Baseado em `docs/rank/rank_v1.md` e no
> código atual. Pode criar entidades, colunas, funções e rotas.

## 1. Visão geral

O Rank v1 muda a concessão de `Point_Rank` em 4 pontos:

1. **Valor do ponto** com fator de esforço e dois boosts (atraso e dias seguidos).
2. **Anti-duplicidade por filial** (`local_id` = `branch_code`), sem filtro por usuário.
3. **Admin fora do rank**: autor com `User.admin == 1` não gera ponto.
4. **Duas rotas novas**: `GET /rank/summary` e `GET /rank/boost`.

A base de cálculo fica em um arquivo novo (`app/routers/rank/rank_rules.py`). Todos os pontos passam a
ser criados por uma função única, para não repetir a regra em 6 lugares.

## 2. Arquivos que serão criados

| Arquivo | Conteúdo |
| --- | --- |
| `app/routers/rank/rank_rules.py` | Constantes, cálculo de fator, boost de atraso, boost de dias, gate de admin e `award_point` |
| `app/routers/rank/get_rank_summary.py` | Rota `GET /rank/summary` |
| `app/routers/rank/get_rank_boost.py` | Rota exclusiva `GET /rank/boost` |
| `app/models/rank_boost.py` | Entidade `RankBoostSnapshot` (snapshot semanal do boost de atraso) |
| `sql/migration_rank_v1.sql` | Migração manual: 5 colunas em `point_rank` + tabela `rank_boost_snapshot` + backfill |
| `docs/rank/rank_v1_implementacao.md` | Este plano |

## 3. Arquivos que serão alterados

| Arquivo | Alteração |
| --- | --- |
| `app/models/rank.py` | 5 campos novos em `Point_Rank` + modelos de resposta `RankSummary`, `RankBoostResponse`, `RankPointRead` |
| `app/database/migrations.py` | Nova função `ensure_rank_v1_columns(engine)` |
| `main.py` | Chamar `ensure_rank_v1_columns(engine)` junto das outras migrações |
| `app/routers/rank/__init__.py` | Incluir os routers de `summary` e `boost` |
| `app/routers/approval_utils.py` | `award_action_points` passa a usar `award_point` e aceitar o valor base do esforço |
| `app/routers/conference/admin_conference.py` | Passar `diference` como valor de esforço; bloquear aprovação pelo próprio autor (4 olhos) |
| `app/routers/damaged/admin_damaged.py` | Passar `cost_total` como valor de esforço; bloquear aprovação pelo próprio autor (4 olhos) |
| `app/routers/task/points.py` | Usar `award_point`; item usa `difference`; conclusão usa fator 1,0 |
| `app/routers/shelflife/create_shelflife.py` | Usar `award_point` (fator 1,0) |
| `app/routers/shelflife/edit_shelftlife.py` | Usar `award_point` (fator 1,0) |
| `app/routers/receipt/edit_receipt.py` | `complete_receipt` usa `award_point` (fator 1,0) |
| `app/routers/receipt/admin_receipt.py` | `force-complete` usa `award_point` com o autor `receipt.user_id` |
| `app/routers/conference/delete_conference.py` | Estorno por `action_id` |
| `app/routers/damaged/delete_damaged.py` | Estorno por `action_id` |
| `app/routers/shelflife/delete_shelflife.py` | Estorno por `action_id` (Criar e Editar Vencimento) |
| `app/routers/rank/get_rank.py` | Devolver os 5 campos novos; excluir admin |

Não muda: `pointValidation.py` (já filtra por `local_id`), `app/models/user.py`, `app/routers/task/edit_task.py`,
`app/routers/task/admin_create_task.py` (já chamam `award_task_points`), `app/routers/target/get_weekly_conference.py`,
`Rank_User`.

## 4. Dados e migração

### 4.1 `Point_Rank` (`app/models/rank.py`)

| Campo novo | Tipo | Padrão | Regra |
| --- | --- | --- | --- |
| `base_value` | `float \| None` | `None` | Valor base da ação (2, 3, 5, 10, 1). No histórico, copiar `value` |
| `effort_factor` | `float` | `1.0` | 1,0 / 1,25 / 1,5 |
| `boost` | `int` | `0` | Boost de atraso aplicado, 0–100 |
| `streak_boost` | `int` | `0` | Boost de dias aplicado, 0, 18, 24 ou 30 |
| `rule_version` | `str` | `"v1.2"` | Versão da regra gravada no ponto |

`value` continua sendo o **ponto final** creditado. Opcional: usar `"v1.0"` para pontos antigos no
backfill, para separar do cálculo novo nas consultas. O doc `rank_v1.md` usa `"v1.2"` como padrão;
decidir antes de rodar a migração.

### 4.2 Nova entidade `RankBoostSnapshot` (`app/models/rank_boost.py`)

O boost de atraso muda só na sexta-feira e vale até a próxima sexta, mas o sistema não tem job. Para
não mudar o boost a cada ponto, o valor semanal é guardado em uma tabela pequena e criado sob demanda
(primeiro ponto ou primeira consulta da semana):

| Campo | Tipo | Observação |
| --- | --- | --- |
| `id` | `int` PK | |
| `reference_date` | `date` | Sexta-feira de referência da semana |
| `user_id` | `int` FK `user.id` | Operador do grupo |
| `boost` | `int` | 0–100 calculado naquela sexta |
| `created_at` | `datetime` | |

Índice único: `(reference_date, user_id)`. O grupo do boost de atraso é **global** (todas as
filiais no mesmo cálculo).

Regra de data: `reference_date` = sexta-feira mais recente até hoje
(`hoje - timedelta(days=(hoje.weekday() - 4) % 7)`). Se essa sexta for anterior ao dia 1 do mês, o
boost vigente é **0** para todos (zera na virada do mês; só liga na primeira sexta do mês).

Cálculo determinístico na criação do snapshot: usa os pontos do mês com `time_stamp` até o fim da
sexta de referência (`< reference_date + 1 dia`). Assim, criar o snapshot depois não muda o resultado.

### 4.3 Migração

1. `ensure_rank_v1_columns(engine)` em `app/database/migrations.py`, no mesmo padrão de
   `ensure_approval_columns`: `inspect(engine)`, `ALTER TABLE ... ADD COLUMN` só do que falta, e
   `CREATE TABLE` do snapshot se não existir.
2. Backfill:
   - `point_rank.base_value = value` onde estiver nulo;
   - `effort_factor = 1.0`, `boost = 0`, `streak_boost = 0` para linhas antigas;
   - `rule_version = 'v1.2'` (ou `'v1.0'`, conforme decisão da seção 4.1).
3. `sql/migration_rank_v1.sql` com o mesmo SQL, para rodar antes do deploy se preferir.
4. Chamar `ensure_rank_v1_columns(engine)` em `main.py` logo depois de `ensure_task_item_cost_columns`.
5. `RankBoostSnapshot` também é criada por `SQLModel.metadata.create_all(engine)` no startup.

## 5. Regra central (`app/routers/rank/rank_rules.py`)

### 5.1 Constantes

```python
RULE_VERSION = "v1.2"
CONFERENCE = "Criar Conferência"
TASK_ITEM = "Conferir produto na task"
DAMAGED = "Criar Avaria"
TASK_COMPLETE = "Concluir Task"
RECEIPT = "Criar recebimento"
SHELFLIFE_CREATE = "Criar Vencimento"
SHELFLIFE_EDIT = "Editar Vencimento"
STREAK_CATEGORIES = {
    "conferencia": {CONFERENCE},
    "vencimento": {SHELFLIFE_CREATE, SHELFLIFE_EDIT},
    "recebimento": {RECEIPT},
    "task": {TASK_COMPLETE, TASK_ITEM},
    "avaria": {DAMAGED},
}
```

### 5.2 Funções

| Função | Entrada | Saída / regra |
| --- | --- | --- |
| `effort_factor_for_difference(value)` | diferença (usar `abs`) | 1,0 até 10; 1,25 de 11 a 20; 1,5 em 21+ |
| `effort_factor_for_cost(cost_total)` | custo total (usar `abs`) | 1,0 até 100; 1,25 de 100 a 999,99; 1,5 em 1000+ |
| `is_admin_user(session, user_id)` | id do autor | `User.admin == 1`. Usuário não encontrado não bloqueia |
| `streak_boost_for_user(session, user_id, now)` | autor e data | Conta as 5 categorias em `Point_Rank` do usuário no dia anterior (00:00–23:59). 0–2 = 0; 3 = 6; 4 = 8; 5 = 10. Olha o nome do ponto (`STREAK_CATEGORIES`) |
| `weekly_boost_for_user(session, user_id, today)` | autor, data | Acha a sexta de referência; se anterior ao dia 1 do mês, retorna 0. Lê ou cria `RankBoostSnapshot`. Retorna `boost` do autor e o snapshot |
| `_compute_weekly_snapshot(session, ref_friday)` | sexta | Busca `Point_Rank` do mês até o fim da sexta em todas as filiais, de usuários não admin. `max_total`; `boost = round(100 * (max_total - seu_total) / max_total)` limitado a 0–100. `N == 1` → todos 0. Grava um snapshot por usuário ativo |
| `active_users(session, local_id, start, end)` | filial e período | Usuários distintos com ≥1 `Point_Rank` no período, excluindo `User.admin == 1` |
| `award_point(session, *, name, base_value, product_code, local_id, user_id, action_id, days, effort_factor=1.0, now=None)` | dados do ponto | 1) sai se `user_id` vazio; 2) sai se autor admin; 3) sai se já existe `Point_Rank` com `name + action_id`; 4) sai se `Validation_Point_Rank(name, product_code, now, session, days, delete=False, local_id=local_id)` acusar duplicidade **na filial**; 5) calcula `boost` e `streak_boost`; 6) calcula e arredonda o valor final; 7) adiciona o `Point_Rank` ao session (sem commit) |
| `round_point(value)` | float/Decimal | `Decimal(...).quantize(Decimal("0.1"), ROUND_HALF_UP)`; mínimo 1,0 se maior que 0 |
| `reverse_points_by_action(session, name, action_id)` | nome e id do cadastro | Apaga todo `Point_Rank` que casa `name + action_id`. Pode reaproveitar `reverse_action_points` |

### 5.3 Cálculo do valor

```python
original = Decimal(str(base_value)) * Decimal(str(effort_factor))
final = original * (Decimal(1) + Decimal(boost) / 100) * (Decimal(1) + Decimal(streak_boost) / 100)
value = round_point(final)  # ROUND_HALF_UP, 1 casa; mínimo 1,0 se final > 0
```

Grava:

- `base_value = base_value`
- `effort_factor = effort_factor`
- `value = value`
- `boost = boost`
- `streak_boost = streak_boost`
- `rule_version = RULE_VERSION`
- `action_id`, `product_code`, `user_id`, `local_id`, `name`, `time_stamp = now`

**Decisão a confirmar:** para o primeiro ponto de um usuário ainda sem ponto no mês, ele não está no
grupo de ativos. Para não deixar esse primeiro ponto sempre sem boost, incluir o autor no grupo
quando ele ainda não tiver ponto no mês (`N + 1`). Se o grupo ficar `N = 1`, boost 0. Registrar a
escolha na rota `summary`/`boost` só na próxima consulta, pois o snapshot da semana já foi criado.

### 5.4 Observações da regra

- Diferença pode ser negativa (`quantity_real - quantity_system` ou `difference`). Usar `abs()` na
  faixa de esforço; o sinal continua guardado no cadastro de origem.
- Avaria usa `cost_total` positivo.
- O boost de dias é por usuário; olha os pontos do dia anterior **do mesmo autor**, sem filtrar filial
  (segue `rank_v1.md`). Se quiser restringir à filial do ponto, acrescentar `local_id` na consulta.
- `Point_Rank` não tem `approval_status`. Só existe ponto criado após aprovação, então a consulta de
  streak já conta apenas pontos aprovados.
- O snapshot semanal é criado com os totais até a sexta. Pontos ganhos no sábado a quinta não mudam o
  boost daquela semana; só entram no cálculo da próxima sexta.
- O grupo do boost de atraso é global: soma os pontos de todas as filiais, sem filtro de `local_id`.

## 6. Integração na concessão

### 6.1 `app/routers/approval_utils.py`

- `award_action_points` ganha um parâmetro: `effort_value: float | None = None` (diferença ou custo,
  sem sinal). Mantém `point_value` como `base_value`.
- Trocar a criação direta de `Point_Rank` por `award_point(...)`.
- `effort_factor`:
  - `Criar Conferência`: `effort_factor_for_difference(effort_value)`;
  - `Criar Avaria`: `effort_factor_for_cost(effort_value)`;
  - outros: 1,0.
- Manter `reverse_action_points` como está (já apaga por nome + `action_id`).

### 6.2 `admin_conference.py` e `admin_damaged.py`

- Conferência: passar `effort_value=conference.diference` no `award_action_points`.
- Avaria: passar `effort_value=damaged.cost_total`.
- O gate de admin fica em `award_point` (não precisa duplicar no admin).
- 4 olhos (`rank_v1.md`, seção 10): nos endpoints `approve`, se quem aprova é o autor do cadastro
  (`current_user["id"]` igual a `conference.user_id`/`damaged.user_id` resolvido, ou
  `current_user["name"] == created_by` quando `user_id` for nulo), retornar 403 sem mudar o status.
  Fazer a checagem antes de alterar `approval_status`.

### 6.3 `app/routers/task/points.py`

- `award_task_points` chama `award_point` para:
  - `Concluir Task`: `base_value=5`, `effort_factor=1.0`, `product_code=str(task.id)`, `action_id=task.id`,
    `days=0`;
  - `Conferir produto na task`: `base_value=3`, `effort_factor=effort_factor_for_difference(item.difference)`,
    `product_code=str(item.product_external_id)`, `action_id=item.id`, `days=5`.
- Autor = `task.user_id`; `local_id = task.branch_code`.
- Continuar ignorando item com `difference` nulo ou 0.
- `reverse_task_points` não muda.

### 6.4 Vencimento e recebimento

| Rota | Autor | Base | Fator | Janela | `local_id` |
| --- | --- | :---: | :---: | :---: | --- |
| `create_shelflife.py` | `user["id"]` | 5 | 1,0 | 5 dias | `db_shelflife.local` |
| `edit_shelftlife.py` | `user["id"]` | 1 | 1,0 | 2 dias | `result.local` |
| `edit_receipt.py` (`complete_receipt`) | `user["id"]` | 10 | 1,0 | mesmo dia (`days=0`), código `555555` | `receipt.local` |
| `admin_receipt.py` (`force-complete`) | `receipt.user_id` | 10 | 1,0 | mesmo dia, código `555555` | `receipt.local` |

- Trocar as validações + `Point_Rank(...)` diretos por `award_point(...)`.
- O recebimento continua **1 ponto de +10 por filial por dia** (o primeiro operador leva).
- Em `admin_receipt.force-complete`, o autor é o operador do recebimento, não o admin que forçou.
  Se o operador for admin, o gate bloqueia.
- `create_shelflife` ainda faz `commit` do cadastro antes do ponto; o ponto usa `action_id` do
  cadastro já salvo.

## 7. Estorno por `action_id`

Trocar `Validation_Point_Rank(..., delete=True)` por estorno por `action_id`:

| Arquivo | Nome(s) | `action_id` |
| --- | --- | --- |
| `delete_conference.py` | `Criar Conferência` | `conference.id` |
| `delete_damaged.py` | `Criar Avaria` | `damaged.id` |
| `delete_shelflife.py` | `Criar Vencimento` e `Editar Vencimento` | `result.id` |

- Em `delete_shelflife.py`, guardar `shelflife_id`, `product_code`, `local` antes de `session.delete`
  (o código atual usa `result` depois do commit).
- `delete_conference.py` hoje usa janela de 3 dias; com `action_id` isso deixa de importar.
- Recebimento já estorna por `action_id` em `delete_receipt.py` e `admin_receipt.py`; não muda.
- Registrar log de estorno só se já houver log no fluxo (os deletes já criam `Log`).

## 8. Rotas

### 8.1 `GET /rank/summary?month=AAAA-MM&local_id=`

Arquivo novo `app/routers/rank/get_rank_summary.py`.

- Só admin (`current_user["admin"]`, senão 403).
- `month` opcional (padrão: mês atual), formato `AAAA-MM`; `local_id` opcional (se vazio, todas as
  filiais, cada usuário com a própria filial do `Point_Rank`).
- Busca `Point_Rank` do mês; exclui `user_id` de usuários com `admin == 1` via join/subquery em `User`.
- Agrupa por `(user_id, local_id)`:
  - `total` = soma de `value`;
  - `total_sem_boost` = soma de `base_value × effort_factor` (ou recalcular de `value` quando
    `base_value` for nulo em legado);
  - `por_acao` = soma de `value` por `name`;
  - `boost_atual` = boost de atraso vigente (snapshot da sexta atual, criado sob demanda);
  - `boost_dias_atual` = `streak_boost_for_user` com a data de hoje;
  - `posicao` = ordenação por `total` dentro da filial;
  - `meta_batida` = `_weekly_summary(session, month, all_users=False, target_user_id=user_id, 150)` de
    `target/get_weekly_conference.py`; usar `semanas_com_meta_batida > 0` (confirmar se a meta é
    semanal ou do mês).
- `usuarios_ativos` = quantidade de usuários distintos no grupo do mês (mesma contagem de `active_users`).
- Ordenar por `local_id`, `total` desc.

### 8.2 `GET /rank/boost?month=AAAA-MM&local_id=`

Arquivo novo `app/routers/rank/get_rank_boost.py`. Admin vê todos; usuário comum vê o próprio registro (atualizado no Passo 8 da execução, com o bloco `semana`).

- `month` padrão = mês atual; `local_id` opcional (sem ele, todas as filiais).
- Para cada usuário ativo não admin:
  - dados do usuário: `user_id`, `nome`, `local_id`, `posicao`, `total`, `total_sem_boost`,
    `boost_atraso_atual` (snapshot vigente), `boost_dias_atual`, `categorias_ontem` (nomes das
    categorias presentes no dia anterior), `multiplicador_atual`, `multiplicador_dias_atual`;
  - lista `pontos` do mês com:
    - `id`, `descricao` (texto da ação + regra), `data`, `product_code`, `action_id`, `regra`;
    - `ponto_base` = `base_value`;
    - `fator_esforco` = `effort_factor`;
    - `ponto_original_sem_boost` = `base_value × effort_factor`;
    - `boost_atraso_pct` = `boost` gravado no ponto;
    - `boost_dias_pct` = `streak_boost` gravado no ponto;
    - `ponto_final` = `value`;
    - `descricao_boost` = texto com os boosts aplicados (ex.: "Boost de atraso 30% + boost de dias 6%");
    - `calculo` = string no formato `5 × 1,5 × 1,30 × 1,06 = 10,3`.
- Bloco `regras` com a descrição fixa das 7 ações (igual ao exemplo de `rank_v1.md`).
- Campos de topo: `month`, `local_id`, `branch_code` (mesmo valor), `usuarios_ativos`,
  `calculado_em`, `boost_atraso_vigente` (sexta de referência).
- Legado (`base_value` nulo): usar `value` como base e fator 1,0, ou marcar `regra` antiga e mostrar
  `ponto_original_sem_boost = value`. Definir na implementação; sugestão: tratar como `v1.0` sem boost.

Modelos de resposta em `app/models/rank.py` (SQLModel/Pydantic) para documentar no Swagger:
`RankPointRead`, `RankBoostUser`, `RankBoostResponse`, `RankSummaryUser`, `RankSummaryResponse`,
`RankRuleDescription`.

### 8.3 Rotas existentes (`app/routers/rank/get_rank.py`)

- `GET /rank/` e `GET /rank/points/{AAAA-MM}`: adicionar `response_model=list[Point_RankRead]` com os
  5 campos novos; filtrar pontos de autores admin.
- Registrar os routers novos em `app/routers/rank/__init__.py` antes de `/points/{date_str}` (as rotas
  `/summary` e `/boost` não conflitam, mas manter a ordem estática primeiro).

## 9. Ordem de execução e dependências

| Fase | Conteúdo | Depende de |
| --- | --- | --- |
| 1 | `Point_Rank` + 5 campos; `RankBoostSnapshot`; migração + SQL manual + chamada no `main.py` | — |
| 2 | `rank_rules.py` (fator, streak, snapshot, `award_point`, `reverse_points_by_action`) | 1 |
| 3 | Trocar os 6 pontos de concessão por `award_point` + gate admin + fator em conferência/avaria | 2 |
| 4 | Estorno por `action_id` nos 3 deletes | 2 |
| 5 | `GET /rank/summary` e `GET /rank/boost`; ajustar `get_rank.py` | 1, 2 |
| 6 | Testes e checklist de validação | 1–5 |
| 7 | Piloto (opcional) com flag por filial | 6 |

### 9.1 Flag de piloto (opcional)

Para rodar 30 dias em uma filial sem mudar o ranking das outras:

- `app/core/config.py`: `RANK_V1_LOCALS` (lista de `local_id`, ex.: `"3"`) ou `RANK_V1_ENABLED=false`.
- Em `award_point`: se a filial não estiver habilitada, chamar o comportamento antigo (valor fixo,
  sem boosts, `rule_version="v1.0"`) e usar a validação atual por filial. Usar a mesma função para
  manter um só lugar.
- Em `summary` e `boost`: `modo` no retorno (`v1.2` ou `legado`) para comparar os dois cenários.
- Sem flag, o v1 vale para todas as filiais (decisão a confirmar).

## 10. Testes e checklist de validação

Não há testes automáticos no projeto hoje. Criar `tests/test_rank_v1.py` (pytest) ou validar com
scripts/requests. Cobrir:

1. **Fator:** diferença 10 → 1,0; 11 → 1,25; 20 → 1,25; 21 → 1,5; negativa usa valor absoluto;
   avaria 100 → 1,0; 100,01 → 1,25; 1000 → 1,5.
2. **Arredondamento:** `5 × 1,5 × 1,5 × 1,06 = 11,925` → `11,9` (ROUND_HALF_UP a 1 casa); mínimo 1,0.
3. **Streak:** 2 categorias ontem = 0; 3 = 6; 4 = 8; 5 = 10; dois nomes da mesma categoria contam
   1 vez; ponto de hoje não conta para hoje; admin não conta; ponto de anteontem não conta.
3.1. **4 olhos:** autor não consegue aprovar a própria conferência nem a própria avaria (403).
4. **Boost de atraso:** grupo com 4 ativos, totais 80/56/40/0 → 0/30/50/100; líder 0; `N = 1` → 0;
   virada do mês antes da primeira sexta → 0; mudar pontos depois do snapshot não altera a semana.
5. **Anti-duplicidade:** mesmo produto/action_id em filiais diferentes pontua; mesma filial bloqueia
   2º operador; recebimento 1 por filial/dia; `action_id` repetido bloqueia.
6. **Admin:** autor admin não cria ponto; pontos antigos de admin não aparecem em `summary`/`boost`
   nem contam no `N`.
7. **Estorno:** deletar conferência/avaria/vencimento apaga só os pontos daquele `action_id`, sem
   tocar em ponto de outro operador ou de outro cadastro.
8. **Rotas:** `summary` e `boost` retornam 403 para não admin; 400 para mês inválido; campos,
   ordenação, `posicao`, `usuarios_ativos`, `ponto_original_sem_boost`, `calculo` e `regras` como no
   exemplo do `rank_v1.md`; `boost` mostra o boost atual de cada usuário e o boost gravado em cada
   ponto.
9. **Compatibilidade:** `GET /rank/` e `GET /rank/points/{AAAA-MM}` continuam retornando os pontos
   com os campos novos; pontos antigos têm `base_value` preenchido e `rule_version` definido.
10. **Piloto:** comparar ranking antigo e novo lado a lado (summary sem boost × com boost) em uma
    filial por 30 dias.

Cuidados:

- `award_point` não faz `commit`; os chamadores continuam responsáveis pelo commit. Em
  `admin_receipt.force-complete` e `create_shelflife`, o commit existente já grava o ponto.
- `User.admin` deve ser lido do banco (`session.get(User, user_id)`), não do token, porque o autor do
  ponto pode ser outro usuário (task e recebimento forçado).
- Concorrência: dois cadastros iguais na mesma filial ao mesmo tempo podem passar pela validação antes
  do commit. Se isso aparecer no piloto, adicionar índice único parcial ou lock por filial/produto;
  fora do escopo inicial.

## 11. Decisões que precisam de confirmação antes de implementar

1. `rule_version` de pontos antigos: `"v1.2"` (como no `rank_v1.md`) ou `"v1.0"` para separar legado.
2. Incluir o autor sem pontos no mês no grupo de ativos para o cálculo do primeiro boost.
3. `meta_batida`: true com pelo menos uma semana na meta (sugestão) ou todas as semanas.
4. Filial do boost de dias: todos os pontos do autor no dia anterior (como no `rank_v1.md`) ou só a
   filial do ponto.
5. Flag de piloto por filial (`RANK_V1_LOCALS`) ou v1 ligado para todas as filiais.
6. Diferença negativa na faixa de esforço: usar valor absoluto (sugestão) ou contagem simples.
