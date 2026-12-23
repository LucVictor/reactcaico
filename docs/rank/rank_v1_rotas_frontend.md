# Rank v1.2 — rotas para o frontend

Guia das rotas do Rank Simples e Justo v1 (v1.2) para montar as telas. As rotas antigas continuam
funcionando; o ranking principal usa `GET /rank/summary` e a tela de detalhes/boost usa
`GET /rank/boost`.

## 1. Convenções gerais

- **Base:** mesma URL da API atual (ex.: `https://caicoestoque.lucascoding.xyz`).
- **Autenticação:** todas as rotas de rank exigem `Authorization: Bearer <access_token>`, obtido em
  `POST /auth/login`. Sem token ou token inválido: 401/403.
- **Admin:** `GET /rank/summary` é **somente admin** (`admin` inteiro no token, `1` = admin); usuário
  comum recebe `403`. `GET /rank/boost`, `GET /rank/` e `GET /rank/points/{AAAA-MM}` aceitam
  qualquer usuário logado, mas o usuário comum vê **somente os próprios registros**; o admin vê
  todos os usuários.
- **Mês:** parâmetro `month` no formato `AAAA-MM`. Se omitido, as rotas novas usam o mês atual. Mês
  inválido: `400` com `detail: "Formato inválido. Use AAAA-MM (ex: 2025-10)."`.
- **Filial:** `local_id` é o mesmo código de `branch_code` (ex.: `3`). No `/rank/summary`, se
  omitido, retorna todas as filiais; com valor, filtra aquela filial. No `/rank/boost`, o admin
  segue a mesma regra; para o usuário comum o `local_id` é ignorado e a filial vem do cadastro do
  usuário. O filtro de filial não muda o boost de atraso: ele é global (todas as filiais).
- **Admin fora do ranking:** usuários com `admin == 1` não aparecem em nenhuma rota de rank, mesmo
  que tenham pontos antigos no banco.
- **Ordenação:** as rotas novas ordenam por `local_id` e, dentro da filial, por `posicao` (1 =
  primeiro lugar).
- **Datas:** ISO 8601 (`"2026-12-11T18:00:00"`). Valores monetários/pontos são números decimais.

## 2. Resumo das rotas

| Método | Rota | Quem pode | Para que serve |
| --- | --- | --- | --- |
| `GET` | `/rank/summary?month=AAAA-MM&local_id=` | Admin | Ranking do mês: posição, total, boosts atuais, meta e total por ação |
| `GET` | `/rank/boost?month=AAAA-MM&local_id=` | Logado (admin vê todos; comum vê só o próprio) | Boost atual, bloco da semana e lista de pontos com o cálculo |
| `GET` | `/rank/?date1=&date2=&user=` | Logado (admin vê todos; comum vê só os próprios) | Lista bruta de pontos (filtros opcionais; `user` só admin) |
| `GET` | `/rank/points/{AAAA-MM}` | Logado (admin vê todos; comum vê só os próprios) | Lista bruta de pontos de um mês |
| `GET` | `/rank/anonimizado?month=AAAA-MM&local_id=` | Pública (token opcional) | Ranking do mês com posição e nomes anonimizados (LGPD) |

## 3. `GET /rank/summary`

Ranking do mês. Agrupa os pontos por `user_id` + `local_id`, exclui admins e mostra a posição dentro
de cada filial.

### Query params

| Param | Tipo | Obrigatório | Padrão | Descrição |
| --- | --- | --- | --- | --- |
| `month` | string | Não | mês atual | `AAAA-MM` |
| `local_id` | int | Não | todas | Código da filial |

### Exemplo de resposta

```json
{
  "month": "2026-12",
  "local_id": 3,
  "branch_code": 3,
  "usuarios_ativos": 4,
  "calculado_em": "2026-12-11T18:00:00",
  "usuarios": [
    {
      "user_id": 12,
      "nome": "Ana",
      "local_id": 3,
      "posicao": 2,
      "total": 91.4,
      "total_sem_boost": 78.0,
      "boost_atual": 30,
      "boost_dias_atual": 6,
      "multiplicador_atual": 1.378,
      "categorias_ontem": 3,
      "meta_batida": true,
      "por_acao": {
        "Criar Conferência": 12.5,
        "Criar Avaria": 45.3,
        "Concluir Task": 33.6
      }
    }
  ]
}
```

### Campos

- `month`, `local_id`, `branch_code`: eco dos filtros usados (`branch_code` = `local_id`).
- `usuarios_ativos`: tamanho `N` do grupo no mês (usuários não admin com pelo menos 1 ponto no
  período, na filial filtrada). Use em textos como "4 operadores no ranking".
- `calculado_em`: hora do cálculo. Mostre como "Atualizado em ...".
- `usuarios[]`:
  - `user_id`, `nome`, `local_id`: identificação do operador.
  - `posicao`: posição na filial, começando em 1. Empate usa `user_id` como critério.
  - `total`: soma de `Point_Rank.value` no mês (valor final, com boosts já aplicados). **É este valor
    que define a ordem do ranking.**
  - `total_sem_boost`: soma de `base × fator` dos pontos do mês, sem os boosts. Use para comparar.
  - `boost_atual`: boost de atraso vigente, inteiro de 0 a 100 (percentual).
  - `boost_dias_atual`: boost de dias seguidos, inteiro 0, 18, 24 ou 30 (percentual).
  - `multiplicador_atual`: `(1 + boost_atual/100) × (1 + boost_dias_atual/100)`, arredondado com 4
    casas. Exibir como "×1,38".
  - `categorias_ontem`: inteiro de 0 a 5, quantas das 5 categorias o usuário pontuou no dia anterior.
  - `meta_batida`: `true` se o usuário bateu a meta semanal (150) em pelo menos 1 semana do mês,
    pela mesma regra de `GET /target/conference/weekly/{month}`. Use como selo.
  - `por_acao`: objeto `nome da ação → total final (arredondado em 2 casas)` no mês. Use para
    gráfico/tabela por tipo de ponto. Chaves possíveis: `Criar Conferência`, `Conferir produto na
    task`, `Criar Avaria`, `Concluir Task`, `Criar recebimento`, `Criar Vencimento`,
    `Editar Vencimento` (e nomes antigos, se existirem pontos legados).

### Observações para a tela

- A lista pode vir vazia (`usuarios: []`) quando não há pontos no mês/filial.
- O ranking é por filial. Se `local_id` não for enviado, a resposta traz todas as filiais juntas; na
  interface, agrupe por `local_id` ou filtre por uma filial.
- `calculado_em` é gerado no momento da chamada; não precisa ordenar por ele.

## 4. `GET /rank/boost`

Mesma base de dados do summary, mas com o **detalhamento do cálculo**: boost atual do usuário,
categorias do dia anterior, bloco da **semana vigente** e cada ponto do mês com base, fator, boosts
e o texto do cálculo. Também devolve a descrição fixa das 7 regras de pontuação.

### Quem pode chamar

- **Admin:** recebe todos os usuários da(s) filial(is) filtrada(s), como antes.
- **Usuário comum:** recebe **somente o próprio registro** em `usuarios` (sempre com 1 item). Se
  ainda não tiver ponto no mês, o registro vem com `total: 0`, `pontos: []` e os boosts atuais,
  para o card mostrar o boost sem aviso. O `local_id` enviado é ignorado e a filial usada é a do
  cadastro do usuário.

### Query params

- `month` (opcional, `AAAA-MM`, padrão mês atual).
- `local_id` (opcional, int): só vale para admin. Para usuário comum é ignorado.

### Exemplo de resposta

```json
{
  "month": "2026-12",
  "local_id": 3,
  "branch_code": 3,
  "usuarios_ativos": 4,
  "calculado_em": "2026-12-11T18:00:00",
  "boost_atraso_vigente": "2026-12-11",
  "regras": [
    {
      "acao": "Criar Conferência",
      "valor_base": 2.0,
      "fator": "diferença (abs): até 10 = 1,0; 11 a 20 = 1,25; 21+ = 1,5",
      "janela_dias": 5,
      "descricao": "Conferência aprovada: 2 pontos base, fator pelo tamanho da diferença em valor absoluto."
    }
  ],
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
      "categorias_ontem": ["avaria", "conferencia", "vencimento"],
      "multiplicador_atual": 1.378,
      "multiplicador_dias_atual": 1.06,
      "pontos": [
        {
          "id": 991,
          "descricao": "Avaria aprovada: 5 pontos base, fator pelo custo total em valor absoluto.",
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
          "descricao_boost": "Boost de atraso 30% + Boost de dias 6%",
          "calculo": "5 × 1,5 × 1,30 × 1,06 = 10,3"
        }
      ],
      "semana": {
        "vigente": true,
        "inicio": "2026-12-07",
        "fim": "2026-12-11",
        "sexta_referencia": "2026-12-11",
        "boost_atraso": 30,
        "congelado_em": "2026-12-11T16:05:00",
        "pontos_semana": 3,
        "total_semana": 22.8
      }
    }
  ]
}
```

### Campos de topo

- `boost_atraso_vigente`: data da sexta-feira de referência do boost de atraso atual
  (`"AAAA-MM-DD"`), ou `null` quando a sexta de referência ainda está no mês anterior (virada de mês:
  boost zera).
- `regras[]`: descrição fixa das 7 ações, com `acao`, `valor_base`, `fator` (texto), `janela_dias`
  (janela de anti-duplicidade) e `descricao`. Use para montar a seção "Como pontua" da tela.

### Campos de `usuarios[]`

- Mesmos campos do summary, com nomes um pouco diferentes:
  - `boost_atraso_atual` (equivale a `boost_atual` no summary).
  - `boost_dias_atual` (idem).
  - `multiplicador_atual`: os dois boosts juntos.
  - `multiplicador_dias_atual`: `1 + boost_dias_atual/100`, só o boost de dias.
  - `categorias_ontem`: **lista de chaves** de categoria, não um número. Chaves possíveis:
    `conferencia`, `vencimento`, `recebimento`, `task`, `avaria`. No summary o mesmo dado é o
    tamanho da lista (inteiro). Traduza as chaves na tela: conferência, vencimento, recebimento,
    task, avaria.
- `semana`: bloco da semana de referência do boost de atraso.
  - `vigente`: `true` quando a sexta de referência está no mês atual; `false` na virada do mês
    (boost de atraso zera).
  - `inicio`: segunda-feira da semana (`AAAA-MM-DD`).
  - `fim`: sexta-feira da semana (`AAAA-MM-DD`).
  - `sexta_referencia`: data da sexta congelada, ou `null` se `vigente` for `false`.
  - `boost_atraso`: boost de atraso congelado nesta semana (0–100). Igual a `boost_atraso_atual`.
  - `congelado_em`: data/hora em que o snapshot da semana foi criado (`null` se ainda não existe).
  - `pontos_semana`: quantidade de pontos do usuário na semana (desde a segunda ou o dia 1 do mês
    até a sexta).
  - `total_semana`: soma de `ponto_final` desses pontos, em 2 casas.
- `pontos[]`: todos os pontos do usuário no mês, em ordem de data.

### Campos de `pontos[]`

- `id`: id do `Point_Rank`.
- `descricao`: texto da regra da ação.
- `data`: data/hora do ponto.
- `product_code`: produto relacionado (use `-` ou "Geral" quando não fizer sentido).
- `action_id`: id do cadastro que gerou o ponto (conferência, avaria, task etc.).
- `regra`: `"v1.2"` ou `"v1.0"` (ponto legado).
- `ponto_base`: valor base da ação.
- `fator_esforco`: 1,0 / 1,25 / 1,5.
- `ponto_original_sem_boost`: `base × fator`, arredondado em 2 casas.
- `boost_atraso_pct`: boost de atraso gravado no ponto (0–100).
- `boost_dias_pct`: boost de dias gravado no ponto (0, 18, 24 ou 30).
- `ponto_final`: valor que entrou em `total`.
- `descricao_boost`: texto pronto dos boosts aplicados. Em ponto legado: `"Sem boost (legado)"`.
- `calculo`: conta completa em texto, pronta para exibir. Em ponto legado, mostra o valor e
  "(legado, sem boost)".

### Pontos legados

Pontos criados antes da v1.2 têm `base_value` nulo no banco e chegam como `regra: "v1.0"`,
`ponto_base` = valor do ponto, `fator_esforco: 1.0`, boosts `0`. Eles somam em `total` normalmente e
não mudam de valor. Na interface, trate `regra !== "v1.2"` como "regra antiga, sem boost".

## 4.1. `GET /rank/anonimizado`

Ranking do mês por filial para exibir no frontend sem identificar os colegas. É pública: funciona
sem token e também aceita `Authorization: Bearer <access_token>`.

- Sem token: todos os `nome` vêm como `Usuário desconhecido`.
- Com token válido: só o registro do usuário solicitante traz o nome real (e `sou_eu: true`); os
  demais continuam `Usuário desconhecido`.
- Admins ficam fora; a ordem é a mesma de `GET /rank/summary`. Não expõe `user_id`, e-mail,
  boosts, categorias nem `por_acao`.
- Query params: `month` (opcional, `AAAA-MM`, padrão mês atual) e `local_id` (opcional).

```json
{
  "month": "2026-12",
  "local_id": 3,
  "branch_code": 3,
  "usuarios_ativos": 4,
  "calculado_em": "2026-12-11T18:00:00",
  "usuarios": [
    { "posicao": 1, "nome": "Usuário desconhecido", "local_id": 3, "total": 120.5, "sou_eu": false },
    { "posicao": 2, "nome": "Ana", "local_id": 3, "total": 91.4, "sou_eu": true },
    { "posicao": 3, "nome": "Usuário desconhecido", "local_id": 3, "total": 40.0, "sou_eu": false }
  ]
}
```

Use `sou_eu` para destacar a linha do usuário atual. Com token, o seu `nome` já vem preenchido.

## 5. `GET /rank/` e `GET /rank/points/{AAAA-MM}` (rotas antigas)

Continuam devolvendo a lista crua de `Point_Rank`, agora com os campos novos, e excluem admins.

### `GET /rank/`

Query params opcionais:

- `date1`, `date2`: `AAAA-MM-DD` (ISO). Se os dois forem enviados, filtra `time_stamp` entre o início
  de `date1` e 23:59:59 de `date2`. Data inválida: `400`. Enviar só um deles não aplica filtro de
  data.
- `user`: id do usuário (para usuário comum é ignorado; ele recebe só os próprios pontos).

Sem pontos: `404` (`"Points not found"`).

### `GET /rank/points/{AAAA-MM}`

Lista os pontos do mês informado (ex.: `/rank/points/2026-12`). Para usuário comum, retorna só os
pontos do próprio `user_id`; admin vê todos. Mês inválido: `400`. Sem pontos:
`404` (`"Nenhum registro encontrado para esse mês."`).

### Item retornado (`Point_RankRead`)

```json
{
  "id": 991,
  "name": "Criar Avaria",
  "value": 10.3,
  "user_id": 12,
  "time_stamp": "2026-12-10T14:22:00",
  "action_id": 55,
  "product_code": "7891234567890",
  "local_id": 3,
  "base_value": 5.0,
  "effort_factor": 1.5,
  "boost": 30,
  "streak_boost": 6,
  "rule_version": "v1.2"
}
```

- `value`: ponto final (mesmo `ponto_final` da rota boost).
- `base_value`: nulo em pontos legados `v1.0`.
- `boost`: boost de atraso gravado no ponto.
- `streak_boost`: boost de dias gravado no ponto.
- `rule_version`: `"v1.2"` ou `"v1.0"`.

## 6. Regras que a tela deve explicar

Fórmula: `valor = base × fator × (1 + boost_atraso/100) × (1 + boost_dias/100)`.

Arredonda para 1 casa decimal (meio para cima) e tem mínimo 1,0 quando o resultado é maior que 0.

| Ação | Base | Fator |
| --- | :---: | --- |
| `Criar Conferência` | 2 | diferença (abs): até 10 = 1,0; 11–20 = 1,25; 21+ = 1,5 |
| `Conferir produto na task` | 3 | mesma tabela da diferença |
| `Criar Avaria` | 5 | custo total (abs): até 100 = 1,0; 100,01–999,99 = 1,25; 1000+ = 1,5 |
| `Concluir Task` | 5 | 1,0 |
| `Criar recebimento` | 10 | 1,0 (1 ponto por filial por dia) |
| `Criar Vencimento` | 5 | 1,0 |
| `Editar Vencimento` | 1 | 1,0 |

- **Anti-duplicidade por filial:** só o primeiro operador da filial pontua pela mesma ação/produto
  dentro da janela (ou no mesmo dia, no recebimento).
- **Boost de atraso (0–100%):** `100 × (maior_total − seu_total) / maior_total`, recalculado com
  os totais atuais do mês de todas as filiais (grupo global). Dinâmico: acompanha o ranking atual.
  Zera na virada do mês. O líder global fica com 0. A posição no ranking continua por filial.
- **Boost de dias (0–30%):** olha as 5 categorias pontuadas no dia anterior. Cada categoria vale
  6%: 0–2 = 0%; 3 = 18%; 4 = 24%; 5 = 30%.
- **Admin:** não aparece no ranking e não ganha ponto.

## 7. Fetch e tipos (TypeScript)

```ts
const API = "https://caicoestoque.lucascoding.xyz";

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export async function getRankSummary(token: string, month?: string, localId?: number) {
  const params = new URLSearchParams();
  if (month) params.set("month", month);
  if (localId != null) params.set("local_id", String(localId));
  const res = await fetch(`${API}/rank/summary?${params}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
  return res.json() as Promise<RankSummaryResponse>;
}

export async function getRankBoost(token: string, month?: string, localId?: number) {
  const params = new URLSearchParams();
  if (month) params.set("month", month);
  if (localId != null) params.set("local_id", String(localId));
  const res = await fetch(`${API}/rank/boost?${params}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
  return res.json() as Promise<RankBoostResponse>;
}

export interface RankSummaryUser {
  user_id: number;
  nome: string;
  local_id: number;
  posicao: number;
  total: number;
  total_sem_boost: number;
  boost_atual: number;
  boost_dias_atual: number;
  multiplicador_atual: number;
  categorias_ontem: number;
  meta_batida: boolean;
  por_acao: Record<string, number>;
}

export interface RankSummaryResponse {
  month: string;
  local_id: number | null;
  branch_code: number | null;
  usuarios_ativos: number;
  calculado_em: string;
  usuarios: RankSummaryUser[];
}

export interface RankPointRead {
  id: number;
  descricao: string;
  data: string | null;
  product_code: string;
  action_id: number | null;
  regra: string;
  ponto_base: number;
  fator_esforco: number;
  ponto_original_sem_boost: number;
  boost_atraso_pct: number;
  boost_dias_pct: number;
  ponto_final: number;
  descricao_boost: string;
  calculo: string;
}

export interface RankWeekBoost {
  vigente: boolean;
  inicio: string;
  fim: string;
  sexta_referencia: string | null;
  boost_atraso: number;
  congelado_em: string | null;
  pontos_semana: number;
  total_semana: number;
}

export interface RankBoostUser {
  user_id: number;
  nome: string;
  local_id: number;
  posicao: number;
  total: number;
  total_sem_boost: number;
  boost_atraso_atual: number;
  boost_dias_atual: number;
  categorias_ontem: string[];
  multiplicador_atual: number;
  multiplicador_dias_atual: number;
  pontos: RankPointRead[];
  semana: RankWeekBoost;
}

export interface RankRuleDescription {
  acao: string;
  valor_base: number;
  fator: string;
  janela_dias: number;
  descricao: string;
}

export interface RankBoostResponse {
  month: string;
  local_id: number | null;
  branch_code: number | null;
  usuarios_ativos: number;
  calculado_em: string;
  boost_atraso_vigente: string | null;
  regras: RankRuleDescription[];
  usuarios: RankBoostUser[];
}
```

## 8. Erros comuns

| Status | Quando | Como tratar na tela |
| --- | --- | --- |
| `401` / `403` | Token ausente, inválido ou expirado | Redirecionar para o login |
| `403` | Usuário não admin em `/rank/summary` | Esconder a tela ou mostrar "Acesso restrito ao administrador" |
| `400` | `month` fora de `AAAA-MM`, ou `date1`/`date2` inválidos | Mostrar a mensagem de `detail` |
| `404` | Nenhum ponto nas rotas antigas `/rank/` e `/rank/points/{AAAA-MM}` | Mostrar estado vazio, não é erro de sistema |
| `422` | Query param com tipo errado (ex.: `local_id=abc`) | Validar o filtro antes de enviar |

## 9. Checklist de implementação no frontend

1. Guardar o token do login e enviar `Authorization: Bearer` em todas as chamadas.
2. Confirmar `admin` do usuário logado antes de chamar `summary` e `boost`.
3. Montar a tela de ranking com `GET /rank/summary`:
   - seletor de mês (`AAAA-MM`) e de filial (`local_id`);
   - pódio/tabela com `posicao`, `nome`, `total`, `meta_batida` (selo) e boosts (`boost_atual`,
     `boost_dias_atual`, `multiplicador_atual`);
   - gráfico/tabela por `por_acao`;
   - texto com `usuarios_ativos`.
4. Montar o detalhamento com `GET /rank/boost`:
   - seção "Como pontua" a partir de `regras`;
   - por usuário, lista de `pontos` com `descricao`, `data`, `calculo` e `descricao_boost`;
   - aviso de ponto legado quando `regra !== "v1.2"`.
5. Traduzir as chaves de `categorias_ontem` (`conferencia`, `vencimento`, `recebimento`, `task`,
   `avaria`) e mostrar quantas faltam para 3 categorias.
6. Para o card de boost do usuário comum, chamar `GET /rank/boost` e usar
   `usuarios[0]` (o backend devolve só o próprio usuário): mostrar `boost_atraso_atual`,
   `boost_dias_atual`, `multiplicador_atual`, `categorias_ontem` e o bloco `semana`. Não mostrar
   aviso de "acesso restrito" para usuário comum nessa rota.
7. Tratar `usuarios: []` como estado vazio (isso só ocorre no admin, quando não há pontos no
   período) e exibir `calculado_em` como hora de atualização.
8. Não usar as rotas antigas para montar o ranking; use-as só se precisar da lista crua de pontos.
