# Relatório de ocorrência de estoque — documento exclusivo

> **Status:** implementado. Prefixo das rotas: `/stock-occurrences`.
> Este documento cobre só o relatório de ocorrência de estoque e complementa a Parte 18 do
> `README.md`.

## 1. Resumo

Registro de ocorrências no estoque (ex.: palete molhado, produto vencido, caixa danificada,
divergência de estoque). Cada relatório guarda:

- fotos (múltiplas, opcionais);
- produtos (opcionais, múltiplos; código não cadastrado é aceito);
- descrição escrita **ou** áudio (pelo menos um dos dois);
- local físico em texto livre (ex.: Depósito, Câmara fria);
- horário (servidor, horário local);
- filial e usuário (do cadastro do usuário logado, nunca do corpo);
- se o encarregado/gerente foi avisado;
- transcrição do áudio (quando houver áudio), feita localmente com `faster-whisper`.

O relatório não tem aprovação, não gera ponto no ranking e não tem estorno. Grava log de criação.

Todas as rotas exigem login via `Authorization: Bearer <token>`.

## 2. Rotas

| Método | Rota | Quem usa | Uso |
| --- | --- | --- | --- |
| `POST` | `/stock-occurrences/` | todos | Criar relatório |
| `GET` | `/stock-occurrences/` | todos | Listar com filtros |
| `GET` | `/stock-occurrences/{occurrence_id}` | todos | Detalhar um relatório |

### 2.1 `POST /stock-occurrences/` — criar

Corpo `multipart/form-data`:

| Campo | Tipo | Obrigatório | Descrição |
| --- | --- | --- | --- |
| `description` | texto | não* | Descrição escrita da ocorrência |
| `audio` | arquivo | não* | Áudio (m4a, mp3, ogg, wav, webm, mp4, aac; até 25 MB) |
| `files` | arquivos (repetido) | não | Fotos (jpg, jpeg, png, webp) |
| `product_codes` | texto (repetido) | não | Códigos dos produtos |
| `storage_location` | texto | não | Local físico (texto livre) |
| `manager_notified` | booleano | não | Encarregado/gerente foi avisado? Padrão `false` |

\* Informe `description` ou `audio` (pelo menos um). Se os dois vierem, os dois são salvos e o áudio
também é transcrito.

Regras de criação:

- `user_id`, `user_name` e `local` saem do usuário logado (banco ou token), não do corpo.
- `created_at` = `datetime.now()` do servidor.
- `product_codes`: códigos repetidos na mesma requisição são gravados uma vez só. O código é
  procurado no cadastro; se não existir, é aceito com `product_name: null`.
- Fotos: extensão precisa estar em `jpg`, `jpeg`, `png`, `webp`. Nome no disco é aleatório (UUID).
- Áudio: extensão precisa estar em `m4a`, `mp3`, `ogg`, `wav`, `webm`, `mp4`, `aac`. Acima de 25 MB
  devolve `400` e a ocorrência não é criada.
- Nome do arquivo de áudio no disco: `audio-<uuid>.<ext>`.
- Arquivos ficam em `uploads/stock_occurrences/<id>/` e são servidos pela rota
  autenticada `/uploads/stock_occurrences/<id>/<nome>` (exige `Authorization: Bearer`).
- `manager_notified` é convertido para booleano (`true`/`false`).
- Grava `Log` com ação `Cadastrar` e descrição
  `Criação do relatório de ocorrência de estoque #<id> (filial <local>)`.

Transcrição do áudio:

- Roda depois do commit do relatório. Se falhar, o relatório continua salvo com o áudio.
- Motor: `faster-whisper`, local, no próprio Python (sem API externa).
- `audio_transcription` recebe o texto; `transcription_status` fica `ok` ou `erro`.
- Com `transcription_status: "ok"`, o arquivo de áudio é apagado e `audio_url` fica `null`;
  fica só a transcrição (minimização, P3-T4). Se a transcrição falhar (`erro`), o áudio é mantido.
- Sem áudio: `audio_transcription: null` e `transcription_status: "sem_audio"`.
- O status inicial de um relatório com áudio é `pendente`; vira `ok` ou `erro` ao fim da
  transcrição.

Exemplo com curl:

```bash
curl -X POST http://localhost:8000/stock-occurrences/ \
  -H "Authorization: Bearer $TOKEN" \
  -F "description=Palete molhado na câmara fria" \
  -F "storage_location=Câmara fria" \
  -F "manager_notified=true" \
  -F "product_codes=1234" \
  -F "product_codes=9999" \
  -F "files=@foto1.jpg" \
  -F "files=@foto2.jpg" \
  -F "audio=@relato.m4a"
```

Resposta (`201`/`200` com `StockOccurrenceRead`):

```json
{
  "id": 1,
  "user_id": 10,
  "user_name": "Maria",
  "local": 3,
  "created_at": "2026-12-18T14:30:00",
  "storage_location": "Câmara fria",
  "description": "Palete molhado na câmara fria",
  "audio_url": null,
  "audio_transcription": "O palete está molhado na câmara fria.",
  "transcription_status": "ok",
  "manager_notified": true,
  "products": [
    {"id": 1, "product_code": "1234", "product_name": "Produto X"},
    {"id": 2, "product_code": "9999", "product_name": null}
  ],
  "photos": [
    {
      "id": 1,
      "filename": "abc.jpg",
      "url": "/uploads/stock_occurrences/1/abc.jpg",
      "created_at": "2026-12-18T14:30:00"
    }
  ]
}
```

Erros:

| Código | Motivo |
| --- | --- |
| `400` | Sem `description` nem `audio`; foto/áudio com extensão ou conteúdo inválido; arquivo sem extensão |
| `413` | Arquivo ou requisição acima do limite (10 MB/imagem, 25 MB/áudio, 40 MB no total) |
| `401` | Token ausente/inválido ou usuário sem filial válida |
| `500` | Falha ao salvar arquivos/banco (a pasta da ocorrência é removida e nada fica gravado) |

### 2.2 `GET /stock-occurrences/` — listar

Filtros de query:

| Filtro | Tipo | Quem usa | Descrição |
| --- | --- | --- | --- |
| `start_date` | `YYYY-MM-DD` | todos | Data inicial, inclusiva (a partir de 00:00) |
| `end_date` | `YYYY-MM-DD` | todos | Data final, inclusiva (até 23:59:59 do dia) |
| `local_id` | inteiro | admin | Filial |
| `user_id` | inteiro | admin | Usuário que registrou |

- **Usuário comum:** vê só os relatórios da própria filial. `local_id` e `user_id` são ignorados.
- **Admin** (`admin == 1` no banco ou no token): vê todos e pode filtrar por filial e usuário.
- Ordem: mais recentes primeiro (`created_at` desc, depois `id` desc).
- Data inicial maior que a final → `400`.
- Usuário comum sem filial no cadastro → `401`.
- Cada leitura grava na tabela `log` a ação `Consultar ocorrências` (quantidade e filtros, sem dados pessoais).

Exemplo:

```bash
curl "http://localhost:8000/stock-occurrences/?start_date=2026-12-01&end_date=2026-12-18&local_id=3" \
  -H "Authorization: Bearer $TOKEN"
```

Resposta: lista de `StockOccurrenceRead` (mesmo JSON da criação), cada item com seus produtos e
fotos. Erros: `400` (data invertida), `401` (token/usuário inválido).

### 2.3 `GET /stock-occurrences/{occurrence_id}` — detalhar

Devolve um `StockOccurrenceRead` (mesmo JSON da criação), com produtos, fotos, áudio e transcrição.

| Código | Motivo |
| --- | --- |
| `401` | Token ausente/inválido ou usuário sem filial válida |
| `403` | Relatório de outra filial (usuário comum) |
| `404` | Relatório não encontrado |

Admin acessa qualquer filial. A leitura grava na tabela `log` a ação `Consultar ocorrência` com o ID do relatório.

## 3. Campos da resposta (`StockOccurrenceRead`)

| Campo | Tipo | Descrição |
| --- | --- | --- |
| `id` | inteiro | ID do relatório |
| `user_id` | inteiro | Usuário que registrou |
| `user_name` | texto | Nome do usuário |
| `local` | inteiro | Código da filial |
| `created_at` | data/hora | Horário do registro (servidor) |
| `storage_location` | texto/null | Local físico |
| `description` | texto/null | Descrição escrita |
| `audio_url` | texto/null | URL do áudio enquanto existir (`null` após transcrição `ok`) |
| `audio_transcription` | texto/null | Texto transcrito do áudio |
| `transcription_status` | texto | `sem_audio`, `pendente`, `ok` ou `erro` |
| `manager_notified` | booleano | Encarregado/gerente avisado |
| `products` | lista | `{id, product_code, product_name}`; `product_name` pode ser `null` |
| `photos` | lista | `{id, filename, url, created_at}` |

## 4. Permissões

- `user_id`, `user_name` e `local` vêm do cadastro do usuário logado, não do corpo.
- Usuário comum lista e detalha só relatórios da própria filial (detalhe de outra filial → `403`).
- Admin vê todos e filtra por filial e usuário na listagem.
- Regra de admin igual à do rank: `admin == 1` no banco ou `admin` verdadeiro no token.
- Sem aprovação, sem pontos no ranking e sem estorno. Só grava log de criação.

## 5. Variáveis de ambiente

| Variável | Padrão | Uso |
| --- | --- | --- |
| `STT_LOCAL_MODEL` | `small` | Modelo do `faster-whisper`. Use `base` ou `tiny` em máquina fraca. |
| `STT_LOCAL_DEVICE` | `cpu` | `cpu` ou `cuda`. |
| `STT_LOCAL_COMPUTE_TYPE` | `int8` | Tipo de cálculo (`int8`, `float16` etc.). |
| `STT_LOCAL_LANGUAGE` | `pt` | Idioma. Vazio detecta sozinho. |

- Não usa `MARITACA_API_KEY`: a API da Maritaca não tem transcrição de áudio de arquivo.
- A primeira execução com áudio baixa o modelo do Hugging Face (precisa de internet); depois ele
  fica em cache. O `small` tem cerca de 460 MB.
- Falha na transcrição (modelo ausente, áudio inválido etc.) deixa
  `transcription_status: "erro"` e o relatório continua salvo.

## 6. Banco de dados

As tabelas são criadas no startup pelo `SQLModel.metadata.create_all`; a criação manual no
PostgreSQL está em `sql/migration_stock_occurrence.sql`.

### `stockoccurrence`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | serial | Chave primária |
| `user_id` | inteiro | FK `user.id` |
| `user_name` | texto | Nome copiado do usuário |
| `local` | inteiro | FK `local.id` |
| `created_at` | timestamp | Horário do registro |
| `storage_location` | varchar(255) | Local físico |
| `description` | text | Descrição escrita |
| `audio_path` | varchar | Caminho do áudio no disco |
| `audio_url` | varchar | URL pública do áudio |
| `audio_transcription` | text | Texto transcrito |
| `transcription_status` | varchar(20) | Padrão `sem_audio` |
| `manager_notified` | boolean | Padrão `false` |

### `stockoccurrenceproduct`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | serial | Chave primária |
| `occurrence_id` | inteiro | FK `stockoccurrence.id` |
| `product_code` | texto | Código informado (ou o do cadastro) |
| `product_name` | texto/null | Nome do cadastro; `null` se o código não existe |

### `stockoccurrencephoto`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | serial | Chave primária |
| `occurrence_id` | inteiro | FK `stockoccurrence.id` |
| `filename` | texto | Nome no disco |
| `filepath` | texto | Caminho no disco |
| `url` | texto/null | URL pública |
| `created_at` | timestamp | Horário |

Índices: `ix_stockoccurrence_local_created` (`local`, `created_at`) e
`ix_stockoccurrence_user_created` (`user_id`, `created_at`).

## 7. Arquivos do código

| Arquivo | Responsabilidade |
| --- | --- |
| `app/models/stock_occurrence.py` | Tabelas `StockOccurrence`, `StockOccurrenceProduct`, `StockOccurrencePhoto` e DTOs. |
| `app/routers/stock_occurrence/__init__.py` | Router com prefixo `/stock-occurrences`, tag `stock-occurrences`. |
| `app/routers/stock_occurrence/create_occurrence.py` | `POST /stock-occurrences/`: validação, upload, transcrição e log. |
| `app/routers/stock_occurrence/get_occurrence.py` | `GET /stock-occurrences/` e `GET /stock-occurrences/{occurrence_id}`. |
| `app/routers/stock_occurrence/helpers.py` | Regra de admin/filial (`resolve_access`) e montagem da resposta. |
| `app/routers/stock_occurrence/transcription.py` | Transcrição local do áudio (`faster-whisper`). |
| `app/core/config.py` | `STOCK_OCCURRENCE_DIR` e `ALLOWED_AUDIO_EXT`. |
| `sql/migration_stock_occurrence.sql` | Criação manual das tabelas e índices. |
| `main.py` | Inclusão do router com dependência `get_current_user`. |

## 8. Limitações conhecidas

- A transcrição é síncrona: a resposta do `POST` espera a transcrição terminar.
- O áudio é aceito até 25 MB; o tamanho é conferido depois de salvar o arquivo.
- Não existe rota para editar, excluir ou aprovar relatórios.
- Usuário comum vê todos os relatórios da filial, não só os próprios.
- Código de produto não cadastrado fica com `product_name: null`.
