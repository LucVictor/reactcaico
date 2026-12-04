# README — Alerta de Valor Alto e Separador Decimal (Avarias, Conferências e Tasks)

> **Módulos:** `POST /damaged/`, `POST /conference/`, `PUT /task/items/`
> **Arquivos principais:** `app/core/value_guard.py`, `app/core/config.py`, `app/models/damaged.py`, `app/models/conference.py`, `app/routers/damaged/create_damaged.py`, `app/routers/conference/create_conference.py`, `app/routers/task/edit_task.py`
> **Público-alvo:** desenvolvedores Frontend (Web) e Android
> **Backend:** FastAPI + SQLModel (PostgreSQL)

---

## 1. Visão geral

Os três cadastros que informam **quantidade** (avaria, conferência e resposta de task) agora têm duas proteções contra erro de digitação:

| # | Proteção | O que faz | Status |
| :--- | :--- | :--- | :--- |
| 1 | **Separador decimal obrigatório** | Quantidade enviada como **texto** só é aceita com **vírgula** (`"12,5"`). Qualquer texto com ponto — inclusive `"1.000"` — é **recusado**. | `422 INVALID_DECIMAL_SEPARATOR` |
| 2 | **Alerta de valor alto** | Calcula `total = |quantidade| × custo unitário` e **recusa** o cadastro quando o total é alto (ou a quantidade é muito maior que a do sistema). O cliente reenvia com confirmação explícita. | `422 HIGH_VALUE_ALERT` |

Nada muda no cálculo gravado no banco (`cost`, `cost_total`, `diference`). As proteções são **apenas de validação de entrada** e são **aditivas**: payloads numéricos antigos continuam funcionando.

> **Importante:** os dois `422` são **esperados** e fazem parte do fluxo normal. Não trate como erro de servidor: o primeiro pede correção do campo; o segundo abre o modal de confirmação.

---

## 2. Regra 1 — vírgula como separador decimal

### 2.1 O que é aceito

| Entrada (`quantity`) | Resultado |
| :--- | :--- |
| `1000` (número JSON) | `1000` ✅ |
| `12.5` (número JSON) | `12.5` ✅ |
| `"1000"` (texto) | `1000` ✅ |
| `"12,5"` (texto) | `12.5` ✅ |
| `"0,5"` (texto) | `0.5` ✅ |

### 2.2 O que é recusado

| Entrada (`quantity`) | Resposta |
| :--- | :--- |
| `"1.000"` (texto) | `422 INVALID_DECIMAL_SEPARATOR` |
| `"12.5"` (texto) | `422 INVALID_DECIMAL_SEPARATOR` |
| `"1.000,50"` (texto) | `422 INVALID_DECIMAL_SEPARATOR` |
| `"abc"`, `""` inválido, `NaN`/`Infinity` | `422 INVALID_QUANTITY` |

**Por que:** `"1.000"` é ambíguo — um cliente pode ler como `1` e outro como `1000`. Recusando o ponto no texto, o operador é obrigado a digitar `1000` (mil) ou `1,0` (um). Números JSON (`12.5`) não têm essa ambiguidade e continuam aceitos.

Campos afetados:

| Endpoint | Campos validados |
| :--- | :--- |
| `POST /damaged/` | `quantity` |
| `POST /conference/` | `quantity_system`, `quantity_real` |
| `PUT /task/items/` | `quantity_system`, `quantity_real` (de cada item) |

### 2.3 Payload de erro

```json
{
  "detail": {
    "code": "INVALID_DECIMAL_SEPARATOR",
    "message": "quantity: use vírgula como separador decimal, nunca ponto. Exemplos aceitos: \"1000\" ou \"12,5\". Não envie \"1.000\" nem \"12.5\".",
    "field": "quantity",
    "received": "1.000"
  }
}
```

```json
{
  "detail": {
    "code": "INVALID_QUANTITY",
    "message": "quantity: valor numérico inválido (\"abc\").",
    "field": "quantity",
    "received": "abc"
  }
}
```

Erros de vírgula acontecem **antes** de qualquer busca no banco: o produto nem é consultado.

> **Atenção:** o `422` de validação do Pydantic (campo obrigatório ausente, data inválida etc.) usa o formato padrão `{"detail": [{"loc": [...], "msg": "..."}]}`. O `detail` só é um **objeto** com `code`/`message` nos dois casos acima e no alerta de valor alto. Verifique `typeof detail === "object" && !Array.isArray(detail)` antes de ler `code`.

---

## 3. Regra 2 — alerta de valor alto

### 3.1 Como o valor é calculado

```
total = |quantidade| × custo_unitário_do_produto
```

O **custo unitário é sempre `productv2.price`** — o mesmo preço usado para gravar `cost`/`cost_total`. Cada endpoint usa a quantidade que realmente gera impacto financeiro:

| Endpoint | Quantidade usada no alerta | Quantidade de referência | Contexto (`context`) |
| :--- | :--- | :--- | :--- |
| `POST /damaged/` | `quantity` | — (avaria não tem quantidade de sistema) | `"damaged"` |
| `POST /conference/` | `diference` = `quantity_real - quantity_system` | `quantity_system` | `"conference"` |
| `PUT /task/items/` | `difference` = `quantity_real - quantity_system` | `quantity_system` | `"task_item"` |

O sinal é ignorado no alerta (`|quantidade|`), então diferenças negativas alertam igual.

### 3.2 Quando dispara

Dispara se **qualquer** uma das regras for verdadeira:

| Regra (`rules`) | Condição | Padrão |
| :--- | :--- | :--- |
| `TOTAL_ALTO` | `total >= HIGH_VALUE_TOTAL_THRESHOLD` | `R$ 10.000,00` |
| `QUANTIDADE_MUITO_ACIMA_DO_SISTEMA` | `|quantidade| >= quantidade_sistema × HIGH_VALUE_QUANTITY_FACTOR` **e** `total >= HIGH_VALUE_MIN_TOTAL` | fator `100`, mínimo `R$ 100,00` |
| `DIVERGENCIA_ALTA` | (somente conferência) `|diferença| > HIGH_VALUE_DIFFERENCE_THRESHOLD` | `100` unidades |

A segunda regra só existe para conferência e task item (que têm `quantity_system`) e nunca dispara quando a quantidade do sistema é `0` — nesse caso vale só a regra do total.

Limites configuráveis por variável de ambiente (sem deploy de código):

| Variável | Padrão | Efeito |
| :--- | :--- | :--- |
| `HIGH_VALUE_TOTAL_THRESHOLD` | `10000` | Valor total (R$) que dispara o alerta. |
| `HIGH_VALUE_QUANTITY_FACTOR` | `100` | Quantas vezes a quantidade do sistema ainda é considerada normal. |
| `HIGH_VALUE_MIN_TOTAL` | `100` | Valor mínimo (R$) para a regra da quantidade do sistema. |
| `HIGH_VALUE_DIFFERENCE_THRESHOLD` | `100` | (Conferência) divergência em unidades que dispara o alerta baseado na quantidade. |

### 3.3 Exemplos

**Avaria** — produto de `R$ 12,00`, operador digita `1000`:

```json
{
  "detail": {
    "code": "HIGH_VALUE_ALERT",
    "context": "damaged",
    "message": "Valor muito alto: o custo total de R$ 12.000,00 passou do limite de R$ 10.000,00. Confira se a quantidade foi digitada corretamente (use vírgula para decimais). Se estiver correta, reenvie o cadastro com confirm_high_value = true.",
    "rules": ["TOTAL_ALTO"],
    "quantity": 1000.0,
    "unit_cost": 12.0,
    "total": 12000.0,
    "total_formatted": "R$ 12.000,00",
    "unit_cost_formatted": "R$ 12,00",
    "limit_total": 10000.0,
    "quantity_factor": 100.0,
    "reference_quantity": null,
    "suggested_quantity": 1.0,
    "confirm_field": "confirm_high_value"
  }
}
```

**Task item** — produto de `R$ 12,00`, sistema `10`, operador digita `1010`:

```json
{
  "detail": {
    "code": "HIGH_VALUE_ALERT",
    "context": "task_item",
    "rules": ["TOTAL_ALTO", "QUANTIDADE_MUITO_ACIMA_DO_SISTEMA"],
    "quantity": 1000.0,
    "unit_cost": 12.0,
    "total": 12000.0,
    "reference_quantity": 10.0,
    "suggested_quantity": 1.0,
    "...": "demais campos iguais ao exemplo anterior"
  }
}
```

### 3.4 Campos do payload de alerta

| Campo | Tipo | Descrição |
| :--- | :--- | :--- |
| `code` | `"HIGH_VALUE_ALERT"` | Identificador do alerta. |
| `context` | `"damaged"` \| `"conference"` \| `"task_item"` | Módulo que disparou (use para o texto do modal). |
| `message` | `string` | Mensagem pronta para exibir ao operador. |
| `rules` | `string[]` | `TOTAL_ALTO` e/ou `QUANTIDADE_MUITO_ACIMA_DO_SISTEMA`. |
| `quantity` | `number` | Quantidade usada no cálculo (valor absoluto). |
| `unit_cost` | `number` | Preço unitário do produto. |
| `total` | `number` | `quantity × unit_cost`. |
| `total_formatted` | `string` | Total já formatado (`"R$ 12.000,00"`). |
| `unit_cost_formatted` | `string` | Preço unitário formatado (`"R$ 12,00"`). |
| `limit_total` | `number` | Limite configurado que foi ultrapassado. |
| `quantity_factor` | `number` | Fator configurado da regra de quantidade. |
| `difference_limit` | `number \| null` | (Conferência) limite de divergência em unidades que dispara `DIVERGENCIA_ALTA`. |
| `reference_quantity` | `number \| null` | Quantidade do sistema, quando existir. |
| `suggested_quantity` | `number \| null` | Sugestão de correção (`quantidade / 1000`) quando a quantidade é múltipla de 1000; senão `null`. **Nunca aplique automaticamente** — apenas ofereça como botão no modal. |
| `confirm_field` | `"confirm_high_value"` | Nome do campo usado para confirmar. |

---

## 4. Confirmação (`confirm_high_value`)

O cadastro só é gravado depois de uma confirmação explícita. A forma de enviar muda por endpoint:

| Endpoint | Onde vai `confirm_high_value` |
| :--- | :--- |
| `POST /damaged/` | **Body** (junto aos demais campos) |
| `POST /conference/` | **Body** (junto aos demais campos) |
| `PUT /task/items/` | **Query string** (o body é uma lista) |

```http
PUT /task/items/?confirm_high_value=true
```

Sem a confirmação, a resposta é `422` e **nada é gravado** (nem registro, nem verificação de produto, nem pontos).

> O campo `confirm_high_value` **não** é gravado no banco e **não** aparece nas respostas de sucesso.

---

## 5. Exemplos de chamada

### 5.1 Avaria

```bash
# 1ª tentativa: valor alto -> 422 HIGH_VALUE_ALERT
curl -X POST "http://localhost:8000/damaged/" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "product_code": "12414",
    "quantity": "1000",
    "damaged_date": "2026-12-04",
    "shelflife_date": "2026-12-31",
    "type": 1,
    "origin": 1,
    "local": 1
  }'

# 2ª tentativa: operador confirmou no modal
curl -X POST "http://localhost:8000/damaged/" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "product_code": "12414",
    "quantity": "1000",
    "confirm_high_value": true,
    "damaged_date": "2026-12-04",
    "shelflife_date": "2026-12-31",
    "type": 1,
    "origin": 1,
    "local": 1
  }'
```

### 5.2 Conferência

```bash
curl -X POST "http://localhost:8000/conference/" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "product_code": "12414",
    "quantity_system": "10",
    "quantity_real": "1000",
    "local": 1,
    "date_": "2026-12-04",
    "confirm_high_value": true
  }'
```

### 5.3 Task item

```bash
curl -X PUT "http://localhost:8000/task/items/?confirm_high_value=true" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '[{"id": 1, "quantity_system": "10", "quantity_real": "9,5"}]'
```

### 5.4 Requisição inválida (ponto no texto)

```bash
curl -X POST "http://localhost:8000/damaged/" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"product_code":"12414","quantity":"1.000","damaged_date":"2026-12-04","shelflife_date":"2026-12-31","type":1,"origin":1,"local":1}'
# -> 422 INVALID_DECIMAL_SEPARATOR
```

---

## 6. Integração Frontend (TypeScript)

### 6.1 Tipos

```typescript
export type HighValueContext = "damaged" | "conference" | "task_item";
export type HighValueRule =
  | "TOTAL_ALTO"
  | "QUANTIDADE_MUITO_ACIMA_DO_SISTEMA"
  | "DIVERGENCIA_ALTA";

export interface HighValueAlert {
  code: "HIGH_VALUE_ALERT";
  context: HighValueContext;
  message: string;
  rules: HighValueRule[];
  quantity: number;
  unit_cost: number;
  total: number;
  total_formatted: string;
  unit_cost_formatted: string;
  limit_total: number;
  quantity_factor: number;
  difference_limit: number | null;
  reference_quantity: number | null;
  suggested_quantity: number | null;
  confirm_field: "confirm_high_value";
}

export interface DecimalSeparatorError {
  code: "INVALID_DECIMAL_SEPARATOR" | "INVALID_QUANTITY";
  message: string;
  field: string;
  received?: string;
}

export type ValueGuardError = HighValueAlert | DecimalSeparatorError;
```

### 6.2 Tratamento de erro

```typescript
function isValueGuardError(detail: unknown): detail is ValueGuardError {
  return (
    typeof detail === "object" &&
    detail !== null &&
    !Array.isArray(detail) &&
    "code" in detail &&
    typeof (detail as { code: unknown }).code === "string"
  );
}

export class ValueGuardException extends Error {
  constructor(readonly payload: ValueGuardError) {
    super(payload.message);
  }
}

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (isValueGuardError(body?.detail)) {
      throw new ValueGuardException(body.detail);
    }
    throw new Error(
      typeof body?.detail === "string" ? body.detail : "Erro na requisição"
    );
  }
  return response.json();
}
```

### 6.3 Fluxo de cadastro com confirmação

```typescript
export async function createDamaged(
  token: string,
  payload: DamagedFormPayload,
  confirmed = false
): Promise<Damaged> {
  return parse<Damaged>(
    await fetch(`${API_URL}/damaged/`, {
      method: "POST",
      headers: { ...auth(token), "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        confirm_high_value: confirmed,
      }),
    })
  );
}

// Uso na tela
async function submit(form: DamagedFormPayload) {
  try {
    return await createDamaged(token, form, false);
  } catch (error) {
    if (error instanceof ValueGuardException) {
      if (error.payload.code === "INVALID_DECIMAL_SEPARATOR") {
        formErrors.quantity = "Use vírgula: 1000 ou 12,5 (sem ponto).";
        return;
      }
      if (error.payload.code === "HIGH_VALUE_ALERT") {
        const ok = await openHighValueModal(error.payload);
        return ok ? createDamaged(token, form, true) : undefined;
      }
    }
    throw error;
  }
}
```

### 6.4 Task item

```typescript
export async function updateTaskItems(
  token: string,
  items: TaskItemAnswer[],
  confirmed = false
): Promise<UpdateTaskItemsResponse> {
  const query = confirmed ? "?confirm_high_value=true" : "";
  return parse<UpdateTaskItemsResponse>(
    await fetch(`${API_URL}/task/items/${query}`, {
      method: "PUT",
      headers: { ...auth(token), "Content-Type": "application/json" },
      body: JSON.stringify(items),
    })
  );
}
```

---

## 7. Recomendações de UI

### 7.1 Campo de quantidade

1. Use `inputmode="decimal"` (Web) / `KeyboardType.Decimal` (Android) e **máscara de vírgula** para o usuário nunca digitar ponto.
2. Formate para exibição com `Intl.NumberFormat("pt-BR")` e converta para string com vírgula ao enviar:

```typescript
const toApiQuantity = (value: string) =>
  value.replace(/\./g, "").replace(",", "."); // "-"
```

3. Se preferir enviar **número** no JSON (ex.: `12.5`), envie como número, nunca como texto com ponto:

```typescript
const toApiNumber = (raw: string) => Number(raw.replace(/\./g, "").replace(",", "."));
```

4. Bloqueie o envio quando o campo contiver ponto **no texto** e mostre a dica abaixo do campo: “Use vírgula para decimais (ex.: 12,5)”.
5. Exiba ao lado do campo o custo estimado: `quantidade × preço unitário`, usando o `price` vindo de `GET /v2/products/...` / busca de produto. Isso dá feedback antes do `422`.

### 7.2 Modal de confirmação

Use `total_formatted`, `unit_cost_formatted` e `quantity` do payload — não recalcule no cliente (o preço é o do servidor).

```
Título: "Confirmar valor alto?"

Corpo:
  Produto: {nome}
  Quantidade: {quantity}
  Custo unitário: {unit_cost_formatted}
  Custo total: {total_formatted}

  Esse valor é {rules.includes("TOTAL_ALTO") ? "acima do limite permitido" : "muito maior que a quantidade do sistema"}
  {reference_quantity ? `Quantidade do sistema: ${reference_quantity}` : ""}

  Confira se a quantidade está correta (use vírgula para decimais).

Ações:
  [ Corrigir quantidade ]  (secundário, fecha o modal e foca o campo)
  [ Confirmar mesmo assim ] (primário, reenvia com confirm_high_value = true)
```

- Se `suggested_quantity` vier preenchido, ofereça um atalho: **“Trocar {quantity} por {suggested_quantity}”**.
- Nunca confirme automaticamente, nem reaproveite a confirmação para outro payload: se o operador editar a quantidade/total, o próximo envio deve voltar a pedir confirmação (o servidor alertará de novo).
- Mantenha o mesmo modal para os três módulos; ajuste apenas o texto pelo `context`.

| `context` | Título sugerido | Texto extra |
| :--- | :--- | :--- |
| `damaged` | “Confirmar avaria com valor alto?” | — |
| `conference` | “Confirmar conferência com divergência alta?” | “Quantidade do sistema: X” |
| `task_item` | “Confirmar item com divergência alta?” | “Quantidade do sistema: X” |

### 7.3 Mensagens

- `INVALID_DECIMAL_SEPARATOR` → “Use vírgula como separador decimal (ex.: 12,5). Não use ponto.”
- `INVALID_QUANTITY` → “Informe uma quantidade numérica válida.”
- `HIGH_VALUE_ALERT` → exibir `message` dentro do modal; em telas pequenas, use `total_formatted` como destaque.

---

## 8. Integração Android (Kotlin / Retrofit)

```kotlin
data class HighValueAlert(
    val code: String,
    val context: String,
    val message: String,
    val rules: List<String>,
    val quantity: Double,
    @SerializedName("unit_cost") val unitCost: Double,
    val total: Double,
    @SerializedName("total_formatted") val totalFormatted: String,
    @SerializedName("unit_cost_formatted") val unitCostFormatted: String,
    @SerializedName("limit_total") val limitTotal: Double,
    @SerializedName("quantity_factor") val quantityFactor: Double,
    @SerializedName("reference_quantity") val referenceQuantity: Double? = null,
    @SerializedName("suggested_quantity") val suggestedQuantity: Double? = null,
    @SerializedName("confirm_field") val confirmField: String = "confirm_high_value"
)

data class DecimalSeparatorError(
    val code: String,
    val message: String,
    val field: String,
    val received: String? = null
)

interface ValueGuardApiService {
    @POST("damaged/")
    suspend fun createDamaged(
        @Body body: DamagedCreateBody // inclui confirm_high_value: Boolean = false
    ): Response<Damaged>

    @PUT("task/items/")
    suspend fun updateTaskItems(
        @Query("confirm_high_value") confirm: Boolean = false,
        @Body items: List<TaskItemAnswer>
    ): Response<UpdateTaskItemsResponse>
}
```

No app:

1. Teclado decimal com vírgula; formate com `NumberFormat.getInstance(Locale("pt", "BR"))`.
2. Ao receber `422`, leia o `detail` como objeto (`JsonObject`) e verifique `code`.
3. `HIGH_VALUE_ALERT` → `AlertDialog` com os textos formatados do payload; o botão “Confirmar” repete a chamada com `confirm_high_value = true`.
4. `INVALID_DECIMAL_SEPARATOR` → marque o campo `field` e mostre a dica.

---

## 9. Tabela de erros

| Status | `detail.code` | Quando ocorre | Ação do frontend |
| :---: | :--- | :--- | :--- |
| `422` | `INVALID_DECIMAL_SEPARATOR` | Texto com ponto (`"1.000"`, `"12.5"`). | Focar o campo, mensagem de vírgula. |
| `422` | `INVALID_QUANTITY` | Texto não numérico / vazio quando obrigatório / não finito. | Focar o campo, mensagem genérica. |
| `422` | `HIGH_VALUE_ALERT` | Total acima do limite ou quantidade muito acima do sistema. | Modal de confirmação; reenviar com `confirm_high_value`. |
| `422` | *(array do Pydantic)* | Campo obrigatório ausente, data/枚举 inválidos. | Validação padrão do formulário. |
| `404` | `"Produto não encontrado"` | Código de produto inexistente. | Avisar e voltar ao campo de produto. |
| `403` | string | Item de task de outro usuário. | Mensagem de permissão. |

---

## 10. Checklist de implementação

### Frontend Web
- [ ] Máscara/teclado decimal com vírgula nos campos `quantity`, `quantity_system`, `quantity_real`.
- [ ] Converter texto para número antes de enviar **ou** enviar número (nunca texto com ponto).
- [ ] Tratar `422` com `detail` objeto (`code`, `message`, `field`).
- [ ] Modal de confirmação usando `total_formatted`, `unit_cost_formatted`, `reference_quantity` e `suggested_quantity`.
- [ ] Reenviar com `confirm_high_value: true` (body em avaria/conferência, query em task item).
- [ ] Exibir prévia de `quantidade × preço unitário` no formulário.
- [ ] Resetar a confirmação quando o operador alterar a quantidade.

### Android
- [ ] `KeyboardType.Decimal` + `NumberFormat` pt-BR.
- [ ] `confirm_high_value` no body (`DamagedCreateBody`, `ConferenceCreateBody`) e como `@Query` em `PUT /task/items/`.
- [ ] `AlertDialog` de confirmação com os campos formatados do payload.
- [ ] Tratar `INVALID_DECIMAL_SEPARATOR`, `INVALID_QUANTITY` e `HIGH_VALUE_ALERT`.

---

## 11. Configuração e compatibilidade

- Limites via ambiente (padrões entre parênteses): `HIGH_VALUE_TOTAL_THRESHOLD` (`10000`), `HIGH_VALUE_QUANTITY_FACTOR` (`100`), `HIGH_VALUE_MIN_TOTAL` (`100`).
- Não há migração de banco: nenhum campo novo é persistido.
- Clientes antigos que enviam **números** continuam funcionando; somente textos com ponto passam a receber `422`, e cadastros acima do limite passam a exigir `confirm_high_value`.
- A validação fica em `app/core/value_guard.py` (`parse_quantity`, `evaluate_high_value`, `ensure_not_high_value`) e é compartilhada pelos três módulos.
- Para o detalhamento de cada módulo, consulte também `API_DOCUMENTATION.md`, `TASK_DOCUMENTATION.md` e `README_APPROVAL.md`.
