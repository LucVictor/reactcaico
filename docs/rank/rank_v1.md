# Rank Simples e Justo v1 (v1.2) — documento exclusivo

> **Status:** planejamento. **Nada foi implementado.** Este arquivo detalha o Rank Simples e Justo v1
> (revisão v1.2) e complementa a seção 14 do `PLANO_RANK.md` e a imagem
> `docs/rank/rank_v1_recomendado.png`.

## 1. Resumo

**1 fórmula, 2 correções, 5 colunas novas e 2 rotas novas.** Sem fechamento mensal, sem tabela nova,
sem job.

- **Fórmula:** valor final do ponto com fator de esforço e dois boosts.
- **Correções:** estorno por `action_id` nos deletes por janela; gate de admin na concessão.
- **Anti-duplicidade:** por **filial** (`local_id` = `branch_code`), sem filtro por usuário.
- **Rotas:** `GET /rank/summary` (ranking do mês) e `GET /rank/boost` (rota de boost; ver atualização na seção 12.1)
  atual e a descrição de cada ponto).
- **Grupo do ranking:** usuários ativos do mês na filial (grupo dinâmico). Admin fica fora e não pontua.

## 2. Fórmula

`valor = base × fator de esforço × (1 + boost_atraso / 100) × (1 + boost_dias / 100)`

- Arredondar a 1 casa decimal.
- Mínimo 1,0 quando o resultado for maior que 0.
- `boost_atraso`: 0 a 100. Bônus para quem está atrás no ranking do mês.
- `boost_dias`: 0, 18, 24 ou 30. Bônus para quem manteve 3 ou mais categorias de ponto no dia anterior (6% por categoria).

## 3. Valores base (não mudam)

| Ação | Base | Fator de esforço |
| --- | :---: | --- |
| `Criar Conferência` | +2 | pela diferença (`diference`) |
| `Conferir produto na task` | +3 | pela diferença (`difference`) |
| `Criar Avaria` | +5 | pelo custo total (`cost_total`) |
| `Concluir Task` | +5 | 1,0 (fixo) |
| `Criar recebimento` | +10 | 1,0 (fixo) |
| `Criar Vencimento` | +5 | 1,0 (fixo) |
| `Editar Vencimento` | +1 | 1,0 (fixo) |

## 4. Fator de esforço (3 faixas)

Leitura das faixas: Leve = diferença até 10; Normal = diferença de 11 a 20; Pesado = diferença de
21 ou mais. A avaria usa o custo total nas mesmas três faixas.

| Faixa | Fator | Conferência e item de task | Avaria |
| --- | :---: | --- | --- |
| Leve | 1,0 | diferença de 1 a 10 | custo total até R$ 100,00 |
| Normal | 1,25 | diferença de 11 a 20 | custo total de R$ 100,00 a R$ 999,99 |
| Pesado | 1,5 | diferença de 21 ou mais | custo total de R$ 1.000,00 ou mais |

**Leitura da regra:** o pedido escreveu "10 > diferença", "20 > diferença" e "21 > diferença". Este
plano lê como faixas crescentes: até 10, de 11 a 20, 21 ou mais. Se a leitura correta for "diferença
maior que o número", a tabela precisa ser invertida antes de implementar.

## 5. Filial única: `local_id` = `branch_code`

Filial é um só código, com nomes diferentes conforme a tabela:

| Onde | Campo | Valor |
| --- | --- | --- |
| `Point_Rank` | `local_id` | código da filial do ponto |
| `Task` | `branch_code` | código da filial da task (vira `local_id` no `Point_Rank`) |
| `Conference`, `Damaged`, `Shelflife`, `Receipt` | `local` | código da filial do cadastro |
| `User` | `local` | filial do operador |

Regra do v1: **tudo que fala de filial usa o mesmo código inteiro**. Não existe filial separada para
task (`branch_code`) e filial do ponto (`local_id`). No código, o `Point_Rank` continua com o campo
`local_id`.

## 6. Anti-duplicidade por filial

A anti-duplicidade é **por filial**, não por usuário:

- Chave: `name` + `product_code` + janela de dias + **filial** (`local_id`, que é o mesmo valor de
  `branch_code`).
- `Validation_Point_Rank` já filtra por `local_id`. **Não** ganha filtro por usuário.
- Dois operadores da mesma filial não ganham ponto pelo mesmo produto/ação dentro da janela: o
  primeiro que pontua leva; o segundo é bloqueado.
- Filiais diferentes não se bloqueiam, mesmo com o mesmo produto.
- Task: `local_id = task.branch_code`. Item de task: 5 dias, por produto e filial.
- Recebimento: código fixo `555555`, janela de mesmo dia (`days=0`), **1 ponto de +10 por filial por
  dia**. O primeiro operador a finalizar na filial recebe; o segundo não.
- O estorno continua por `action_id` (correção obrigatória), então deletar um cadastro não apaga
  ponto de outro operador.

## 7. Usuários ativos (grupo dinâmico)

- O grupo de cada filial no mês é definido na hora: usuários distintos com pelo menos 1 `Point_Rank`
  no mês (só pontos de registro aprovado). O tamanho `N` muda sozinho. Não existe número fixo nem
  mínimo de 3.
- **Admin fica fora e não pontua:** `User.admin == 1` não entra no grupo, não aparece no ranking e
  não recebe ponto. Gate na concessão: se o autor tem `admin == 1`, não cria `Point_Rank`. Pontos
  antigos de admin são ignorados no cálculo e nas rotas.
- Com `N = 1` ninguém está atrás: boost de atraso 0. Com `N >= 2`, vale a fórmula.

## 8. Boost para quem está atrás (0 a 100)

Bônus percentual de **0 a 100** sobre o ponto ganho. Boost 0 = sem bônus (1,0x). Boost 100 = dobra o
ponto (2,0x). Quem está mais atrás recebe mais; o líder recebe 0.

**Cálculo** (toda sexta-feira, junto com a semana da meta que já é sexta a quinta):

`boost_atraso = 100 × (maior_total - seu_total) / maior_total` → arredondar para inteiro, limitar a 0–100

- **Grupo global:** o boost de atraso vale para todas as filiais juntas, não por filial.
- `maior_total` e `seu_total` = soma de `Point_Rank.value` do mês de todas as filiais, só de
  usuários ativos do grupo global (admin fora).
- Quem lidera tem boost 0. Quem tem metade dos pontos do líder tem boost 50 (ganha 1,5x).
- O boost é **recalculado a cada ponto** com base nos totais atuais do mês (dinâmico). Quem tem
  menos pontos recebe mais, em tempo real; não fica congelado na sexta.
- O boost zera na virada do mês.
- O boost é gravado em cada ponto (`Point_Rank.boost`), então o valor final de cada ponto fica
  reproduzível.

## 9. Boost de dias seguidos (0 a 30%)

Olha o dia anterior (`D-1`) e conta quantas das 5 categorias de ponto o usuário teve nesse dia:

| Categoria | Nomes em `Point_Rank` | Boost por categoria presente ontem |
| --- | --- | :---: |
| Conferência | `Criar Conferência` | 2% |
| Vencimento | `Criar Vencimento` ou `Editar Vencimento` | 2% |
| Recebimento | `Criar recebimento` | 2% |
| Task | `Concluir Task` ou `Conferir produto na task` | 2% |
| Avaria | `Criar Avaria` | 2% |

- **0 a 2 categorias ontem = 0%. Sem boost.** O boost é perdido quando o dia anterior não teve 3 ou
  mais categorias descritas.
- **Cada categoria vale 6%. 3 categorias = 18%. 4 categorias = 24%. 5 categorias = 30%.** Teto de 30%.
- Vale só para os pontos do dia atual. Não acumula: cada dia olha apenas o dia anterior.
- Só conta ponto já criado. Nos fluxos com aprovação, só conta ponto `approved`. Admin não conta.
- Um ponto novo do dia não conta para o próprio dia; só para o dia seguinte.
- Cálculo na concessão, consultando `Point_Rank` do usuário no dia anterior (00:00 até 23:59).
  Grava `streak_boost` no ponto criado com o valor 0, 18, 24 ou 30.

## 10. Gates (se falhar, não cria `Point_Rank`)

- Registro precisa estar `approved` (regra atual).
- Diferença 0 não pontua em conferência e item de task (regra atual).
- Quem cadastrou não pode aprovar o próprio cadastro.
- Anti-duplicidade por filial: ação + produto/código + janela + filial (`local_id` = `branch_code`).
- Autor com `User.admin == 1` não pontua e fica fora do ranking.

## 11. Correções obrigatórias

1. `delete_conference.py`, `delete_shelflife.py` e `delete_damaged.py`: estornar por `action_id`
   (igual a `reverse_action_points`), não por janela com `delete=True`.
2. Gate de admin na concessão: `approval_utils` e `task/points.py` (e os pontos diretos de
   recebimento e vencimento) consultam `User.admin`; se for 1, não criam ponto.

`Validation_Point_Rank` não muda: o filtro por filial (`local_id`) já existe e é a regra do v1.

## 12. Rotas

### 12.1 `GET /rank/boost?month=AAAA-MM&local_id=` — rota de boost (admin vê todos; usuário comum vê o próprio)

Rota de boost. O admin vê o **boost atual** de cada usuário; o usuário comum vê somente o próprio
registro (com zeros se não tiver ponto no mês), sempre com o bloco da semana vigente. Mostra a
**descrição completa de cada ponto**, com o ponto original sem boost e quais boosts foram aplicados.

> Atualização: a rota deixou de ser exclusiva de admin para o usuário comum ver o próprio boost
> (ver `docs/rank/rank_v1_execucao.md`, Passo 8). Cada usuário recebe um bloco `semana` com
> `vigente`, `inicio`, `fim`, `sexta_referencia`, `boost_atraso`, `congelado_em`, `pontos_semana`
> e `total_semana`. Para o usuário comum, `local_id` é ignorado e vale a filial do cadastro.
> O boost de atraso é global (todas as filiais no mesmo grupo); a posição continua por filial.

- `month`: `AAAA-MM`; se vazio, usa o mês atual.
- `local_id`: filial (mesmo código de `branch_code`); se vazio, devolve todas as filiais.
- Ordena por `posicao`.

Resposta (exemplo):

```json
{
  "month": "2026-12",
  "local_id": 3,
  "branch_code": 3,
  "usuarios_ativos": 4,
  "calculado_em": "2026-12-11T18:00:00",
  "boost_atraso_vigente": "2026-12-11",
  "usuarios": [
    {
      "user_id": 12,
      "nome": "Ana",
      "local_id": 3,
      "posicao": 2,
      "total": 91.4,
      "total_sem_boost": 78.0,
      "boost_atraso_atual": 30,
      "boost_dias_atual": 6,
      "categorias_ontem": ["Criar Conferência", "Criar Vencimento", "Criar Avaria"],
      "multiplicador_atual": 1.3,
      "multiplicador_dias_atual": 1.06,
      "pontos": [
        {
          "id": 991,
          "descricao": "Criar Avaria — avaria aprovada; base 5; fator pelo custo total",
          "data": "2026-12-10T14:22:00",
          "product_code": "7891234567890",
          "action_id": 55,
          "regra": "v1.2",
          "ponto_base": 5.0,
          "fator_esforco": 1.5,
          "ponto_original_sem_boost": 7.5,
          "boost_atraso_pct": 30,
          "boost_dias_pct": 6,
          "ponto_final": 10.3,
          "descricao_boost": "Boost de atraso 30% + boost de dias 6%",
          "calculo": "5 × 1,5 × 1,30 × 1,06 = 10,335 → 10,3"
        }
      ]
    }
  ],
  "regras": {
    "Criar Conferência": "Conferência aprovada com diferença diferente de 0; base 2; fator pela diferença (1–10 = 1,0; 11–20 = 1,25; 21+ = 1,5).",
    "Conferir produto na task": "Item de task com diferença diferente de 0; base 3; fator pela diferença (mesmas faixas).",
    "Criar Avaria": "Avaria aprovada; base 5; fator pelo custo total (até R$ 100 = 1,0; R$ 100 a 999,99 = 1,25; R$ 1.000+ = 1,5).",
    "Concluir Task": "Task concluída e aprovada; base 5; fator fixo 1,0.",
    "Criar recebimento": "Recebimento finalizado; base 10; fator fixo 1,0; 1 ponto por filial por dia.",
    "Criar Vencimento": "Vencimento cadastrado; base 5; fator fixo 1,0.",
    "Editar Vencimento": "Vencimento editado; base 1; fator fixo 1,0."
  }
}
```

Campos:

- **Usuário:** `boost_atraso_atual` = boost 0–100 vigente (última sexta-feira); `boost_dias_atual` =
  0, 18, 24 ou 30 pelas categorias de ontem; `categorias_ontem` = quais das 5 categorias contaram;
  `multiplicador_atual` = `1 + boost_atraso_atual / 100`; `multiplicador_dias_atual` =
  `1 + boost_dias_atual / 100`; `total` = soma de `Point_Rank.value` no mês; `total_sem_boost` = soma
  de `ponto_original_sem_boost` (sem os dois boosts).
- **Cada ponto:** `ponto_base` = valor base da ação; `fator_esforco` = 1,0 / 1,25 / 1,5;
  `ponto_original_sem_boost` = `base × fator` (sem os boosts); `boost_atraso_pct` =
  `Point_Rank.boost` gravado no ponto; `boost_dias_pct` = `Point_Rank.streak_boost` gravado no ponto;
  `ponto_final` = `Point_Rank.value`; `descricao` = texto da ação e da regra; `descricao_boost` = quais
  boosts entraram.
- **`regras`:** descrição fixa de cada um dos 7 tipos de ponto (o que gera, base e fator).
- Múltiplos avisos: quando o usuário é admin, ele não aparece. Usuários sem ponto no mês não entram.

### 12.2 `GET /rank/summary?month=AAAA-MM&local_id=`

Agrupa `Point_Rank` por `user_id` no mês, exclui admin e devolve por operador: `total`, `por_acao`
(soma por `name`), `meta_batida` (mesma lógica de `target/get_weekly_conference.py`, meta semanal
padrão 150), `posicao`, `total_sem_boost`, `boost_atual` e `boost_dias_atual`. Também devolve
`usuarios_ativos` (o `N` do mês). Ordena por `total`.

### 12.3 Contestação e correção de pontos (LGPD, art. 20) — P4-T6

- `POST /rank/contestacoes`: usuário comum pede revisão humana de um ponto próprio
  (`point_id`) ou do mês (`month`), com `reason`. Resposta `201` (`status: "pendente"`).
- `GET /rank/contestacoes` e `GET /rank/contestacoes/{id}`: o usuário vê as próprias;
  admin vê todas com filtros `status`, `user_id`, `month`, `limit`/`offset`.
- `PATCH /rank/contestacoes/{id}/revisao` (admin): `status` `aceita`/`recusada`,
  `review_note` e `corrigir_pontos` opcional (0–1000, só aceita e com `point_id`).
- `PATCH /rank/points/{point_id}/valor` (admin): corrige diretamente o valor do ponto com
  `reason`. As duas correções gravam `log` e o antes/depois fica na contestação quando houver.
- Retenção: contestações seguem o prazo do ranking (2 anos).

### 12.4 Rotas que continuam iguais

- `GET /rank/`: lista os `Point_Rank` crus, com filtros `user`, `date1` e `date2`. Passa a devolver
  `base_value`, `effort_factor`, `boost`, `streak_boost` e `rule_version`.
- `GET /rank/points/{AAAA-MM}`: lista os `Point_Rank` crus do mês, com os mesmos campos novos.
- `Rank_User` continua sem uso.

## 13. Exemplos numéricos

Sem boost:

| Ação | Base | Fator | Ponto final |
| --- | :---: | :---: | :---: |
| Conferência com diferença 5 | 2 | 1,0 | 2,0 |
| Conferência com diferença 15 | 2 | 1,25 | 2,5 |
| Conferência com diferença 25 | 2 | 1,5 | 3,0 |
| Item de task com diferença 12 | 3 | 1,25 | 3,8 |
| Avaria de R$ 1.500,00 | 5 | 1,5 | 7,5 |
| Avaria de R$ 40,00 | 5 | 1,0 | 5,0 |
| Concluir task | 5 | 1,0 | 5,0 |
| Recebimento | 10 | 1,0 | 10,0 |
| Vencimento | 5 | 1,0 | 5,0 |

Boost de atraso (grupo global com 4 usuários ativos no mês, `N = 4`):

| Operador | Total no mês | boost_atraso | Multiplicador | Avaria de R$ 1.500 (base 7,5) |
| --- | :---: | :---: | :---: | :---: |
| Líder | 80 | 0 | 1,0x | 7,5 |
| B | 56 | 30 | 1,3x | 9,8 |
| C | 40 | 50 | 1,5x | 11,3 |
| D | 0 | 100 | 2,0x | 15,0 |

Quando B sobe para 72, o boost cai para 10.

Boost de dias: C ontem teve conferência, vencimento e avaria (3 categorias = 6%). Hoje ele recebe
uma avaria de R$ 1.500 com boost de atraso 50: `5 × 1,5 × 1,5 × 1,06 = 11,925` → **11,9 pontos**
(sem boosts = 7,5).

## 14. Dados novos

Só 5 colunas em `Point_Rank`, todas com padrão para o histórico não quebrar:

- `base_value` (padrão = `value`)
- `effort_factor` (padrão 1,0)
- `boost` (padrão 0, inteiro 0–100)
- `streak_boost` (padrão 0, inteiro 0, 18, 24 ou 30)
- `rule_version` (padrão `"v1.2"`)

## 15. Cruzamento com o sistema

| Ponto existente | Mudança no v1.2 |
| --- | --- |
| `app/models/rank.py` (`Point_Rank`) | 5 colunas novas; `value` continua sendo o ponto final |
| `app/routers/rank/pointValidation.py` | Sem mudança: continua por `name + product_code + janela + local_id` (filial), sem filtro por usuário |
| `app/models/user.py` (`User`) | Nada muda no modelo; `admin` (já existe) vira gate de pontuação e filtro do ranking |
| `app/routers/approval_utils.py` | Calcula fator, `boost` e `streak_boost`; grava os 5 campos novos; bloqueia autor admin; estorno não muda |
| `app/routers/conference/admin_conference.py` | 4 olhos (autor ≠ aprovador) e fator pela `diference` |
| `app/routers/damaged/admin_damaged.py` | 4 olhos e fator pelo `cost_total` |
| `app/routers/task/points.py` | Fator pela `difference` do item; `Concluir Task` fica 1,0; calcula os boosts; bloqueia autor admin; `local_id = task.branch_code` |
| `app/routers/shelflife/create_shelflife.py`, `edit_shelftlife.py`, `receipt/edit_receipt.py`, `receipt/admin_receipt.py` | Fator 1,0; calculam os dois boosts; bloqueiam autor admin; recebimento 1 ponto por filial/dia |
| `delete_conference.py`, `delete_shelflife.py`, `delete_damaged.py` | Estorno por `action_id` |
| `app/routers/rank/get_rank.py` | Devolve os 5 campos novos; ganha `GET /rank/summary` e `GET /rank/boost`; exclui admin |
| `app/routers/target/get_weekly_conference.py` | Sem mudança; é a fonte do selo `meta_batida` |
| `app/routers/warning/`, `checklist.py`, `Rank_User` | Sem uso no v1 |

## 16. O que fica de fora de propósito

Percentil e calibração; bônus de equipe e mentoria; decay; contestação; teto diário; ganhos
decrescentes; scorecard de 5 fatores; prazo em task. Entram depois, se o piloto mostrar necessidade.

## 17. Riscos e como reduzir

- **Guardar ponto para manter boost:** não funciona. O cálculo usa todos os pontos do mês e só vale
  para pontos futuros; guardar ponto só aumenta a diferença.
- **Líder desmotivado:** o boost de atraso é temporário e cai quando a diferença diminui. Se o piloto
  mostrar desânimo no topo, reduzir o teto de 100 para 50 e comparar os cenários.
- **Grupo global pequeno:** com 1 ativo no mês o boost é 0; com 2 ativos quem está atrás já recebe. Como o grupo é global, operadores de filiais diferentes competem pelo mesmo líder no boost de atraso.
- **Caça às 3 categorias baratas:** o boost de dias pode levar a lançar itens simples só para cumprir
  categoria. Vencimento e task contam como uma categoria cada, mesmo com dois nomes. Medir no piloto.
- **Anti-duplicidade por filial:** dois operadores no mesmo produto/filial na janela só geram um
  ponto. É a regra aceita no v1; o ranking mede a filial, não o operador individual nesses casos.

## 18. Piloto

Rodar 30 dias em uma filial com o v1.2 calculado em paralelo ao ranking atual. As rotas `summary` e
`boost` permitem comparar com e sem boost. Guardar os pontos antigos sem alterar. Comparar ranking,
ouvir operadores e só então ligar em produção.
