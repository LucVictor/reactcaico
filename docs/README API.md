# API de Estoque, Conferência, Avarias e Recebimentos

> Este é o único arquivo de documentação da API. Ele reúne os antigos documentos separados da raiz do projeto.

## Índice geral

1. [Visão geral e uso da API](#parte-1)
2. [Documentação Completa da API (Endpoints e Regras de Negócio)](#doc-api)
3. [Documentação dos Modelos de Dados (SQLModel / Banco de Dados)](#doc-models)
4. [Migração de Rotas — Frontend e App Android](#doc-migracao)
5. [Guia Completo e Documentação da Rota de Recebimento (`/receipt`)](#doc-receipt)
6. [README Exclusivo — Rota de Administração de Recebimento (`/receipt/admin`)](#doc-admin-receipt)
7. [README — Aprovação do Administrador (Avarias, Conferências e Tasks)](#doc-approval)
8. [README — Alerta de Valor Alto e Separador Decimal (Avarias, Conferências e Tasks)](#doc-high-value)
9. [ERP Crosscheck — verificação cruzada com JSON do ERP](#doc-erp)
10. [Conferência Semanal de Produtos — `GET /target/conference/weekly/{month}`](#doc-weekly)
11. [Documentação do Módulo de Tasks — Integração Android (App Viewer)](#doc-task)
12. [Exportação de planilha de Task Items e Conference](#doc-task-export)
13. [README Exclusivo — Exportação Administrativa de Task Items e Conference (`/task/admin/export`)](#doc-task-export-admin)
14. [Busca de Produtos por Nome (`/v2/products/search`)](#doc-product-search)
15. [Plano de Redesenho do Rank / Point_Rank (justiça e profissionalização)](#doc-rank)
16. [Ferramentas de estoque](#doc-stock-tools)

---

<a id="parte-1"></a>

## Parte 1 — Visão geral e uso da API

Esta API foi desenvolvida em FastAPI para gerenciar operações operacionais de estoque, conferência de produtos, avarias, vencimentos, recebimentos, mensagens, ranking e logs. A estrutura foi pensada para servir como backend de um sistema web/mobile e também como base para integração por agentes e frontend.

### 1. Visão geral

- Framework: FastAPI
- ORM/Modelagem: SQLModel + SQLAlchemy
- Banco de dados: PostgreSQL (via SQLAlchemy)
- Autenticação: JWT com Bearer Token
- Uploads: imagens para perfis, avarias e recebimentos
- Documentação automática: /docs e /redoc

#### Endpoints principais

- Base URL local: http://localhost:8000
- Documentação Swagger: http://localhost:8000/docs
- Documentação ReDoc: http://localhost:8000/redoc

### 2. Requisitos

- Python 3.11+
- PostgreSQL em execução
- Dependências do projeto

#### Instalação

```bash
pip install -r requirements.txt
```

Ou, se usar uv:

```bash
uv sync
```

### 3. Variáveis de ambiente

A aplicação usa a variável `DATABASE_URL`.

Exemplo:

```bash
export DATABASE_URL="postgresql+psycopg2://user:password@localhost/banco"
```

Em Windows PowerShell:

```powershell
$env:DATABASE_URL="postgresql+psycopg2://user:password@localhost/banco"
```

### 4. Execução

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Ou com Docker:

```bash
docker build -t apicaico .
docker run -p 8000:8000 apicaico
```

### 5. Estrutura do projeto

```text
app/
  core/          # configuração e diretórios de upload
  database/      # conexão com o banco e sessão
  models/        # modelos SQLModel
  routers/       # rotas agrupadas por módulo
main.py          # aplicação principal e inclusão de routers
```

### 6. Autenticação

A maioria dos endpoints exige autenticação via token JWT.

#### Cabeçalho necessário

```http
Authorization: Bearer <token>
```

#### Login

Endpoint:

```http
POST /auth/login
```

Body:

```json
{
  "username": "admin",
  "password": "123456"
}
```

Resposta:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer"
}
```

#### Registro de usuário

Endpoint:

```http
POST /auth/register
```

Requer autenticação de administrador.

Body (form-data ou query params):

```text
username
password
local
name
email
admin
```

### 7. Endpoints por módulo

> Observação: todos os endpoints que não são de autenticação exigem um token válido no header `Authorization`.

#### 7.1 Auth

##### POST /auth/login

Realiza login e retorna um access token JWT.

##### POST /auth/register

Cria um novo usuário. Apenas administradores podem executar esta operação.

---

#### 7.2 Product

##### GET /product/{code}

Retorna um produto pelo código.

Exemplo:

```bash
curl -X GET "http://localhost:8000/product/1001" \
  -H "Authorization: Bearer <token>"
```

---

#### 7.3 Shelflife (vencimentos)

##### GET /shelflife/

Lista vencimentos cadastrados.

##### POST /shelflife/

Cria um vencimento.

Body:

```json
{
  "product_code": 1001,
  "quantity": 10,
  "shelflife_date": "2026-12-31",
  "local": 1
}
```

##### PUT /shelflife/

Edita a quantidade de um vencimento existente.

Body:

```json
{
  "id": 1,
  "quantity": 15
}
```

##### DELETE /shelflife/{id}

Remove um vencimento.

---

#### 7.4 Damaged (avarias)

##### POST /damaged/

Cria um registro de avaria.

Body:

```json
{
  "product_code": 1001,
  "quantity": 3,
  "damaged_date": "2026-08-07",
  "shelflife_date": "2026-12-31",
  "type": 1,
  "origin": 1,
  "local": 1
}
```

##### POST /damaged/type

Cria um tipo de avaria.

Body:

```json
{
  "name": "Quebra"
}
```

##### POST /damaged/origin

Cria uma origem de avaria.

Body:

```json
{
  "name": "Transporte"
}
```

##### POST /damaged/{damaged_id}/photos

Envia uma ou mais fotos relacionadas a uma avaria.

Uso com multipart/form-data:

```bash
curl -X POST "http://localhost:8000/damaged/1/photos" \
  -H "Authorization: Bearer <token>" \
  -F "files=@foto1.jpg" \
  -F "files=@foto2.jpg"
```

##### GET /damaged/

Lista avarias do mês atual.

##### GET /damaged/photo/{damaged_id}

Retorna os metadados das fotos da avaria.

##### GET /damaged/between?date1=2026-01-01&date2=2026-08-31

Filtra avarias por intervalo de datas.

##### GET /damaged/type/

Lista tipos de avaria.

##### GET /damaged/type/{id}

Busca um tipo de avaria por ID.

##### GET /damaged/origin/

Lista origens de avaria.

##### GET /damaged/origin/{id}

Busca uma origem por ID.

---

#### 7.5 Conference (conferências)

##### GET /conference/

Retorna conferências do mês atual.

##### GET /conference/between?date1=2026-01-01&date2=2026-08-31

Filtra conferências por data.

##### POST /conference/

Cria uma conferência.

Body:

```json
{
  "product_code": 1001,
  "quantity_system": 10,
  "quantity_real": 8,
  "local": 1,
  "date_": "2026-08-07"
}
```

##### DELETE /conference/{conference_id}

Remove uma conferência, desde que o usuário que criou tenha permissão.

---

#### 7.6 Local

##### GET /local/

Lista unidades/locais.

##### POST /local/

Cria um novo local.

Body:

```json
{
  "name": "Matriz"
}
```

---

#### 7.7 Profile

##### GET /profile/

Retorna o perfil do usuário autenticado.

##### PUT /profile/change-password

Altera a senha do usuário autenticado.

Body:

```json
{
  "password": "senha-atual",
  "new_password": "nova-senha"
}
```

##### POST /profile/upload-photo

Envia foto de perfil.

Uso com multipart/form-data:

```bash
curl -X POST "http://localhost:8000/profile/upload-photo" \
  -H "Authorization: Bearer <token>" \
  -F "file=@avatar.png"
```

##### GET /profile/photo

Retorna a foto de perfil do usuário autenticado.

---

#### 7.8 Target (metas/conferências por período)

##### POST /target/conference/

Cria um alvo/meta de conferência para um mês.

Body:

```json
{
  "moth": "2026-08",
  "quantity": 20,
  "completed": false,
  "user_id": 1
}
```

##### GET /target/conference/{moth}

Busca metas de conferência para um mês específico.

Exemplo:

```bash
curl "http://localhost:8000/target/conference/2026-08" \
  -H "Authorization: Bearer <token>"
```

---

#### 7.9 Work Conference

##### GET /work_conference/

Lista work conferences do usuário autenticado.

##### GET /work_conference/items/

Lista itens de work conferences completadas do usuário autenticado.

##### GET /work_conference/items/{work_id}

Retorna itens de uma work conference específica.

##### POST /work_conference/

Cria uma nova work conference.

Body:

```json
{
  "quantity": 10,
  "local": 1
}
```

##### PATCH /work_conference/items/batch

Atualiza em lote os itens de uma work conference.

Exemplo de payload:

```json
[
  {
    "id": 12,
    "quantity_system": 5,
    "quantity_real": 4
  },
  {
    "id": 13,
    "active": false
  }
]
```

---

#### 7.10 Message / Warning

##### GET /message/mailbox

Retorna mensagens recebidas pelo usuário autenticado.

##### GET /message/{message_id}

Busca uma mensagem por ID.

##### POST /message/

Cria uma mensagem direta.

Body:

```json
{
  "message": "Olá",
  "title": "Aviso",
  "destination_user": 2,
  "sending_user": 1
}
```

##### POST /message/mailsystem

Envia mensagens para todos os usuários.

Body:

```json
{
  "message": "Mensagem global",
  "title": "Boletim",
  "sending_user": 1
}
```

##### PUT /message/{message_id}

Atualiza leitura/aceite de uma mensagem.

Body:

```json
{
  "read": true,
  "ok_": true
}
```

##### POST /warning/

Cria um aviso para um usuário.

Body:

```json
{
  "message": "Aviso importante",
  "title": "Alerta",
  "destination_user": 2
}
```

##### GET /warning/

Lista os avisos do usuário autenticado.

---

#### 7.11 Receipt (recebimentos)

##### POST /receipt/

Cria um recebimento. Aceita `multipart/form-data`.

Campos:

```text
created_date
quantity
local
completed
photo (opcional)
```

Exemplo com curl:

```bash
curl -X POST "http://localhost:8000/receipt/" \
  -H "Authorization: Bearer <token>" \
  -F "created_date=2026-08-07" \
  -F "quantity=50" \
  -F "local=1" \
  -F "completed=false" \
  -F "photo=@recebimento.jpg"
```

##### GET /receipt/

Lista recebimentos.

##### GET /receipt/id/{receipt_id}

Busca um recebimento por ID.

##### PATCH /receipt/{receipt_id}

Marca um recebimento como completo.

##### PATCH /receipt/{receipt_id}/photo/

Atualiza a foto de um recebimento.

##### DELETE /receipt/{receipt_id}

Remove um recebimento e os pontos relacionados.

---

#### 7.12 Rank / Pontos

##### GET /rank/

Retorna registros de pontuação, com filtros opcionais.

Query params:

```text
user
date1
date2
```

##### GET /rank/points/{date_str}

Busca pontos de um mês específico.

Exemplo:

```bash
curl "http://localhost:8000/rank/points/2026-08" \
  -H "Authorization: Bearer <token>"
```

---

#### 7.13 Logs

##### GET /logs/

Lista logs com filtros opcionais.

Query params:

```text
user
date1
date2
```

---

#### 7.14 Admin

##### Recebimento administrativo (`/receipt/admin`)

Documentação exclusiva em [seção de administração de recebimento](#doc-admin-receipt).

##### Aprovação de avarias, conferências e tasks (`/damaged/admin`, `/conference/admin`, `/task/admin/tasks`)

Todo cadastro destes módulos nasce pendente e só pontua após aprovação do administrador.
Guia de integração para frontend e Android em [seção de aprovação](#doc-approval).

##### GET /admin/logged-users

Lista usuários atualmente autenticados (apenas admin).

##### GET /admin/login-history

Lista histórico de logins (apenas admin).

##### GET /admin/users

Lista usuários do sistema (apenas admin).

##### POST /admin/upload-products/

Importa produtos via Excel `.xlsx` ou `.xls`.

Colunas esperadas:

```text
Código
Nome do Produto
Matriz Minimo
COD.BARRAS
```

---

#### 7.15 Audit

##### GET /audit/

Busca conferências relacionadas a um `code_product`.

Exemplo:

```bash
curl "http://localhost:8000/audit/?code_product=1001" \
  -H "Authorization: Bearer <token>"
```

---

#### 7.16 External

##### GET /external/shelflife/visualization

Retorna dados de vencimentos para uso externo.

---

### 8. Modelos principais

#### User

```json
{
  "id": 1,
  "username": "admin",
  "name": "Administrador",
  "email": "admin@email.com",
  "local": 1,
  "profile_photo": "uploads/user_1.png",
  "admin": 1
}
```

#### Product

```json
{
  "id": 1,
  "code": 1001,
  "name": "Café",
  "barCode": "123456789",
  "price": 12.5
}
```

#### Conference

```json
{
  "id": 1,
  "product_code": 1001,
  "product_name": "Café",
  "quantity_system": 10,
  "quantity_real": 8,
  "diference": -2,
  "cost_total": 25.0,
  "date_": "2026-08-07",
  "local": 1,
  "created_date": "2026-08-07",
  "created_by": "Administrador"
}
```

#### Shelflife

```json
{
  "id": 1,
  "product_code": 1001,
  "product_name": "Café",
  "quantity": 10,
  "created_date": "2026-08-07",
  "shelflife_date": "2026-12-31",
  "created_by": "Administrador",
  "local": 1
}
```

#### DamagedProduct

```json
{
  "id": 1,
  "product_code": 1001,
  "product_name": "Café",
  "quantity": 3,
  "cost": 12.5,
  "cost_total": 37.5,
  "damaged_date": "2026-08-07",
  "shelflife_date": "2026-12-31",
  "type": 1,
  "origin": 1,
  "local": 1
}
```

#### Receipt

```json
{
  "id": 1,
  "user_id": 1,
  "user_name": "Administrador",
  "quantity": 50,
  "local": 1,
  "created_date": "2026-08-07",
  "completed": false,
  "approved": false,
  "photo": "/uploads/receipts/receipt_1.jpg"
}
```

### 9. Uploads e arquivos estáticos

A API disponibiliza arquivos estáticos em:

```text
/uploads
```

Diretórios usados:

- uploads/receipts
- uploads/damaged_photos

Exemplos de URL pública:

```text
/uploads/receipts/receipt_1.jpg
/uploads/damaged_photos/1/uuid.jpg
```

### 10. Códigos de resposta comuns

- 200: sucesso
- 201: criado
- 400: erro de validação ou payload inválido
- 401: token inválido ou ausente
- 403: acesso não autorizado
- 404: recurso não encontrado

### 11. Observações importantes para frontend e agentes

- O token JWT precisa ser armazenado e enviado em todas as rotas protegidas.
- Para uploads, use multipart/form-data.
- Os endpoints de criação e atualização geralmente retornam o objeto criado.
- Alguns módulos dependem de IDs externos, como `product_code`, `local`, `destination_user`, `user_id`.
- Para construir interfaces de forma robusta, é recomendável manter um fluxo de autenticação separado do fluxo de dados de negócio.
- A API expõe o Swagger em `/docs`, o que facilita testes e geração de clientes.

### 12. Exemplo de fluxo completo

1. Fazer login em `/auth/login`
2. Guardar o token retornado
3. Criar/consultar locais em `/local/`
4. Importar produtos via `/admin/upload-products/`
5. Criar conferências, avarias, vencimentos e recebimentos
6. Consultar logs, ranking e mensagens

### 13. Comandos úteis

```bash
# rodar servidor
uvicorn main:app --reload

# abrir documentação
# acesse: http://localhost:8000/docs
```

### 14. Próximos passos recomendados

- Migrar segredos como `SECRET_KEY` para variáveis de ambiente
- Adicionar validações de permissão mais finas por módulo
- Padronizar nomes de campos e respostas entre rotas
- Criar client SDK para frontend com base nesta documentação

---

<a id="doc-api"></a>

## Parte 2 — Documentação Completa da API (Endpoints e Regras de Negócio)

API backend desenvolvida em **FastAPI** e **SQLModel** para gestão operacional de estoque, conferência de produtos, controle de vencimentos, registro de avarias com fotos, recebimento de mercadorias, gamificação/ranking de operadores, auditoria e comunicação interna.

---

### 1. Visão Geral da Arquitetura

#### 1.1 Stack Tecnológica

- **Framework Web**: FastAPI (Python 3.11+)
- **ORM & Modelagem**: SQLModel + SQLAlchemy (compatível com PostgreSQL e SQLite)
- **Autenticação**: JWT (`HS256`, expiração padrão de 120 minutos)
- **Criptografia de Senhas**: Argon2 via `passlib.context.CryptContext`
- **Processamento de Planilhas**: Pandas / Openpyxl (`.xlsx`, `.xls`)
- **Armazenamento de Arquivos**: Diretório local `/uploads` servido estaticamente (`StaticFiles`)

#### 1.2 Padrão de Autenticação

A grande maioria das rotas exige o cabeçalho HTTP:

```http
Authorization: Bearer <token_jwt>
```

O payload do token JWT transporta os seguintes atributos do usuário:

- `sub` (username)
- `id` (int)
- `name` (str)
- `email` (str)
- `local` (int - ID da filial)
- `admin` (int/bool - flag de privilégio administrativo)
- `profile_photo` (caminho da imagem)

---

### 2. Sistema de Gamificação e Ranking (`Point_Rank`)

O sistema pontua operadores pelas ações realizadas e possui uma regra anti-fraude/anti-duplicidade em janelas de tempo (`Validation_Point_Rank`):

| Ação                         |        Pontos        | Janela de Validação  | Regra de Negócio                                                                                                                                                                  |
| :--------------------------- | :------------------: | :------------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Criar Conferência**        |        **+2**        | $\pm 5\text{ dias}$  | Não pontua se o mesmo produto já foi conferido na mesma filial nos últimos 5 dias.                                                                                                |
| **Criar Vencimento**         |        **+5**        | $\pm 5\text{ dias}$  | Não pontua se o mesmo produto já foi cadastrado na mesma filial nos últimos 5 dias.                                                                                               |
| **Editar Vencimento**        |        **+1**        | $\pm 2\text{ dias}$  | Pontua pela atualização de validade/quantidade respeitando a janela de 2 dias.                                                                                                    |
| **Criar Avaria**             |        **+5**        | $\pm 5\text{ dias}$  | Não pontua se o produto já teve avaria lançada na mesma filial nos últimos 5 dias.                                                                                                |
| **Concluir Task**            |        **+5**        |  Única vez por task  | Pontua na 1ª conclusão da task (`completed = True`). Não pontua novamente em reenvios; registro usa `action_id = task.id`.                                                        |
| **Conferir produto na task** | **+3** (por produto) | $\pm 5\text{ dias}$  | Concedido por produto presente na task concluída. Não pontua se o mesmo produto já foi conferido por task na mesma filial nos últimos 5 dias; registro usa `action_id = item.id`. |
| **Finalizar Recebimento**    |       **+10**        | Mesmo dia (`days=0`) | Pontua na conclusão do lote de recebimento (código reservado `555555`).                                                                                                           |

> **Estorno Automático**: Ao deletar qualquer registro de conferência, vencimento, avaria, recebimento **ou task**, os pontos atribuídos são **automaticamente cancelados e removidos do banco**, garantindo a integridade do ranking.

---

### 3. Catálogo Completo de Endpoints

---

#### 3.1 Módulo: Autenticação (`/auth`)

##### `POST /auth/login`

Autentica o usuário e gera o token de acesso.

- **Autenticação**: Pública
- **Request Body (JSON)**:
  ```json
  {
    "username": "operador1",
    "password": "senhaSegura123"
  }
  ```
- **Respostas**:
  - `200 OK`:
    ```json
    {
      "access_token": "eyJhbGciOiJIUzI1Ni...",
      "token_type": "bearer"
    }
    ```
  - `401 Unauthorized`: `{"detail": "Credenciais inválidas"}`
- **Regras de Negócio**:
  - Validação de hash com Argon2.
  - Registra tentativa em `loginhistory` (com IP e hostname).
  - Cria sessão ativa em `activesession` com expiração de 120 minutos.

---

##### `POST /auth/register`

Cadastra um novo usuário no sistema.

- **Autenticação**: Bearer Token (**Apenas Admin**)
- **Query Params**: `username`, `password`, `local` (int), `name`, `email`, `admin` (int: 0 ou 1)
- **Respostas**:
  - `200 OK`: `{"id": 2, "username": "operador2"}`
  - `400 Bad Request`: `{"detail": "Usuário já existe"}`
  - `403 Forbidden`: `{"detail": "Apenas administradores podem criar usuários."}`
- **Regras de Negócio**:
  - Restrito a usuários com `admin != 0`.
  - `username` único no banco.
  - Senha criptografada com Argon2 antes de persistir.

---

#### 3.2 Módulo: Administração (`/admin`)

##### `GET /admin/logged-users`

Lista todos os usuários com sessões ativas no momento (`expires_at > now`).

- **Autenticação**: Bearer Token (**Apenas Admin**)
- **Respostas**:
  - `200 OK`: Lista com ID, nome, username, IP, hostname, login_time e expires_at.
  - `403 Forbidden`: Acesso não autorizado.

---

##### `GET /admin/login-history`

Consulta o histórico completo de tentativas de login.

- **Autenticação**: Bearer Token (**Apenas Admin**)
- **Respostas**:
  - `200 OK`: Lista de registros de `LoginHistory` ordenados por `created_at DESC`.

---

##### `GET /admin/users`

Lista todos os usuários cadastrados sem expor o hash da senha.

- **Autenticação**: Bearer Token (**Apenas Admin**)
- **Respostas**:
  - `200 OK`: Lista de objetos `User` com exclusão do campo `password`.

---

##### `POST /admin/upload-products/`

Importa ou atualiza o catálogo de produtos em massa via planilha Excel.

- **Autenticação**: Bearer Token (**Apenas Admin**)
- **Content-Type**: `multipart/form-data` (`file`: `.xlsx` ou `.xls`)
- **Colunas Obrigatórias na Planilha**:
  1. `Código`
  2. `Nome do Produto`
  3. `Matriz Minimo` (Preço)
  4. `COD.BARRAS`
- **Respostas**:
  - `200 OK`: `{"message": "Processamento concluído: X produtos atualizados/cadastrados, Y produtos ignorados por não ter código."}`
- **Regras de Negócio**:
  - Linhas sem `Código` são ignoradas.
  - Se `COD.BARRAS` estiver vazio, assume o valor do `Código`.
  - Realiza **upsert**: atualiza produtos existentes ou insere novos.

---

#### 3.3 Módulo: Perfil do Usuário (`/profile`)

##### `GET /profile/`

Retorna os dados cadastrais do usuário autenticado.

- **Autenticação**: Bearer Token
- **Respostas**:
  - `200 OK`: `{"username": "...", "email": "...", "name": "...", "profile_photo": "..."}`

---

##### `PUT /profile/change-password`

Altera a senha da conta autenticada.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**:
  ```json
  {
    "password": "senhaAtual123",
    "new_password": "novaSenha456"
  }
  ```
- **Respostas**:
  - `200 OK`: `{"Menssage": "Password updated!"}`
  - `404 Not Found`: `{"detail": "Password wrong!"}` (quando a senha atual não confere).

---

##### `POST /profile/upload-photo`

Envia e atualiza a foto de perfil do usuário.

- **Autenticação**: Bearer Token
- **Content-Type**: `multipart/form-data` (`file`)
- **Regras de Negócio**:
  - Valida se `content_type` inicia com `image/`.
  - Salva o arquivo em `uploads/user_{id}.{ext}` e atualiza o campo `profile_photo`.

---

##### `GET /profile/photo`

Retorna o binário da foto de perfil do usuário autenticado (`FileResponse`).

- **Autenticação**: Bearer Token
- **Respostas**: Arquivo de imagem ou `404 Not Found`.

---

#### 3.4 Módulo: Produtos (`/product`)

##### `GET /product/{code}`

Busca um produto específico pelo código único interno.

- **Autenticação**: Bearer Token
- **Respostas**:
  - `200 OK`: `{"id": 1, "code": 1001, "name": "Café 500g", "barCode": "7891234567890", "price": 12.50}`
  - `404 Not Found`: `{"detail": "Product not found"}`

---

#### 3.5 Módulo: Conferência de Estoque (`/conference`)

##### `GET /conference/`

Retorna as conferências cadastradas desde o primeiro dia do mês corrente.

- **Autenticação**: Bearer Token
- **Respostas**: Lista de conferências do mês.

---

##### `GET /conference/between`

Filtra conferências por intervalo de datas e opcionalmente por usuário criador.

- **Autenticação**: Bearer Token
- **Query Params**:
  - `date1` (date: `YYYY-MM-DD`, obrigatório)
  - `date2` (date: `YYYY-MM-DD`, obrigatório)
  - `user` (int, opcional): ID do usuário criador.
- **Respostas**: Lista de conferências filtradas.

---

##### `POST /conference/`

Cadastra uma nova conferência pontual de produto.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**:
  ```json
  {
    "product_code": 1001,
    "quantity_system": 50.0,
    "quantity_real": 48.0,
    "local": 1,
    "date_": "2026-08-21"
  }
  ```
- **Respostas**: Objeto `Conference` criado.
- **Regras de Negócio**:
  1. $\text{Diferença} = \text{quantity\_real} - \text{quantity\_system}$ (arredondado para 3 casas decimais).
  2. $\text{Custo Total} = \text{Diferença} \times \text{Preço Unitário}$ (arredondado para 2 casas decimais).
  3. Preenche `product_name` do produto e `created_by` com o nome do usuário logado.
  4. Valida concessão de **+2 pontos** no Ranking ($\pm 5\text{ dias}$).
  5. Cria registro em `Log` com a ação `Cadastrar`.

---

##### `DELETE /conference/{conference_id}`

Exclui uma conferência.

- **Autenticação**: Bearer Token
- **Respostas**:
  - `200 OK`: `{"message": "Conferência deletada com sucesso"}`
  - `403 Forbidden`: `{"detail": "Sem permissão para deletar"}` (se o usuário logado não foi quem criou).
  - `404 Not Found`: `{"detail": "Conferência não encontrada"}`
- **Regras de Negócio**:
  - Apenas o criador original pode deletar.
  - Estorna os pontos associados do ranking (janela de 3 dias).
  - Cria log de auditoria com a ação `Excluir`.

---

#### 3.6 Módulo: Auditoria de Estoque (`/audit`)

##### `GET /audit/?code_product={code_product}`

Lista todo o histórico de conferências de determinado produto por ordem decrescente de data.

- **Autenticação**: Bearer Token
- **Respostas**: Lista de conferências do produto.

---

#### 3.7 Módulo: Lotes de Trabalho para Conferência (`/work_conference`)

##### `POST /work_conference/`

Gera uma nova ordem de conferência com produtos sorteados aleatoriamente.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**:
  ```json
  {
    "quantity": 10,
    "local": 1
  }
  ```
- **Respostas**:
  - `200 OK`: Objeto `work_conference` e lista de `work_items`.
  - `400 Bad Request`: Sem produtos disponíveis ou todos já foram conferidos nos últimos 30 dias.
- **Regras de Negócio**:
  - **Sorteio Inteligente**: Exclui qualquer produto conferido nos últimos 30 dias (`Work_Conference_Item.created_date >= now - 30 dias`).
  - Sorteia `quantity` produtos válidos aleatoriamente e inicializa os itens com valores nulos/pendentes.

---

##### `PATCH /work_conference/items/batch`

Atualiza itens de conferência em lote ou inativa produtos.

- **Autenticação**: Bearer Token
- **Request Body (JSON - Lista de Objetos)**:
  ```json
  [
    {
      "id": 101,
      "quantity_system": 10.0,
      "quantity_real": 10.0
    },
    {
      "id": 102,
      "active": false
    }
  ]
  ```
- **Respostas**: Resumo de itens atualizados, excluídos e conferências concluídas.
- **Regras de Negócio**:
  - Se `active: false`, o item é **excluído** do banco de dados.
  - Atualiza `quantity_system` e `quantity_real` dos demais itens.
  - Recalcula a quantidade real restante da conferência (`Work_Conference.quantity`) e marca como `completed = True`.

---

##### `GET /work_conference/`

Lista todas as Work Conferences pertencentes ao usuário autenticado.

- **Autenticação**: Bearer Token

---

##### `GET /work_conference/items/`

Retorna todos os itens de conferências **finalizadas** (`completed == True`) do usuário autenticado, com filtro opcional por período (`date1` e `date2`).

- **Autenticação**: Bearer Token

---

##### `GET /work_conference/items/{work_id}`

Retorna os itens de uma conferência específica.

- **Autenticação**: Bearer Token
- **Regra de Negócio**: Valida se o lote pertence ao usuário autenticado (retorna `404` caso não pertença).

---

#### 3.8 Módulo: Vencimentos / Validades (`/shelflife` e `/external`)

##### `GET /shelflife/`

Lista todos os vencimentos cadastrados.

- **Autenticação**: Bearer Token
- **Respostas**: Lista de registros `Shelflife` ou `404 Not Found`.

---

##### `POST /shelflife/`

Cadastra um novo produto no controle de validade.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**:
  ```json
  {
    "product_code": 1001,
    "quantity": 20.0,
    "shelflife_date": "2026-12-31",
    "local": 1
  }
  ```
- **Respostas**: `200 OK`
- **Regras de Negócio**:
  1. Busca o nome do produto no catálogo.
  2. Registra log de auditoria (`Cadastrar`).
  3. Atribui **+5 pontos** no ranking ($\pm 5\text{ dias}$).
  4. **Notificação Global Automática**: Dispara mensagem de sistema para todos os usuários (`system_send_mail_all_users`) informando o produto, quantidade, validade (`dd/mm/aaaa`) e filial.

---

##### `PUT /shelflife/`

Atualiza a quantidade de um vencimento já existente.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**:
  ```json
  {
    "id": 10,
    "quantity": 15.0
  }
  ```
- **Regras de Negócio**:
  - Atualiza a quantidade e o campo `last_mod` (UTC).
  - Concede **+1 ponto** no ranking ($\pm 2\text{ dias}$).
  - Registra log com a alteração realizada.

---

##### `DELETE /shelflife/{id}`

Exclui um registro de vencimento.

- **Autenticação**: Bearer Token
- **Regras de Negócio**:
  - Deleta o registro do banco.
  - Cria log de auditoria (`Excluir`).
  - Estorna os pontos concedidos (janela de 5 dias).

---

##### `GET /external/shelflife/visualization`

Endpoint público para consulta e visualização externa de vencimentos.

- **Autenticação**: Nenhuma

---

#### 3.9 Módulo: Avarias (`/damaged`)

##### `POST /damaged/`

Registra uma nova avaria de produto.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**:
  ```json
  {
    "product_code": 1001,
    "quantity": 2.0,
    "damaged_date": "2026-08-21",
    "shelflife_date": "2026-12-31",
    "type": 1,
    "origin": 1,
    "local": 1
  }
  ```
- **Regras de Negócio**:
  - Calcula custo unitário (`cost = product.price`) e custo total (`cost_total = quantity * product.price`).
  - Registra log de auditoria (`Cadastrar`).
  - Concede **+5 pontos** no ranking ($\pm 5\text{ dias}$).

---

##### `POST /damaged/{damaged_id}/photos`

Upload de uma ou mais fotos da avaria.

- **Autenticação**: Bearer Token
- **Content-Type**: `multipart/form-data` (`files`: lista de imagens)
- **Regras de Negócio**:
  - Valida extensões: `jpg`, `jpeg`, `png`, `webp`.
  - Cria diretório dedicado: `uploads/damaged_photos/{damaged_id}/`.
  - Salva os arquivos com nomes UUID únicos e cria registros em `DamagedProductPhoto`.
  - Rollback e limpeza automática em caso de erro.

---

##### `GET /damaged/`

Lista as avarias registradas a partir do primeiro dia do mês atual.

- **Autenticação**: Bearer Token

---

##### `GET /damaged/photo/{damaged_id}`

Retorna metadados e URLs de todas as fotos vinculadas a uma avaria.

- **Autenticação**: Bearer Token

---

##### `GET /damaged/between`

Filtra avarias por intervalo de datas (`date1` e `date2`).

- **Autenticação**: Bearer Token

---

##### `DELETE /damaged/{id}`

Exclui a avaria, suas fotos no banco e arquivos no disco.

- **Autenticação**: Bearer Token
- **Regras de Negócio**:
  - Remove todos os arquivos do disco na pasta `uploads/damaged_photos/{id}/` e deleta o diretório.
  - Deleta registros de fotos e da avaria.
  - Registra log de auditoria (`Excluir`).
  - Estorna os 5 pontos do ranking (janela de 5 dias).

---

##### `POST /damaged/type` & `GET /damaged/type/` & `GET /damaged/type/{id}`

Cadastro e consulta de tipos de avarias (ex: Quebra, Vencimento, Rasgado).

---

##### `POST /damaged/origin` & `GET /damaged/origin/` & `GET /damaged/origin/{id}`

Cadastro e consulta de origens de avarias (ex: Transporte, Loja, Depósito).

---

#### 3.10 Módulo: Recebimento de Mercadorias (`/receipt`)

> **Documentação Exclusiva Detalhada:** Consulte [seção de recebimento](#doc-receipt) para o guia completo de integração do Frontend, contratos de dados, exemplos em TypeScript/Kotlin e script SQL.

O recebimento de mercadorias é estruturado como um **conjunto de múltiplos produtos recebidos ao longo do dia** em cada filial, suportando produtos cadastrados e produtos novos, contagem física vs. sistema, e múltiplas fotos na **baia de recebimento** e na **prateleira**.

##### `POST /receipt/`

Abre um novo lote (cabeçalho) de recebimento para a filial do operador.

- **Autenticação**: Bearer Token
- **Content-Type**: `application/json` (também aceita `multipart/form-data`)
- **Body**: `local` (int, opcional — padrão: filial do token), `created_date` (date, opcional — padrão: hoje UTC), `observations` (str, opcional). `user_id`/`user_name` são aceitos por compatibilidade, mas o backend usa o usuário autenticado.
- **Retorno**: objeto `ReceiptRead` do lote criado (`completed: false`).
- **Regra**: consulte `GET /receipt/today` antes para reaproveitar um lote aberto. Para o lote de hoje, omita `created_date` (o backend usa a data UTC, a mesma de `/receipt/today`).

---

##### `GET /receipt/product-info/{code}`

Consulta rápida para auto-completar o formulário de recebimento no frontend.

- **Autenticação**: Bearer Token
- **Query Params**: `local` (opcional, filial de estoque)
- **Retorno**: `{ found: bool, code: str, name: str, quantity_system: float, is_new_product: bool, barcodes: list }`

---

##### `POST /receipt/items` (ou `POST /receipt/{receipt_id}/items`)

Submete o formulário de recebimento de um produto com fotos.

- **Autenticação**: Bearer Token
- **Content-Type**: `multipart/form-data`
- **Identificação do lote**: envie `receipt_id` na **query** (`?receipt_id=42`) — contrato usado pelo frontend React e pelo app Android —, no **path** (`/receipt/42/items`) ou como **campo multipart** (`receipt_id=42`, aceito para compatibilidade). Se omitido, anexa ao lote aberto de hoje da **filial do usuário autenticado** (criando um novo se necessário).
- **Form Fields**:
  - `receipt_id` (int, recomendado): lote alvo do item.
  - `product_code` (str): Código ou código de barras.
  - `is_new_product` (bool): `true` para produtos novos sem cadastro.
  - `product_name` (str): Nome do produto (obrigatório se `is_new_product=true`).
  - `quantity_physical` (float): Quantidade física recebida.
  - `quantity_system` (float, opcional): Quantidade no sistema (auto-preenchida se omitida).
  - `received_quantity` (float, opcional): Quantidade efetivamente recebida (se omitida, usa `quantity_physical`).
  - `invoice_photo` (file, opcional): Foto da nota fiscal do produto.
  - `observations` (str, opcional): Observações do produto.
  - `dock_photos` / `baia_photos`: Fotos na baia de recebimento (1 ou mais).
  - `shelf_photos` / `prateleira_photos`: Fotos na prateleira (1 ou mais).
- **Campos Automáticos**: `user_id`, `user_name`, `received_at` (timestamp UTC).
- **Vínculo**: o item sempre pertence ao lote informado em `receipt_id`; sem ele, ao lote aberto do dia da filial do token (`local`).

---

##### `GET /receipt/today`

Retorna o recebimento aberto do dia na filial do usuário com todos os itens e fotos recebidos hoje.

---

##### `GET /receipt/` & `GET /receipt/{receipt_id}`

Lista recebimentos ou obtém os detalhes completos de um lote específico com todos os produtos e fotos.

---

##### `PATCH /receipt/{receipt_id}/complete` (ou `PATCH /receipt/{receipt_id}`)

Finaliza o recebimento do dia.

- **Regras de Negócio**:
  - Marca `completed = True` e grava `completed_at`.
  - Atribui **+10 pontos** no ranking (código reservado `555555`, validação `days=0`).
  - Registra log de auditoria (`Finalizar`).

---

##### `PATCH /receipt/items/{item_id}`

Atualiza dados de um item recebido (contagem física, observações, etc.).

---

##### `POST /receipt/items/{item_id}/photos`

Upload de fotos adicionais para um item (`photo_type`: `'dock'` ou `'shelf'`).

---

##### `POST /receipt/items/{item_id}/invoice-photo`

Envia ou substitui a foto da nota fiscal de um produto já recebido.

- **Content-Type**: `multipart/form-data`
- **Form Fields**: `invoice_photo` (file) — imagem da nota fiscal.

---

##### `DELETE /receipt/items/{item_id}`

Remove um item do recebimento e apaga suas fotos em disco.

---

##### `DELETE /receipt/{receipt_id}`

Remove o recebimento completo, itens, fotos em disco e estorna pontos do ranking.

---

#### 3.11 Módulo: Metas Operacionais (`/target`)

##### `POST /target/conference/`

Cadastra meta mensal de conferência para um usuário.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**:
  ```json
  {
    "moth": "2026-08",
    "quantity": 150,
    "completed": false,
    "user_id": 1
  }
  ```

---

##### `GET /target/conference/{moth}`

Consulta metas de conferência para um mês específico (ex: `2026-08`), com filtro opcional por `user_id`.

- **Autenticação**: Bearer Token
- **Regra de Negócio**: Filtra entre o 1º dia e o último dia do mês especificado.

---

##### `GET /target/conference/weekly/{month}`

Processa o mês informado e devolve o resumo semanal da página **/metas** (Conferência Semanal de Produtos), somando as conferências de `/conference` e os **itens conferidos nas tasks** (`/task`).

- **Autenticação**: Bearer Token
- **Path Param**: `month` (`YYYY-MM`, ex.: `2025-10`)
- **Query Params**:
  - `user_id` (int, opcional): usa o usuário autenticado quando omitido. Apenas admin pode consultar outro usuário.
  - `all_users` (bool, padrão `false`): agrega todos os usuários (apenas admin).
  - `meta_semanal` (int >= 1, padrão `150`): meta semanal usada no cálculo.
- **Regras de Negócio**:
  - Semanas de **sexta a quinta**, sem recorte pelo mês: a primeira pode começar no mês anterior e a última pode terminar no mês seguinte.
  - `total_mes` soma apenas os dias dentro do mês selecionado.
  - `quantity_system < 0` não entra na meta; é contabilizado em `quantidade_negativos` (informativo).
  - Itens de task usam a data da verificação (`productverification.created_date`) e apenas itens com `quantity_real` preenchido; dados legados sem verificação usam `taskitem.created_date`.
- **Resposta `200 OK`**:
  ```json
  {
    "mes": "2025-10",
    "meta_semanal": 150,
    "periodo_inicio": "2025-09-26",
    "periodo_fim": "2025-11-06",
    "total_mes": 523,
    "total_semanas": 6,
    "semanas_com_meta_batida": 2,
    "progresso_percentual": 33,
    "semanas": [
      {
        "numero": 1,
        "inicio": "26/09",
        "fim": "02/10",
        "periodo": "26/09 - 02/10",
        "quantidade": 172,
        "conferencias": 150,
        "tasks": 22,
        "quantidade_negativos": 4,
        "meta_semana": 150,
        "faltam": 0,
        "atingiu_meta": true
      }
    ]
  }
  ```
- **Documentação detalhada**: consulte [seção de conferência semanal](#doc-weekly).

---

##### `GET /target/admin/conference/weekly/{month}`

Visão administrativa da Conferência Semanal de Produtos. Exige `admin` e permite consolidar todos os usuários ou consultar um usuário específico.

- **Autenticação**: Bearer Token (**apenas admin**)
- **Path Param**: `month` (`YYYY-MM`, ex.: `2025-10`)
- **Query Params**:
  - `user_id` (int, opcional): restringe o consolidado e o detalhamento ao usuário informado.
  - `include_empty` (bool, padrão `false`): inclui usuários sem movimento no período.
  - `meta_semanal` (int >= 1, padrão `150`): meta semanal usada no cálculo.
- **Regras de Negócio**:
  - Sem `user_id`, `consolidado` soma todos os usuários e `usuarios` traz o resumo individual de cada um.
  - Com `user_id`, `consolidado` e `usuarios` referem-se apenas àquele usuário.
  - As regras de contagem e o cruzamento de semanas entre meses são idênticos aos da rota `GET /target/conference/weekly/{month}`.
- **Resposta `200 OK`**:
  ```json
  {
    "mes": "2025-10",
    "meta_semanal": 150,
    "total_usuarios": 2,
    "consolidado": {
      "mes": "2025-10",
      "meta_semanal": 150,
      "periodo_inicio": "2025-09-26",
      "periodo_fim": "2025-11-06",
      "total_mes": 523,
      "total_semanas": 6,
      "semanas_com_meta_batida": 2,
      "progresso_percentual": 33,
      "semanas": []
    },
    "usuarios": [
      {
        "user_id": 1,
        "user_name": "Ana",
        "local": 1,
        "resumo": {
          "mes": "2025-10",
          "meta_semanal": 150,
          "periodo_inicio": "2025-09-26",
          "periodo_fim": "2025-11-06",
          "total_mes": 300,
          "total_semanas": 6,
          "semanas_com_meta_batida": 1,
          "progresso_percentual": 17,
          "semanas": []
        }
      }
    ]
  }
  ```
- **Erros**: `400` mês inválido, `403` não-admin, `404` usuário inexistente.
- **Documentação detalhada**: consulte [seção de conferência semanal](#doc-weekly).

---

#### 3.12 Módulo: Comunicação e Alertas (`/message` e `/warning`)

##### `POST /message/`

Envia mensagem direta para um usuário.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**: `destination_user`, `sending_user`, `title`, `message`

---

##### `POST /message/mailsystem`

Envia um comunicado para **todos os usuários cadastrados**.

- **Autenticação**: Bearer Token
- **Request Body (JSON)**: `title`, `message`, `sending_user`

---

##### `GET /message/mailbox` & `GET /message/{message_id}`

Lista mensagens recebidas na caixa de entrada do usuário ou consulta mensagem por ID.

- **Autenticação**: Bearer Token

---

##### `PUT /message/{message_id}`

Atualiza leitura (`read`) e aceite/confirmação (`ok_`) de uma mensagem.

- **Autenticação**: Bearer Token

---

##### `POST /warning/` & `GET /warning/` & `PUT /warning/read/{warning_id}`

Criação, listagem e confirmação de leitura de alertas formais e advertências.

- **Autenticação**: Bearer Token

---

#### 3.13 Módulo: Ranking e Pontuação (`/rank`)

##### `GET /rank/`

Consulta o extrato geral de pontuações de operadores com filtros dinâmicos.

- **Autenticação**: Bearer Token
- **Query Params**: `user` (int, opcional), `date1` (str, opcional), `date2` (str, opcional)

---

##### `GET /rank/points/{date_str}`

Obtém todas as pontuações consolidadas de determinado mês (`YYYY-MM`).

- **Autenticação**: Bearer Token

---

#### 3.14 Módulo: Auditoria e Logs (`/logs`)

##### `GET /logs/`

Consulta a trilha de auditoria do sistema.

- **Autenticação**: Bearer Token
- **Query Params**: `user` (int, opcional), `date1` (str, opcional), `date2` (str, opcional)
- **Respostas**: Lista de logs (`Cadastrar`, `Editar`, `Excluir`, `Finalizar`).

---

#### 3.15 Módulo: Unidades e Filiais (`/local`)

##### `GET /local/` & `POST /local/`

Listagem e cadastro de unidades/lojas físicas.

- **Autenticação**: Bearer Token

---

<a id="doc-models"></a>

## Parte 3 — Documentação dos Modelos de Dados (SQLModel / Banco de Dados)

Esta documentação descreve detalhadamente todas as tabelas do banco de dados, modelos de persistência e esquemas de validação (DTOs) da aplicação, desenvolvidos utilizando **SQLModel** (integração entre SQLAlchemy e Pydantic).

---

### Sumário dos Módulos de Dados

1. [Usuários e Autenticação (`user.py`)](#1-usuários-e-autenticação-userpy)
2. [Produtos e Catálogo (`products.py`)](#2-produtos-e-catálogo-productspy)
3. [Conferência de Estoque (`conference.py`)](#3-conferência-de-estoque-conferencepy)
4. [Validades e Vencimentos (`shelflife.py`)](#4-validades-e-vencimentos-shelflifepy)
5. [Avarias e Fotos (`damaged.py`)](#5-avarias-e-fotos-damagedpy)
6. [Locais e Filiais (`locations.py`)](#6-locais-e-filiais-locationspy)
7. [Recebimento de Mercadorias (`receipt.py`)](#7-recebimento-de-mercadorias-receiptpy)
8. [Lotes de Trabalho para Conferência (`work_conference.py`)](#8-lotes-de-trabalho-para-conferência-work_conferencepy)
9. [Metas e Alvos Operacionais (`target.py`)](#9-metas-e-alvos-operacionais-targetpy)
10. [Mensagens e Comunicação (`messages.py`)](#10-mensagens-e-comunicação-messagespy)
11. [Alertas e Advertências (`warning.py`)](#11-alertas-e-advertências-warningpy)
12. [Gamificação e Ranking (`rank.py`)](#12-gamificação-e-ranking-rankpy)
13. [Auditoria e Logs (`logs.py`)](#13-auditoria-e-logs-logspy)
14. [Sessões e Histórico de Login (`session.py`)](#14-sessões-e-histórico-de-login-sessionpy)
15. [Checklists Operacionais (`checklist.py`)](#15-checklists-operacionais-checklistpy)

---

### 1. Usuários e Autenticação (`user.py`)

#### 1.1 Modelo de Tabela: `User`

Armazena as contas de operadores, administradores e seus dados de acesso.

| Campo           | Tipo            | Chave / Restrição       | Padrão | Descrição                                            |
| :-------------- | :-------------- | :---------------------- | :----- | :--------------------------------------------------- |
| `id`            | `Optional[int]` | **PK** (Auto-increment) | `None` | Identificador único do usuário.                      |
| `username`      | `str`           | **Index**, **Unique**   | -      | Nome de usuário para login.                          |
| `password`      | `str`           | -                       | -      | Hash da senha (criptografia Argon2).                 |
| `name`          | `str`           | -                       | -      | Nome completo do operador/colaborador.               |
| `email`         | `str`           | -                       | -      | E-mail do usuário.                                   |
| `local`         | `int`           | -                       | -      | ID da filial padrão vinculada.                       |
| `profile_photo` | `Optional[str]` | -                       | `None` | Caminho do arquivo da foto de perfil.                |
| `admin`         | `int`           | -                       | -      | Nível de acesso (`1` para Admin, `0` para Operador). |
| `logs`          | `List[Log]`     | **Relationship**        | -      | Lista de logs gerados por este usuário.              |

#### 1.2 Schemas de Validação (DTOs)

- **`UserLogin`**:
  - `username` (`str`): Nome de usuário.
  - `password` (`str`): Senha em texto plano.
- **`UserEdit`**:
  - `password` (`str`): Senha atual para validação.
  - `new_password` (`str`): Nova senha a ser criptografada.

---

### 2. Produtos e Catálogo (`products.py`)

#### 2.1 Modelo de Tabela: `Product`

Catálogo mestre de produtos cadastrados ou importados via planilha.

| Campo     | Tipo          | Chave / Restrição            | Padrão | Descrição                                                  |
| :-------- | :------------ | :--------------------------- | :----- | :--------------------------------------------------------- |
| `id`      | `int \| None` | **PK** (Auto-increment)      | `None` | Identificador sequencial interno.                          |
| `code`    | `int`         | **Unique**, `nullable=False` | -      | Código interno do produto (usado como referência externa). |
| `name`    | `str`         | `max_length=255`             | -      | Descrição/nome do produto.                                 |
| `barCode` | `str`         | **Unique**, `nullable=True`  | -      | Código de barras (EAN/GTIN).                               |
| `price`   | `float`       | -                            | `0.0`  | Preço unitário base ("Matriz Minimo").                     |

---

### 3. Conferência de Estoque (`conference.py`)

#### 3.1 Modelo de Tabela: `Conference`

Registra a auditoria pontual entre a quantidade contada fisicamente e o sistema.

| Campo             | Tipo             | Chave / Restrição       | Padrão       | Descrição                                                    |
| :---------------- | :--------------- | :---------------------- | :----------- | :----------------------------------------------------------- |
| `id`              | `int \| None`    | **PK**                  | `None`       | Identificador único da conferência.                          |
| `product_code`    | `int`            | **FK** (`product.code`) | -            | Código do produto auditado.                                  |
| `product_name`    | `str`            | -                       | -            | Nome do produto no momento do lançamento.                    |
| `quantity_system` | `float`          | -                       | -            | Quantidade registrada no sistema ERP.                        |
| `quantity_real`   | `float`          | -                       | -            | Quantidade física contada pelo operador.                     |
| `diference`       | `float`          | -                       | -            | Diferença calculada ($\text{real} - \text{sistema}$).        |
| `cost_total`      | `float`          | -                       | -            | Impacto financeiro ($\text{diferença} \times \text{preço}$). |
| `date_`           | `date`           | -                       | -            | Data de competência da contagem.                             |
| `local`           | `int`            | -                       | -            | ID da filial onde foi feita a conferência.                   |
| `created_date`    | `Optional[date]` | -                       | `hoje (UTC)` | Data em que o registro foi criado no sistema.                |
| `created_by`      | `str`            | -                       | -            | Nome do operador que realizou o lançamento.                  |

#### 3.2 Schemas de Validação (DTOs)

- **`ConferenceCreate`**:
  - `product_code` (`int`), `quantity_system` (`float`), `quantity_real` (`float`), `local` (`int`), `date_` (`date`).

---

### 4. Validades e Vencimentos (`shelflife.py`)

#### 4.1 Modelo de Tabela: `Shelflife`

Controla lotes de produtos e suas respectivas datas de expiração nas lojas.

| Campo            | Tipo             | Chave / Restrição       | Padrão        | Descrição                             |
| :--------------- | :--------------- | :---------------------- | :------------ | :------------------------------------ |
| `id`             | `int \| None`    | **PK**                  | `None`        | Identificador único do vencimento.    |
| `product_code`   | `int`            | **FK** (`product.code`) | -             | Código do produto vinculado.          |
| `product_name`   | `str`            | -                       | -             | Descrição do produto.                 |
| `quantity`       | `float`          | -                       | -             | Quantidade do lote com esta validade. |
| `created_date`   | `Optional[date]` | -                       | `hoje (UTC)`  | Data de cadastro.                     |
| `shelflife_date` | `date`           | -                       | -             | Data de validade/vencimento do lote.  |
| `last_mod`       | `datetime`       | `nullable=False`        | `agora (UTC)` | Timestamp da última modificação.      |
| `created_by`     | `str`            | -                       | -             | Operador que realizou o cadastro.     |
| `local`          | `int`            | **FK** (`local.id`)     | -             | Filial onde o produto está estocado.  |

#### 4.2 Schemas de Validação (DTOs)

- **`ShelflifeCreate`**:
  - `product_code` (`int`), `quantity` (`float`), `shelflife_date` (`date`), `local` (`int`), `created_date` (`Optional[date]`), `last_mod` (`Optional[datetime]`).
- **`ShelflifeEdit`**:
  - `id` (`int`), `quantity` (`float`), `last_mod` (`Optional[datetime]`).

---

### 5. Avarias e Fotos (`damaged.py`)

#### 5.1 Modelo de Tabela: `DamagedProduct`

Registra produtos danificados, quebras, avarias de transporte ou loja.

| Campo            | Tipo             | Chave / Restrição                  | Padrão        | Descrição                                                       |
| :--------------- | :--------------- | :--------------------------------- | :------------ | :-------------------------------------------------------------- |
| `id`             | `int \| None`    | **PK**                             | `None`        | Identificador único da avaria.                                  |
| `product_code`   | `int`            | **FK** (`product.code`)            | -             | Código do produto avariado.                                     |
| `product_name`   | `str`            | -                                  | -             | Nome do produto.                                                |
| `quantity`       | `float`          | -                                  | -             | Quantidade avariada/perdida.                                    |
| `cost`           | `float`          | -                                  | -             | Custo unitário do produto.                                      |
| `cost_total`     | `float`          | -                                  | -             | Custo total da perda ($\text{quantidade} \times \text{custo}$). |
| `created_date`   | `Optional[date]` | -                                  | `hoje (UTC)`  | Data de inserção do registro.                                   |
| `shelflife_date` | `date`           | -                                  | -             | Data de validade do item avariado.                              |
| `damaged_date`   | `date`           | -                                  | -             | Data em que a avaria ocorreu/foi constatada.                    |
| `last_mod`       | `datetime`       | `nullable=False`                   | `agora (UTC)` | Timestamp da última atualização.                                |
| `created_by`     | `str`            | -                                  | -             | Nome do operador responsável.                                   |
| `type`           | `int`            | **FK** (`typedamagedproduct.id`)   | -             | Tipo de avaria (quebra, vazamento, etc.).                       |
| `origin`         | `int`            | **FK** (`origindamagedproduct.id`) | -             | Origem da avaria (transporte, estoque, loja).                   |
| `local`          | `int`            | **FK** (`local.id`)                | -             | Filial onde ocorreu a avaria.                                   |

#### 5.2 Tabelas Auxiliares de Avaria

- **`TypeDamagedProduct`** (`table=True`):
  - `id` (`int | None`, PK), `name` (`str`).
- **`OriginDamagedProduct`** (`table=True`):
  - `id` (`int | None`, PK), `name` (`str`).
- **`DamagedProductPhoto`** (`table=True`):
  - `id` (`Optional[int]`, PK)
  - `damaged_id` (`int`, **FK** `damagedproduct.id`, `nullable=False`)
  - `filename` (`str`): Nome do arquivo com UUID gerado.
  - `filepath` (`str`): Caminho físico no disco local.
  - `url` (`Optional[str]`): URL pública para acesso estático.
  - `created_at` (`datetime`): Data/hora de envio da foto.

#### 5.3 Schemas de Validação (DTOs)

- **`DamagedProductCreate`**: `product_code`, `quantity`, `damaged_date`, `shelflife_date`, `type`, `origin`, `local`, `created_date`, `last_mod`.
- **`CreateTypeDamagedProduct`**: `name`.
- **`CreateOriginDamagedProduct`**: `name`.

---

### 6. Locais e Filiais (`locations.py`)

#### 6.1 Modelo de Tabela: `Local`

Representa as unidades físicas (lojas, centros de distribuição, depósitos).

| Campo  | Tipo          | Chave / Restrição | Padrão | Descrição                                 |
| :----- | :------------ | :---------------- | :----- | :---------------------------------------- |
| `id`   | `int \| None` | **PK**            | `None` | Identificador único da filial.            |
| `name` | `str`         | -                 | -      | Razão social ou nome fantasia da unidade. |

#### 6.2 Schemas de Validação (DTOs)

- **`CreateLocal`**: `name` (`str`).

---

### 7. Recebimento de Mercadorias (`receipt.py`)

#### 7.1 Modelo de Tabela: `Receipt`

Registra cargas e mercadorias recebidas na filial.

| Campo          | Tipo                 | Chave / Restrição  | Padrão         | Descrição                                  |
| :------------- | :------------------- | :----------------- | :------------- | :----------------------------------------- |
| `id`           | `int \| None`        | **PK**             | `None`         | Identificador único do recebimento.        |
| `user_id`      | `int`                | **FK** (`user.id`) | -              | Usuário operador responsável.              |
| `user_name`    | `str`                | -                  | -              | Nome do operador.                          |
| `quantity`     | `Optional[int]`      | -                  | `0`            | Quantidade de volumes/itens recebidos.     |
| `local`        | `int`                | -                  | -              | Filial de recebimento.                     |
| `created_date` | `date`               | -                  | -              | Data de competência do recebimento.        |
| `time_stamp`   | `Optional[datetime]` | -                  | `datetime.now` | Momento exato da criação.                  |
| `completed`    | `bool`               | -                  | `False`        | Status de conclusão (`True` = finalizado). |
| `approved`     | `bool`               | -                  | `False`        | Flag de aprovação gerencial.               |
| `photo`        | `Optional[str]`      | -                  | `None`         | URL/caminho da foto da nota ou carga.      |

#### 7.2 Modelo de Tabela: `ReceiptItem`

Registra cada produto recebido dentro de um lote de recebimento.

| Campo               | Tipo              | Chave / Restrição     | Padrão         | Descrição                                          |
| :------------------ | :---------------- | :-------------------- | :------------- | :------------------------------------------------- |
| `id`                | `int \| None`     | **PK**                | `None`         | Identificador único do item.                       |
| `receipt_id`        | `int`             | **FK** (`receipt.id`) | -              | Lote de recebimento pai.                           |
| `product_code`      | `Optional[str]`   | -                     | `None`         | Código do produto no sistema ou código de barras.  |
| `is_new_product`    | `bool`            | -                     | `False`        | Indica produto ainda não cadastrado.               |
| `product_name`      | `str`             | -                     | -              | Nome do produto.                                   |
| `quantity_system`   | `float`           | -                     | `0.0`          | Quantidade em estoque no sistema na filial.        |
| `quantity_physical` | `float`           | -                     | `0.0`          | Quantidade conferida fisicamente.                  |
| `difference`        | `Optional[float]` | -                     | `0.0`          | Diferença (`quantity_physical - quantity_system`). |
| `received_quantity` | `float`           | -                     | `0.0`          | Quantidade efetivamente recebida.                  |
| `invoice_photo`     | `Optional[str]`   | -                     | `None`         | URL da foto da nota fiscal do produto.             |
| `user_id`           | `int`             | **FK** (`user.id`)    | -              | Operador que recebeu o produto.                    |
| `user_name`         | `str`             | -                     | -              | Nome do operador.                                  |
| `received_at`       | `datetime`        | -                     | `datetime.now` | Momento exato do recebimento.                      |
| `observations`      | `Optional[str]`   | -                     | `None`         | Observações do produto.                            |

---

### 8. Lotes de Trabalho para Conferência (`work_conference.py`)

#### 8.1 Modelo de Tabela: `Work_Conference`

Cabeçalho do lote de conferência gerado com produtos aleatórios.

| Campo          | Tipo             | Chave / Restrição  | Padrão       | Descrição                                  |
| :------------- | :--------------- | :----------------- | :----------- | :----------------------------------------- |
| `id`           | `int \| None`    | **PK**             | `None`       | Identificador único do lote.               |
| `user_id`      | `int`            | **FK** (`user.id`) | -            | Operador atribuído ao lote.                |
| `user_name`    | `str`            | -                  | -            | Nome do operador.                          |
| `quantity`     | `int`            | -                  | -            | Quantidade de produtos a serem conferidos. |
| `completed`    | `bool`           | -                  | -            | Status de conclusão do lote.               |
| `local`        | `int`            | -                  | -            | Filial do lote.                            |
| `created_date` | `Optional[date]` | -                  | `hoje (UTC)` | Data de criação do lote.                   |

#### 8.2 Modelo de Tabela: `Work_Conference_Item`

Itens individuais pertencentes a um lote de conferência.

| Campo                | Tipo            | Chave / Restrição             | Padrão | Descrição                                          |
| :------------------- | :-------------- | :---------------------------- | :----- | :------------------------------------------------- |
| `id`                 | `int \| None`   | **PK**                        | `None` | Identificador único do item.                       |
| `product_code`       | `int`           | **FK** (`product.code`)       | -      | Código do produto sorteado.                        |
| `product_inactive`   | `bool \| None`  | -                             | -      | Flag indicando se o produto está inativo.          |
| `work_conference_id` | `int`           | **FK** (`work_conference.id`) | -      | Identificador do lote pai.                         |
| `product_name`       | `str`           | -                             | -      | Descrição do produto.                              |
| `quantity_system`    | `float \| None` | -                             | -      | Quantidade no sistema (preenchida na finalização). |
| `quantity_real`      | `float \| None` | -                             | -      | Quantidade contada (preenchida na finalização).    |
| `diference`          | `float \| None` | -                             | -      | Diferença apurada.                                 |
| `cost_total`         | `float \| None` | -                             | -      | Custo total da divergência.                        |
| `created_date`       | `date`          | -                             | -      | Data de criação.                                   |
| `local`              | `int`           | -                             | -      | Filial onde o item está sendo conferido.           |

#### 8.3 Schemas de Validação (DTOs)

- **`Create_Work_Conference`**: `quantity` (`int`), `local` (`int`).

---

### 9. Metas e Alvos Operacionais (`target.py`)

#### 9.1 Modelo de Tabela: `Target_Conference`

Meta mensal de contagens atribuída a um operador.

| Campo       | Tipo          | Chave / Restrição  | Padrão | Descrição                                   |
| :---------- | :------------ | :----------------- | :----- | :------------------------------------------ |
| `id`        | `int \| None` | **PK**             | `None` | Identificador único da meta.                |
| `moth`      | `date`        | -                  | -      | Primeiro dia do mês da meta (`YYYY-MM-01`). |
| `quantity`  | `int`         | -                  | -      | Quantidade de conferências a realizar.      |
| `completed` | `bool`        | -                  | -      | Se a meta foi atingida.                     |
| `user_id`   | `int`         | **FK** (`user.id`) | -      | Usuário atribuído.                          |
| `user_name` | `str`         | -                  | -      | Nome do usuário.                            |

#### 9.2 Modelo de Tabela: `Target_Damaged`

Meta mensal de limite ou apuração de avarias por filial.

| Campo        | Tipo          | Chave / Restrição   | Padrão | Descrição                     |
| :----------- | :------------ | :------------------ | :----- | :---------------------------- |
| `id`         | `int \| None` | **PK**              | `None` | Identificador único.          |
| `moth`       | `date`        | -                   | -      | Primeiro dia do mês da meta.  |
| `quantity`   | `int`         | -                   | -      | Quantidade/limite estipulado. |
| `completed`  | `bool`        | -                   | -      | Status da meta.               |
| `local_id`   | `int`         | **FK** (`local.id`) | -      | Filial alvo da meta.          |
| `local_name` | `str`         | -                   | -      | Nome da filial.               |

#### 9.3 Schemas de Validação (DTOs)

- **`Create_Target_Conference`**: `moth` (`str`, formato `"YYYY-MM"`), `quantity` (`int`), `completed` (`bool`), `user_id` (`int`).
- **`Create_Target_Damaged`**: `moth` (`date`), `quantity` (`int`), `completed` (`bool`), `local_id` (`int`).

---

### 10. Mensagens e Comunicação (`messages.py`)

#### 10.1 Modelo de Tabela: `Message`

Mensagens diretas ou informativos globais do sistema.

| Campo              | Tipo                 | Chave / Restrição  | Padrão        | Descrição                                |
| :----------------- | :------------------- | :----------------- | :------------ | :--------------------------------------- |
| `id`               | `int \| None`        | **PK**             | `None`        | Identificador único da mensagem.         |
| `destination_user` | `int`                | **FK** (`user.id`) | -             | Usuário destinatário.                    |
| `sending_user`     | `int`                | **FK** (`user.id`) | -             | Usuário remetente (`1` para sistema).    |
| `title`            | `str \| None`        | Tipo `Text`        | -             | Título/assunto da mensagem.              |
| `read`             | `bool \| None`       | -                  | -             | Se a mensagem foi lida (`True`/`False`). |
| `ok_`              | `bool \| None`       | -                  | -             | Confirmação/aceite pelo destinatário.    |
| `message`          | `str`                | Tipo `Text`        | -             | Corpo textual da mensagem.               |
| `create_date`      | `Optional[date]`     | -                  | `hoje (UTC)`  | Data de envio.                           |
| `timestamp`        | `Optional[datetime]` | -                  | `agora (UTC)` | Data/hora exata do envio.                |

#### 10.2 Schemas de Validação (DTOs)

- **`CreateMessage`**: `message`, `title`, `destination_user`, `sending_user`.
- **`CreateSystemAll`**: `message`, `title`, `sending_user` (utilizado para envios em massa).
- **`MessageUpdate`**: `read` (`Optional[bool]`), `ok_` (`Optional[bool]`).

---

### 11. Alertas e Advertências (`warning.py`)

#### 11.1 Modelo de Tabela: `Warning`

Advertências e notificações formais para operadores.

| Campo              | Tipo                 | Chave / Restrição  | Padrão        | Descrição                           |
| :----------------- | :------------------- | :----------------- | :------------ | :---------------------------------- |
| `id`               | `int \| None`        | **PK**             | `None`        | Identificador único da advertência. |
| `destination_user` | `int`                | **FK** (`user.id`) | -             | Usuário notificado.                 |
| `title`            | `str \| None`        | Tipo `Text`        | -             | Título do alerta.                   |
| `read`             | `bool \| None`       | -                  | -             | Status de visualização.             |
| `message`          | `str`                | Tipo `Text`        | -             | Descrição do alerta/ocorrência.     |
| `create_date`      | `Optional[date]`     | -                  | `hoje (UTC)`  | Data de criação.                    |
| `timestamp`        | `Optional[datetime]` | -                  | `agora (UTC)` | Timestamp de criação.               |

#### 11.2 Schemas de Validação (DTOs)

- **`CreateWarning`**: `message`, `title`, `destination_user`.
- **`WarningUpdate`**: `read` (`Optional[bool]`).

---

### 12. Gamificação e Ranking (`rank.py`)

#### 12.1 Modelo de Tabela: `Point_Rank`

Extrato de pontuação individual de cada operador por ação executada.

| Campo          | Tipo                 | Chave / Restrição   | Padrão         | Descrição                                             |
| :------------- | :------------------- | :------------------ | :------------- | :---------------------------------------------------- |
| `id`           | `int \| None`        | **PK**              | `None`         | Identificador único do lançamento de ponto.           |
| `name`         | `str`                | `max_length=255`    | -              | Nome da ação pontuada (ex: "Criar Conferência").      |
| `value`        | `float`              | -                   | `0.0`          | Quantidade de pontos atribuídos.                      |
| `user_id`      | `int`                | **FK** (`user.id`)  | -              | Operador que ganhou a pontuação.                      |
| `time_stamp`   | `Optional[datetime]` | -                   | `datetime.now` | Momento em que o ponto foi computado.                 |
| `action_id`    | `int \| None`        | -                   | -              | ID do registro de origem (conferência, avaria, etc.). |
| `product_code` | `int`                | -                   | -              | Código do produto auditado (ou `555555`).             |
| `local_id`     | `int`                | **FK** (`local.id`) | -              | Filial onde a ação ocorreu.                           |

#### 12.2 Modelo de Tabela: `Rank_User`

Consolidação mensal de pontos por usuário.

| Campo       | Tipo          | Chave / Restrição  | Padrão | Descrição                   |
| :---------- | :------------ | :----------------- | :----- | :-------------------------- |
| `id`        | `int \| None` | **PK**             | `None` | Identificador único.        |
| `user_id`   | `int`         | **FK** (`user.id`) | -      | ID do usuário.              |
| `name_user` | `str`         | `max_length=255`   | -      | Nome do usuário.            |
| `moth_rank` | `date`        | -                  | -      | Mês de competência.         |
| `value`     | `float`       | -                  | `0.0`  | Total de pontos acumulados. |

#### 12.3 Schemas de Validação (DTOs)

- **`Create_Point_Rank`**: `user_id`, `name`, `value`.

---

### 13. Auditoria e Logs (`logs.py`)

#### 13.1 Modelo de Tabela: `Log`

Trilha de auditoria das operações de escrita e exclusão no sistema.

| Campo         | Tipo                 | Chave / Restrição  | Padrão         | Descrição                                                             |
| :------------ | :------------------- | :----------------- | :------------- | :-------------------------------------------------------------------- |
| `id`          | `int \| None`        | **PK**             | `None`         | Identificador do log.                                                 |
| `action`      | `str`                | -                  | -              | Verbo/ação executada (`Cadastrar`, `Editar`, `Excluir`, `Finalizar`). |
| `description` | `str`                | -                  | -              | Texto descritivo com detalhes dos dados alterados.                    |
| `user_id`     | `int`                | **FK** (`user.id`) | -              | ID do usuário que executou a ação.                                    |
| `user_name`   | `str`                | -                  | -              | Nome do usuário.                                                      |
| `time_stamp`  | `Optional[datetime]` | -                  | `datetime.now` | Data/hora do evento.                                                  |
| `user`        | `Optional[User]`     | **Relationship**   | -              | Objeto `User` associado.                                              |

#### 13.2 Schemas de Validação (DTOs)

- **`CreateLog`**: `action`, `description`, `user_id`, `user_name`.

---

### 14. Sessões e Histórico de Login (`session.py`)

#### 14.1 Modelo de Tabela: `ActiveSession`

Rastreamento de tokens e dispositivos com login ativo.

| Campo        | Tipo          | Chave / Restrição | Padrão         | Descrição                              |
| :----------- | :------------ | :---------------- | :------------- | :------------------------------------- |
| `id`         | `int \| None` | **PK**            | `None`         | Identificador da sessão.               |
| `user_id`    | `int`         | -                 | -              | ID do usuário autenticado.             |
| `token`      | `str`         | -                 | -              | Token JWT emitido.                     |
| `ip_address` | `str`         | -                 | -              | Endereço IP do cliente.                |
| `hostname`   | `str`         | -                 | -              | Nome da máquina / hostname resolvido.  |
| `created_at` | `datetime`    | -                 | `datetime.now` | Momento do login.                      |
| `expires_at` | `datetime`    | -                 | -              | Data/hora limite de validade do token. |

#### 14.2 Modelo de Tabela: `LoginHistory`

Histórico permanente de todas as tentativas de autenticação.

| Campo        | Tipo          | Chave / Restrição | Padrão         | Descrição                                      |
| :----------- | :------------ | :---------------- | :------------- | :--------------------------------------------- |
| `id`         | `int \| None` | **PK**            | `None`         | Identificador do registro.                     |
| `user_id`    | `int \| None` | -                 | `None`         | ID do usuário (se localizado).                 |
| `username`   | `str`         | -                 | -              | Nome de usuário informado no login.            |
| `ip_address` | `str`         | -                 | -              | Endereço IP de origem da requisição.           |
| `hostname`   | `str`         | -                 | -              | Hostname resolvido via DNS reverso.            |
| `success`    | `bool`        | -                 | -              | `True` para sucesso, `False` para falha.       |
| `message`    | `str`         | -                 | -              | Mensagem descritiva do resultado da tentativa. |
| `created_at` | `datetime`    | -                 | `datetime.now` | Data e hora da tentativa.                      |

---

### 15. Checklists Operacionais (`checklist.py`)

#### 15.1 Modelo de Tabela: `Checklist`

Cabeçalho de rotinas e listas de tarefas operacionais diárias.

| Campo          | Tipo             | Chave / Restrição  | Padrão       | Descrição                          |
| :------------- | :--------------- | :----------------- | :----------- | :--------------------------------- |
| `id`           | `int \| None`    | **PK**             | `None`       | Identificador do checklist.        |
| `user_id`      | `int`            | **FK** (`user.id`) | -            | Usuário responsável pela execução. |
| `user_name`    | `str`            | -                  | -            | Nome do usuário.                   |
| `date_`        | `date`           | -                  | -            | Data de competência da tarefa.     |
| `local`        | `int`            | -                  | -            | Filial de execução.                |
| `created_date` | `Optional[date]` | -                  | `hoje (UTC)` | Data de criação do registro.       |
| `created_by`   | `str`            | -                  | -            | Criador do checklist.              |

#### 15.2 Modelo de Tabela: `ChecklistItem`

Itens e tarefas que compõem o checklist.

| Campo          | Tipo          | Chave / Restrição       | Padrão | Descrição                              |
| :------------- | :------------ | :---------------------- | :----- | :------------------------------------- |
| `id`           | `int \| None` | **PK**                  | `None` | Identificador do item.                 |
| `user_id`      | `int`         | **FK** (`user.id`)      | -      | Usuário executor.                      |
| `nameItem`     | `str`         | -                       | -      | Descrição do item / tarefa a realizar. |
| `quantity`     | `float`       | -                       | -      | Quantidade de verificação.             |
| `finish`       | `bool`        | -                       | -      | Status de conclusão da tarefa.         |
| `checklist_id` | `int`         | **FK** (`checklist.id`) | -      | Identificador do checklist pai.        |
| `date_`        | `date`        | -                       | -      | Data da verificação.                   |

#### 15.3 Schemas de Validação (DTOs)

- **`CreateChecklist`**: `user_id`, `user_name`, `date_`, `local`, `created_by`.
- **`CreateChecklistItem`**: `nameItem`, `quantity`, `finish`, `checklist_id`, `date_`.

---

<a id="doc-migracao"></a>

## Parte 4 — Migração de Rotas — Frontend e App Android

Guia para atualizar o frontend e o app Android que usam **rotas e lógica antigas**.

> Legenda: `(path)` = parâmetro na URL, `(query)` = parâmetro `?nome=valor`.

---

### 1. Mudanças que quebram o cliente (leia primeiro)

#### 1.1 `GET /product/{code}` foi REMOVIDA

Rota antiga (removida):

```
GET /product/{code}          # código era INTEIRO (external_id)
```

Use a nova rota **sucessora**:

```
GET /v2/products/{code}            # code é STRING (código do produto, ex: "000001")
GET /v2/products/barcode/{barcode} # busca por código de barras
```

**Resposta mudou de formato.** Antes vinha um objeto "achatado" do produto; agora vem:

```json
{
  "product": {
    "code": "000001",
    "name": "RETRACO DE MUSSARELA",
    "last_verification": "...",
    "id": 1,
    "external_id": 1,
    "price": "10.5000000000"
  },
  "barcodes": [
    { "id": 1, "code": "7891001", "product_external_id": 1, "unit": null }
  ],
  "stocks": [
    {
      "quantity": "42.0000000000",
      "id": 1,
      "branch_code": 1,
      "product_external_id": 1
    }
  ]
}
```

- `code` → código string do produto (`"000001"`). **É a chave que o app deve mandar em conferência/vencimento/avaria.**
- produtos sem match → `404 {"detail": "Product not found"}`
- `GET /v2/products/barcode/{barcode}` → 404 se o código de barras não existir.

#### 1.2 `product_code` agora é STRING (conferência, vencimento, avaria)

`product_code` mudou de `int` para `varchar` nas tabelas/ITENS de:

- `POST /conference/`
- `POST /shelflife/`
- `POST /damaged/`

**Regras para mandar na requisição:**

- Envie o **código string** do produto (ex: `"000001"`).
- Aceito também com zeros a menos (`"00001"` ou `"1"`): o backend resolve e **grava o código canônico** (`"000001"`).
- Código inexistente → `404 {"detail": "Produto não encontrado"}`.

**Exemplos de payload:**

```json
POST /conference/
{
  "product_code": "00001",      // vira "000001" na resposta/banco
  "quantity_system": 10,
  "quantity_real": 12,
  "local": 1,
  "date_": "2026-09-25"
}
```

```json
POST /shelflife/
{
  "product_code": "000001",
  "quantity": 5,
  "shelflife_date": "2026-09-30",
  "local": 1
}
```

```json
POST /damaged/
{
  "product_code": "000001",
  "quantity": 2,
  "damaged_date": "2026-09-25",
  "shelflife_date": "2026-10-05",
  "type": 1,
  "origin": 1,
  "local": 1
}
```

**Resposta:** `product_code` sempre vem como string canônica (ex: `"000001"`). Em `GET /conference/`, `GET /conference/between`, `GET /audit/?code_product=...`, `GET /shelflife/` e `GET /damaged/` o campo `product_code` também é string; filtre/compare com strings.

#### 1.3 Upload de produtos: match agora é por CÓDIGO (não por nome)

`POST /admin/upload-products/` (multipart `file`) — colunas esperadas:

```
Código | Nome do Produto | Matriz Minimo | COD.BARRAS
```

- O arquivo é lido como texto (mantém zeros à esquerda e códigos de barras longos).
- Para atualizar um produto existente, o **Código** da planilha é comparado primeiro com `code`, depois com `external_id`.
- Logo de produtos: `code` no banco, `external_id` nos vínculos de barras/estoque/task.

#### 1.4 Pontuação (`rank`)

- `GET /rank/` e `GET /rank/points/{AAAA-MM}` seguem os mesmos caminhos.
- Internamente `Point_Rank.product_code` agora é string (metadado). Não precisa ser usado pelo app.

---

### 2. Referência completa das rotas atuais

#### Auth

| Método | Rota             | Parâmetros                                                        | Body                   |
| ------ | ---------------- | ----------------------------------------------------------------- | ---------------------- |
| POST   | `/auth/login`    | —                                                                 | `{username, password}` |
| POST   | `/auth/register` | `username`, `password`, `local`, `name`, `email`, `admin` (query) | —                      |

#### Produtos

| Método | Rota                             | Parâmetros              | Body |
| ------ | -------------------------------- | ----------------------- | ---- |
| GET    | `/v2/products/{code}`            | `code` (path, string)   | —    |
| GET    | `/v2/products/barcode/{barcode}` | `barcode` (path)        | —    |
| POST   | `/admin/upload-products/`        | upload multipart `file` | —    |

#### Conferência

| Método | Rota                          | Parâmetros                                         | Body               |
| ------ | ----------------------------- | -------------------------------------------------- | ------------------ |
| GET    | `/conference/`                | —                                                  | —                  |
| GET    | `/conference/between`         | `date1`, `date2` (query), `user` (query, opcional) | —                  |
| POST   | `/conference/`                | —                                                  | `ConferenceCreate` |
| DELETE | `/conference/{conference_id}` | `conference_id` (path)                             | —                  |

#### Vencimento (shelflife)

| Método | Rota              | Parâmetros  | Body              |
| ------ | ----------------- | ----------- | ----------------- |
| GET    | `/shelflife/`     | —           | —                 |
| POST   | `/shelflife/`     | —           | `ShelflifeCreate` |
| PUT    | `/shelflife/`     | —           | `ShelflifeEdit`   |
| DELETE | `/shelflife/{id}` | `id` (path) | —                 |

#### Avaria (damaged)

| Método | Rota                                        | Parâmetros                             | Body                   |
| ------ | ------------------------------------------- | -------------------------------------- | ---------------------- |
| GET    | `/damaged/`                                 | —                                      | —                      |
| GET    | `/damaged/between`                          | `date1`, `date2` (query)               | —                      |
| POST   | `/damaged/`                                 | —                                      | `DamagedProductCreate` |
| GET    | `/damaged/type/` e `/damaged/type/{id}`     | `id` (path)                            | —                      |
| POST   | `/damaged/type`                             | —                                      | `{name}`               |
| GET    | `/damaged/origin/` e `/damaged/origin/{id}` | `id` (path)                            | —                      |
| POST   | `/damaged/origin`                           | —                                      | `{name}`               |
| POST   | `/damaged/{damaged_id}/photos`              | `damaged_id` (path), multipart `files` | —                      |
| GET    | `/damaged/photo/{damaged_id}`               | `damaged_id` (path)                    | —                      |
| DELETE | `/damaged/{id}`                             | `id` (path)                            | —                      |

#### Auditoria

| Método | Rota      | Parâmetros                     |
| ------ | --------- | ------------------------------ |
| GET    | `/audit/` | `code_product` (query, string) |

#### Tarefas

| Método | Rota                           | Parâmetros                                | Body                                                      |
| ------ | ------------------------------ | ----------------------------------------- | --------------------------------------------------------- |
| GET    | `/task/`                       | —                                         | —                                                         |
| POST   | `/task/`                       | —                                         | `CreateTask` `{quantity, branch_code}`                    |
| POST   | `/task/admin/`                 | —                                         | `AdminCreateTask` `{user_id, quantity, branch_code}`      |
| POST   | `/task/admin/custom/`          | —                                         | `AdminCustomTask` `{user_id, branch_code, product_codes}` |
| GET    | `/task/admin/tasks/`           | `user_id`, `completed` (query, opcionais) | —                                                         |
| DELETE | `/task/admin/tasks/{task_id}/` | `task_id` (path)                          | —                                                         |
| PUT    | `/task/items/`                 | multipart                                 | itens                                                     |
| GET    | `/task/items/{task_id}`        | `task_id` (path)                          | —                                                         |

> Em tasks, o vínculo com produto continua por `product_external_id` (inteiro), mas **`GET /task/items/{task_id}` e o `PUT /task/items/` agora devolvem também o campo `code`** (string). **Exiba o `code`** — ele e o `product_name` vêm do mesmo registro de produto e nunca divergem. Não exiba `product_external_id`: em ~19% do catálogo ele é diferente do `code` e o app mostra o produto errado. Não é mais necessário chamar `GET /v2/products/...` para descobrir o código de um item de task.

#### Rank / Pontuação

| Método | Rota                      | Parâmetros                                         |
| ------ | ------------------------- | -------------------------------------------------- |
| GET    | `/rank/`                  | `date1`, `date2` (query), `user` (query, opcional) |
| GET    | `/rank/points/{date_str}` | `date_str` (path, `AAAA-MM`)                       |

#### Recebimento (receipt)

| Método | Rota                           | Parâmetros                             | Body |
| ------ | ------------------------------ | -------------------------------------- | ---- |
| GET    | `/receipt/`                    | —                                      | —    |
| POST   | `/receipt/`                    | multipart                              | —    |
| GET    | `/receipt/id/{receipt_id}`     | `receipt_id` (path)                    | —    |
| PATCH  | `/receipt/{receipt_id}`        | `receipt_id` (path)                    | —    |
| PATCH  | `/receipt/{receipt_id}/photo/` | `receipt_id` (path), multipart `photo` | —    |
| DELETE | `/receipt/{receipt_id}`        | `receipt_id` (path)                    | —    |

#### Avisos / Mensagens

| Método  | Rota                         | Parâmetros          | Body                                               |
| ------- | ---------------------------- | ------------------- | -------------------------------------------------- |
| GET     | `/warning/`                  | —                   | —                                                  |
| POST    | `/warning/`                  | —                   | `{message, title, destination_user}`               |
| PUT     | `/warning/read/{warning_id}` | `warning_id` (path) | `{read}`                                           |
| GET     | `/message/mailbox`           | —                   | —                                                  |
| POST    | `/message/`                  | —                   | `{message, title, destination_user, sending_user}` |
| POST    | `/message/mailsystem`        | —                   | `{message, title, sending_user}`                   |
| GET/PUT | `/message/{message_id}`      | `message_id` (path) | — / `{read, ok_}`                                  |

#### Metas (target)

| Método | Rota                        | Parâmetros                       | Body                                   |
| ------ | --------------------------- | -------------------------------- | -------------------------------------- |
| POST   | `/target/conference/`       | —                                | `{moth, quantity, completed, user_id}` |
| GET    | `/target/conference/{moth}` | `moth` (path), `user_id` (query) | —                                      |

#### Perfil / Usuário / Logs / Local / Admin

| Método   | Rota                                      | Parâmetros                                  | Body                       |
| -------- | ----------------------------------------- | ------------------------------------------- | -------------------------- |
| GET/PUT  | `/profile/` e `/profile/change-password`  | —                                           | `{password, new_password}` |
| GET/POST | `/profile/photo`, `/profile/upload-photo` | multipart                                   | —                          |
| GET      | `/logs/`                                  | `user`, `date1`, `date2` (query, opcionais) | —                          |
| GET/POST | `/local/`                                 | —                                           | `{name}`                   |
| GET      | `/admin/users`                            | —                                           | —                          |
| GET      | `/admin/logged-users`                     | —                                           | —                          |
| GET      | `/admin/login-history`                    | —                                           | —                          |

#### Externo (sem token)

| Método | Rota                                |
| ------ | ----------------------------------- |
| GET    | `/external/shelflife/visualization` |

Todos os demais endpoints exigem autenticação (`Authorization: Bearer <token>` via `POST /auth/login`).

---

### 3. Tabela de substituição (procurar e trocar no cliente)

| Antes (remover/substituir)                              | Depois (usar)                                                              |
| ------------------------------------------------------- | -------------------------------------------------------------------------- |
| `GET /product/{codigoInt}` (external_id)                | `GET /v2/products/{code}` (string) ou `GET /v2/products/barcode/{barcode}` |
| `product_code` inteiro em conferência/vencimento/avaria | `product_code` string (`"000001"`)                                         |
| Identificar produto por `external_id` no front          | Exibir/consultar por `code`; usar `external_id` só em task/upload          |
| Exibir `product_external_id` como código na task        | Exibir o campo `code` (vem na resposta do item)                            |
| Resposta achatada de `/product/{code}`                  | `{product, barcodes, stocks}`                                              |
| Upload casa por **nome**                                | Upload casa por **código**                                                 |

---

<a id="doc-receipt"></a>

## Parte 5 — Guia Completo e Documentação da Rota de Recebimento (`/receipt`)

> **Módulo:** Recebimento de Mercadorias (V2 - Multi-Produtos e Múltiplas Fotos)  
> **Backend:** FastAPI + SQLModel (PostgreSQL)  
> **Público-alvo:** Desenvolvedores Frontend (Web e Mobile/Android) e DevOps  
> **Rota administrativa:** consulte `README.md#doc-admin-receipt` para os endpoints `/receipt/admin/*` (KPIs, aprovação, finalização forçada, exclusão e produtos novos).

---

### 1. Visão Geral da Nova Arquitetura

O módulo de **Recebimento de Mercadorias** foi reformulado para refletir a rotina operacional real dos centros de distribuição e estoques:

1. **Lote / Sessão Diária de Recebimento (`Receipt`):**
   - Um recebimento representa o conjunto de produtos recebidos na filial ao longo do dia.
   - Pode ser aberto explicitamente ou iniciado automaticamente ao registrar o primeiro produto.
   - Permanece em andamento (`completed = false`) enquanto a equipe recebe produtos.
   - Ao final da rotina, é finalizado (`completed = true`), bloqueando alterações e concedendo **+10 pontos** no Ranking para o operador.

2. **Produtos Recebidos (`ReceiptItem`):**
   - Cada produto recebido é vinculado ao lote do dia.
   - Suporta **produtos já cadastrados** no sistema e **produtos novos** (ainda não cadastrados).
   - Registra automaticamente o usuário que recebeu e o timestamp exato do recebimento.
   - Calcula a diferença entre a contagem física e o estoque do sistema.

3. **Múltiplas Fotos por Requisito (`ReceiptItemPhoto`):**
   - **Fotos na baia de recebimento (`dock` / `baia`):** 1 ou mais fotos do produto descarregado na doca.
   - **Fotos na prateleira (`shelf` / `prateleira`):** 1 ou mais fotos do produto alocado em seu endereço de prateleira/gôndola.
   - Armazenadas com segurança no storage local `/uploads/receipts/items/{item_id}/` e servidas estaticamente.

---

### 2. Modelagem de Dados

#### 2.1 Tabela `receipt` (Cabeçalho da Sessão do Dia)

| Campo          | Tipo                     | Descrição                                      |
| :------------- | :----------------------- | :--------------------------------------------- |
| `id`           | `INTEGER PRIMARY KEY`    | Identificador único do lote de recebimento.    |
| `user_id`      | `INTEGER` (FK `user.id`) | ID do usuário que abriu o recebimento.         |
| `user_name`    | `VARCHAR`                | Nome do usuário que abriu o recebimento.       |
| `local`        | `INTEGER`                | ID da Filial/Loja onde ocorre o recebimento.   |
| `created_date` | `DATE`                   | Data do recebimento (padrão: data atual UTC).  |
| `time_stamp`   | `TIMESTAMP`              | Horário de abertura.                           |
| `completed`    | `BOOLEAN`                | `false` = Em andamento / `true` = Finalizado.  |
| `completed_at` | `TIMESTAMP` (opcional)   | Data e hora exatas da finalização.             |
| `quantity`     | `INTEGER`                | Quantidade total de itens cadastrados no lote. |
| `observations` | `VARCHAR` (opcional)     | Observações gerais do lote.                    |
| `photo`        | `VARCHAR` (opcional)     | Foto geral da nota/carga (legado).             |

#### 2.2 Tabela `receipt_item` (Produto Recebido)

| Campo               | Tipo                        | Descrição                                                                             |
| :------------------ | :-------------------------- | :------------------------------------------------------------------------------------ |
| `id`                | `INTEGER PRIMARY KEY`       | Identificador único do item recebido.                                                 |
| `receipt_id`        | `INTEGER` (FK `receipt.id`) | ID do lote de recebimento pai.                                                        |
| `product_code`      | `VARCHAR(50)` (opcional)    | Código do produto no sistema (ou código de barras de fábrica).                        |
| `is_new_product`    | `BOOLEAN`                   | `true` se for produto novo ainda não cadastrado.                                      |
| `product_name`      | `VARCHAR(255)`              | Nome do produto (obtido do cadastro ou digitado se novo).                             |
| `quantity_system`   | `DOUBLE PRECISION`          | Quantidade em estoque no sistema na filial no momento do recebimento (0 se novo).     |
| `quantity_physical` | `DOUBLE PRECISION`          | Quantidade conferida e recebida fisicamente.                                          |
| `difference`        | `DOUBLE PRECISION`          | Diferença calculada (`quantity_physical - quantity_system`).                          |
| `received_quantity` | `DOUBLE PRECISION`          | Quantidade efetivamente recebida (default: igual à quantidade física).                |
| `invoice_photo`     | `VARCHAR(500)` (opcional)   | URL da foto da nota fiscal do produto (`/uploads/receipts/items/{id}/invoice_*.jpg`). |
| `user_id`           | `INTEGER` (FK `user.id`)    | **Automático**: ID do usuário logado que recebeu o produto.                           |
| `user_name`         | `VARCHAR`                   | **Automático**: Nome do usuário que recebeu.                                          |
| `received_at`       | `TIMESTAMP`                 | **Automático**: Data e horário exatos em que o produto foi registrado.                |
| `observations`      | `VARCHAR` (opcional)        | Observações sobre o produto, estado da embalagem, etc.                                |

#### 2.3 Tabela `receipt_item_photo` (Fotos do Item)

| Campo             | Tipo                             | Descrição                                                                       |
| :---------------- | :------------------------------- | :------------------------------------------------------------------------------ |
| `id`              | `INTEGER PRIMARY KEY`            | ID único da foto.                                                               |
| `receipt_item_id` | `INTEGER` (FK `receipt_item.id`) | ID do produto recebido a que a foto pertence.                                   |
| `photo_type`      | `VARCHAR(20)`                    | Tipo da foto: `'dock'` (baia) ou `'shelf'` (prateleira).                        |
| `filename`        | `VARCHAR(255)`                   | Nome do arquivo gerado em disco com UUID.                                       |
| `filepath`        | `VARCHAR(500)`                   | Caminho absoluto do arquivo no servidor.                                        |
| `url`             | `VARCHAR(500)`                   | URL relativa para exibição no frontend (`/uploads/receipts/items/{id}/{file}`). |
| `created_at`      | `TIMESTAMP`                      | Data e hora do upload da imagem.                                                |

---

### 3. Implantação e Migração do Banco de Dados

#### 3.1 Script de Migração SQL

Caso o banco já possua a tabela `receipt` antiga, execute o script localizado em `sql/migration_receipt_v2.sql`:

> **Atualização (Foto da Nota Fiscal + Quantidade Recebida):** para bancos que já rodaram a migração V2, execute também `sql/migration_receipt_invoice_quantity.sql`, que adiciona as colunas `received_quantity` e `invoice_photo` em `receipt_item`.

```sql
BEGIN;

-- 1. Novas colunas na tabela receipt
ALTER TABLE receipt ADD COLUMN IF NOT EXISTS observations VARCHAR;
ALTER TABLE receipt ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITHOUT TIME ZONE;

-- 2. Tabela de itens do recebimento
CREATE TABLE IF NOT EXISTS receipt_item (
    id SERIAL PRIMARY KEY,
    receipt_id INTEGER NOT NULL REFERENCES receipt(id) ON DELETE CASCADE,
    product_code VARCHAR(50),
    is_new_product BOOLEAN NOT NULL DEFAULT FALSE,
    product_name VARCHAR(255) NOT NULL,
    quantity_system DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    quantity_physical DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    difference DOUBLE PRECISION DEFAULT 0.0,
    user_id INTEGER NOT NULL REFERENCES "user"(id),
    user_name VARCHAR NOT NULL,
    received_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    observations VARCHAR
);

CREATE INDEX IF NOT EXISTS ix_receipt_item_receipt_id ON receipt_item (receipt_id);
CREATE INDEX IF NOT EXISTS ix_receipt_item_product_code ON receipt_item (product_code);

-- 3. Tabela de fotos dos itens
CREATE TABLE IF NOT EXISTS receipt_item_photo (
    id SERIAL PRIMARY KEY,
    receipt_item_id INTEGER NOT NULL REFERENCES receipt_item(id) ON DELETE CASCADE,
    photo_type VARCHAR(20) NOT NULL,
    filename VARCHAR(255) NOT NULL,
    filepath VARCHAR(500) NOT NULL,
    url VARCHAR(500) NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_receipt_item_photo_receipt_item_id ON receipt_item_photo (receipt_item_id);

COMMIT;
```

> **Nota:** Ao iniciar a aplicação FastAPI, o comando `SQLModel.metadata.create_all(engine)` cria automaticamente as tabelas caso ainda não existam.

#### 3.2 Diretórios de Armazenamento

O backend cria automaticamente em tempo de execução:

- `uploads/receipts/`
- `uploads/receipts/items/`

---

### 4. Guia de Integração para o Frontend

#### 4.1 Autenticação

Todas as requisições exigem o cabeçalho HTTP:

```http
Authorization: Bearer <token_jwt>
```

O token é obtido em `POST /auth/login`. O backend extrai `user_id`, `user_name` e `local` diretamente do token.

---

#### 4.2 Fluxo Operacional Recomendado (Passo a Passo na Interface)

```mermaid
sequenceDiagram
    autonumber
    actor Operador as Operador (App / Web)
    participant Front as Frontend
    participant API as Backend (/receipt)
    participant DB as Banco de Dados

    Note over Operador,API: Início da Jornada diária
    Front->>API: GET /receipt/today
    API-->>Front: Retorna lote aberto de hoje (ou null)

    opt Nenhum lote aberto
        Front->>API: POST /receipt/ { local }
        API-->>Front: Lote criado (id, local, created_date)
    end

    Note over Operador,API: Operador escaneia um produto
    Operador->>Front: Escaneia ou digita Código / Código de Barras
    Front->>API: GET /receipt/product-info/{code}
    API-->>Front: { found: true, name: "ARROZ 1KG", quantity_system: 15.0, is_new_product: false }
    Front->>Front: Preenche Nome e Estoque do Sistema automaticamente

    alt Se Produto Não Encontrado (found = false)
        Front->>Front: Ativa checkbox "Produto Novo", libera campo Nome
        Operador->>Front: Digita nome do produto
    end

    Operador->>Front: Informa Quantidade Física recebida
    Operador->>Front: Tira Fotos da Baia de Recebimento (1 ou mais)
    Operador->>Front: Tira Fotos do Produto na Prateleira (1 ou mais)
    Operador->>Front: Digita Observações (opcional)

    Operador->>Front: Clica em "Salvar Produto"
    Front->>API: POST /receipt/items?receipt_id={lote_id} (multipart/form-data)
    Note over API: receipt_id aceito na query, no path ou no multipart.<br/>Sem ele, usa o lote aberto de hoje da filial do usuário.
    API-->>Front: Retorna Item criado com URLs das fotos

    Note over Operador,API: No fim do expediente
    Operador->>Front: Clica em "Finalizar Recebimento"
    Front->>API: PATCH /receipt/{receipt_id}/complete
    API-->>Front: Recebimento finalizado (+10 pontos no Ranking!)
```

---

### 5. Catálogo Detalhado de Endpoints

#### 5.1 `POST /receipt/` (Abertura de Lote)

**Objetivo:** Abrir um novo lote (cabeçalho) de recebimento para a filial do operador.

- **Método:** `POST`
- **Autenticação:** Bearer Token (obrigatória)
- **Content-Type:** `application/json` (também aceita `multipart/form-data` por compatibilidade)
- **Campos do corpo:**

| Campo                   | Tipo                  | Obrigatório? | Descrição                                                                 |
| :---------------------- | :-------------------- | :----------: | :------------------------------------------------------------------------ |
| `local`                 | `int`                 |     Não      | Código da filial do lote. Se omitido, usa o `local` do token do usuário.  |
| `created_date`          | `date` (`YYYY-MM-DD`) |     Não      | Data do lote. Se omitido, usa a data UTC corrente.                        |
| `observations`          | `string`              |     Não      | Observações gerais do lote.                                               |
| `user_id` / `user_name` | `int` / `string`      |     Não      | Mantidos por compatibilidade; o backend sempre usa o usuário autenticado. |

- **Regras:**
  - O lote é criado sempre com `completed = false` e pertence ao usuário autenticado.
  - Antes de abrir, o cliente deve consultar `GET /receipt/today` para reaproveitar um lote já aberto.
  - Para o lote de **hoje**, omita `created_date`: o backend grava a data UTC, a mesma usada por `GET /receipt/today` (evita lote "invisível" nos apps no fim do dia).
  - A filial (`local`) enviada no corpo prevalece sobre a do token.
- **Exemplo de Requisição:**
  ```json
  {
    "user_id": 3,
    "user_name": "Carlos Silva",
    "local": 7,
    "observations": "Recebimento matutino"
  }
  ```
- **Exemplo de Resposta (`200 OK`):** objeto `ReceiptRead` (mesmo formato de `GET /receipt/{receipt_id}`), com `id`, `local`, `created_date`, `completed: false` e `items: []`.

---

#### 5.2 `GET /receipt/product-info/{code}`

**Objetivo:** Auto-completar o formulário quando o operador digita ou lê o código/código de barras.

- **Método:** `GET`
- **Query Params:**
  - `local` _(int, opcional)_: Filial para consulta de estoque (padrão: filial do usuário logado).
- **Exemplo de Resposta — Produto Encontrado:**
  ```json
  {
    "found": true,
    "code": "10628",
    "external_id": 10628,
    "name": "BARRA CEREAL BRIGADEIRO TRIO CX 24 PCT 3 UN 20 G",
    "price": 2.76,
    "quantity_system": 12.0,
    "is_new_product": false,
    "barcodes": ["10628", "7897900312592"]
  }
  ```
- **Exemplo de Resposta — Produto Novo / Não Encontrado:**
  ```json
  {
    "found": false,
    "code": "789999999999",
    "external_id": null,
    "name": "",
    "price": null,
    "quantity_system": 0.0,
    "is_new_product": true,
    "barcodes": []
  }
  ```

---

#### 5.3 `POST /receipt/items` (ou `POST /receipt/{receipt_id}/items`)

**Objetivo:** Enviar o formulário de recebimento de um produto com suas respectivas fotos da baia e da prateleira.

- **Método:** `POST`
- **Content-Type:** `multipart/form-data`
- **Identificação do lote:** envie `receipt_id` de **qualquer uma das formas**:
  - Query: `POST /receipt/items?receipt_id=42` (**contrato usado pelo frontend React e pelo app Android**)
  - Path: `POST /receipt/42/items`
  - Campo multipart: `receipt_id=42` (aceito para compatibilidade)

  Se o `receipt_id` não for informado, o backend vincula ao **lote aberto de hoje da filial do usuário autenticado** (criando um novo lote se necessário). Sempre que o cliente já exibe um lote ativo, envie o `receipt_id` para garantir que o item apareça naquele lote em todos os apps.

- **Campos do Formulário:**

| Campo               | Tipo     |     Obrigatório?      | Descrição                                                                                                                                         |
| :------------------ | :------- | :-------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------ |
| `receipt_id`        | `int`    |      Recomendado      | ID do lote alvo. Aceito como query, path ou campo multipart. Se omitido, **vincula automaticamente ao lote aberto de hoje** na filial do usuário. |
| `product_code`      | `string` |      Condicional      | Obrigatório se produto cadastrado. Opcional para produto novo.                                                                                    |
| `is_new_product`    | `bool`   | Não (default `false`) | Envie `true` caso seja um produto não cadastrado no sistema.                                                                                      |
| `product_name`      | `string` |      Condicional      | Obrigatório se `is_new_product=true`. Se `false`, o backend busca o nome cadastrado.                                                              |
| `quantity_physical` | `float`  |        **Sim**        | Quantidade física contada e recebida.                                                                                                             |
| `quantity_system`   | `float`  |          Não          | Se omitido e cadastrado, o backend obtém do estoque da filial. Se novo, default 0.                                                                |
| `received_quantity` | `float`  |          Não          | Quantidade efetivamente recebida. Se omitida, assume o valor de `quantity_physical`.                                                              |
| `invoice_photo`     | `file`   |          Não          | **Foto da Nota Fiscal do Produto** (1 imagem: jpg, jpeg, png ou webp).                                                                            |
| `observations`      | `string` |          Não          | Observações opcionais.                                                                                                                            |
| `dock_photos`       | `file[]` |          Não          | **Fotos na Baia de Recebimento** (1 ou mais). Aceita também chave `baia_photos`.                                                                  |
| `shelf_photos`      | `file[]` |          Não          | **Fotos na Prateleira** (1 ou mais). Aceita também chave `prateleira_photos`.                                                                     |

- **Exemplo de Resposta (`200 OK`):**
  ```json
  {
    "id": 15,
    "receipt_id": 42,
    "product_code": "10628",
    "is_new_product": false,
    "product_name": "BARRA CEREAL BRIGADEIRO TRIO CX 24 PCT 3 UN 20 G",
    "quantity_system": 12.0,
    "quantity_physical": 24.0,
    "difference": 12.0,
    "received_quantity": 24.0,
    "invoice_photo": "/uploads/receipts/items/15/invoice_a9b8c7d6e5f4.jpg",
    "user_id": 3,
    "user_name": "Carlos Silva",
    "received_at": "2026-10-24T10:30:00Z",
    "observations": "Caixas íntegras e lacradas",
    "dock_photos": [
      {
        "id": 101,
        "photo_type": "dock",
        "filename": "dock_a1b2c3d4e5f6.jpg",
        "url": "/uploads/receipts/items/15/dock_a1b2c3d4e5f6.jpg",
        "created_at": "2026-10-24T10:30:02Z"
      }
    ],
    "shelf_photos": [
      {
        "id": 102,
        "photo_type": "shelf",
        "filename": "shelf_f6e5d4c3b2a1.jpg",
        "url": "/uploads/receipts/items/15/shelf_f6e5d4c3b2a1.jpg",
        "created_at": "2026-10-24T10:30:04Z"
      }
    ]
  }
  ```

---

#### 5.4 `GET /receipt/today` (ou `/receipt/active`)

**Objetivo:** Retorna o recebimento em andamento de hoje na filial do usuário logado com todos os itens já recebidos.

- **Método:** `GET`
- **Query Params:** `local` _(int, opcional)_
- **Resposta quando há recebimento em andamento:** Objeto completo do recebimento (`ReceiptRead`).
- **Resposta quando não há recebimento hoje:** `null` com status `200 OK`.

---

#### 5.5 `GET /receipt/{receipt_id}` (ou `/receipt/id/{receipt_id}`)

**Objetivo:** Retorna um recebimento específico com a lista de todos os seus produtos recebidos e todas as fotos.

- **Método:** `GET`
- **Exemplo de Resposta (`200 OK`):**
  ```json
  {
    "id": 42,
    "user_id": 3,
    "user_name": "Carlos Silva",
    "quantity": 2,
    "local": 1,
    "created_date": "2026-10-24",
    "time_stamp": "2026-10-24T08:15:00Z",
    "completed": false,
    "completed_at": null,
    "approved": false,
    "photo": null,
    "observations": "Recebimento matutino",
    "items_count": 2,
    "total_physical_quantity": 74.0,
    "items": [
      {
        "id": 15,
        "receipt_id": 42,
        "product_code": "10628",
        "is_new_product": false,
        "product_name": "BARRA CEREAL BRIGADEIRO TRIO CX 24 PCT 3 UN 20 G",
        "quantity_system": 12.0,
        "quantity_physical": 24.0,
        "difference": 12.0,
        "received_quantity": 24.0,
        "invoice_photo": "/uploads/receipts/items/15/invoice_a9b8c7d6e5f4.jpg",
        "user_id": 3,
        "user_name": "Carlos Silva",
        "received_at": "2026-10-24T10:30:00Z",
        "observations": "Caixas íntegras",
        "dock_photos": [ ... ],
        "shelf_photos": [ ... ]
      },
      {
        "id": 16,
        "receipt_id": 42,
        "product_code": "7891234567890",
        "is_new_product": true,
        "product_name": "NOVO BISCOITO ARTESANAL 200G",
        "quantity_system": 0.0,
        "quantity_physical": 50.0,
        "difference": 50.0,
        "received_quantity": 50.0,
        "invoice_photo": null,
        "user_id": 3,
        "user_name": "Carlos Silva",
        "received_at": "2026-10-24T11:00:00Z",
        "observations": "Produto novo - aguardando cadastro no ERP",
        "dock_photos": [ ... ],
        "shelf_photos": [ ... ]
      }
    ]
  }
  ```

---

#### 5.6 `GET /receipt/`

**Objetivo:** Listagem paginada e filtrável de todos os recebimentos.

- **Método:** `GET`
- **Query Params:**
  - `local` _(int)_: Filtrar por filial.
  - `date` _(date)_: Filtrar por data específica (`YYYY-MM-DD`).
  - `start_date` _(date)_ / `end_date` _(date)_: Intervalo de datas.
  - `completed` _(bool)_: `true` para finalizados, `false` para abertos.
  - `limit` _(int, default 100)_, `offset` _(int, default 0)_.

---

#### 5.7 `PATCH /receipt/{receipt_id}/complete` (ou `PATCH /receipt/{receipt_id}`)

**Objetivo:** Finaliza o lote de recebimento e atribui **+10 pontos** no Ranking para o operador.

- **Método:** `PATCH`
- **Regras:**
  - Requer ao menos 1 produto no recebimento.
  - Se já estiver finalizado, retorna `400 Bad Request`.
  - Registra log de auditoria `Finalizar`.
  - Atribui pontuação no `point_rank` (respeitando regra diária `days=0`).

---

#### 5.8 `PATCH /receipt/{receipt_id}/reopen`

**Objetivo:** Reabre um recebimento previamente finalizado para ajustes operacionais.

- **Método:** `PATCH`

---

#### 5.9 `PATCH /receipt/items/{item_id}`

**Objetivo:** Atualizar dados de um produto já recebido (ajustar contagem física, nome, observações, etc.).

- **Método:** `PATCH`
- **Content-Type:** `application/json`
- **Body:**
  ```json
  {
    "quantity_physical": 25.0,
    "observations": "Conferido novamente, havia 1 unidade a mais."
  }
  ```

---

#### 5.10 `POST /receipt/items/{item_id}/photos`

**Objetivo:** Enviar fotos adicionais para um item já recebido.

- **Método:** `POST`
- **Content-Type:** `multipart/form-data`
- **Campos:**
  - `photo_type`: `"dock"` (baia) ou `"shelf"` (prateleira).
  - `photos`: Arquivos de imagem (`File[]`).

---

#### 5.11 `POST /receipt/items/{item_id}/invoice-photo`

**Objetivo:** Enviar ou substituir a foto da nota fiscal de um item já recebido.

- **Método:** `POST`
- **Content-Type:** `multipart/form-data`
- **Campos:**
  - `invoice_photo`: Arquivo de imagem da nota fiscal (`jpg`, `jpeg`, `png` ou `webp`).
- **Resposta:** Item atualizado (`ReceiptItemRead`) com a URL em `invoice_photo`.

---

#### 5.12 `DELETE /receipt/items/{item_id}/photos/{photo_id}`

**Objetivo:** Deleta uma foto específica do item e remove o arquivo do disco.

- **Método:** `DELETE`

---

#### 5.13 `DELETE /receipt/items/{item_id}`

**Objetivo:** Remove um produto recebido, deleta todas as suas fotos em disco e atualiza a contagem do lote.

- **Método:** `DELETE`

---

#### 5.14 `DELETE /receipt/{receipt_id}`

**Objetivo:** Remove o lote completo, todos os produtos, todas as fotos e cancela os pontos concedidos no Ranking.

- **Método:** `DELETE`

---

### 6. Exemplos de Implementação no Frontend

#### 6.1 JavaScript / TypeScript (Web / React / Vue)

```typescript
// 1. Buscar dados do produto ao digitar ou ler código
async function searchProductForReceipt(code: string, token: string) {
  const response = await fetch(
    `/receipt/product-info/${encodeURIComponent(code)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return await response.json();
}

// 1.1 Abrir um lote quando não houver um aberto hoje
async function openReceipt(local: number, token: string) {
  const response = await fetch("/receipt/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ local }),
  });
  return await response.json();
}

// 2. Enviar Formulário de Recebimento com Fotos
async function submitReceiptItem({
  receiptId,
  productCode,
  isNewProduct,
  productName,
  quantityPhysical,
  quantitySystem,
  observations,
  dockPhotos, // File[]
  shelfPhotos, // File[]
  token,
}: {
  receiptId?: number;
  productCode?: string;
  isNewProduct: boolean;
  productName?: string;
  quantityPhysical: number;
  quantitySystem?: number;
  observations?: string;
  dockPhotos: File[];
  shelfPhotos: File[];
  token: string;
}) {
  const formData = new FormData();

  if (productCode) formData.append("product_code", productCode);
  formData.append("is_new_product", String(isNewProduct));
  if (productName) formData.append("product_name", productName);
  formData.append("quantity_physical", String(quantityPhysical));
  if (quantitySystem !== undefined)
    formData.append("quantity_system", String(quantitySystem));
  if (observations) formData.append("observations", observations);

  // Múltiplas fotos na baia
  dockPhotos.forEach((file) => formData.append("dock_photos", file));

  // Múltiplas fotos na prateleira
  shelfPhotos.forEach((file) => formData.append("shelf_photos", file));

  // receipt_id na query (também aceito como campo do FormData)
  const query = receiptId ? `?receipt_id=${receiptId}` : "";
  const response = await fetch(`/receipt/items${query}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.detail || "Erro ao salvar item de recebimento");
  }

  return await response.json();
}

// 3. Finalizar Recebimento do Dia
async function completeReceipt(receiptId: number, token: string) {
  const response = await fetch(`/receipt/${receiptId}/complete`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
  });
  return await response.json();
}
```

---

#### 6.2 Kotlin / Android (Retrofit / OkHttp)

```kotlin
// Interface Retrofit
interface ReceiptApiService {

    @POST("receipt/")
    suspend fun createReceipt(
        @Body body: JsonObject
    ): Response<ReceiptRead>

    @GET("receipt/product-info/{code}")
    suspend fun getProductInfo(
        @Path("code") code: String,
        @Query("local") local: Int? = null
    ): Response<ProductInfoResponse>

    @GET("receipt/today")
    suspend fun getTodayReceipt(
        @Query("local") local: Int? = null
    ): Response<ReceiptRead?>

    @Multipart
    @POST("receipt/items")
    suspend fun addReceiptItem(
        @Query("receipt_id") receiptId: Int?,
        @Part("product_code") productCode: RequestBody?,
        @Part("is_new_product") isNewProduct: RequestBody,
        @Part("product_name") productName: RequestBody?,
        @Part("quantity_physical") quantityPhysical: RequestBody,
        @Part("quantity_system") quantitySystem: RequestBody?,
        @Part("observations") observations: RequestBody?,
        @Part dockPhotos: List<MultipartBody.Part>,
        @Part shelfPhotos: List<MultipartBody.Part>
    ): Response<ReceiptItemRead>

    @PATCH("receipt/{id}/complete")
    suspend fun completeReceipt(
        @Path("id") receiptId: Int
    ): Response<ReceiptRead>
}
```

> O `receipt_id` também pode ser enviado como `@Part("receipt_id")`; o backend aceita as duas formas, mas o app Android usa a **query** (`@Query("receipt_id")`). O importante é sempre enviar o lote ativo para que o item apareça igual no app, no web e no painel administrativo.

---

### 7. Resumo dos Campos e Regras de Validação

1. **Produto Existente (`is_new_product = false`):**
   - O campo `product_code` é obrigatório.
   - O backend valida a existência do produto em `Productv2` ou pelo código de barras `ProductBarcode`.
   - Se o produto não for encontrado, a API responde `404 Not Found` informando para marcar a opção de produto novo caso seja um item sem cadastro.
   - O estoque do sistema (`quantity_system`) é obtido automaticamente da filial se não for enviado pelo cliente.

2. **Produto Novo (`is_new_product = true`):**
   - O campo `product_name` é obrigatório.
   - O campo `product_code` pode ser preenchido com o código de barras da embalagem ou deixado em branco (o sistema preenche como `"NOVO"`).
   - O estoque do sistema é definido como `0.0`.

3. **Múltiplas Fotos:**
   - O backend aceita 0, 1 ou várias fotos tanto para a baia quanto para a prateleira.
   - Extensões permitidas: `.jpg`, `.jpeg`, `.png`, `.webp`.
   - Cada foto salva recebe UUID próprio e URL direta servida em `/uploads/receipts/items/{item_id}/{filename}`.

4. **Usuário e Horário:**
   - Preenchidos 100% de forma automática pelo servidor (`user_id`, `user_name`, `received_at`), garantindo integridade e conformidade de auditoria.

5. **Vínculo ao Lote (`receipt_id`):**
   - Clientes devem sempre enviar o `receipt_id` do lote em exibição (query, path ou multipart).
   - Sem `receipt_id`, o backend usa o lote aberto de hoje da **filial do usuário autenticado** (`local` do token JWT); se não existir, cria um novo para essa filial.
   - A filial do token é a mesma usada por `GET /receipt/today` e `GET /receipt/` filtrado, garantindo que o mesmo lote apareça no app Android, no frontend web e no painel administrativo.
   - Se o token não possuir `local` (token antigo), o backend usa a filial `1` como fallback.

---

<a id="doc-admin-receipt"></a>

## Parte 6 — README Exclusivo — Rota de Administração de Recebimento (`/receipt/admin`)

> **Módulo:** Administração de Recebimento de Mercadorias  
> **Prefixo:** `/receipt/admin`  
> **Arquivo:** `app/routers/receipt/admin_receipt.py`  
> **Backend:** FastAPI + SQLModel (PostgreSQL)  
> **Público-alvo:** Desenvolvedores Frontend (Web/Mobile), auditores, supervisores e DevOps

---

### 1. Visão Geral

Esta é a documentação exclusiva da rota administrativa do módulo de recebimento. Ela complementa o guia operacional `README.md#doc-receipt`, que cobre as rotas usadas pelos operadores no dia a dia.

A rota administrativa permite que usuários com perfil de administrador (`admin = 1`):

- Acompanhem indicadores consolidados de recebimento (KPIs).
- Consultem todos os recebimentos com filtros por filial, operador, data, status e aprovação.
- Abram um lote de recebimento em nome de outro operador e de outra filial.
- Consultem o detalhe completo de qualquer recebimento, com itens e fotos.
- Aprovem ou reprovem formalmente um recebimento após auditoria.
- Forcem a finalização de um recebimento pendente, com ou sem concessão de pontos.
- Identifiquem produtos novos recebidos que ainda não possuem cadastro no ERP.
- Excluam um recebimento completo, removendo itens, fotos e estornando a pontuação.

> **Importante:** todas as rotas deste módulo exigem token JWT válido **e** a claim `admin` verdadeira. Um operador autenticado recebe `403 Forbidden`.

---

### 2. Arquitetura e Registro da Rota

#### 2.1 Arquivos envolvidos

| Arquivo                                | Responsabilidade                                                   |
| :------------------------------------- | :----------------------------------------------------------------- |
| `app/routers/receipt/admin_receipt.py` | Define todas as rotas administrativas de recebimento.              |
| `app/routers/receipt/__init__.py`      | Registra o `admin_router` **antes** das rotas dinâmicas.           |
| `app/models/receipt.py`                | Modelos de tabela e schemas usados pelas respostas.                |
| `app/routers/receipt/helpers.py`       | Formatação de respostas, exclusão de fotos e utilitários.          |
| `app/routers/rank/pointValidation.py`  | Regra de validação diária de pontuação.                            |
| `main.py`                              | Inclui o roteador `/receipt` com a dependência `get_current_user`. |

#### 2.2 Como a rota é montada

```python
# app/routers/receipt/__init__.py
router = APIRouter(prefix="/receipt", tags=["receipt"])
router.include_router(admin_router)   # prefixo interno: /admin
router.include_router(create_router)
router.include_router(delete_route)
router.include_router(get_router)
router.include_router(edit_router)
```

```python
# main.py
app.include_router(receipt.router, dependencies=[Depends(get_current_user)])
```

Resultado final dos endpoints:

```text
GET    /receipt/admin/summary
GET    /receipt/admin/new-products
GET    /receipt/admin/
GET    /receipt/admin/{receipt_id}
POST   /receipt/admin/
PATCH  /receipt/admin/{receipt_id}/approve
PATCH  /receipt/admin/{receipt_id}/force-complete
DELETE /receipt/admin/{receipt_id}
```

> O `admin_router` é incluído primeiro justamente para que rotas dinâmicas como `/receipt/{receipt_id}` não capturem o segmento `admin`.

#### 2.3 Verificação de administrador

Cada endpoint chama a função interna:

```python
def check_admin(user: dict) -> None:
    if not user.get("admin"):
        raise HTTPException(
            status_code=403,
            detail="Acesso negado: apenas administradores podem acessar esta funcionalidade."
        )
```

A claim `admin` é gravada no token no momento do login (`POST /auth/login`) e extraída por `get_current_user`.

---

### 3. Autenticação

Todas as requisições precisam do cabeçalho:

```http
Authorization: Bearer <token_jwt>
Content-Type: application/json
```

#### 3.1 Obter o token

```bash
curl -X POST "http://localhost:8000/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "sua_senha"}'
```

Resposta:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer"
}
```

#### 3.2 Respostas de autenticação e autorização

| Situação                             | Status | `detail`                                                                   |
| :----------------------------------- | :----: | :------------------------------------------------------------------------- |
| Token ausente ou inválido            | `401`  | `Token inválido`                                                           |
| Usuário autenticado sem perfil admin | `403`  | `Acesso negado: apenas administradores podem acessar esta funcionalidade.` |

---

### 4. Resumo dos Endpoints

|  #  | Método   | Endpoint                                     | Objetivo                                         | Admin |
| :-: | :------- | :------------------------------------------- | :----------------------------------------------- | :---: |
|  1  | `GET`    | `/receipt/admin/summary`                     | KPIs consolidados dos recebimentos.              |  Sim  |
|  2  | `GET`    | `/receipt/admin/new-products`                | Produtos novos recebidos sem cadastro no ERP.    |  Sim  |
|  3  | `GET`    | `/receipt/admin/`                            | Listagem administrativa com filtros e paginação. |  Sim  |
|  4  | `GET`    | `/receipt/admin/{receipt_id}`                | Detalhe completo de um recebimento.              |  Sim  |
|  5  | `POST`   | `/receipt/admin/`                            | Abre um recebimento para outro operador/filial.  |  Sim  |
|  6  | `PATCH`  | `/receipt/admin/{receipt_id}/approve`        | Aprova ou reprova um recebimento.                |  Sim  |
|  7  | `PATCH`  | `/receipt/admin/{receipt_id}/force-complete` | Força a finalização do recebimento.              |  Sim  |
|  8  | `DELETE` | `/receipt/admin/{receipt_id}`                | Exclui o recebimento, itens, fotos e pontos.     |  Sim  |

---

### 5. Endpoints em Detalhe

#### 5.1 `GET /receipt/admin/summary`

**Objetivo:** retornar métricas consolidadas para o dashboard administrativo.

**Query params:**

| Parâmetro    | Tipo                  | Obrigatório | Descrição                 |
| :----------- | :-------------------- | :---------: | :------------------------ |
| `local`      | `int`                 |     Não     | Filtra pela filial.       |
| `start_date` | `date` (`YYYY-MM-DD`) |     Não     | Data inicial (inclusive). |
| `end_date`   | `date` (`YYYY-MM-DD`) |     Não     | Data final (inclusive).   |

**Exemplo de requisição:**

```bash
curl "http://localhost:8000/receipt/admin/summary?local=1&start_date=2026-10-01&end_date=2026-10-31" \
  -H "Authorization: Bearer <token>"
```

**Resposta `200 OK`:**

```json
{
  "total_receipts": 128,
  "completed_receipts": 110,
  "pending_receipts": 18,
  "approved_receipts": 95,
  "total_items_received": 1542,
  "total_units_received": 98750.5,
  "total_new_products": 12,
  "receipts_by_local": {
    "1": 80,
    "2": 48
  }
}
```

**Descrição dos campos:**

| Campo                  | Tipo     | Descrição                                                                       |
| :--------------------- | :------- | :------------------------------------------------------------------------------ |
| `total_receipts`       | `int`    | Total de lotes de recebimento no filtro.                                        |
| `completed_receipts`   | `int`    | Lotes finalizados (`completed = true`).                                         |
| `pending_receipts`     | `int`    | Lotes ainda em andamento (`completed = false`).                                 |
| `approved_receipts`    | `int`    | Lotes aprovados pela administração (`approved = true`).                         |
| `total_items_received` | `int`    | Soma de produtos/itens registrados nos lotes.                                   |
| `total_units_received` | `float`  | Soma de `quantity_physical` de todos os itens.                                  |
| `total_new_products`   | `int`    | Itens marcados como produto novo (`is_new_product = true`).                     |
| `receipts_by_local`    | `object` | Quantidade de lotes por filial. As chaves são serializadas como string no JSON. |

---

#### 5.2 `GET /receipt/admin/new-products`

**Objetivo:** listar produtos recebidos como **novos** (sem cadastro no ERP), para que o time de cadastro/compras regularize os itens.

**Query params:**

| Parâmetro    | Tipo   | Obrigatório | Descrição                                    |
| :----------- | :----- | :---------: | :------------------------------------------- |
| `local`      | `int`  |     Não     | Filtra pela filial.                          |
| `start_date` | `date` |     Não     | Data inicial.                                |
| `end_date`   | `date` |     Não     | Data final.                                  |
| `limit`      | `int`  |     Não     | Máximo de registros (1 a 500, padrão `100`). |
| `offset`     | `int`  |     Não     | Deslocamento da paginação (padrão `0`).      |

**Exemplo de requisição:**

```bash
curl "http://localhost:8000/receipt/admin/new-products?local=1&limit=50&offset=0" \
  -H "Authorization: Bearer <token>"
```

**Resposta `200 OK`:**

```json
[
  {
    "id": 16,
    "receipt_id": 42,
    "local": 1,
    "product_code": "7891234567890",
    "product_name": "NOVO BISCOITO ARTESANAL 200G",
    "quantity_physical": 50.0,
    "received_quantity": 50.0,
    "invoice_photo": "/uploads/receipts/items/16/invoice_a9b8c7d6e5f4.jpg",
    "user_id": 3,
    "user_name": "Carlos Silva",
    "received_at": "2026-10-24T11:00:00Z",
    "observations": "Produto novo - aguardando cadastro no ERP",
    "dock_photos": [
      {
        "id": 101,
        "photo_type": "dock",
        "filename": "dock_a1b2c3d4e5f6.jpg",
        "url": "/uploads/receipts/items/16/dock_a1b2c3d4e5f6.jpg",
        "created_at": "2026-10-24T11:00:02Z"
      }
    ],
    "shelf_photos": [
      {
        "id": 102,
        "photo_type": "shelf",
        "filename": "shelf_f6e5d4c3b2a1.jpg",
        "url": "/uploads/receipts/items/16/shelf_f6e5d4c3b2a1.jpg",
        "created_at": "2026-10-24T11:00:04Z"
      }
    ]
  }
]
```

**Ordenação:** do item mais recente (`ReceiptItem.id DESC`) para o mais antigo.

---

#### 5.3 `GET /receipt/admin/`

**Objetivo:** listagem administrativa completa de recebimentos, com contadores de itens, volume físico e quantidade de produtos novos.

**Query params:**

| Parâmetro    | Tipo                  | Obrigatório | Descrição                                    |
| :----------- | :-------------------- | :---------: | :------------------------------------------- |
| `local`      | `int`                 |     Não     | Filtra pela filial.                          |
| `user_id`    | `int`                 |     Não     | Filtra pelo operador responsável.            |
| `date`       | `date` (`YYYY-MM-DD`) |     Não     | Filtra por data exata do recebimento.        |
| `start_date` | `date`                |     Não     | Data inicial.                                |
| `end_date`   | `date`                |     Não     | Data final.                                  |
| `completed`  | `bool`                |     Não     | `true` = finalizados; `false` = abertos.     |
| `approved`   | `bool`                |     Não     | `true` = aprovados; `false` = não aprovados. |
| `limit`      | `int`                 |     Não     | Máximo de registros (1 a 500, padrão `100`). |
| `offset`     | `int`                 |     Não     | Deslocamento da paginação (padrão `0`).      |

**Exemplo de requisição:**

```bash
curl "http://localhost:8000/receipt/admin/?local=1&completed=false&approved=false&limit=20&offset=0" \
  -H "Authorization: Bearer <token>"
```

**Resposta `200 OK`:**

```json
[
  {
    "id": 42,
    "user_id": 3,
    "user_name": "Carlos Silva",
    "quantity": 2,
    "local": 1,
    "created_date": "2026-10-24",
    "time_stamp": "2026-10-24T08:15:00Z",
    "completed": false,
    "completed_at": null,
    "approved": false,
    "photo": null,
    "observations": "Recebimento matutino",
    "items_count": 2,
    "total_physical_quantity": 74.0,
    "new_products_count": 1
  }
]
```

**Ordenação:** `created_date DESC`, depois `id DESC`.

---

#### 5.4 `GET /receipt/admin/{receipt_id}`

**Objetivo:** retornar o detalhe completo de um recebimento para auditoria administrativa, com todos os itens e fotos.

**Path params:**

| Parâmetro    | Tipo  | Descrição                  |
| :----------- | :---- | :------------------------- |
| `receipt_id` | `int` | ID do lote de recebimento. |

**Exemplo de requisição:**

```bash
curl "http://localhost:8000/receipt/admin/42" \
  -H "Authorization: Bearer <token>"
```

**Resposta `200 OK`:**

```json
{
  "id": 42,
  "user_id": 3,
  "user_name": "Carlos Silva",
  "quantity": 2,
  "local": 1,
  "created_date": "2026-10-24",
  "time_stamp": "2026-10-24T08:15:00Z",
  "completed": true,
  "completed_at": "2026-10-24T17:40:00Z",
  "approved": true,
  "photo": null,
  "observations": "Recebimento matutino",
  "items_count": 2,
  "total_physical_quantity": 74.0,
  "items": [
    {
      "id": 15,
      "receipt_id": 42,
      "product_code": "10628",
      "is_new_product": false,
      "product_name": "BARRA CEREAL BRIGADEIRO TRIO CX 24 PCT 3 UN 20 G",
      "quantity_system": 12.0,
      "quantity_physical": 24.0,
      "difference": 12.0,
      "received_quantity": 24.0,
      "invoice_photo": "/uploads/receipts/items/15/invoice_a9b8c7d6e5f4.jpg",
      "user_id": 3,
      "user_name": "Carlos Silva",
      "received_at": "2026-10-24T10:30:00Z",
      "observations": "Caixas íntegras",
      "dock_photos": [
        {
          "id": 101,
          "photo_type": "dock",
          "filename": "dock_a1b2c3d4e5f6.jpg",
          "url": "/uploads/receipts/items/15/dock_a1b2c3d4e5f6.jpg",
          "created_at": "2026-10-24T10:30:02Z"
        }
      ],
      "shelf_photos": [
        {
          "id": 102,
          "photo_type": "shelf",
          "filename": "shelf_f6e5d4c3b2a1.jpg",
          "url": "/uploads/receipts/items/15/shelf_f6e5d4c3b2a1.jpg",
          "created_at": "2026-10-24T10:30:04Z"
        }
      ]
    }
  ]
}
```

**Erros:**

| Status | `detail`                     |
| :----: | :--------------------------- |
| `404`  | `Recebimento não encontrado` |

---

#### 5.5 `POST /receipt/admin/`

**Objetivo:** abrir um novo lote de recebimento designando o operador responsável e a filial. O administrador não se torna o operador do lote; o vínculo é feito com o usuário informado.

**Content-Type:** `application/json`

**Body:**

| Campo          | Tipo     | Obrigatório | Descrição                                                      |
| :------------- | :------- | :---------: | :------------------------------------------------------------- |
| `user_id`      | `int`    |   **Sim**   | ID do operador que ficará responsável pelo recebimento.        |
| `local`        | `int`    |   **Sim**   | ID/código da filial.                                           |
| `created_date` | `date`   |     Não     | Data do recebimento. Padrão: data atual UTC.                   |
| `observations` | `string` |     Não     | Observações gerais. Se omitida, o backend registra quem criou. |

**Exemplo de requisição:**

```bash
curl -X POST "http://localhost:8000/receipt/admin/" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 3,
    "local": 2,
    "created_date": "2026-10-30",
    "observations": "Carga agendada para as 08h"
  }'
```

**Resposta `200 OK`:** objeto `ReceiptRead` (mesmo formato do endpoint 5.4), com `items` vazio no momento da criação.

```json
{
  "id": 43,
  "user_id": 3,
  "user_name": "Carlos Silva",
  "quantity": 0,
  "local": 2,
  "created_date": "2026-10-30",
  "time_stamp": "2026-10-30T08:00:00Z",
  "completed": false,
  "completed_at": null,
  "approved": false,
  "photo": null,
  "observations": "Carga agendada para as 08h",
  "items_count": 0,
  "total_physical_quantity": 0.0,
  "items": []
}
```

**Regras e erros:**

| Status | `detail`                           |
| :----: | :--------------------------------- |
| `404`  | `Usuário designado não encontrado` |

- Registra log de auditoria com ação `Cadastrar`.
- A descrição do log inclui o ID do recebimento, a filial e o nome do operador designado.
- Se `observations` não for enviada, o backend grava: `Recebimento criado pelo administrador {nome_do_admin}`.

---

#### 5.6 `PATCH /receipt/admin/{receipt_id}/approve`

**Objetivo:** aprovar ou reprovar formalmente um recebimento após conferência física e fotográfica.

**Path params:**

| Parâmetro    | Tipo  | Descrição                  |
| :----------- | :---- | :------------------------- |
| `receipt_id` | `int` | ID do lote de recebimento. |

**Body:**

| Campo          | Tipo     | Obrigatório | Descrição                                                                |
| :------------- | :------- | :---------: | :----------------------------------------------------------------------- |
| `approved`     | `bool`   |     Não     | `true` aprova (padrão); `false` reprova.                                 |
| `observations` | `string` |     Não     | Justificativa/observação da auditoria. É anexada às observações do lote. |

**Exemplo de requisição:**

```bash
curl -X PATCH "http://localhost:8000/receipt/admin/42/approve" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "approved": true,
    "observations": "Fotos da baia e da prateleira em conformidade."
  }'
```

**Resposta `200 OK`:** objeto `ReceiptRead` atualizado.

**Regras:**

- Aprovar/reprovar é independente de o lote estar finalizado (`completed`).
- A observação enviada é gravada no formato:
  `[Auditoria Admin {nome_do_admin}]: {observations}`.
- Se já existirem observações no lote, o texto é concatenado com `|`.
- Registra log de auditoria com ação `Aprovar Recebimento` ou `Desaprovar Recebimento`.

**Erros:**

| Status | `detail`                     |
| :----: | :--------------------------- |
| `404`  | `Recebimento não encontrado` |

---

#### 5.7 `PATCH /receipt/admin/{receipt_id}/force-complete`

**Objetivo:** forçar a finalização de um recebimento pendente. Útil quando o operador esqueceu de finalizar o lote no fim do expediente.

**Path params:**

| Parâmetro    | Tipo  | Descrição                  |
| :----------- | :---- | :------------------------- |
| `receipt_id` | `int` | ID do lote de recebimento. |

**Query params:**

| Parâmetro      | Tipo   | Obrigatório | Descrição                                                                                   |
| :------------- | :----- | :---------: | :------------------------------------------------------------------------------------------ |
| `award_points` | `bool` |     Não     | `true` (padrão) concede os +10 pontos de ranking ao operador; `false` finaliza sem pontuar. |

**Exemplo de requisição:**

```bash
# Finaliza e concede os pontos
curl -X PATCH "http://localhost:8000/receipt/admin/42/force-complete?award_points=true" \
  -H "Authorization: Bearer <token>"

# Finaliza sem conceder pontos
curl -X PATCH "http://localhost:8000/receipt/admin/42/force-complete?award_points=false" \
  -H "Authorization: Bearer <token>"
```

**Resposta `200 OK`:** objeto `ReceiptRead` com `completed = true` e `completed_at` preenchido.

**Regras de pontuação:**

- A ação de ranking é `Criar recebimento`, código interno `555555`, valor `10`.
- A pontuação é creditada ao operador do lote (`receipt.user_id`).
- A regra de validação é diária (`days = 0`) e considera a filial (`local_id`).
- Se já existir pontuação da mesma ação/filial no mesmo dia, **nenhum ponto adicional** é concedido.
- `award_points=false` finaliza o lote sem tentar pontuar.

**Erros:**

| Status | `detail`                                     |
| :----: | :------------------------------------------- |
| `404`  | `Recebimento não encontrado`                 |
| `400`  | `Este recebimento já se encontra finalizado` |

- Registra log de auditoria com ação `Finalizar`.

---

#### 5.8 `DELETE /receipt/admin/{receipt_id}`

**Objetivo:** excluir administrativamente um lote de recebimento, removendo também os itens, as fotos em disco e estornando os pontos concedidos.

**Path params:**

| Parâmetro    | Tipo  | Descrição                  |
| :----------- | :---- | :------------------------- |
| `receipt_id` | `int` | ID do lote de recebimento. |

**Exemplo de requisição:**

```bash
curl -X DELETE "http://localhost:8000/receipt/admin/42" \
  -H "Authorization: Bearer <token>"
```

**Resposta `200 OK`:**

```json
{
  "message": "Recebimento removido com sucesso pela administração",
  "receipt_id": 42
}
```

**Regras:**

1. Remove os pontos de ranking vinculados ao recebimento (`action_id = receipt_id`, nome `Criar recebimento`).
2. Remove do disco o diretório de fotos de cada item (`uploads/receipts/items/{item_id}/`).
3. Remove a foto geral do lote, caso exista (`receipt.photo`).
4. Remove o recebimento; os itens e fotos são excluídos em cascata pelo banco.
5. Registra log de auditoria com ação `Excluir`.

**Erros:**

| Status | `detail`                     |
| :----: | :--------------------------- |
| `404`  | `Recebimento não encontrado` |

> **Atenção:** a exclusão é definitiva e remove arquivos físicos do servidor. Use com cautela em produção.

---

### 6. Schemas de Resposta

#### 6.1 `AdminReceiptSummary`

```json
{
  "total_receipts": 128,
  "completed_receipts": 110,
  "pending_receipts": 18,
  "approved_receipts": 95,
  "total_items_received": 1542,
  "total_units_received": 98750.5,
  "total_new_products": 12,
  "receipts_by_local": { "1": 80, "2": 48 }
}
```

#### 6.2 `AdminReceiptListItem`

```json
{
  "id": 42,
  "user_id": 3,
  "user_name": "Carlos Silva",
  "quantity": 2,
  "local": 1,
  "created_date": "2026-10-24",
  "time_stamp": "2026-10-24T08:15:00Z",
  "completed": false,
  "completed_at": null,
  "approved": false,
  "photo": null,
  "observations": "Recebimento matutino",
  "items_count": 2,
  "total_physical_quantity": 74.0,
  "new_products_count": 1
}
```

#### 6.3 `AdminNewProductItem`

```json
{
  "id": 16,
  "receipt_id": 42,
  "local": 1,
  "product_code": "7891234567890",
  "product_name": "NOVO BISCOITO ARTESANAL 200G",
  "quantity_physical": 50.0,
  "received_quantity": 50.0,
  "invoice_photo": null,
  "user_id": 3,
  "user_name": "Carlos Silva",
  "received_at": "2026-10-24T11:00:00Z",
  "observations": "Produto novo - aguardando cadastro no ERP",
  "dock_photos": [],
  "shelf_photos": []
}
```

#### 6.4 `AdminCreateReceipt` (request)

```json
{
  "user_id": 3,
  "local": 2,
  "created_date": "2026-10-30",
  "observations": "Carga agendada para as 08h"
}
```

#### 6.5 `AdminApproveReceipt` (request)

```json
{
  "approved": true,
  "observations": "Fotos em conformidade com o recebimento físico."
}
```

#### 6.6 `ReceiptRead`

Schema completo retornado por criação, detalhe, aprovação e finalização:

```json
{
  "id": 42,
  "user_id": 3,
  "user_name": "Carlos Silva",
  "quantity": 2,
  "local": 1,
  "created_date": "2026-10-24",
  "time_stamp": "2026-10-24T08:15:00Z",
  "completed": true,
  "completed_at": "2026-10-24T17:40:00Z",
  "approved": true,
  "photo": null,
  "observations": "Recebimento matutino",
  "items_count": 2,
  "total_physical_quantity": 74.0,
  "items": [
    {
      "id": 15,
      "receipt_id": 42,
      "product_code": "10628",
      "is_new_product": false,
      "product_name": "BARRA CEREAL BRIGADEIRO TRIO CX 24 PCT 3 UN 20 G",
      "quantity_system": 12.0,
      "quantity_physical": 24.0,
      "difference": 12.0,
      "received_quantity": 24.0,
      "invoice_photo": "/uploads/receipts/items/15/invoice_a9b8c7d6e5f4.jpg",
      "user_id": 3,
      "user_name": "Carlos Silva",
      "received_at": "2026-10-24T10:30:00Z",
      "observations": "Caixas íntegras",
      "dock_photos": [],
      "shelf_photos": []
    }
  ]
}
```

---

### 7. Fluxo Operacional Administrativo

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Administrador
    participant Front as Painel Admin
    participant API as Backend (/receipt/admin)
    participant DB as Banco de Dados

    Note over Admin,API: Acompanhamento
    Admin->>Front: Abre o dashboard
    Front->>API: GET /receipt/admin/summary
    API->>DB: Agrega recebimentos e itens
    API-->>Front: KPIs por filial, status e aprovação

    Front->>API: GET /receipt/admin/?completed=false
    API-->>Front: Lista de recebimentos e contadores

    Note over Admin,API: Auditoria
    Admin->>Front: Seleciona um recebimento
    Front->>API: GET /receipt/admin/{id}
    API-->>Front: Itens + fotos baia/prateleira/nota fiscal

    Admin->>Front: Aprova o recebimento
    Front->>API: PATCH /receipt/admin/{id}/approve
    API->>DB: Atualiza approved + log de auditoria
    API-->>Front: Recebimento aprovado

    Note over Admin,API: Regularização
    Admin->>Front: Consulta produtos sem cadastro
    Front->>API: GET /receipt/admin/new-products
    API-->>Front: Lista de produtos novos

    Note over Admin,API: Correção operacional
    Admin->>Front: Força a finalização
    Front->>API: PATCH /receipt/admin/{id}/force-complete?award_points=true
    API->>DB: completed=true + pontos (se aplicável) + log
    API-->>Front: Recebimento finalizado

    Note over Admin,API: Exclusão
    Admin->>Front: Exclui um lote incorreto
    Front->>API: DELETE /receipt/admin/{id}
    API->>DB: Estorna pontos, apaga fotos e registra log
    API-->>Front: Confirmação da exclusão
```

---

### 8. Exemplos de Integração no Frontend

#### 8.1 TypeScript / React / Vue

```typescript
const API_URL = "http://localhost:8000";

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
  };
}

// 1. KPIs do dashboard
export async function getReceiptSummary(
  token: string,
  filters: { local?: number; startDate?: string; endDate?: string } = {},
) {
  const params = new URLSearchParams();
  if (filters.local) params.append("local", String(filters.local));
  if (filters.startDate) params.append("start_date", filters.startDate);
  if (filters.endDate) params.append("end_date", filters.endDate);

  const response = await fetch(
    `${API_URL}/receipt/admin/summary?${params.toString()}`,
    { headers: authHeaders(token) },
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Erro ao carregar indicadores");
  }

  return await response.json();
}

// 2. Listagem administrativa
export async function listAdminReceipts(
  token: string,
  filters: {
    local?: number;
    userId?: number;
    date?: string;
    completed?: boolean;
    approved?: boolean;
    limit?: number;
    offset?: number;
  } = {},
) {
  const params = new URLSearchParams();
  if (filters.local) params.append("local", String(filters.local));
  if (filters.userId) params.append("user_id", String(filters.userId));
  if (filters.date) params.append("date", filters.date);
  if (filters.completed !== undefined) {
    params.append("completed", String(filters.completed));
  }
  if (filters.approved !== undefined) {
    params.append("approved", String(filters.approved));
  }
  params.append("limit", String(filters.limit ?? 100));
  params.append("offset", String(filters.offset ?? 0));

  const response = await fetch(
    `${API_URL}/receipt/admin/?${params.toString()}`,
    { headers: authHeaders(token) },
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Erro ao listar recebimentos");
  }

  return await response.json();
}

// 3. Detalhe para auditoria
export async function getAdminReceipt(token: string, receiptId: number) {
  const response = await fetch(`${API_URL}/receipt/admin/${receiptId}`, {
    headers: authHeaders(token),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Recebimento não encontrado");
  }

  return await response.json();
}

// 4. Abrir recebimento para um operador
export async function createAdminReceipt(
  token: string,
  payload: {
    user_id: number;
    local: number;
    created_date?: string;
    observations?: string;
  },
) {
  const response = await fetch(`${API_URL}/receipt/admin/`, {
    method: "POST",
    headers: {
      ...authHeaders(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Erro ao criar recebimento");
  }

  return await response.json();
}

// 5. Aprovar / reprovar
export async function approveAdminReceipt(
  token: string,
  receiptId: number,
  approved: boolean,
  observations?: string,
) {
  const response = await fetch(
    `${API_URL}/receipt/admin/${receiptId}/approve`,
    {
      method: "PATCH",
      headers: {
        ...authHeaders(token),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ approved, observations }),
    },
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Erro ao aprovar recebimento");
  }

  return await response.json();
}

// 6. Forçar finalização
export async function forceCompleteAdminReceipt(
  token: string,
  receiptId: number,
  awardPoints = true,
) {
  const response = await fetch(
    `${API_URL}/receipt/admin/${receiptId}/force-complete?award_points=${awardPoints}`,
    {
      method: "PATCH",
      headers: authHeaders(token),
    },
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Erro ao finalizar recebimento");
  }

  return await response.json();
}

// 7. Excluir recebimento
export async function deleteAdminReceipt(token: string, receiptId: number) {
  const response = await fetch(`${API_URL}/receipt/admin/${receiptId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || "Erro ao excluir recebimento");
  }

  return await response.json();
}
```

#### 8.2 Kotlin / Android (Retrofit)

```kotlin
data class AdminReceiptSummary(
    val total_receipts: Int,
    val completed_receipts: Int,
    val pending_receipts: Int,
    val approved_receipts: Int,
    val total_items_received: Int,
    val total_units_received: Double,
    val total_new_products: Int,
    val receipts_by_local: Map<String, Int>
)

data class AdminCreateReceiptRequest(
    val user_id: Int,
    val local: Int,
    val created_date: String? = null,
    val observations: String? = null
)

data class AdminApproveReceiptRequest(
    val approved: Boolean,
    val observations: String? = null
)

interface AdminReceiptApiService {

    @GET("receipt/admin/summary")
    suspend fun getSummary(
        @Query("local") local: Int? = null,
        @Query("start_date") startDate: String? = null,
        @Query("end_date") endDate: String? = null
    ): Response<AdminReceiptSummary>

    @GET("receipt/admin/")
    suspend fun listReceipts(
        @Query("local") local: Int? = null,
        @Query("user_id") userId: Int? = null,
        @Query("completed") completed: Boolean? = null,
        @Query("approved") approved: Boolean? = null,
        @Query("limit") limit: Int = 100,
        @Query("offset") offset: Int = 0
    ): Response<List<AdminReceiptListItem>>

    @GET("receipt/admin/{id}")
    suspend fun getReceipt(
        @Path("id") receiptId: Int
    ): Response<ReceiptRead>

    @POST("receipt/admin/")
    suspend fun createReceipt(
        @Body body: AdminCreateReceiptRequest
    ): Response<ReceiptRead>

    @PATCH("receipt/admin/{id}/approve")
    suspend fun approveReceipt(
        @Path("id") receiptId: Int,
        @Body body: AdminApproveReceiptRequest
    ): Response<ReceiptRead>

    @PATCH("receipt/admin/{id}/force-complete")
    suspend fun forceCompleteReceipt(
        @Path("id") receiptId: Int,
        @Query("award_points") awardPoints: Boolean = true
    ): Response<ReceiptRead>

    @DELETE("receipt/admin/{id}")
    suspend fun deleteReceipt(
        @Path("id") receiptId: Int
    ): Response<DeleteReceiptResponse>
}
```

---

### 9. Regras de Negócio Consolidadas

#### 9.1 Perfil e autorização

- Todas as rotas exigem `admin` verdadeiro na claim do token.
- Um admin pode atuar em qualquer filial e em nome de qualquer operador.
- O operador responsável pelo lote é definido em `POST /receipt/admin/`, não pelo admin logado.

#### 9.2 Criação e operação

- O administrador pode criar mais de um lote aberto para a mesma filial/data. O frontend deve validar/evitar duplicidade operacional.
- O lote criado pelo admin nasce com `completed = false` e `approved = false`.
- A inclusão de produtos continua sendo feita pelas rotas operacionais (`POST /receipt/items` ou `POST /receipt/{receipt_id}/items`), usando o `receipt_id` retornado por esta rota.
- Itens de um lote finalizado só podem ser alterados após reabertura (`PATCH /receipt/{receipt_id}/reopen`, rota operacional) ou por ação administrativa compatível.

#### 9.3 Aprovação

- `approved` é um status de auditoria independente de `completed`.
- Aprovar um lote não o finaliza; finalizar um lote não o aprova.
- A justificativa da auditoria é concatenada às observações do lote com prefixo do admin.

#### 9.4 Finalização forçada e ranking

- A finalização forçada não exige que o lote tenha itens, diferentemente da finalização operacional.
- A pontuação é de **+10 pontos**, ação `Criar recebimento`, código interno `555555`.
- A regra é **1 vez por dia por filial**. Se já houver ponto da mesma ação/filial no dia, não pontua novamente.
- Os pontos são creditados ao operador do lote (`receipt.user_id`).
- Use `award_points=false` quando a finalização for apenas corretiva.

#### 9.5 Exclusão

- A exclusão estorna pontos com `action_id = receipt_id` e `name = "Criar recebimento"`.
- Fotos da baia, da prateleira e da nota fiscal são removidas do disco do servidor.
- A operação é definitiva e registrada em log.

#### 9.6 Auditoria

| Ação administrativa | Ação registrada em `Log` |
| :------------------ | :----------------------- |
| Abrir recebimento   | `Cadastrar`              |
| Aprovar             | `Aprovar Recebimento`    |
| Reprovar            | `Desaprovar Recebimento` |
| Forçar finalização  | `Finalizar`              |
| Excluir             | `Excluir`                |

> A consulta de KPIs, listagem, produtos novos e detalhe **não** gera log, pois são operações de leitura.

---

### 10. Tabela Geral de Erros

| Status | Quando ocorre                                           | Exemplo de `detail`                                                        |
| :----: | :------------------------------------------------------ | :------------------------------------------------------------------------- |
| `401`  | Token ausente, expirado ou inválido.                    | `Token inválido`                                                           |
| `403`  | Usuário autenticado sem perfil admin.                   | `Acesso negado: apenas administradores podem acessar esta funcionalidade.` |
| `404`  | Recebimento inexistente.                                | `Recebimento não encontrado`                                               |
| `404`  | Operador designado inexistente na criação.              | `Usuário designado não encontrado`                                         |
| `400`  | Tentativa de finalizar lote já finalizado.              | `Este recebimento já se encontra finalizado`                               |
| `422`  | Body/query inválidos (validação automática do FastAPI). | Estrutura detalhada de validação.                                          |

---

### 11. Exemplos Rápidos com cURL

```bash
BASE="http://localhost:8000"
TOKEN="<seu_token_jwt>"

# KPIs
curl "$BASE/receipt/admin/summary" -H "Authorization: Bearer $TOKEN"

# Listar abertos da filial 1
curl "$BASE/receipt/admin/?local=1&completed=false" -H "Authorization: Bearer $TOKEN"

# Produtos novos pendentes de cadastro
curl "$BASE/receipt/admin/new-products?limit=100" -H "Authorization: Bearer $TOKEN"

# Detalhe
curl "$BASE/receipt/admin/42" -H "Authorization: Bearer $TOKEN"

# Criar lote para o operador 3 na filial 2
curl -X POST "$BASE/receipt/admin/" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"user_id": 3, "local": 2, "observations": "Carga agendada"}'

# Aprovar
curl -X PATCH "$BASE/receipt/admin/42/approve" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"approved": true, "observations": "Conferido"}'

# Forçar finalização sem pontuar
curl -X PATCH "$BASE/receipt/admin/42/force-complete?award_points=false" \
  -H "Authorization: Bearer $TOKEN"

# Excluir
curl -X DELETE "$BASE/receipt/admin/42" -H "Authorization: Bearer $TOKEN"
```

---

### 12. Como Testar pelo Swagger

1. Suba a API:

   ```bash
   uvicorn main:app --reload
   ```

2. Acesse `http://localhost:8000/docs`.
3. Execute `POST /auth/login` com um usuário `admin = 1`.
4. Copie o `access_token`.
5. Clique em **Authorize** e informe o token (sem a palavra `Bearer`, conforme o campo do Swagger).
6. Abra o grupo **receipt-admin** e teste os endpoints.

---

### 13. Diferenças em Relação às Rotas Operacionais

| Aspecto               | Rota operacional (`/receipt`)    | Rota administrativa (`/receipt/admin`)     |
| :-------------------- | :------------------------------- | :----------------------------------------- |
| Perfil exigido        | Qualquer usuário autenticado     | Apenas `admin = 1`                         |
| Filial                | Padrão: filial do usuário logado | Pode filtrar/atuar em qualquer filial      |
| Operador do lote      | Usuário logado                   | Pode ser qualquer usuário (`user_id`)      |
| Criação de lote       | Cria para o próprio usuário      | Cria para outro operador                   |
| Finalização           | Exige ao menos 1 item            | Pode forçar mesmo sem itens                |
| Aprovação             | Não disponível                   | `approve` / reprovação com justificativa   |
| KPIs e produtos novos | Não disponível                   | Endpoints dedicados                        |
| Exclusão              | Sem restrição de perfil          | Com estorno de pontos e log administrativo |

> Para o fluxo completo do operador (produtos, fotos, baia, prateleira, nota fiscal), consulte `README.md#doc-receipt`.

---

### 14. Observações Finais e Boas Práticas

- **Nunca** exponha o token JWT no frontend sem HTTPS em produção.
- Valide no frontend se o usuário logado possui `admin = 1` antes de exibir o painel administrativo; ainda assim, o backend sempre revalida.
- Use filtros de data e filial para evitar payloads grandes no dashboard.
- A listagem é paginada com `limit` e `offset`; implemente scroll infinito ou paginação explícita.
- Antes de excluir um recebimento, confirme com o usuário: a operação remove arquivos físicos e não possui soft delete.
- Ao forçar a finalização, decida explicitamente se os pontos devem ser concedidos (`award_points`).
- O campo `receipts_by_local` chega com chaves em string no JSON, por limitação de serialização de objetos; converta para número no frontend se necessário.
- Consulte o histórico de auditoria em `GET /logs/` para rastrear as ações administrativas registradas.

---

**Fim da documentação exclusiva da rota `/receipt/admin`.**

---

<a id="doc-approval"></a>

## Parte 7 — README — Aprovação do Administrador (Avarias, Conferências e Tasks)

> **Módulos:** `/damaged`, `/conference`, `/task`
> **Arquivos principais:** `app/models/approval.py`, `app/models/damaged.py`, `app/models/conference.py`, `app/models/task.py`, `app/routers/damaged/admin_damaged.py`, `app/routers/conference/admin_conference.py`, `app/routers/task/admin_create_task.py`, `app/routers/approval_utils.py`
> **Público-alvo:** desenvolvedores Frontend (Web) e Android
> **Backend:** FastAPI + SQLModel (PostgreSQL)

---

### 1. Visão geral

Antes desta mudança, avarias, conferências e tasks eram cadastradas e **pontuavam imediatamente** (`Point_Rank`). Agora **todo cadastro destes três módulos nasce pendente** e só pontua depois que um administrador aprova.

Resumo do novo fluxo:

1. O operador cadastra (avaria, conferência ou responde/gera uma task).
2. O cadastro aparece nas listagens normais com `approval_status = "pending"`.
3. O administrador aprova (`approved`) ou reprova (`rejected`, com motivo obrigatório).
4. **Somente na aprovação** os pontos são creditados no ranking.
5. Se um cadastro aprovado for reprovado depois, os pontos são estornados.

> **Importante:** os pontos de task continuam dependendo também da conclusão da task. Ver [seção 7](#7-regras-de-pontuação).

---

### 2. O que mudou (para integração)

#### 2.1 Campos novos nas respostas

Todos os três módulos agora devolvem:

| Campo              | Tipo                                        | Descrição                                                                |
| :----------------- | :------------------------------------------ | :----------------------------------------------------------------------- |
| `approval_status`  | `"pending"` \| `"approved"` \| `"rejected"` | Situação da aprovação. Novos cadastros = `pending`.                      |
| `rejection_reason` | `string \| null`                            | Motivo digitado pelo admin ao reprovar. `null` quando pendente/aprovado. |
| `approved_by`      | `string \| null`                            | Nome do administrador que decidiu.                                       |
| `approved_at`      | `datetime \| null` (ISO 8601)               | Momento da decisão.                                                      |

Avarias e conferências também passaram a devolver `user_id` (id do operador que cadastrou).

#### 2.2 Novos endpoints administrativos

| Método  | Endpoint                                     | Perfil | Objetivo                                                      |
| :------ | :------------------------------------------- | :----- | :------------------------------------------------------------ |
| `GET`   | `/damaged/admin/?approval_status=&local=`    | admin  | Listar avarias com filtro de aprovação/filial.                |
| `PATCH` | `/damaged/admin/{id}/approve`                | admin  | Aprovar ou reprovar uma avaria.                               |
| `GET`   | `/conference/admin/?approval_status=&local=` | admin  | Listar conferências com filtro de aprovação/filial.           |
| `PATCH` | `/conference/admin/{id}/approve`             | admin  | Aprovar ou reprovar uma conferência.                          |
| `PATCH` | `/task/admin/tasks/{task_id}/approve`        | admin  | Aprovar ou reprovar uma task.                                 |
| `GET`   | `/task/admin/tasks/?approval_status=`        | admin  | A listagem admin existente ganhou o filtro `approval_status`. |

Todos exigem token JWT com a claim `admin` verdadeira. Usuário autenticado sem perfil admin recebe `403`.

#### 2.3 O que **não** mudou

- Os endpoints de criação continuam iguais (`POST /damaged/`, `POST /conference/`, `POST /task/`); nenhum campo novo é enviado pelo operador.
- As listagens operacionais continuam retornando todos os registros — apenas com os campos de status adicionais.
- Rotas de metas semanais, recebimentos e ranking não foram alteradas.

---

### 3. Modelo da decisão

#### 3.1 `ApprovalDecision` (body do PATCH)

```json
{
  "approved": true,
  "rejection_reason": null
}
```

| Campo              | Tipo     |            Obrigatório            | Regra                                                                                    |
| :----------------- | :------- | :-------------------------------: | :--------------------------------------------------------------------------------------- |
| `approved`         | `bool`   |        Não (padrão `true`)        | `true` aprova, `false` reprova.                                                          |
| `rejection_reason` | `string` | **Sim quando `approved = false`** | Texto do motivo. Se vazio/ausente ao reprovar: `400 Motivo da reprovação é obrigatório`. |

Regras da decisão:

- Reprovar **estorna** os pontos já concedidos por aquele cadastro.
- Aprovar novamente um cadastro reprovado concede os pontos de volta (sujeito à regra anti-duplicidade de 5 dias por produto/filial).
- Toda decisão grava log de auditoria (`Aprovar Avaria`, `Reprovar Conferência`, `Aprovar Task`, etc.), incluindo o motivo quando houver.
- Task criada pelo admin (`POST /task/admin/` ou `/task/admin/custom/`) **já nasce aprovada**, porque o próprio admin é o aprovador.

---

### 4. Schemas de resposta

#### 4.1 Avaria — `DamagedProductRead`

```json
{
  "id": 42,
  "product_code": "12414",
  "product_name": "PRODUTO EXEMPLO",
  "quantity": 2.0,
  "cost": 2.5,
  "cost_total": 5.0,
  "created_date": "2026-11-24",
  "shelflife_date": "2026-12-24",
  "damaged_date": "2026-11-24",
  "created_by": "Operador",
  "user_id": 7,
  "type": 1,
  "origin": 1,
  "local": 1,
  "approval_status": "pending",
  "rejection_reason": null,
  "approved_by": null,
  "approved_at": null
}
```

#### 4.2 Conferência — `ConferenceRead`

```json
{
  "id": 15,
  "product_code": "12414",
  "product_name": "PRODUTO EXEMPLO",
  "quantity_system": 10.0,
  "quantity_real": 9.0,
  "diference": -1.0,
  "cost_total": -2.5,
  "date_": "2026-11-24",
  "local": 1,
  "created_date": "2026-11-24",
  "created_by": "Operador",
  "user_id": 7,
  "approval_status": "pending",
  "rejection_reason": null,
  "approved_by": null,
  "approved_at": null
}
```

#### 4.3 Task — `TaskRead` / `AdminTaskRead`

```json
{
  "id": 8,
  "user_id": 7,
  "user_name": "Operador",
  "quantity": 3,
  "completed": true,
  "branch_code": 1,
  "created_date": "2026-11-24",
  "approval_status": "pending",
  "rejection_reason": null,
  "approved_by": null,
  "approved_at": null
}
```

`AdminTaskRead` (usado em `GET /task/admin/tasks/` e no PATCH de aprovação) adiciona:

| Campo             | Tipo  | Descrição                                        |
| :---------------- | :---- | :----------------------------------------------- |
| `items_confirmed` | `int` | Quantos itens já têm `quantity_real` preenchido. |

---

### 5. Endpoints em detalhe

#### 5.1 `GET /damaged/admin/`

**Query params:**

| Parâmetro         | Tipo                                        | Obrigatório | Descrição                                                          |
| :---------------- | :------------------------------------------ | :---------: | :----------------------------------------------------------------- |
| `approval_status` | `"pending"` \| `"approved"` \| `"rejected"` |     Não     | Filtra pela situação. Valor inválido → `400`.                      |
| `local`           | `int`                                       |     Não     | Filtra pela filial.                                                |
| `date1`           | `date` (`YYYY-MM-DD`)                       |     Não     | Data inicial de `damaged_date` (inclusive).                        |
| `date2`           | `date` (`YYYY-MM-DD`)                       |     Não     | Data final de `damaged_date` (inclusive). `date1 > date2` → `400`. |
| `user_id`         | `int`                                       |     Não     | ID do operador que cadastrou.                                      |
| `created_by`      | `string`                                    |     Não     | Nome do operador (busca parcial, sem diferenciar maiúsculas).      |
| `product_code`    | `string`                                    |     Não     | Código do produto (busca parcial).                                 |
| `type`            | `int`                                       |     Não     | Tipo de avaria.                                                    |
| `origin`          | `int`                                       |     Não     | Origem da avaria.                                                  |

**Exemplo:**

```bash
curl "http://localhost:8000/damaged/admin/?approval_status=pending&local=1" \
  -H "Authorization: Bearer <token_admin>"
```

**Resposta `200 OK`:** lista de `DamagedProductRead` (mais recentes primeiro).

---

#### 5.2 `PATCH /damaged/admin/{id}/approve`

**Exemplo (aprovar):**

```bash
curl -X PATCH "http://localhost:8000/damaged/admin/42/approve" \
  -H "Authorization: Bearer <token_admin>" \
  -H "Content-Type: application/json" \
  -d '{"approved": true}'
```

**Exemplo (reprovar):**

```bash
curl -X PATCH "http://localhost:8000/damaged/admin/42/approve" \
  -H "Authorization: Bearer <token_admin>" \
  -H "Content-Type: application/json" \
  -d '{"approved": false, "rejection_reason": "Quantidade divergente da nota fiscal"}'
```

**Resposta `200 OK`:** `DamagedProductRead` atualizado.

**Erros:**

| Status | `detail`                                       |
| :----: | :--------------------------------------------- |
| `403`  | `Apenas administradores podem aprovar avarias` |
| `404`  | `Avaria não encontrada`                        |
| `400`  | `Motivo da reprovação é obrigatório`           |

---

#### 5.3 `GET /conference/admin/`

Mesmos parâmetros de `/damaged/admin/`, com as seguintes diferenças:

| Parâmetro         | Tipo     | Descrição                                                     |
| :---------------- | :------- | :------------------------------------------------------------ |
| `approval_status` | `string` | `pending`, `approved` ou `rejected`.                          |
| `local`           | `int`    | Filial da conferência.                                        |
| `date1` / `date2` | `date`   | Intervalo sobre `date_` (inclusive). `date1 > date2` → `400`. |
| `user_id`         | `int`    | ID do operador que cadastrou.                                 |
| `created_by`      | `string` | Nome do operador (busca parcial).                             |
| `product_code`    | `string` | Código do produto (busca parcial).                            |

Não possui filtro de `type`/`origin` (a conferência não tem esses campos). Retorna lista de `ConferenceRead`, mais recentes primeiro.

#### 5.4 `PATCH /conference/admin/{id}/approve`

Mesmo contrato de body do endpoint de avaria.

**Erros:**

| Status | `detail`                                            |
| :----: | :-------------------------------------------------- |
| `403`  | `Apenas administradores podem aprovar conferências` |
| `404`  | `Conferência não encontrada`                        |
| `400`  | `Motivo da reprovação é obrigatório`                |

---

#### 5.5 `GET /task/admin/tasks/`

**Query params:**

| Parâmetro         | Tipo                                        | Descrição                                                            |
| :---------------- | :------------------------------------------ | :------------------------------------------------------------------- |
| `user_id`         | `int`                                       | Filtra tasks de um operador.                                         |
| `completed`       | `bool`                                      | `true` concluídas / `false` pendentes de resposta.                   |
| `approval_status` | `"pending"` \| `"approved"` \| `"rejected"` | Filtra pela situação de aprovação.                                   |
| `branch_code`     | `int`                                       | Filtra pela filial da task.                                          |
| `date1` / `date2` | `date` (`YYYY-MM-DD`)                       | Intervalo sobre `created_date` (inclusive). `date1 > date2` → `400`. |

**Resposta `200 OK`:** lista de `AdminTaskRead`.

#### 5.6 `PATCH /task/admin/tasks/{task_id}/approve`

```bash
curl -X PATCH "http://localhost:8000/task/admin/tasks/8/approve" \
  -H "Authorization: Bearer <token_admin>" \
  -H "Content-Type: application/json" \
  -d '{"approved": false, "rejection_reason": "Produto conferido na filial errada"}'
```

**Resposta `200 OK`:** `AdminTaskRead` atualizado (com `items_confirmed`).

**Erros:**

| Status | `detail`                                |
| :----: | :-------------------------------------- |
| `403`  | `Only administrators can approve tasks` |
| `404`  | `Task not found`                        |
| `400`  | `Motivo da reprovação é obrigatório`    |

---

### 6. Fluxo completo

```mermaid
sequenceDiagram
    autonumber
    actor Op as Operador (Web/Android)
    participant API as Backend
    actor Admin as Administrador
    participant DB as Banco

    Op->>API: POST /damaged/ (ou /conference/, /task/)
    API->>DB: grava approval_status = 'pending'
    API-->>Op: 200 com approval_status = "pending"
    Note over Op,API: Cadastro aparece na listagem como PENDENTE. Sem pontos.

    Admin->>API: GET /damaged/admin/?approval_status=pending
    API-->>Admin: lista de pendentes

    alt Aprovado
        Admin->>API: PATCH /damaged/admin/{id}/approve {"approved": true}
        API->>DB: status = approved, approved_by/approved_at + Point_Rank
        API-->>Admin: 200 approved
    else Reprovado
        Admin->>API: PATCH .../approve {"approved": false, "rejection_reason": "..."}
        API->>DB: status = rejected + motivo + estorna pontos
        API-->>Admin: 200 rejected
    end

    Op->>API: GET /damaged/ (listagem)
    API-->>Op: item com approval_status e rejection_reason
```

---

### 7. Regras de pontuação

| Módulo             | Ação no ranking            |     Pontos     | Quando é creditado               |
| :----------------- | :------------------------- | :------------: | :------------------------------- |
| Avaria             | `Criar Avaria`             |     **5**      | Aprovação da avaria.             |
| Conferência        | `Criar Conferência`        |     **2**      | Aprovação da conferência.        |
| Task (conclusão)   | `Concluir Task`            |     **5**      | Aprovação **e** task respondida. |
| Task (por produto) | `Conferir produto na task` | **3 por item** | Aprovação **e** task respondida. |

Detalhes importantes:

- **Nada pontua no cadastro.** O ranking só muda na aprovação.
- **Task:** aprovar uma task ainda não respondida não pontua na hora. Quando o operador responder (`PUT /task/items/`), os pontos são liberados se a task já estiver aprovada. Se o operador responder antes, os pontos são liberados no momento da aprovação.
- **Anti-duplicidade:** a regra existente continua valendo — mesmo produto + mesma filial dentro de 5 dias não pontua de novo. Uma aprovação pode, portanto, gerar **0 pontos** legitimamente; isso não é erro.
- **Reprovação estorna** os pontos do cadastro (`Point_Rank` com `action_id` do cadastro é removido).
- **Aprovar novamente** concede os pontos outra vez, respeitando a janela de 5 dias.

---

### 8. Tabela geral de erros

| Status | Quando ocorre                      | Exemplo de `detail`                                                       |
| :----: | :--------------------------------- | :------------------------------------------------------------------------ |
| `400`  | Reprovar sem motivo.               | `Motivo da reprovação é obrigatório`                                      |
| `400`  | Filtro `approval_status` inválido. | `Status de aprovação inválido`                                            |
| `401`  | Token ausente/expirado.            | `Token inválido`                                                          |
| `403`  | Usuário sem `admin = 1`.           | `Apenas administradores podem aprovar avarias`                            |
| `404`  | Cadastro inexistente.              | `Avaria não encontrada` / `Conferência não encontrada` / `Task not found` |

---

### 9. Integração Frontend (TypeScript / fetch)

#### 9.1 Tipos

```typescript
export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface ApprovalInfo {
  approval_status: ApprovalStatus;
  rejection_reason: string | null;
  approved_by: string | null;
  approved_at: string | null; // ISO 8601
}

export interface Damaged extends ApprovalInfo {
  id: number;
  product_code: string;
  product_name: string;
  quantity: number;
  cost: number;
  cost_total: number;
  created_date: string;
  shelflife_date: string;
  damaged_date: string;
  created_by: string;
  user_id: number | null;
  type: number;
  origin: number;
  local: number;
}

export interface Conference extends ApprovalInfo {
  id: number;
  product_code: string;
  product_name: string;
  quantity_system: number;
  quantity_real: number;
  diference: number;
  cost_total: number;
  date_: string;
  local: number;
  created_date: string;
  created_by: string;
  user_id: number | null;
}

export interface TaskItem {
  id: number;
  user_id: number;
  user_name: string;
  quantity: number;
  completed: boolean;
  branch_code: number;
  created_date: string;
  approval_status: ApprovalStatus;
  rejection_reason: string | null;
  approved_by: string | null;
  approved_at: string | null;
  items_confirmed?: number; // somente nas rotas admin
}

export interface ApprovalDecision {
  approved: boolean;
  rejection_reason?: string | null;
}
```

#### 9.2 Funções de API

```typescript
const API_URL = "http://localhost:8000";
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || "Erro na requisição");
  }
  return response.json();
}

// --- Avarias ---
export async function listPendingDamaged(token: string, local?: number) {
  const params = new URLSearchParams({ approval_status: "pending" });
  if (local) params.append("local", String(local));
  return parse<Damaged[]>(
    await fetch(`${API_URL}/damaged/admin/?${params}`, {
      headers: auth(token),
    }),
  );
}

export async function decideDamaged(
  token: string,
  id: number,
  decision: ApprovalDecision,
) {
  return parse<Damaged>(
    await fetch(`${API_URL}/damaged/admin/${id}/approve`, {
      method: "PATCH",
      headers: { ...auth(token), "Content-Type": "application/json" },
      body: JSON.stringify(decision),
    }),
  );
}

// --- Conferências ---
export async function listPendingConferences(token: string, local?: number) {
  const params = new URLSearchParams({ approval_status: "pending" });
  if (local) params.append("local", String(local));
  return parse<Conference[]>(
    await fetch(`${API_URL}/conference/admin/?${params}`, {
      headers: auth(token),
    }),
  );
}

export async function decideConference(
  token: string,
  id: number,
  decision: ApprovalDecision,
) {
  return parse<Conference>(
    await fetch(`${API_URL}/conference/admin/${id}/approve`, {
      method: "PATCH",
      headers: { ...auth(token), "Content-Type": "application/json" },
      body: JSON.stringify(decision),
    }),
  );
}

// --- Tasks ---
export async function listPendingTasks(token: string) {
  return parse<TaskItem[]>(
    await fetch(`${API_URL}/task/admin/tasks/?approval_status=pending`, {
      headers: auth(token),
    }),
  );
}

export async function decideTask(
  token: string,
  taskId: number,
  decision: ApprovalDecision,
) {
  return parse<TaskItem>(
    await fetch(`${API_URL}/task/admin/tasks/${taskId}/approve`, {
      method: "PATCH",
      headers: { ...auth(token), "Content-Type": "application/json" },
      body: JSON.stringify(decision),
    }),
  );
}
```

#### 9.3 Componentes sugeridos

- **Badge de status** nas listagens e detalhes:

| `approval_status` | Rótulo    | Cor sugerida  |
| :---------------- | :-------- | :------------ |
| `pending`         | Pendente  | amarelo/âmbar |
| `approved`        | Aprovado  | verde         |
| `rejected`        | Reprovado | vermelho      |

- **Modal de reprovação** com textarea obrigatório (botão confirmar desabilitado com motivo vazio), enviando `{ approved: false, rejection_reason }`.
- **Somente admin** vê os botões Aprovar/Reprovar (`user.admin` da claim do token).
- No card do operador, exibir `rejection_reason` quando `approval_status === "rejected"`.
- As listagens do operador (`GET /damaged/`, `/conference/`, `/task/`) **já retornam** todos os cadastros; basta renderizar o badge e não esconder pendentes.

---

### 10. Integração Android (Kotlin / Retrofit)

#### 10.1 Data classes

```kotlin
enum class ApprovalStatus {
    @SerializedName("pending") PENDING,
    @SerializedName("approved") APPROVED,
    @SerializedName("rejected") REJECTED,
}

data class ApprovalDecision(
    val approved: Boolean,
    @SerializedName("rejection_reason") val rejectionReason: String? = null
)

data class Damaged(
    val id: Int,
    @SerializedName("product_code") val productCode: String,
    @SerializedName("product_name") val productName: String,
    val quantity: Double,
    val cost: Double,
    @SerializedName("cost_total") val costTotal: Double,
    @SerializedName("created_date") val createdDate: String,
    @SerializedName("shelflife_date") val shelflifeDate: String,
    @SerializedName("damaged_date") val damagedDate: String,
    @SerializedName("created_by") val createdBy: String,
    @SerializedName("user_id") val userId: Int? = null,
    val type: Int,
    val origin: Int,
    val local: Int,
    @SerializedName("approval_status") val approvalStatus: ApprovalStatus,
    @SerializedName("rejection_reason") val rejectionReason: String? = null,
    @SerializedName("approved_by") val approvedBy: String? = null,
    @SerializedName("approved_at") val approvedAt: String? = null
)

data class Conference(
    val id: Int,
    @SerializedName("product_code") val productCode: String,
    @SerializedName("product_name") val productName: String,
    @SerializedName("quantity_system") val quantitySystem: Double,
    @SerializedName("quantity_real") val quantityReal: Double,
    val diference: Double,
    @SerializedName("cost_total") val costTotal: Double,
    @SerializedName("date_") val date: String,
    val local: Int,
    @SerializedName("created_date") val createdDate: String,
    @SerializedName("created_by") val createdBy: String,
    @SerializedName("user_id") val userId: Int? = null,
    @SerializedName("approval_status") val approvalStatus: ApprovalStatus,
    @SerializedName("rejection_reason") val rejectionReason: String? = null,
    @SerializedName("approved_by") val approvedBy: String? = null,
    @SerializedName("approved_at") val approvedAt: String? = null
)

data class TaskSummary(
    val id: Int,
    @SerializedName("user_id") val userId: Int,
    @SerializedName("user_name") val userName: String,
    val quantity: Int,
    val completed: Boolean,
    @SerializedName("branch_code") val branchCode: Int,
    @SerializedName("created_date") val createdDate: String,
    @SerializedName("approval_status") val approvalStatus: ApprovalStatus,
    @SerializedName("rejection_reason") val rejectionReason: String? = null,
    @SerializedName("approved_by") val approvedBy: String? = null,
    @SerializedName("approved_at") val approvedAt: String? = null,
    @SerializedName("items_confirmed") val itemsConfirmed: Int = 0
)
```

#### 10.2 Interface Retrofit

```kotlin
interface ApprovalApiService {

    // Avarias
    @GET("damaged/admin/")
    suspend fun listPendingDamaged(
        @Query("approval_status") status: String = "pending",
        @Query("local") local: Int? = null
    ): Response<List<Damaged>>

    @PATCH("damaged/admin/{id}/approve")
    suspend fun decideDamaged(
        @Path("id") id: Int,
        @Body decision: ApprovalDecision
    ): Response<Damaged>

    // Conferências
    @GET("conference/admin/")
    suspend fun listPendingConferences(
        @Query("approval_status") status: String = "pending",
        @Query("local") local: Int? = null
    ): Response<List<Conference>>

    @PATCH("conference/admin/{id}/approve")
    suspend fun decideConference(
        @Path("id") id: Int,
        @Body decision: ApprovalDecision
    ): Response<Conference>

    // Tasks
    @GET("task/admin/tasks/")
    suspend fun listPendingTasks(
        @Query("approval_status") status: String = "pending",
        @Query("user_id") userId: Int? = null,
        @Query("completed") completed: Boolean? = null
    ): Response<List<TaskSummary>>

    @PATCH("task/admin/tasks/{id}/approve")
    suspend fun decideTask(
        @Path("id") taskId: Int,
        @Body decision: ApprovalDecision
    ): Response<TaskSummary>
}
```

#### 10.3 Boas práticas no app

1. **Enum tolerante:** use `@SerializedName` e mantenha um fallback para valores desconhecidos (`PENDING`) para evitar crash em versões antigas do app.
2. **Reprovação:** valide no app que `rejectionReason` não está em branco antes de habilitar o envio; o backend também recusa com `400`.
3. **Controle de acesso:** só exiba o fluxo de aprovação quando `admin == 1` na claim do token; ainda assim trate `403` como sessão sem permissão.
4. **Listagens do operador:** continuam vindo completas. Mostre o badge de status e o motivo da reprovação no detalhe.
5. **Pontos:** não atualize o ranking local após o cadastro. Atualize após a aprovação (ou ao abrir a tela de ranking).
6. **Reenvio da decisão:** os endpoints de aprovação são idempotentes para o mesmo cadastro; repetir a chamada não duplica pontos.

---

### 11. Compatibilidade e migração

- Colunas novas: `approval_status`, `rejection_reason`, `approved_by`, `approved_at` nas tabelas `damagedproduct`, `conference` e `task`; `user_id` em `damagedproduct` e `conference`.
- A API aplica a migração automaticamente na inicialização (`app/database/migrations.py`, chamado em `main.py`) de forma idempotente.
- Para rodar manualmente no PostgreSQL: `sql/migration_approval_damaged_conference_task.sql`.
- **Registros antigos** recebem `approval_status = 'approved'`, pois foram criados antes da exigência de aprovação — não perdem pontos nem somem das listagens.
- Todos os campos novos são aditivos: clientes que ainda não os conhecem continuam funcionando (apenas não exibem o status).
- Campos novos podem vir `null` (`rejection_reason`, `approved_by`, `approved_at`) — trate como nulos no front e no app.

---

### 12. Checklist de implementação

#### Frontend Web

- [ ] Adicionar `approval_status`, `rejection_reason`, `approved_by`, `approved_at` aos tipos/interfaces.
- [ ] Exibir badge de status nas listagens de avarias, conferências e tasks.
- [ ] Criar telas/abas administrativas de pendentes usando os endpoints `/admin/`.
- [ ] Implementar modal de reprovação com motivo obrigatório.
- [ ] Exibir motivo da reprovação para o operador no detalhe do cadastro.
- [ ] Esconder ações administrativas para `admin = 0`.
- [ ] Atualizar o ranking após aprovação (os pontos não aparecem mais no cadastro).

#### Android

- [ ] Adicionar campos e o enum `ApprovalStatus` nas data classes.
- [ ] Criar chamadas Retrofit para os quatro endpoints de decisão/listagem.
- [ ] Validar motivo obrigatório na reprovação.
- [ ] Exibir badge e motivo da reprovação.
- [ ] Restringir o fluxo de aprovação a usuários admin.
- [ ] Tratar `403`, `404` e `400` com mensagens claras.

---

### 13. Exemplos rápidos (cURL)

```bash
BASE="http://localhost:8000"
TOKEN="<token_de_um_admin>"

# Pendentes
curl "$BASE/damaged/admin/?approval_status=pending" -H "Authorization: Bearer $TOKEN"
curl "$BASE/conference/admin/?approval_status=pending" -H "Authorization: Bearer $TOKEN"
curl "$BASE/task/admin/tasks/?approval_status=pending" -H "Authorization: Bearer $TOKEN"

# Aprovar
curl -X PATCH "$BASE/damaged/admin/42/approve" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"approved": true}'

# Reprovar (motivo obrigatório)
curl -X PATCH "$BASE/conference/admin/15/approve" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"approved": false, "rejection_reason": "Divergência não justificada"}'

# Task
curl -X PATCH "$BASE/task/admin/tasks/8/approve" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"approved": true}'
```

---

### 14. Observações finais

- As rotas de **metas semanais** (`GET /target/conference/weekly/{month}` e `GET /target/admin/conference/weekly/{month}`) contam **somente conferências e tasks aprovadas**. Pendentes e reprovadas são ignoradas pelo operador e pelo admin.
- O ranking (`GET /rank/`) só reflete os pontos depois da aprovação.
- Para auditoria, consulte `GET /logs/`: cada decisão registra a ação `Aprovar ...` / `Reprovar ...`, o administrador responsável e o motivo quando houver.
- Em caso de dúvida sobre o fluxo operacional de cada módulo, consulte também `README.md#doc-api`, `README.md#doc-task` e `README.md#doc-receipt`.

---

<a id="doc-high-value"></a>

## Parte 8 — README — Alerta de Valor Alto e Separador Decimal (Avarias, Conferências e Tasks)

> **Módulos:** `POST /damaged/`, `POST /conference/`, `PUT /task/items/`
> **Arquivos principais:** `app/core/value_guard.py`, `app/core/config.py`, `app/models/damaged.py`, `app/models/conference.py`, `app/routers/damaged/create_damaged.py`, `app/routers/conference/create_conference.py`, `app/routers/task/edit_task.py`
> **Público-alvo:** desenvolvedores Frontend (Web) e Android
> **Backend:** FastAPI + SQLModel (PostgreSQL)

---

### 1. Visão geral

Os três cadastros que informam **quantidade** (avaria, conferência e resposta de task) agora têm duas proteções contra erro de digitação:

| #   | Proteção                          | O que faz                                                                                                                                  | Status                          |
| :-- | :-------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| 1   | **Separador decimal obrigatório** | Quantidade enviada como **texto** só é aceita com **vírgula** (`"12,5"`). Qualquer texto com ponto — inclusive `"1.000"` — é **recusado**. | `422 INVALID_DECIMAL_SEPARATOR` |
| 2   | **Alerta de valor alto**          | Calcula `total =                                                                                                                           | quantidade                      | × custo unitário` e **recusa** o cadastro quando o total é alto (ou a quantidade é muito maior que a do sistema). O cliente reenvia com confirmação explícita. | `422 HIGH_VALUE_ALERT` |

Nada muda no cálculo gravado no banco (`cost`, `cost_total`, `diference`). As proteções são **apenas de validação de entrada** e são **aditivas**: payloads numéricos antigos continuam funcionando.

> **Importante:** os dois `422` são **esperados** e fazem parte do fluxo normal. Não trate como erro de servidor: o primeiro pede correção do campo; o segundo abre o modal de confirmação.

---

### 2. Regra 1 — vírgula como separador decimal

#### 2.1 O que é aceito

| Entrada (`quantity`) | Resultado |
| :------------------- | :-------- |
| `1000` (número JSON) | `1000` ✅ |
| `12.5` (número JSON) | `12.5` ✅ |
| `"1000"` (texto)     | `1000` ✅ |
| `"12,5"` (texto)     | `12.5` ✅ |
| `"0,5"` (texto)      | `0.5` ✅  |

#### 2.2 O que é recusado

| Entrada (`quantity`)                     | Resposta                        |
| :--------------------------------------- | :------------------------------ |
| `"1.000"` (texto)                        | `422 INVALID_DECIMAL_SEPARATOR` |
| `"12.5"` (texto)                         | `422 INVALID_DECIMAL_SEPARATOR` |
| `"1.000,50"` (texto)                     | `422 INVALID_DECIMAL_SEPARATOR` |
| `"abc"`, `""` inválido, `NaN`/`Infinity` | `422 INVALID_QUANTITY`          |

**Por que:** `"1.000"` é ambíguo — um cliente pode ler como `1` e outro como `1000`. Recusando o ponto no texto, o operador é obrigado a digitar `1000` (mil) ou `1,0` (um). Números JSON (`12.5`) não têm essa ambiguidade e continuam aceitos.

Campos afetados:

| Endpoint            | Campos validados                                  |
| :------------------ | :------------------------------------------------ |
| `POST /damaged/`    | `quantity`                                        |
| `POST /conference/` | `quantity_system`, `quantity_real`                |
| `PUT /task/items/`  | `quantity_system`, `quantity_real` (de cada item) |

#### 2.3 Payload de erro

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

### 3. Regra 2 — alerta de valor alto

#### 3.1 Como o valor é calculado

```
total = |quantidade| × custo_unitário_do_produto
```

O **custo unitário é sempre `productv2.price`** — o mesmo preço usado para gravar `cost`/`cost_total`. Cada endpoint usa a quantidade que realmente gera impacto financeiro:

| Endpoint            | Quantidade usada no alerta                       | Quantidade de referência                 | Contexto (`context`) |
| :------------------ | :----------------------------------------------- | :--------------------------------------- | :------------------- |
| `POST /damaged/`    | `quantity`                                       | — (avaria não tem quantidade de sistema) | `"damaged"`          |
| `POST /conference/` | `diference` = `quantity_real - quantity_system`  | `quantity_system`                        | `"conference"`       |
| `PUT /task/items/`  | `difference` = `quantity_real - quantity_system` | `quantity_system`                        | `"task_item"`        |

O sinal é ignorado no alerta (`|quantidade|`), então diferenças negativas alertam igual.

#### 3.2 Quando dispara

Dispara se **qualquer** uma das regras for verdadeira:

| Regra (`rules`)                     | Condição                              | Padrão         |
| :---------------------------------- | :------------------------------------ | :------------- | --------------------------------------------------------------------------------------- | ------------------------------- |
| `TOTAL_ALTO`                        | `total >= HIGH_VALUE_TOTAL_THRESHOLD` | `R$ 10.000,00` |
| `QUANTIDADE_MUITO_ACIMA_DO_SISTEMA` | `                                     | quantidade     | >= quantidade_sistema × HIGH_VALUE_QUANTITY_FACTOR`**e**`total >= HIGH_VALUE_MIN_TOTAL` | fator `100`, mínimo `R$ 100,00` |
| `DIVERGENCIA_ALTA`                  | (somente conferência) `               | diferença      | > HIGH_VALUE_DIFFERENCE_THRESHOLD`                                                      | `100` unidades                  |

A segunda regra só existe para conferência e task item (que têm `quantity_system`) e nunca dispara quando a quantidade do sistema é `0` — nesse caso vale só a regra do total.

Limites configuráveis por variável de ambiente (sem deploy de código):

| Variável                          | Padrão  | Efeito                                                                            |
| :-------------------------------- | :------ | :-------------------------------------------------------------------------------- |
| `HIGH_VALUE_TOTAL_THRESHOLD`      | `10000` | Valor total (R$) que dispara o alerta.                                            |
| `HIGH_VALUE_QUANTITY_FACTOR`      | `100`   | Quantas vezes a quantidade do sistema ainda é considerada normal.                 |
| `HIGH_VALUE_MIN_TOTAL`            | `100`   | Valor mínimo (R$) para a regra da quantidade do sistema.                          |
| `HIGH_VALUE_DIFFERENCE_THRESHOLD` | `100`   | (Conferência) divergência em unidades que dispara o alerta baseado na quantidade. |

#### 3.3 Exemplos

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

#### 3.4 Campos do payload de alerta

| Campo                 | Tipo                                           | Descrição                                                                                                                                                                |
| :-------------------- | :--------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `code`                | `"HIGH_VALUE_ALERT"`                           | Identificador do alerta.                                                                                                                                                 |
| `context`             | `"damaged"` \| `"conference"` \| `"task_item"` | Módulo que disparou (use para o texto do modal).                                                                                                                         |
| `message`             | `string`                                       | Mensagem pronta para exibir ao operador.                                                                                                                                 |
| `rules`               | `string[]`                                     | `TOTAL_ALTO` e/ou `QUANTIDADE_MUITO_ACIMA_DO_SISTEMA`.                                                                                                                   |
| `quantity`            | `number`                                       | Quantidade usada no cálculo (valor absoluto).                                                                                                                            |
| `unit_cost`           | `number`                                       | Preço unitário do produto.                                                                                                                                               |
| `total`               | `number`                                       | `quantity × unit_cost`.                                                                                                                                                  |
| `total_formatted`     | `string`                                       | Total já formatado (`"R$ 12.000,00"`).                                                                                                                                   |
| `unit_cost_formatted` | `string`                                       | Preço unitário formatado (`"R$ 12,00"`).                                                                                                                                 |
| `limit_total`         | `number`                                       | Limite configurado que foi ultrapassado.                                                                                                                                 |
| `quantity_factor`     | `number`                                       | Fator configurado da regra de quantidade.                                                                                                                                |
| `difference_limit`    | `number \| null`                               | (Conferência) limite de divergência em unidades que dispara `DIVERGENCIA_ALTA`.                                                                                          |
| `reference_quantity`  | `number \| null`                               | Quantidade do sistema, quando existir.                                                                                                                                   |
| `suggested_quantity`  | `number \| null`                               | Sugestão de correção (`quantidade / 1000`) quando a quantidade é múltipla de 1000; senão `null`. **Nunca aplique automaticamente** — apenas ofereça como botão no modal. |
| `confirm_field`       | `"confirm_high_value"`                         | Nome do campo usado para confirmar.                                                                                                                                      |

---

### 4. Confirmação (`confirm_high_value`)

O cadastro só é gravado depois de uma confirmação explícita. A forma de enviar muda por endpoint:

| Endpoint            | Onde vai `confirm_high_value`         |
| :------------------ | :------------------------------------ |
| `POST /damaged/`    | **Body** (junto aos demais campos)    |
| `POST /conference/` | **Body** (junto aos demais campos)    |
| `PUT /task/items/`  | **Query string** (o body é uma lista) |

```http
PUT /task/items/?confirm_high_value=true
```

Sem a confirmação, a resposta é `422` e **nada é gravado** (nem registro, nem verificação de produto, nem pontos).

> O campo `confirm_high_value` **não** é gravado no banco e **não** aparece nas respostas de sucesso.

---

### 5. Exemplos de chamada

#### 5.1 Avaria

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

#### 5.2 Conferência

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

#### 5.3 Task item

```bash
curl -X PUT "http://localhost:8000/task/items/?confirm_high_value=true" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '[{"id": 1, "quantity_system": "10", "quantity_real": "9,5"}]'
```

#### 5.4 Requisição inválida (ponto no texto)

```bash
curl -X POST "http://localhost:8000/damaged/" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"product_code":"12414","quantity":"1.000","damaged_date":"2026-12-04","shelflife_date":"2026-12-31","type":1,"origin":1,"local":1}'
# -> 422 INVALID_DECIMAL_SEPARATOR
```

---

### 6. Integração Frontend (TypeScript)

#### 6.1 Tipos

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

#### 6.2 Tratamento de erro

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
      typeof body?.detail === "string" ? body.detail : "Erro na requisição",
    );
  }
  return response.json();
}
```

#### 6.3 Fluxo de cadastro com confirmação

```typescript
export async function createDamaged(
  token: string,
  payload: DamagedFormPayload,
  confirmed = false,
): Promise<Damaged> {
  return parse<Damaged>(
    await fetch(`${API_URL}/damaged/`, {
      method: "POST",
      headers: { ...auth(token), "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        confirm_high_value: confirmed,
      }),
    }),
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

#### 6.4 Task item

```typescript
export async function updateTaskItems(
  token: string,
  items: TaskItemAnswer[],
  confirmed = false,
): Promise<UpdateTaskItemsResponse> {
  const query = confirmed ? "?confirm_high_value=true" : "";
  return parse<UpdateTaskItemsResponse>(
    await fetch(`${API_URL}/task/items/${query}`, {
      method: "PUT",
      headers: { ...auth(token), "Content-Type": "application/json" },
      body: JSON.stringify(items),
    }),
  );
}
```

---

### 7. Recomendações de UI

#### 7.1 Campo de quantidade

1. Use `inputmode="decimal"` (Web) / `KeyboardType.Decimal` (Android) e **máscara de vírgula** para o usuário nunca digitar ponto.
2. Formate para exibição com `Intl.NumberFormat("pt-BR")` e converta para string com vírgula ao enviar:

```typescript
const toApiQuantity = (value: string) =>
  value.replace(/\./g, "").replace(",", "."); // "-"
```

3. Se preferir enviar **número** no JSON (ex.: `12.5`), envie como número, nunca como texto com ponto:

```typescript
const toApiNumber = (raw: string) =>
  Number(raw.replace(/\./g, "").replace(",", "."));
```

4. Bloqueie o envio quando o campo contiver ponto **no texto** e mostre a dica abaixo do campo: “Use vírgula para decimais (ex.: 12,5)”.
5. Exiba ao lado do campo o custo estimado: `quantidade × preço unitário`, usando o `price` vindo de `GET /v2/products/...` / busca de produto. Isso dá feedback antes do `422`.

#### 7.2 Modal de confirmação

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

| `context`    | Título sugerido                               | Texto extra                |
| :----------- | :-------------------------------------------- | :------------------------- |
| `damaged`    | “Confirmar avaria com valor alto?”            | —                          |
| `conference` | “Confirmar conferência com divergência alta?” | “Quantidade do sistema: X” |
| `task_item`  | “Confirmar item com divergência alta?”        | “Quantidade do sistema: X” |

#### 7.3 Mensagens

- `INVALID_DECIMAL_SEPARATOR` → “Use vírgula como separador decimal (ex.: 12,5). Não use ponto.”
- `INVALID_QUANTITY` → “Informe uma quantidade numérica válida.”
- `HIGH_VALUE_ALERT` → exibir `message` dentro do modal; em telas pequenas, use `total_formatted` como destaque.

---

### 8. Integração Android (Kotlin / Retrofit)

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

### 9. Tabela de erros

| Status | `detail.code`               | Quando ocorre                                               | Ação do frontend                                         |
| :----: | :-------------------------- | :---------------------------------------------------------- | :------------------------------------------------------- |
| `422`  | `INVALID_DECIMAL_SEPARATOR` | Texto com ponto (`"1.000"`, `"12.5"`).                      | Focar o campo, mensagem de vírgula.                      |
| `422`  | `INVALID_QUANTITY`          | Texto não numérico / vazio quando obrigatório / não finito. | Focar o campo, mensagem genérica.                        |
| `422`  | `HIGH_VALUE_ALERT`          | Total acima do limite ou quantidade muito acima do sistema. | Modal de confirmação; reenviar com `confirm_high_value`. |
| `422`  | _(array do Pydantic)_       | Campo obrigatório ausente, data/枚举 inválidos.             | Validação padrão do formulário.                          |
| `404`  | `"Produto não encontrado"`  | Código de produto inexistente.                              | Avisar e voltar ao campo de produto.                     |
| `403`  | string                      | Item de task de outro usuário.                              | Mensagem de permissão.                                   |

---

### 10. Checklist de implementação

#### Frontend Web

- [ ] Máscara/teclado decimal com vírgula nos campos `quantity`, `quantity_system`, `quantity_real`.
- [ ] Converter texto para número antes de enviar **ou** enviar número (nunca texto com ponto).
- [ ] Tratar `422` com `detail` objeto (`code`, `message`, `field`).
- [ ] Modal de confirmação usando `total_formatted`, `unit_cost_formatted`, `reference_quantity` e `suggested_quantity`.
- [ ] Reenviar com `confirm_high_value: true` (body em avaria/conferência, query em task item).
- [ ] Exibir prévia de `quantidade × preço unitário` no formulário.
- [ ] Resetar a confirmação quando o operador alterar a quantidade.

#### Android

- [ ] `KeyboardType.Decimal` + `NumberFormat` pt-BR.
- [ ] `confirm_high_value` no body (`DamagedCreateBody`, `ConferenceCreateBody`) e como `@Query` em `PUT /task/items/`.
- [ ] `AlertDialog` de confirmação com os campos formatados do payload.
- [ ] Tratar `INVALID_DECIMAL_SEPARATOR`, `INVALID_QUANTITY` e `HIGH_VALUE_ALERT`.

---

### 11. Configuração e compatibilidade

- Limites via ambiente (padrões entre parênteses): `HIGH_VALUE_TOTAL_THRESHOLD` (`10000`), `HIGH_VALUE_QUANTITY_FACTOR` (`100`), `HIGH_VALUE_MIN_TOTAL` (`100`).
- Não há migração de banco: nenhum campo novo é persistido.
- Clientes antigos que enviam **números** continuam funcionando; somente textos com ponto passam a receber `422`, e cadastros acima do limite passam a exigir `confirm_high_value`.
- A validação fica em `app/core/value_guard.py` (`parse_quantity`, `evaluate_high_value`, `ensure_not_high_value`) e é compartilhada pelos três módulos.
- Para o detalhamento de cada módulo, consulte também `README.md#doc-api`, `README.md#doc-task` e `README.md#doc-approval`.

---

<a id="doc-erp"></a>

## Parte 9 — ERP Crosscheck — verificação cruzada com JSON do ERP

### O que foi implementado

Feature de verificação cruzada entre os registros do sistema (conferências, tasks e avarias) e os JSON exportados do ERP principal. Ao aprovar um registro, o sistema detecta se o produto foi ajustado no estoque (JSON de ajuste) ou movimentado como avaria (JSON de avaria) com a **mesma quantidade** (tolerância de 10%) dentro da janela de datas configurada (`ERP_MATCH_WINDOW_DAYS`, padrão 2 dias) em torno da data do registro.

A lógica de carregamento dos arquivos, aplicação do resultado e gravação dos matches foi centralizada em um único serviço (`service.py`), usado tanto pelas aprovações (conferência, avaria e task) quanto pela rota `POST /external/erp/json/apply`. Antes existiam três cópias divergentes da mesma lógica.

### Arquivos criados

| Arquivo                                             | Responsabilidade                                                                                                                                                                                                  |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/models/erp_json_file.py`                       | Modelo `ERPJsonFile` — controle dos arquivos JSON ingeridos (id, filename, content_hash, erp_type, filedata, imported_at)                                                                                         |
| `app/models/erpcrosscheckmatch.py`                  | Modelo `ERPCrosscheckMatch` — registro de cada cruzamento encontrado (record_id, record_type, match_type, product_code, product_name, num_mov, dt_mov, quantity, cost_unit, cod_filial, erp_local, match_date)    |
| `app/routers/external/erp_crosscheck/parsers.py`    | Parsers para JSON de ajuste e avaria: parse de data (`dd/MM/yyyy` e ISO `yyyy-MM-dd`), números JSON nativos e strings pt-BR, estruturas `ERPAdjustmentLine` e `ERPAvariaItem`                                     |
| `app/routers/external/erp_crosscheck/crosscheck.py` | Lógica pura e reutilizável de cruzamento: `find_erp_adjustment_matches`, `find_erp_avaria_matches`, `CrosscheckMatch`, `date_matches`, `product_code_key`, `local_key`, ordenação determinística dos matches      |
| `app/routers/external/erp_crosscheck/service.py`    | **Serviço compartilhado**: loaders (`load_adjustments`, `load_avarias`), `apply_match`, `clear_match`, `save_match` (idempotente), `task_item_context`, `task_item_verification_date`, `reset_pending_crosscheck` |
| `app/routers/external/erp_crosscheck/router.py`     | Router com rotas de upload/GET/DELETE do JSON, aplicação do cruzamento, consulta de matches                                                                                                                       |
| `app/database/migrations.py`                        | Funções `ensure_approval_columns` e `ensure_erp_crosscheck_columns` — adicionam colunas de aprovação/ERP e criam as tabelas `ERPJsonFile` e `ERPCrosscheckMatch`                                                  |

### Rotas adicionadas

Todas as rotas têm o prefixo `/external/erp/json` e exigem autenticação via Bearer token (`Authorization: Bearer <access_token>`). Além disso, **todas exigem usuário administrador** (`admin = 1`); usuários comuns recebem **403**.

| Método   | Rota                                 | Descrição                                                           | Admin |
| -------- | ------------------------------------ | ------------------------------------------------------------------- | ----- |
| `POST`   | `/external/erp/json/upload`          | Ingere um JSON de ajuste ou avaria                                  | Sim   |
| `GET`    | `/external/erp/json/files`           | Lista os arquivos ingeridos                                         | Sim   |
| `DELETE` | `/external/erp/json/files/{file_id}` | Remove um arquivo ingerido                                          | Sim   |
| `POST`   | `/external/erp/json/apply`           | Limpa e reaplica o cruzamento (pendentes + itens de task aprovados) | Sim   |
| `GET`    | `/external/erp/json/matches`         | Consulta os matches de um registro                                  | Sim   |

#### Códigos de erro comuns

| Código | Quando ocorre                                                                                 |
| ------ | --------------------------------------------------------------------------------------------- |
| `401`  | Token ausente, inválido ou expirado                                                           |
| `403`  | Usuário autenticado, mas não é administrador                                                  |
| `400`  | Parâmetro/arquivo inválido (JSON inválido, data inválida, `erp_type` inválido, arquivo vazio) |
| `404`  | Arquivo ERP não encontrado no `DELETE`                                                        |
| `422`  | Parâmetro obrigatório ausente ou com tipo incorreto (validação automática do FastAPI)         |

---

#### POST `/external/erp/json/upload`

Ingere um JSON exportado do ERP e grava o conteúdo bruto no banco.

**Content-Type:** `multipart/form-data`

**Campos do formulário:**

| Campo      | Tipo    | Obrigatório | Descrição                                                                                                                                    |
| ---------- | ------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `file`     | arquivo | Sim         | Conteúdo do JSON exportado do ERP.                                                                                                           |
| `erp_type` | string  | Não         | `ajuste` ou `avaria`. Quando omitido, o tipo é inferido pelo nome do arquivo (`avaria`/`transf` → avaria; `ajust`/`mov`/`estoque` → ajuste). |

**Comportamento:**

- O JSON é decodificado (UTF-8 ou Latin-1) e validado antes de ser gravado.
- JSON inválido, estrutura inesperada ou data inválida retornam **400** com a mensagem do erro.
- Conteúdo idêntico (mesmo hash SHA-256) não é ingerido duas vezes; nesse caso retorna o arquivo existente com `duplicate: true`.
- Um registro de log (`Log`) é criado para cada upload bem-sucedido.

**Exemplo de requisição:**

```bash
curl -X POST "http://localhost:8000/external/erp/json/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@Ajustes.json" \
  -F "erp_type=ajuste"
```

**Resposta de sucesso (200):**

```json
{
  "message": "JSON ingerido com sucesso",
  "file_id": 12,
  "erp_type": "ajuste",
  "imported_at": "2026-11-25T15:33:46.889123+00:00",
  "duplicate": false
}
```

**Resposta para conteúdo duplicado (200):**

```json
{
  "message": "Arquivo já ingerido (conteúdo idêntico)",
  "file_id": 12,
  "erp_type": "ajuste",
  "imported_at": "2026-11-25T15:33:46.889123+00:00",
  "duplicate": true
}
```

**Erros:**

```json
{ "detail": "Arquivo vazio" }
{ "detail": "JSON inválido: Expecting value: line 1 column 1 (char 0)" }
{ "detail": "erp_type deve ser 'ajuste' ou 'avaria'" }
{ "detail": "JSON de ajuste inválido: Invalid isoformat string: 'data-invalida'" }
```

---

#### GET `/external/erp/json/files`

Lista os arquivos JSON do ERP já ingeridos, do mais recente para o mais antigo.

**Parâmetros:** nenhum.

**Exemplo de requisição:**

```bash
curl "http://localhost:8000/external/erp/json/files" \
  -H "Authorization: Bearer $TOKEN"
```

**Resposta de sucesso (200):**

```json
[
  {
    "file_id": 12,
    "filename": "Ajustes.json",
    "erp_type": "ajuste",
    "content_hash": "9f2c1a...e7",
    "imported_at": "2026-11-25T15:33:46.889123+00:00"
  },
  {
    "file_id": 11,
    "filename": "REVENDA - AVARIA.json",
    "erp_type": "avaria",
    "content_hash": "4a7b0d...c1",
    "imported_at": "2026-11-24T09:10:02.123456+00:00"
  }
]
```

Retorna lista vazia (`[]`) quando nenhum arquivo foi ingerido. Não há paginação.

---

#### DELETE `/external/erp/json/files/{file_id}`

Remove um arquivo ingerido do banco (remove apenas o registro/referência, não um arquivo em disco).

**Parâmetro de rota:**

| Parâmetro | Tipo    | Descrição                                    |
| --------- | ------- | -------------------------------------------- |
| `file_id` | inteiro | ID retornado no upload ou pelo `GET /files`. |

**Comportamento:**

- Após remover o arquivo, o cruzamento é **recalculado do zero** (`reset_pending_crosscheck` + nova aplicação): conferências/avarias pendentes e itens de task pendentes ou já aprovados. Assim nenhum match fica órfão do arquivo removido.
- Se o arquivo removido era o único de um tipo, os matches daquele tipo deixam de existir e os campos `erp_*` correspondentes são zerados.
- Um registro de log (`Log`) é criado para a remoção.

**Exemplo de requisição:**

```bash
curl -X DELETE "http://localhost:8000/external/erp/json/files/12" \
  -H "Authorization: Bearer $TOKEN"
```

**Resposta de sucesso (200):**

```json
{
  "message": "Arquivo removido",
  "file_id": 12
}
```

**Erro (404):**

```json
{ "detail": "Arquivo ERP não encontrado" }
```

---

#### POST `/external/erp/json/apply`

Limpa e reaplica o cruzamento ERP em:

- conferências e avarias com `approval_status = pending`;
- itens de task de tasks `pending` **ou** `approved` (permite preencher itens antigos, aprovados antes da correção).

Tasks reprovadas não entram no cruzamento.

**Parâmetros:** nenhum (corpo vazio).

**Comportamento:**

1. `reset_pending_crosscheck`: zera os campos `erp_*` e remove os registros de `ERPCrosscheckMatch` dos registros citados acima.
2. Se não há nenhum arquivo ERP ingerido, retorna sem aplicar nada (todos ficam limpos).
3. Carrega e parseia todos os arquivos (`load_adjustments` / `load_avarias`).
4. Para cada registro, calcula o melhor match e grava os campos `erp_*` + o registro em `ERPCrosscheckMatch`.

Por ser um recálculo do zero, chamar `/apply` várias vezes **não duplica** matches, e remover todos os arquivos limpa todos os resultados. Um registro de log (`Log`) é criado a cada chamada.

**Exemplo de requisição:**

```bash
curl -X POST "http://localhost:8000/external/erp/json/apply" \
  -H "Authorization: Bearer $TOKEN"
```

**Resposta de sucesso (200):**

```json
{ "message": "Cruzamento ERP aplicado com sucesso" }
```

---

#### GET `/external/erp/json/matches`

Lista os cruzamentos ERP já calculados para um registro específico.

**Parâmetros de query:**

| Parâmetro     | Tipo    | Obrigatório | Descrição                                                        |
| ------------- | ------- | ----------- | ---------------------------------------------------------------- |
| `record_id`   | inteiro | Sim         | ID do registro no sistema (conferência, avaria ou item de task). |
| `record_type` | string  | Sim         | Tipo do registro: `conference`, `damaged` ou `task_item`.        |

**Exemplo de requisição:**

```bash
curl "http://localhost:8000/external/erp/json/matches?record_id=42&record_type=conference" \
  -H "Authorization: Bearer $TOKEN"
```

**Resposta de sucesso (200):**

```json
[
  {
    "match_id": 7,
    "record_id": 42,
    "record_type": "conference",
    "match_type": "ajuste",
    "product_code": "12414",
    "product_name": "ARROZ",
    "num_mov": "A100",
    "dt_mov": "2026-01-01",
    "quantity": "17.4",
    "cost_unit": "1234.56",
    "cod_filial": "1",
    "erp_local": "1",
    "match_date": "2026-11-25"
  }
]
```

Observações:

- Retorna lista vazia (`[]`) quando o registro não tem match.
- `quantity` e `cost_unit` são retornados como **string** (para preservar precisão decimal); converta no cliente se necessário.
- `dt_mov` e `match_date` são retornados no formato ISO (`yyyy-MM-dd`).
- Não há paginação; o volume é limitado aos matches do registro informado.

---

#### Fluxo completo de uso

```text
1. POST /auth/login                          -> obtém o access_token
2. POST /external/erp/json/upload            -> ingere Ajustes.json (erp_type=ajuste)
3. POST /external/erp/json/upload            -> ingere REVENDA - AVARIA.json (erp_type=avaria)
4. POST /external/erp/json/apply             -> calcula o cruzamento dos pendentes
5. GET  /external/erp/json/files             -> confere os arquivos ingeridos
6. GET  /external/erp/json/matches?...       -> consulta os matches de um registro
7. DELETE /external/erp/json/files/{id}      -> remove um arquivo (recalcula os pendentes)
```

Exemplo em `bash` (assumindo `TOKEN` já obtido):

```bash
BASE="http://localhost:8000/external/erp/json"

curl -X POST "$BASE/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@Ajustes.json" -F "erp_type=ajuste"

curl -X POST "$BASE/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@REVENDA - AVARIA.json" -F "erp_type=avaria"

curl -X POST "$BASE/apply" -H "Authorization: Bearer $TOKEN"

curl "$BASE/files" -H "Authorization: Bearer $TOKEN"

curl "$BASE/matches?record_id=42&record_type=conference" \
  -H "Authorization: Bearer $TOKEN"
```

### Modelos atualizados

#### Conference (tabela + Read)

- `erp_adjustment_match` (bool, default False)
- `erp_num_mov` (str, nullable)
- `erp_dt_mov` (date, nullable)
- `erp_quantity` (float, nullable)
- `erp_cost_unit` (float, nullable)
- `erp_cod_filial` (str, nullable)
- `erp_local` (str, nullable)

#### DamagedProduct (tabela + Read)

- `erp_avaria_match` (bool, default False)
- `erp_num_mov` (str, nullable)
- `erp_dt_mov` (date, nullable)
- `erp_quantity` (float, nullable)
- `erp_cost_unit` (float, nullable)
- `erp_cod_filial` (str, nullable)
- `erp_local` (str, nullable)

#### TaskItem (tabela + Read)

- `erp_adjustment_match` (bool, default False)
- `erp_num_mov` (str, nullable)
- `erp_dt_mov` (date, nullable)
- `erp_quantity` (float, nullable)
- `erp_cost_unit` (float, nullable)
- `erp_cod_filial` (str, nullable)
- `erp_local` (str, nullable)

### Integração com aprovação

#### admin_approve_damaged

Ao aprovar uma avaria pending, se ainda não houver `erp_avaria_match`, aplica o cruzamento ERP de avaria (filial comparada com `CodFilial`/`CodFilialDest` do JSON; `LocalDestino` é descritivo). O match encontrado preenche os campos `erp_*` da avaria e é persistido em `ERPCrosscheckMatch`.

#### admin_approve_conference

Ao aprovar uma conferência pending, se ainda não houver `erp_adjustment_match`, aplica o cruzamento ERP de ajuste (filial comparada ao `CodFilial` do JSON; `CodLocal` é ignorado). O match encontrado preenche os campos `erp_*` da conferência e é persistido em `ERPCrosscheckMatch`.

#### admin_approve_task

Ao aprovar uma task pending, aplica o cruzamento ERP de ajuste em cada item que ainda não tenha `erp_adjustment_match`. Cada item que encontrar match: preenche os campos `erp_*` + grava em `ERPCrosscheckMatch`.

#### apply_erp_crosscheck (rota dedicada)

Limpa e reaplica o cruzamento ERP nos registros pendentes de conferência/avaria e nos itens de task de tasks pendentes ou aprovadas, útil após upload/remoção de JSON ou para preencher itens antigos.

### Critério de igualdade

- **Mesmo `product_code`**: `CODPRODUTO` trim + uppercase
- **Mesma filial**: o `local` da conferência (id da tabela `Local`) e o `branch_code` da task são comparados com o **`CodFilial`** do JSON de ajuste, ignorando zeros à esquerda (`3` == `"03"`). O `CodLocal` é ignorado. Se um dos lados estiver vazio, a filial não bloqueia o cruzamento
- **Avaria**: a filial do cadastro é comparada com `CodFilial` (origem) ou `CodFilialDest` (destino) do JSON de avaria; `LocalDestino` (`"03-AVARIA"`) é só descritivo (ver seção abaixo)
- **Quantidade compatível**: em magnitude, com tolerância de 10% relativa à quantidade do ERP (ver seção “Quantidade e tolerância”)
- **Data dentro da janela**: `ERP_MATCH_WINDOW_DAYS` dias em torno da data do registro no sistema (`date_` da conferência, `damaged_date` da avaria, data de verificação/`created_date` do item de task). Padrão **2 dias**

#### Correção importante: `CodLocal` ≠ `local` do cadastro

O `CodLocal` do JSON (`"01"`, `"01-REVENDA"`) é o local físico do ERP e **não** tem relação com o id da tabela `Local` do sistema (`1 = Matriz`, `3 = ...`). Comparar os dois nunca batia — era a causa do cruzamento não encontrar nada. O cruzamento de conferência/task usa apenas `CodFilial` para identificar a filial.

#### Janela de datas

O ERP exporta o movimento com alguns dias de atraso, então o padrão é 2 dias. Para mudar sem alterar código:

```bash
# ex.: aceitar movimentos de até 7 dias antes/depois
export ERP_MATCH_WINDOW_DAYS=7
```

A constante é lida em `app/routers/external/erp_crosscheck/crosscheck.py` (`MATCH_WINDOW_DAYS`) e usada por `date_matches()`.

#### Quantidade e tolerância

A quantidade do ERP é comparada com a quantidade do sistema **em magnitude** (o sinal é ignorado), usando tolerância relativa à quantidade do ERP:

```
| |qtd_sistema| - |qtd_erp| | <= 0,10 * |qtd_erp|
```

| Tipo         | Quantidade do sistema                                      | Quantidade do ERP |
| ------------ | ---------------------------------------------------------- | ----------------- |
| Conferência  | `Conference.diference` (`quantity_real - quantity_system`) | `QtdAjuste`       |
| Item de task | `TaskItem.difference` (`quantity_real - quantity_system`)  | `QtdAjuste`       |
| Avaria       | `DamagedProduct.quantity`                                  | `QtdTransferida`  |

Regras de borda:

- `qtd_erp == 0` → só casa se `qtd_sistema == 0`.
- `qtd_sistema` nula (item de task ainda não contado) → **não casa**.
- Se um dos lados for nulo/inválido, não casa.
- A tolerância é inclusiva (`<=`).

O sinal é ignorado porque o ERP nem sempre exporta o mesmo sinal do sistema. Exemplo real: o item `3643` tem `difference = -2` e o ERP exporta `QtdAjuste = 2`; é o mesmo movimento.

Para mudar a tolerância sem alterar código:

```bash
# ex.: 15% de tolerância
export ERP_MATCH_QUANTITY_TOLERANCE=0.15
```

A constante é lida em `crosscheck.py` (`QUANTITY_TOLERANCE`) e usada por `quantity_matches()`.

#### Item de task: código, filial e data

O `TaskItem` guarda apenas o `product_external_id`, não o código do produto nem a filial. Por isso o cruzamento resolve:

- **Código do produto**: `Productv2.code` onde `Productv2.external_id == TaskItem.product_external_id`
- **Filial**: `Task.branch_code` da task do item
- **Data**: `ProductVerification.created_date` mais recente do item, quando já existe verificação registrada; caso contrário, `TaskItem.created_date`

O `CODPRODUTO` exportado pelo ERP é o **código oficial do produto** (`Productv2.code`), não o `external_id` — validado nos arquivos atuais (todos os 345 códigos distintos do ERP batem exatamente com `Productv2.code`). Por isso não se usa o `external_id` como alternativa de código: ele poderia casar com o código de outro produto (há casos em que `code != external_id`).

Se o produto não for encontrado em `Productv2`, o item é ignorado (sem cruzamento) para não gerar falso positivo.

**Tasks já aprovadas:** o `POST /apply` processa itens de tasks `pending` e `approved`. Isso permite que itens aprovados antes da correção da lógica recebam o cruzamento. Exemplo do caso reportado:

- item `3643` (`product_external_id 7302`, task `112`, `branch_code 3`, data `26/11/2026`);
- ERP: `CODPRODUTO 7302`, `CodFilial 03`, `CodLocal 01`, `DtMov 26/11/2026`, `NumMov 4781`, `QtdAjuste 2`, `CustoUnitario 14,6212`;
- `difference = -2` casa com `QtdAjuste = 2` pela comparação em **magnitude** (tolerância de 10%);
- resultado esperado após `/apply`: `erp_adjustment_match = true`, `erp_num_mov = 4781`, `erp_quantity = 2.0`, `erp_cost_unit = 14.6212`, `erp_cod_filial = "03"`.

### Ordem de escolha do match

Primeiro, as linhas do ERP são filtradas por produto + filial + janela de data + quantidade (tolerância). Depois, os matches restantes são ordenados por:

1. proximidade da data do movimento em relação à data do registro (menor diferença primeiro);
2. `num_mov` como critério de desempate.

Assim, o primeiro da lista (o mais próximo) é o aplicado nos campos `erp_*` e persistido em `ERPCrosscheckMatch`, sem escolha arbitrária. A gravação é idempotente: o mesmo `num_mov` + `cod_filial` não é gravado duas vezes para o mesmo registro.

### Avaria: origem vs destino

Avaria é transferência para local de avaria. O `LocalDestino` (`"03-AVARIA"`) é apenas descritivo e **não** é comparado com o `local` do cadastro — antes o cruzamento comparava `"03-AVARIA"` com `3` e nunca batia. A filial vem de `CodFilial` (origem) ou `CodFilialDest` (destino), normalizada como no ajuste (`3` == `"03"`); basta bater com uma das duas. `LocalOrigem` não é usado. Implementado em `find_erp_avaria_matches` e em `_apply_damaged_erp_crosscheck` (admin de damaged).

Exemplo validado: avaria `id 7637`, `product_code "450"`, `local 3`, `damaged_date 2026-11-24` casa com `NumMov 2217` (`CodFilial 03`, `CodFilialDest 03`, `DtMov 24/11/2026`, `QtdTransferida 1`, `CustoUnitario 3,95`).

Para conferência e task item (JSON de ajuste) o `CodLocal` **não** é usado: a filial vem do `CodFilial`, comparada ao `local`/`branch_code` do cadastro.

### Parse dos JSON

#### Ajuste (`Ajustes.json`)

1 linha por movimento. Campos: `CodFilial, NomeFilial, NumMov, DtMov, CodLocal, NomeLocal, CODPRODUTO, NOMEPRODUTO, UnidItemMov, QtdAjuste, CustoUnitario, Observacoes`.

#### Avaria (`REVENDA - AVARIA.json`)

1 objeto por item de transferência. Campos: `CodFilial, NumMov, DtMov, TipoMov, LocalOrigem, CodFilialDest, LocalDestino, CODPRODUTO, NOMEPRODUTO, UnidItemMov, QtdTransferida, CustoUnitario`.

#### Exemplo validado

Ajuste do ERP:

```json
{
  "CodFilial": "03",
  "NumMov": "4759",
  "DtMov": "24/11/2026",
  "CodLocal": "01",
  "CODPRODUTO": "5604",
  "QtdAjuste": "-1",
  "CustoUnitario": "4,0129"
}
```

Conferência cadastrada (id 51308): `product_code = "5604"`, `local = 3`, `date_ = 2026-11-24`, `diference = -1`.

Resultado após a correção: **1 cruzamento** (`NumMov 4759`, `dt_mov 2026-11-24`, `qtd -1`, `CodFilial 03`), pois a quantidade `-1` também confere com `QtdAjuste = -1`. Antes batia em zero por causa do `CodLocal "01"` vs `local 3`.

#### Formatação lida

- `DtMov`: `"dd/MM/yyyy"` (ex: `"24/11/2026"`). Também aceita ISO `yyyy-MM-dd` por tolerância.
- Campos numéricos podem vir como **número JSON** (`17.4`) ou como **string pt-BR** (ex: `"8,1665"`, `"1.234,56"`, `"-7"`).
  - Se não houver vírgula na string, o ponto é tratado como separador decimal (`"17.4"` → `17.4`).
  - Se houver vírgula, o formato é pt-BR: ponto é milhar e vírgula é decimal (`"1.234,56"` → `1234.56`).
  - Valores JSON numéricos são preservados como vieram (sem remover o ponto).

### Banco

#### Tabela `ERPJsonFile`

Controle dos arquivos ingeridos. `content_hash` (SHA-256 do conteúdo bruto) para detectar duplicata.

#### Tabela `ERPCrosscheckMatch`

Registro de cada cruzamento encontrado. Persiste o match aplicado ao registro, com gravação idempotente (`num_mov` + `cod_filial` por registro).

#### Migração automática

`ensure_erp_crosscheck_columns(engine)` é chamada em `main.py` após `ensure_approval_columns`. Adiciona colunas faltantes em Conference, DamagedProduct, TaskItem e cria as tabelas ERPJsonFile e ERPCrosscheckMatch se não existirem. Compatível com PostgreSQL (SERIAL, BYTEA) e SQLite (sem SERIAL, BYTEA mapeado).

`ensure_approval_columns(engine)` garante as colunas de aprovação (`approval_status`, `rejection_reason`, `approved_by`, `approved_at`) nas tabelas que já existiam antes da feature, evitando erro de boot em bancos antigos.

### Decisões de implementação

- **Janela de tempo**: configurável em `ERP_MATCH_WINDOW_DAYS` (padrão 2 dias) em torno da data do registro; era ±1 dia e passou a 2 porque o export do ERP chega com atraso
- **Critério de igualdade**: mesmo `product_code` (trim+uppercase) + mesma filial (`CodFilial`, tolerante a zeros à esquerda) + quantidade em magnitude com tolerância de 10% + data dentro da janela
- **Quantidade em magnitude**: o sinal do ERP é ignorado; compara-se `|qtd_sistema|` com `|qtd_erp|`
- **Tolerância de quantidade**: 10% relativa à quantidade do ERP (`ERP_MATCH_QUANTITY_TOLERANCE`, configurável); quantidade nula não casa
- **`CodLocal` ignorado**: o local físico do ERP não é comparado com o `local` do cadastro; só `CodFilial` identifica a filial
- **Filial vazia não bloqueia**: se o cadastro não tem `local`/`branch_code`, o cruzamento ainda é feito por produto + data
- **Resultado do cruzamento**: gravado nos schemas Read (ConferenceRead, DamagedProductRead, TaskItemRead) e aparece nas listagens admin via os campos `erp_*`. Também persistido em `ERPCrosscheckMatch` para consulta dedicada
- **Múltiplos matches**: todas as linhas compatíveis (produto + filial + quantidade + data) são avaliadas; a mais próxima da data (desempate por `num_mov`) preenche os campos `erp_*` e é persistida em `ERPCrosscheckMatch`
- **Idempotência**: chamadas repetidas de `/apply` não duplicam matches
- **Recálculo do zero**: `/apply` e remoção de arquivo limpam os resultados anteriores (conferências/avarias pendentes e itens de task pendentes/aprovados) antes de recalcular
- **`CodLocal` não é usado no cruzamento**: o JSON de ajuste sempre traz `CodLocal`, mas ele é um local físico do ERP e não corresponde ao `local` do cadastro; a filial é identificada somente por `CodFilial`
- **CODFILIAL/CODFILIALDEST definem a filial da avaria**: `LocalOrigem`/`LocalDestino` são locais operacionais da transferência e não entram na comparação (o `LocalDestino` vem como `"03-AVARIA"`, não como id)
- **Task item usa código oficial do produto**: `TaskItem` só tem `product_external_id`; o `CODPRODUTO` é resolvido em `Productv2.code` e a filial em `Task.branch_code`
- **Tasks aprovadas também são processadas**: `/apply` inclui itens de tasks `approved` (além das `pending`), para preencher itens antigos que ficaram sem cruzamento
- **Upload via API + registro no banco com hash**: implementado; hash SHA-256 do conteúdo bruto detecta duplicata
- **Documentação**: este documento

### Estado dos checks

- Compilação: `python -m compileall -q app main.py` — passou (exit 0)
- Boot local contra PostgreSQL real: `Application startup complete` (migrações executadas)
- Login: `POST /auth/login` 200 com credenciais válidas, 401 com senha incorreta; token aceito em `/profile/`, `/task/` e `/external/erp/json/files`
- Fluxo HTTP (SQLite isolado): upload 200 → apply 200 → matches 200 com `num_mov=A100`, `quantity=17.4`, `cost_unit=1234.56`
- `/apply` chamado duas vezes: continua com 1 match (sem duplicata)
- Upload com data inválida: **400**
- Remoção de arquivo: limpa apenas os matches relacionados; remover todos os arquivos zera todos os matches e flags
- Testes de unidade da lógica: `_parse_br_number` (`17.4`, `"17.4"`, `"1.234,56"`, `"8,1665"`) OK; conferência/avaria/task item preenchidos corretamente
- Caso reportado do item `3643`: item de task **já aprovada**, produto `7302`, filial `3`, data `26/11/2026` → casa com `NumMov 4781` (`CodFilial 03`, `CodLocal 01`, `qtd 2`, `custo 14,6212`) após o `/apply`
- Tasks aprovadas: itens de tasks `approved` passam a ser processados pelo `/apply` e pelo recálculo após remoção de arquivo
- Código do produto: confirmado que o ERP usa `Productv2.code` em `CODPRODUTO` (345/345 códigos distintos batem exatamente); o fallback por `external_id` foi removido para evitar falso positivo com outro produto de código igual ao `external_id`
- Quantidade: `quantity_matches()` validado com `2/2`, `-2/2`, `2.1/2`, `2.2/2` (limite 10%), `2.21/2` (fora), `0/0`, `0.1/0`, `NULL`, `Decimal`
- Integração da quantidade: item `3643` (`-2` vs ERP `+2`) casa; item com `2.5` vs ERP `2` não casa; avaria `1` vs `1` casa e `5` vs `1` não; conferência `-2` vs `-2` casa e `2.5` vs `2` não
- Impacto da quantidade nos candidatos atuais: conferência 219 → 153; item de task 214 → 167; avaria 31 → 30

### Pendente / não implementado

- Testes automatizados (pytest) no repositório: os fluxos acima foram validados manualmente/por script, mas não há suíte versionada
- Front/Android: não solicitado; o resultado já está disponível nos schemas Read e nas listagens admin
- Validação mais rigorosa de tipos no parse (ex: campos obrigatórios ausentes) — o parser ignora linhas inválidas quando aplicável; a rota de upload valida o JSON e retorna 400 em data/estrutura inválida

### Solução de problemas

Se um item de task continuar sem match após o deploy:

1. Confirme que o container foi reconstruído (o código novo precisa estar na imagem).
2. Execute `POST /external/erp/json/apply` (ou clique em "aplicar cruzamento" no admin). O `/apply` é quem preenche itens de tasks **já aprovadas**.
3. Verifique se o JSON do ERP foi ingerido (`GET /external/erp/json/files`), se o `CodFilial` bate com o `branch_code` da task e se a quantidade está dentro dos 10% de tolerância.
4. Consulte `GET /external/erp/json/matches?record_id=<id>&record_type=task_item` para ver o match gravado.

### Observação de deploy

As correções de código só entram em vigor após reconstruir a imagem Docker. Se o container continuar exibindo código antigo (por exemplo, traceback apontando para linhas que já foram corrigidas), execute:

```bash
docker build -t apicaico .
docker compose up -d --build
```

---

<a id="doc-weekly"></a>

## Parte 10 — Conferência Semanal de Produtos — `GET /target/conference/weekly/{month}`

Documentação da rota que processa um mês e devolve o resumo semanal usado pela
página **/metas** (Conferência Semanal de Produtos).

A rota substitui o cálculo que antes era feito no frontend: ela soma as
**conferências** (`/conference`) e os **itens conferidos nas tasks** (`/task`) e
devolve as semanas já prontas, incluindo as semanas que começam em um mês e
terminam no mês seguinte.

---

### 1. Visão geral

| Item                | Valor                               |
| :------------------ | :---------------------------------- |
| Método              | `GET`                               |
| Rota                | `/target/conference/weekly/{month}` |
| Autenticação        | Bearer Token (JWT)                  |
| Módulo              | Metas (`/target`)                   |
| Meta semanal padrão | `150` conferências                  |

#### Fontes contabilizadas

| Origem             | Tabela                             | Data usada na contagem                                                                        | Regra                                           |
| :----------------- | :--------------------------------- | :-------------------------------------------------------------------------------------------- | :---------------------------------------------- |
| Conferência avulsa | `conference`                       | `date_`                                                                                       | Conta 1 por registro                            |
| Item de task       | `taskitem` + `productverification` | `productverification.created_date` (ou `taskitem.created_date` quando não houver verificação) | Conta 1 por item com `quantity_real` preenchido |

> **Estoque negativo:** registros com `quantity_system < 0` **não entram** na
> quantidade que vale para a meta. Eles são somados separadamente em
> `quantidade_negativos` apenas para fins informativos — mesma regra do
> frontend.

---

### 2. Parâmetros

#### Path params

| Parâmetro | Tipo   | Obrigatório | Descrição                                  |
| :-------- | :----- | :---------: | :----------------------------------------- |
| `month`   | string |     Sim     | Mês no formato `YYYY-MM` (ex.: `2025-10`). |

#### Query params

| Parâmetro      | Tipo       | Padrão         | Descrição                                                                                                        |
| :------------- | :--------- | :------------- | :--------------------------------------------------------------------------------------------------------------- |
| `user_id`      | int        | usuário logado | ID do usuário consultado. Sem o parâmetro, usa o usuário autenticado. Apenas admin pode consultar outro usuário. |
| `all_users`    | bool       | `false`        | Quando `true`, agrega as conferências e tasks de **todos** os usuários. Apenas admin.                            |
| `meta_semanal` | int (>= 1) | `150`          | Meta semanal usada no cálculo de `faltam`/`atingiu_meta`.                                                        |

---

### 3. Regras de negócio

1. **Semanas de sexta a quinta**
   A semana começa na sexta-feira e termina na quinta-feira, exatamente como no
   frontend.
2. **Semanas não são recortadas pelo mês**
   A primeira semana exibida é a sexta-feira anterior (ou igual) ao dia 1. A
   última é a sexta-feira anterior (ou igual) ao último dia do mês, somada de
   mais 6 dias. Por isso `periodo_inicio`/`periodo_fim` podem pertencer a meses
   vizinhos.
   Exemplo para `2025-10`:
   - `periodo_inicio`: `2025-09-26`
   - `periodo_fim`: `2025-11-06`
   - 6 semanas: `26/09-02/10`, `03/10-09/10`, `10/10-16/10`,
     `17/10-23/10`, `24/10-30/10`, `31/10-06/11`.
3. **Total do mês**
   `total_mes` soma **apenas os dias que pertencem ao mês selecionado**. É
   diferente da soma das semanas, pois as semanas podem incluir dias do mês
   anterior/seguinte.
4. **Itens de task**
   Só entram itens efetivamente conferidos (`quantity_real` preenchido). A data
   considerada é a da verificação (`productverification.created_date`). Se o item
   não tiver verificação registrada (dados legados), usa-se
   `taskitem.created_date`.
5. **Escopo por usuário**
   Por padrão, o resumo considera apenas o usuário autenticado:
   - conferências: `conference.created_by == nome do usuário`;
   - tasks: `task.user_id == id do usuário`.
6. **Duplicidade**
   Cada item de task é contado no máximo uma vez, mesmo que exista mais de um
   registro de verificação para o mesmo item.

---

### 4. Exemplo de requisição

```http
GET /target/conference/weekly/2025-10?meta_semanal=150
Authorization: Bearer <token_jwt>
```

Admin agregando todos os usuários:

```http
GET /target/conference/weekly/2025-10?all_users=true
Authorization: Bearer <token_jwt>
```

---

### 5. Resposta `200 OK`

```json
{
  "mes": "2025-10",
  "meta_semanal": 150,
  "periodo_inicio": "2025-09-26",
  "periodo_fim": "2025-11-06",
  "total_mes": 523,
  "total_semanas": 6,
  "semanas_com_meta_batida": 2,
  "progresso_percentual": 33,
  "semanas": [
    {
      "numero": 1,
      "inicio": "26/09",
      "fim": "02/10",
      "periodo": "26/09 - 02/10",
      "quantidade": 172,
      "conferencias": 150,
      "tasks": 22,
      "quantidade_negativos": 4,
      "meta_semana": 150,
      "faltam": 0,
      "atingiu_meta": true
    },
    {
      "numero": 2,
      "inicio": "03/10",
      "fim": "09/10",
      "periodo": "03/10 - 09/10",
      "quantidade": 148,
      "conferencias": 120,
      "tasks": 28,
      "quantidade_negativos": 2,
      "meta_semana": 150,
      "faltam": 2,
      "atingiu_meta": false
    }
  ]
}
```

#### Campos da resposta

| Campo                     | Tipo   | Descrição                                                                   |
| :------------------------ | :----- | :-------------------------------------------------------------------------- |
| `mes`                     | string | Mês consultado (`YYYY-MM`).                                                 |
| `meta_semanal`            | int    | Meta semanal usada no cálculo.                                              |
| `periodo_inicio`          | date   | Início da primeira semana exibida (`YYYY-MM-DD`). Pode ser do mês anterior. |
| `periodo_fim`             | date   | Fim da última semana exibida (`YYYY-MM-DD`). Pode ser do mês seguinte.      |
| `total_mes`               | int    | Total conferido dentro do mês selecionado (sem negativos).                  |
| `total_semanas`           | int    | Quantidade de semanas exibidas para o mês.                                  |
| `semanas_com_meta_batida` | int    | Quantas semanas atingiram `meta_semanal`.                                   |
| `progresso_percentual`    | int    | `semanas_com_meta_batida / total_semanas * 100`, limitado a 100.            |
| `semanas`                 | array  | Lista de semanas (sexta a quinta).                                          |

#### Campos de cada semana

| Campo                  | Tipo   | Descrição                                                      |
| :--------------------- | :----- | :------------------------------------------------------------- |
| `numero`               | int    | Número sequencial da semana no mês (1, 2, 3...).               |
| `inicio`               | string | Dia inicial no formato `DD/MM`.                                |
| `fim`                  | string | Dia final no formato `DD/MM`.                                  |
| `periodo`              | string | Período formatado: `DD/MM - DD/MM`.                            |
| `quantidade`           | int    | Total válido para a meta (`conferencias + tasks`).             |
| `conferencias`         | int    | Quantas vieram de `/conference`.                               |
| `tasks`                | int    | Quantas vieram de itens de `/task`.                            |
| `quantidade_negativos` | int    | Estoque negativo (informativo, fora da meta).                  |
| `meta_semana`          | int    | Meta daquela semana.                                           |
| `faltam`               | int    | Quanto falta para a meta (`max(meta_semana - quantidade, 0)`). |
| `atingiu_meta`         | bool   | `true` quando `quantidade >= meta_semana`.                     |

---

### 6. Erros

| Código | Situação                              | `detail`                                                    |
| :----: | :------------------------------------ | :---------------------------------------------------------- |
| `400`  | `month` fora do formato `YYYY-MM`     | `Formato inválido. Use YYYY-MM (ex: 2025-10).`              |
| `401`  | Token ausente/expirado                | `Token inválido`                                            |
| `403`  | Não-admin consultando outro `user_id` | `You do not have permission to view another user's summary` |
| `403`  | Não-admin usando `all_users=true`     | `Only administrators can aggregate all users`               |
| `404`  | `user_id` inexistente                 | `User not found`                                            |

---

### 7. Integração no frontend (substituindo o cálculo local)

Antes o componente chamava `/conference/between` + `/work_conference/items/` e
calculava as semanas no navegador. Agora basta uma chamada:

```ts
export interface WeeklyConferenceStat {
  numero: number;
  inicio: string;
  fim: string;
  periodo: string;
  quantidade: number;
  conferencias: number;
  tasks: number;
  quantidade_negativos: number;
  meta_semana: number;
  faltam: number;
  atingiu_meta: boolean;
}

export interface WeeklyConferenceSummary {
  mes: string;
  meta_semanal: number;
  periodo_inicio: string;
  periodo_fim: string;
  total_mes: number;
  total_semanas: number;
  semanas_com_meta_batida: number;
  progresso_percentual: number;
  semanas: WeeklyConferenceStat[];
}

const { data } = await api.get<WeeklyConferenceSummary>(
  `/target/conference/weekly/${mesSelecionado}`,
);

setResumo(data);
```

O componente passa a usar diretamente:

- `data.meta_semanal` no lugar de `META_SEMANAL`;
- `data.total_mes` no lugar de `totalMensal`;
- `data.semanas_com_meta_batida` e `data.total_semanas` no lugar do cálculo local;
- `data.progresso_percentual` na barra de progresso;
- `data.semanas` na tabela (campos `quantidade`, `quantidade_negativos`,
  `meta_semana`, `faltam`, `atingiu_meta`).

> Se precisar exibir a origem das conferências, use `conferencias` e `tasks` de
> cada semana.

---

### 8. Rota administrativa

#### `GET /target/admin/conference/weekly/{month}`

Versão administrativa da mesma conferência semanal. Exige `admin` e permite
consultar **todos os usuários** ou um usuário específico.

| Item         | Valor                                     |
| :----------- | :---------------------------------------- |
| Método       | `GET`                                     |
| Rota         | `/target/admin/conference/weekly/{month}` |
| Autenticação | Bearer Token (**apenas admin**)           |

##### Parâmetros

| Parâmetro       | Tipo       | Padrão  | Descrição                                                                                                                                                               |
| :-------------- | :--------- | :------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `month` (path)  | string     | —       | Mês no formato `YYYY-MM`.                                                                                                                                               |
| `user_id`       | int        | —       | Quando informado, o consolidado e o detalhamento ficam restritos a esse usuário. Quando omitido, o consolidado inclui todos os usuários e o detalhamento lista cada um. |
| `include_empty` | bool       | `false` | Inclui no detalhamento usuários sem nenhum movimento no período. Ignorado quando `user_id` é informado.                                                                 |
| `meta_semanal`  | int (>= 1) | `150`   | Meta semanal usada no cálculo.                                                                                                                                          |

##### Comportamento

- **Sem `user_id`**: `consolidado` = soma de todos os usuários; `usuarios` =
  resumo individual de cada usuário com movimento no período.
- **Com `user_id`**: `consolidado` e `usuarios` referem-se apenas àquele
  usuário.
- Um usuário com apenas estoque negativo também é considerado “com movimento”
  e aparece no detalhamento (com `total_mes = 0` e
  `quantidade_negativos > 0`).
- As regras de contagem, semanas de sexta a quinta e cruzamento de meses são
  idênticas às da rota não administrativa.

##### Exemplo

```http
GET /target/admin/conference/weekly/2025-10
Authorization: Bearer <token_jwt>
```

```json
{
  "mes": "2025-10",
  "meta_semanal": 150,
  "total_usuarios": 2,
  "consolidado": {
    "mes": "2025-10",
    "meta_semanal": 150,
    "periodo_inicio": "2025-09-26",
    "periodo_fim": "2025-11-06",
    "total_mes": 523,
    "total_semanas": 6,
    "semanas_com_meta_batida": 2,
    "progresso_percentual": 33,
    "semanas": [
      {
        "numero": 1,
        "inicio": "26/09",
        "fim": "02/10",
        "periodo": "26/09 - 02/10",
        "quantidade": 172,
        "conferencias": 150,
        "tasks": 22,
        "quantidade_negativos": 4,
        "meta_semana": 150,
        "faltam": 0,
        "atingiu_meta": true
      }
    ]
  },
  "usuarios": [
    {
      "user_id": 1,
      "user_name": "Ana",
      "local": 1,
      "resumo": {
        "mes": "2025-10",
        "meta_semanal": 150,
        "periodo_inicio": "2025-09-26",
        "periodo_fim": "2025-11-06",
        "total_mes": 300,
        "total_semanas": 6,
        "semanas_com_meta_batida": 1,
        "progresso_percentual": 17,
        "semanas": []
      }
    }
  ]
}
```

> No exemplo, `semanas` foi omitido dentro de `resumo` apenas para encurtar.
> A resposta real sempre traz a lista completa, com a mesma estrutura da rota
> principal.

##### Erros

| Código | Situação                          | `detail`                                                       |
| :----: | :-------------------------------- | :------------------------------------------------------------- |
| `400`  | `month` fora do formato `YYYY-MM` | `Formato inválido. Use YYYY-MM (ex: 2025-10).`                 |
| `401`  | Token ausente/expirado            | `Token inválido`                                               |
| `403`  | Usuário não é admin               | `Only administrators can access the weekly conference summary` |
| `404`  | `user_id` inexistente             | `User not found`                                               |

---

### 9. Observações

- A rota é **somente leitura**: não grava nada no banco.
- A meta padrão é `150`, mas pode ser alterada por requisição via `meta_semanal`
  sem impactar as demais rotas.
- O cálculo de datas usa o calendário do servidor, sem conversão de fuso, pois
  `conference.date_`, `taskitem.created_date` e
  `productverification.created_date` são datas (`date`), não timestamps.

---

<a id="doc-task"></a>

## Parte 11 — Documentação do Módulo de Tasks — Integração Android (App Viewer)

Guia de integração para o app Android (viewer) dos endpoints de **geração** e **resposta** de tarefas de conferência (`/task`).

---

### 1. Visão Geral do Fluxo

```
1. GERAR      → POST /task/ (operador)  ou  POST /task/admin/ (admin → outro usuário)
2. LISTAR     → GET  /task/             → obtém os IDs das tasks do usuário logado
3. BUSCAR     → GET  /task/items/{task_id} → obtém os ITENS (produtos p/ conferir)
4. RESPONDER  → PUT  /task/items/       → envia a contagem (sistema x real) dos itens
```

> **Ponto de atenção (importante):**
> O `items` da resposta de **geração** traz os **produtos sorteados** (com o `id` do produto).
> Para **responder**, use os IDs vindo de `GET /task/items/{task_id}` (campo `id`), que são os IDs dos **itens da task** — são valores diferentes!

---

### 2. Autenticação

Todas as rotas exigem o token JWT no cabeçalho:

```
Authorization: Bearer <token_jwt>
```

O token é obtido em `POST /auth/login` (`{"username": "...", "password": "..."}`).
O payload do token contém `id`, `name`, `email`, `local` (filial) e `admin` (0 ou 1).

---

### 3. Gerar Task

#### 3.1 `POST /task/` — Operador gera a própria task

Sorteia aleatoriamente `quantity` produtos **do estoque da filial** (`branch_code`) que ainda **não foram conferidos naquela filial dentro da janela de dias configurada** (padrão: 30) e com **quantidade em estoque > 0**.

A regra dos 30 dias vale **por filial** e também para o que está **pendente**: produtos que já estão em uma task **não concluída daquela filial**, criada dentro da janela, não são sorteados de novo até a task ser respondida — independente de qual usuário gerou a task. Tasks **reprovadas** pelo admin não bloqueiam produtos.

**Request Body (JSON):**

```json
{
  "quantity": 3,
  "branch_code": 1,
  "days": 30
}
```

| Campo         | Tipo           | Descrição                                                                                                                                                                                                                                              |
| :------------ | :------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `quantity`    | int            | Quantidade de produtos a sortear.                                                                                                                                                                                                                      |
| `branch_code` | int            | Filial do estoque.                                                                                                                                                                                                                                     |
| `days`        | int (opcional) | Janela de bloqueio em dias. Padrão: `30`. Deve ser `>= 1`. Aplica-se, naquela filial, às verificações de task, às conferências manuais (`/conference`) e aos itens de tasks ainda pendentes (tasks abertas de qualquer usuário, exceto as reprovadas). |

**Resposta `200 OK`:**

```json
{
  "message": "Task created successfully",
  "task": {
    "id": 1,
    "user_id": 2,
    "user_name": "Carlos",
    "quantity": 3,
    "completed": false,
    "branch_code": 1,
    "created_date": "2026-09-24"
  },
  "items": [
    {
      "id": 5,
      "code": "c5",
      "external_id": 5,
      "name": "Produto 5",
      "price": "0",
      "last_verification": "2026-01-01"
    }
  ]
}
```

| Campo                           | Tipo       | Descrição                                                                              |
| :------------------------------ | :--------- | :------------------------------------------------------------------------------------- |
| `task.id`                       | int        | ID da task gerada (use com `GET /task/items/{task_id}`)                                |
| `task.completed`                | bool       | `false` enquanto pendente; vira `true` ao responder                                    |
| `items[].id`                    | int        | **ID do produto** (NÃO usar no PUT)                                                    |
| `items[].code` / `.external_id` | str/int    | Códigos do produto p/ exibição/busca                                                   |
| `items[].last_verification`     | date\|null | Última verificação registrada (pode ser `null`)                                        |
| `items[].stock_quantity`        | decimal    | Quantidade em estoque **daquela filial** (`branch_code` da task) no momento da criação |

**Erros:**

- `400 Bad Request` — `quantity` <= 0, ou maior que o nº de produtos disponíveis (a resposta detalha quantos estão disponíveis).
- `404 Not Found` — `"No products pending verification"`: não há produtos na filial com estoque > 0 e pendentes de conferência dentro da janela configurada de dias.

---

#### 3.2 `POST /task/admin/` — Admin gera task para outro usuário

Igual ao anterior, porém o admin informa para **qual usuário** a task será direcionada. A task fica na lista do usuário-alvo (filtro do `GET /task/` pela `user_id`).

**Restrição:** apenas usuários com `admin = 1`.

**Request Body (JSON):**

```json
{
  "user_id": 2,
  "quantity": 3,
  "branch_code": 1,
  "days": 30
}
```

> `days` é opcional e tem o mesmo comportamento da seção 3.1 (padrão `30`).

**Resposta `200 OK`:** idêntica ao `POST /task/`, mas com `task.user_id` e `task.user_name` do usuário-alvo.

**Erros:**

- `403 Forbidden` — `"Only administrators can generate tasks for other users"` (admin = 0).
- `404 Not Found` — `"User not found"` (`user_id` inexistente).
- `400 Bad Request` / `404` — mesmas regras de disponibilidade de produtos acima.

---

#### 3.3 `POST /task/admin/custom/` — Admin atribui task com códigos de produtos específicos

Permite ao admin criar uma task **escolhendo exatamente quais produtos** o operador deve conferir (sem sorteio). Não aplica o filtro de 30 dias nem de estoque — é uma atribuição explícita do admin.

**Restrição:** apenas usuários com `admin = 1`.

**Request Body (JSON):**

```json
{
  "user_id": 2,
  "branch_code": 1,
  "product_codes": ["C-003", "C-001"]
}
```

**Resposta `200 OK`:** idêntica ao `POST /task/`, com `task.user_id`/`task.user_name` do usuário-alvo e `items` na mesma ordem dos códigos informados.

**Regras:**

- Códigos duplicados são ignorados (mantém a ordem e o primeiro).
- `task.quantity` = quantidade de códigos válidos.
- Todos os códigos devem existir em `productv2` (campo `code`).

**Erros:**

- `400 Bad Request` — `"At least one product code is required"` (lista vazia).
- `404 Not Found` — `"User not found"` ou `"Products not found for codes: C-999"` (código(s) inexistente(s)).
- `403 Forbidden` — não-admin.

---

#### 3.4 `GET /task/admin/tasks/` — Admin acompanha tasks dos usuários

Lista as tasks de **todos os usuários** (ou filtradas), com indicador de itens confirmados. Útil para painel de acompanhamento de pendências.

**Restrição:** apenas usuários com `admin = 1`.

**Query Params (todos opcionais):**

- `user_id` (int) — filtra tasks de um usuário específico.
- `completed` (bool: `true`/`false`) — filtra apenas concluídas ou apenas pendentes.

**Resposta `200 OK`:** lista da mais recente para a mais antiga:

```json
[
  {
    "id": 1,
    "user_id": 2,
    "user_name": "Carlos",
    "quantity": 2,
    "completed": true,
    "branch_code": 1,
    "created_date": "2026-09-24",
    "items_confirmed": 2
  }
]
```

| Campo             | Tipo | Descrição                                                                             |
| :---------------- | :--- | :------------------------------------------------------------------------------------ |
| `quantity`        | int  | Total de itens da task                                                                |
| `items_confirmed` | int  | Quantos itens já foram respondidos (`quantity_real` preenchido) — 0 = nada confirmado |
| `completed`       | bool | `true` quando todos os itens foram respondidos                                        |

**Erros:**

- `403 Forbidden` — não-admin.

---

#### 3.5 `DELETE /task/admin/tasks/{task_id}/` — Admin exclui uma task

Exclui uma task, seus **itens** e os **registros de verificação** (`productverification`) vinculados a ela. Ao excluir, os produtos daquela task voltam a ser candidatos para novas conferências na filial. **Também estorna os pontos** ("Concluir Task"/"Conferir produto na task") atribuídos pela conclusão.

**Restrição:** apenas usuários com `admin = 1`.

**Resposta `200 OK`:**

```json
{
  "message": "Task deleted successfully"
}
```

**Erros:**

- `404 Not Found` — `"Task not found"`.
- `403 Forbidden` — não-admin.

---

### 4. Listar Tasks

#### `GET /task/`

Retorna **apenas as tasks do usuário autenticado** (`user_id` = do token), da mais recente para a mais antiga.

**Resposta `200 OK`:**

```json
[
  {
    "id": 1,
    "user_id": 2,
    "user_name": "Carlos",
    "quantity": 3,
    "completed": false,
    "branch_code": 1,
    "created_date": "2026-09-24"
  }
]
```

Dica de UI: exiba os blocos de task com `completed` (pendente/concluída) e `created_date`.

---

### 5. Buscar Itens de uma Task

#### `GET /task/items/{task_id}`

Retorna os **itens da task** (os produtos que devem ser conferidos). É a fonte dos `id` usados no `PUT /task/items/`.

**Restrição de acesso:** apenas o dono da task (ou admin).

**Resposta `200 OK`:**

```json
[
  {
    "id": 1,
    "task_id": 1,
    "product_external_id": 12275,
    "product_inactive": false,
    "code": "12414",
    "product_name": "Produto 5",
    "quantity_system": null,
    "quantity_real": null,
    "difference": null,
    "cost": "12.50",
    "cost_total": null,
    "stock_quantity": "15.0000000000",
    "created_date": "2026-09-24"
  }
]
```

| Campo                 | Tipo          | Descrição                                                                                                                      |
| :-------------------- | :------------ | :----------------------------------------------------------------------------------------------------------------------------- |
| `id`                  | int           | **ID do item da task** — use no PUT de resposta                                                                                |
| `product_external_id` | int           | Vínculo interno do produto (FK). **Não é o código exibido ao usuário.**                                                        |
| `code`                | str\|null     | **Código do produto** — é este que deve ser exibido. Vem do mesmo registro de produto do `product_name`, então nunca divergem. |
| `product_name`        | str           | Nome exibido ao operador                                                                                                       |
| `quantity_system`     | decimal\|null | Qtd. do sistema (preenchida após responder)                                                                                    |
| `quantity_real`       | decimal\|null | Qtd. real conferida                                                                                                            |
| `difference`          | decimal\|null | `quantity_real - quantity_system`                                                                                              |
| `cost`                | decimal\|null | Custo unitário: preço do produto (`productv2.price`), mesma regra do cadastro de avaria                                        |
| `cost_total`          | decimal\|null | `difference × cost`, arredondado a 2 casas decimais (mesma regra da avaria)                                                    |
| `stock_quantity`      | decimal       | Quantidade em estoque da filial da task (útil p/ exibir a referência do sistema antes de conferir)                             |

> **`code` ≠ `product_external_id`.** Em ~19% do catálogo os dois valores são diferentes (ex.: `code = "12414"`, `external_id = 12275`). Exibir o `product_external_id` como código mostra o produto errado. O `code` é `null` só se o produto tiver sido removido de `productv2` (órfão).

**Erros:**

- `403 Forbidden` — a task não pertence ao usuário logado (e não é admin).
- `404 Not Found` — `"Task not found"`.

---

### 6. Responder Task (Enviar Conferência)

#### `PUT /task/items/`

Recebe a lista de itens conferidos. Para cada item, calcula a diferença e **registra a verificação do produto na filial (tabela `productverification`)** — é esse registro que faz o produto deixar de aparecer em novas tasks daquela filial dentro da janela configurada (padrão de 30 dias).

O endpoint é **idempotente**: reenviar a mesma requisição não duplica nada. A verificação é gravada **uma única vez por item** (identificada por `task_item_id`), portanto reenvios — ou o mesmo `id` repetido dentro do próprio payload — não criam registros novos em `productverification`. Corrigir as quantidades de um item já verificado apenas recalcula `difference`/`cost_total`, sem gerar uma segunda verificação.

**Request Body (JSON):**

```json
[
  {
    "id": 1,
    "quantity_system": 10,
    "quantity_real": 9
  },
  {
    "id": 2,
    "quantity_system": 10,
    "quantity_real": 10
  }
]
```

**Campos por item:**

- `id` (**obrigatório**): ID do item obtido em `GET /task/items/{task_id}`.
- `quantity_system` / `quantity_real` (decimal): quantidades conferidas. Para produto **sem estoque físico**, basta enviar `quantity_real: 0` (a diferença fica negativa e o produto é marcado como verificado mesmo assim).

**Resposta `200 OK`:**

```json
{
  "message": "Task items updated successfully",
  "items": [
    {
      "id": 1,
      "task_id": 1,
      "product_external_id": 12275,
      "product_inactive": false,
      "code": "12414",
      "product_name": "Produto 5",
      "quantity_system": "10.0000000000",
      "quantity_real": "9.0000000000",
      "difference": "-1.0000000000",
      "cost_total": null,
      "created_date": "2026-09-24"
    }
  ]
}
```

**Regras:**

- Ao responder itens de uma task, a task é marcada como `completed = true` e a quantidade (`task.quantity`) é recalculada.
- Só o **dono da task** (ou admin) pode responder — itens de outra pessoa retornam `403`.
- **Pontuação (1ª conclusão)**: o usuário que conclui a task recebe **+5 pontos** ("Concluir Task") **+3 pontos por produto** da task ("Conferir produto na task"). Na mesma filial, um mesmo produto já premiado nos últimos 5 dias não pontua de novo. Reenvios não pontuam novamente. Se a task for excluída pelo admin, os pontos são estornados.
- **Idempotência**: reenviar o mesmo payload devolve `200 OK` com exatamente o mesmo corpo e não altera nenhum dado — nem `productverification`, nem pontuação.

**Erros:**

- `400 Bad Request` — corpo vazio ou item sem `id`.
- `403 Forbidden` — `"You do not have permission to edit this item"`.
- `404 Not Found` — item ou task inexistente.

---

### 7. Resumo de Códigos de Resposta

| Código | Significado                                                     |
| :----: | :-------------------------------------------------------------- |
| `200`  | Sucesso                                                         |
| `400`  | Requisição inválida (quantity inválida, sem itens, item sem id) |
| `401`  | Token ausente/expirado                                          |
| `403`  | Sem permissão (não-admin, task de outro usuário)                |
| `404`  | Não encontrado (produtos pendentes, usuário, task ou item)      |

---

### 8. Boas Práticas do App

1. **Gerar**: ao tocar em "Nova tarefa", chame `POST /task/` com a filial do operador. Se a resposta for `404`, mostre a mensagem e não bloqueie o app.
2. **Pós-geração**: não dependa do `items` da resposta para conferir — faça `GET /task/items/{task_id}` para ter os ids estáveis dos itens (ordem de sorteio é aleatória e os ids de item são os usados no PUT).
3. **Responder**: envie cada item assim que conferido, ou monte a lista completa e envie em lote. Produto sem estoque físico: envie `quantity_real: 0`.
4. **Atualização da tela**: após o PUT, o `GET /task/` refletirá `completed = true` na task.
5. **Valores decimais**: os campos de quantidade são decimal e podem vir como string no JSON da resposta (ex.: `"10.0000000000"`). Trate como número no app.

---

<a id="doc-task-export"></a>

## Parte 12 — Exportação de planilha de Task Items e Conference

### Rota

`GET /task/export`

### Objetivo

Gerar uma planilha Excel contendo os registros de:

- `Task Item` de tarefas finalizadas (`Task.completed = true`)
- `Conference` registradas pelo usuário no período informado

A exportação considera somente itens de task que já foram finalizados e filtrados pela data do período escolhido.

### Autenticação

A rota exige o token JWT do usuário autenticado no cabeçalho:

```http
Authorization: Bearer <token>
```

### Parâmetros

| Nome        | Tipo   | Obrigatório | Descrição                                                             |
| :---------- | :----- | :---------- | :-------------------------------------------------------------------- |
| `date_from` | `date` | Sim         | Data inicial do intervalo (`YYYY-MM-DD`).                             |
| `date_to`   | `date` | Sim         | Data final do intervalo (`YYYY-MM-DD`).                               |
| `user_id`   | `int`  | Não         | ID do usuário a ser exportado. Se ausente, usa o usuário autenticado. |

Exemplo:

```http
GET /task/export?date_from=2026-10-01&date_to=2026-10-31
```

Ou para consultar outro usuário (somente admin):

```http
GET /task/export?date_from=2026-10-01&date_to=2026-10-31&user_id=15
```

### Retorno

A resposta retorna um arquivo Excel em formato `.xlsx` com cabeçalho de download.

#### Planilha gerada

A aba `Relatorio` contém colunas como:

- `categoria`
- `data`
- `user_id`
- `user_name`
- `task_id`
- `product_code`
- `product_name`
- `quantity_system`
- `quantity_real`
- `difference`
- `cost_total`
- `branch_code`
- `local`
- `created_by`

### Regras aplicadas

- `Task Item`: inclui somente itens de tarefas com `Task.completed = true`.
- `Task Item`: considera apenas itens com `quantity_real` preenchido.
- `Task Item`: usa a data da verificação do item, ou a data de criação do item quando não houver verificação registrada.
- `Conference`: considera apenas conferências do usuário autenticado (ou do `user_id` informado) dentro do período.
- Se `date_from > date_to`, a rota retorna `400 Bad Request`.
- Usuários não administradores só podem exportar seus próprios dados.

### Exemplo de resposta

```http
200 OK
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="relatorio_joao_2026-10-01_2026-10-31.xlsx"
```

---

<a id="doc-task-export-admin"></a>

## Parte 13 — README Exclusivo — Exportação Administrativa de Task Items e Conference (`/task/admin/export`)

### Visão geral

Esta rota é exclusiva para administradores e gera um arquivo Excel com os registros de:

- `Task Item` de tarefas finalizadas (`Task.completed = true`)
- `Conference` registradas no período informado

A exportação administrativa pode ser feita para:

- um usuário específico, via `user_id`
- todos os usuários, quando `user_id` não é informado

### Autenticação

A rota exige token JWT válido e perfil de administrador:

```http
Authorization: Bearer <token>
```

Se o usuário autenticado não for administrador, a rota responde com:

```json
{
  "detail": "Acesso negado: apenas administradores podem exportar os dados completos."
}
```

### Endpoint

```http
GET /task/admin/export
```

### Query params

| Nome        | Tipo   | Obrigatório | Descrição                                                                              |
| :---------- | :----- | :---------- | :------------------------------------------------------------------------------------- |
| `date_from` | `date` | Sim         | Data inicial do período (`YYYY-MM-DD`).                                                |
| `date_to`   | `date` | Sim         | Data final do período (`YYYY-MM-DD`).                                                  |
| `user_id`   | `int`  | Não         | ID do usuário para exportar apenas um operador. Se omitido, exporta todos os usuários. |

### Exemplos

#### Exportar todos os usuários

```http
GET /task/admin/export?date_from=2026-10-01&date_to=2026-10-31
```

#### Exportar um usuário específico

```http
GET /task/admin/export?date_from=2026-10-01&date_to=2026-10-31&user_id=15
```

### Comportamento

- Inclui somente `Task Item` de tarefas finalizadas.
- Inclui somente itens de task com `quantity_real` preenchido.
- Usa a data da verificação do item, ou a data de criação do item quando a verificação ainda não foi registrada.
- Inclui todas as `Conference` do usuário ou usuários filtrados dentro do período.
- Caso `date_from > date_to`, retorna `400 Bad Request`.
- Caso `user_id` informado não exista, retorna `404 Not Found`.

### Retorno

A resposta retorna um arquivo Excel (.xlsx) com download do navegador.

#### Nome do arquivo

- Usuário específico:
  `relatorio_admin_<usuario>_<date_from>_<date_to>.xlsx`
- Todos os usuários:
  `relatorio_admin_todos_usuarios_<date_from>_<date_to>.xlsx`

#### Planilha

A aba `Relatorio` contém as colunas:

- `categoria`
- `data`
- `user_id`
- `user_name`
- `task_id`
- `product_code`
- `product_name`
- `quantity_system`
- `quantity_real`
- `difference`
- `cost_total`
- `branch_code`
- `local`
- `created_by`

### Observação

A rota administrativa complementa a rota do operador `GET /task/export`, que exporta somente os próprios dados do usuário autenticado.

---

<a id="doc-product-search"></a>

## Parte 14 — Busca de Produtos por Nome (`/v2/products/search`)

> **Módulo:** Produtos V2 — Busca flexível por nome  
> **Backend:** FastAPI + SQLModel (PostgreSQL)  
> **Público-alvo:** Desenvolvedores Frontend (Web e Android/Mobile)

---

### 1. Visão Geral

A rota `GET /v2/products/search` permite localizar produtos pelo nome de forma **flexível e tolerante a erros de digitação**, sem exigir o nome completo ou a ordem exata das palavras.

O comportamento principal é: **cada palavra digitada é buscada como `%PALAVRA%` dentro do nome do produto**. Ou seja, a palavra pode aparecer em qualquer posição e as palavras podem ser informadas em qualquer ordem.

Exemplo:

| Consulta digitada | O que é aplicado no banco                     |
| :---------------- | :-------------------------------------------- |
| `arroz camil`     | `nome LIKE '%arroz%' AND nome LIKE '%camil%'` |
| `camil arroz`     | `nome LIKE '%arroz%' AND nome LIKE '%camil%'` |
| `acucar`          | Encontra `AÇÚCAR` (busca sem acentos)         |
| `arroz 1kg`       | `nome LIKE '%arroz%' AND nome LIKE '%1kg%'`   |

#### Recursos da busca

- **Cada palavra é independente:** todas precisam existir no nome por padrão (`match_all=true`).
- **Qualquer ordem:** `arroz camil` e `camil arroz` retornam os mesmos produtos.
- **Case-insensitive:** `arroz`, `ARROZ` e `Arroz` são equivalentes.
- **Accent-insensitive:** `acucar` encontra `AÇÚCAR`, `uniao` encontra `UNIÃO`, `cafe` encontra `CAFÉ`.
- **Tolerante a pontuação:** espaços extras, vírgulas, pontos e sinais nas extremidades dos termos são ignorados.
- **Segura contra curingas:** `%`, `_` e `!` digitados pelo usuário são tratados como texto literal, não como wildcards.
- **Relevância:** nomes que começam pela frase digitada aparecem primeiro; depois os que contêm a frase; por fim, os demais em ordem alfabética.
- **Paginação e total:** retorna `total`, `limit` e `offset` para montar listas e scroll infinito.
- **Estoque opcional:** informe `local` para receber a quantidade atual na filial (`quantity_system`).
- **Códigos de barras:** cada item retorna a lista de `barcodes` cadastrados.

> Não é necessário instalar as extensões `pg_trgm` ou `unaccent` para a busca funcionar.

---

### 2. Endpoint

#### `GET /v2/products/search`

- **Autenticação:** `Bearer Token` (mesma autenticação das demais rotas de produtos)
- **Content-Type da resposta:** `application/json`

#### 2.1 Parâmetros (Query String)

| Parâmetro   | Tipo     | Obrigatório | Padrão | Descrição                                                                                                    |
| :---------- | :------- | :---------: | :----- | :----------------------------------------------------------------------------------------------------------- |
| `q`         | `string` |   **Sim**   | —      | Nome ou parte do nome do produto. Mínimo 1 e máximo 200 caracteres. Cada palavra é buscada como `%palavra%`. |
| `local`     | `int`    |     Não     | `null` | Código da filial. Quando informado, retorna `quantity_system` com o estoque atual do produto na filial.      |
| `limit`     | `int`    |     Não     | `20`   | Quantidade máxima de itens retornados. Aceita de `1` a `100`.                                                |
| `offset`    | `int`    |     Não     | `0`    | Quantidade de registros a pular (paginação).                                                                 |
| `match_all` | `bool`   |     Não     | `true` | `true` = todas as palavras devem existir no nome. `false` = basta que qualquer palavra exista.               |

#### 2.2 Regras de normalização dos termos

1. A consulta é dividida por espaços.
2. Pontuação nas extremidades de cada termo é removida (`arroz,` → `arroz`).
3. Os termos são normalizados para minúsculas e sem acentos.
4. Termos duplicados são removidos (`arroz arroz` → apenas `arroz`).
5. Se nenhum termo válido restar (ex.: `q=%%%`), a API retorna `400`.

---

### 3. Resposta

#### 3.1 Estrutura

```json
{
  "query": "arroz camil",
  "terms": ["arroz", "camil"],
  "total": 5,
  "limit": 20,
  "offset": 0,
  "items": [
    {
      "id": 42,
      "code": "10628",
      "external_id": 9132,
      "name": "ARROZ  7 CEREAIS INTEGRAIS CAMIL CX 12 UN 1KG",
      "price": 15.99,
      "last_verification": "2026-10-20",
      "quantity_system": 166.0,
      "barcodes": ["17896006779824", "7896006779841"]
    }
  ]
}
```

#### 3.2 Campos da resposta

| Campo    | Tipo       | Descrição                                                                                         |
| :------- | :--------- | :------------------------------------------------------------------------------------------------ |
| `query`  | `string`   | Consulta original enviada em `q`.                                                                 |
| `terms`  | `string[]` | Termos normalizados efetivamente usados na busca. Útil para exibir “resultados para...”.          |
| `total`  | `int`      | Total de produtos que atendem à busca (considerando todos os filtros), independente da paginação. |
| `limit`  | `int`      | Limite aplicado na página atual.                                                                  |
| `offset` | `int`      | Deslocamento aplicado na página atual.                                                            |
| `items`  | `object[]` | Lista de produtos da página.                                                                      |

#### 3.3 Campos de cada item (`items[]`)

| Campo               | Tipo            | Descrição                                                                                  |
| :------------------ | :-------------- | :----------------------------------------------------------------------------------------- |
| `id`                | `int`           | ID interno do produto (`productv2.id`).                                                    |
| `code`              | `string`        | Código oficial do produto no sistema.                                                      |
| `external_id`       | `int`           | ID externo do produto (ERP).                                                               |
| `name`              | `string`        | Nome/descrição do produto.                                                                 |
| `price`             | `float`         | Preço cadastrado.                                                                          |
| `last_verification` | `date \| null`  | Data da última verificação do produto.                                                     |
| `quantity_system`   | `float \| null` | Estoque atual na filial informada em `local`. Retorna `null` quando `local` não é enviado. |
| `barcodes`          | `string[]`      | Códigos de barras vinculados ao produto (ordenados).                                       |

---

### 4. Exemplos de Uso

#### 4.1 Busca simples

```http
GET /v2/products/search?q=arroz
Authorization: Bearer <token>
```

```bash
curl -G "https://caicoestoque.lucascoding.xyz/v2/products/search" \
  -H "Authorization: Bearer <token>" \
  --data-urlencode "q=arroz"
```

#### 4.2 Múltiplas palavras (todas obrigatórias)

```http
GET /v2/products/search?q=arroz%20camil
```

Aplica `%arroz%` **E** `%camil%`. A ordem das palavras não importa.

#### 4.3 Busca sem acentos

```http
GET /v2/products/search?q=acucar%20uniao
```

Encontra produtos como `AÇÚCAR ... UNIÃO ...`.

#### 4.4 Qualquer palavra (`match_all=false`)

```http
GET /v2/products/search?q=arroz%20feijao&match_all=false
```

Retorna produtos que contenham **arroz** ou **feijão**.

#### 4.5 Com estoque da filial

```http
GET /v2/products/search?q=arroz&local=1&limit=10
```

Cada item retornará `quantity_system` com o saldo da filial `1`.

#### 4.6 Paginação

```http
GET /v2/products/search?q=arroz&limit=20&offset=40
```

Use `total` para calcular o número de páginas:

```text
páginas = ceil(total / limit)
```

#### 4.7 Autocomplete / digitação em tempo real

```http
GET /v2/products/search?q=arr&limit=8
```

Recomendação: aplicar **debounce de 300 ms** e enviar `limit` baixo para evitar requisições desnecessárias.

---

### 5. Códigos de Erro

| Status | Situação                                                              | Exemplo de `detail`                                 |
| :----: | :-------------------------------------------------------------------- | :-------------------------------------------------- |
| `400`  | `q` sem nenhum termo válido após normalização (ex.: apenas pontuação) | `Informe ao menos uma palavra válida para a busca.` |
| `401`  | Token ausente, inválido ou expirado                                   | —                                                   |
| `422`  | Parâmetros inválidos (ex.: `q` vazio, `limit > 100`, `offset < 0`)    | Erro de validação padrão do FastAPI                 |

Resposta de erro `400`:

```json
{
  "detail": "Informe ao menos uma palavra válida para a busca."
}
```

> Uma busca válida **sem resultados** retorna `200 OK` com `items: []` e `total: 0`.

---

### 6. Integração no Frontend

#### 6.1 TypeScript / React / Vue

```typescript
type ProductSearchItem = {
  id: number;
  code: string;
  external_id: number;
  name: string;
  price: number;
  last_verification: string | null;
  quantity_system: number | null;
  barcodes: string[];
};

type ProductSearchResponse = {
  query: string;
  terms: string[];
  total: number;
  limit: number;
  offset: number;
  items: ProductSearchItem[];
};

async function searchProducts(
  query: string,
  token: string,
  options: {
    local?: number;
    limit?: number;
    offset?: number;
    matchAll?: boolean;
  } = {},
): Promise<ProductSearchResponse> {
  const params = new URLSearchParams({
    q: query,
    limit: String(options.limit ?? 20),
    offset: String(options.offset ?? 0),
    match_all: String(options.matchAll ?? true),
  });

  if (options.local !== undefined) {
    params.set("local", String(options.local));
  }

  const response = await fetch(`/v2/products/search?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail ?? "Falha ao buscar produtos");
  }

  return response.json();
}
```

Exemplo com debounce:

```typescript
let timer: ReturnType<typeof setTimeout>;

function onSearchChange(value: string) {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const result = await searchProducts(value, token, { limit: 8 });
    setProducts(result.items);
  }, 300);
}
```

#### 6.2 Kotlin / Android (Retrofit)

```kotlin
data class ProductSearchItem(
    val id: Int?,
    val code: String,
    @SerializedName("external_id") val externalId: Int,
    val name: String,
    val price: Double,
    @SerializedName("last_verification") val lastVerification: String?,
    @SerializedName("quantity_system") val quantitySystem: Double?,
    val barcodes: List<String>
)

data class ProductSearchResponse(
    val query: String,
    val terms: List<String>,
    val total: Int,
    val limit: Int,
    val offset: Int,
    val items: List<ProductSearchItem>
)

interface ProductSearchApi {
    @GET("v2/products/search")
    suspend fun searchProducts(
        @Query("q") query: String,
        @Query("local") local: Int? = null,
        @Query("limit") limit: Int = 20,
        @Query("offset") offset: Int = 0,
        @Query("match_all") matchAll: Boolean = true
    ): ProductSearchResponse
}
```

---

### 7. Observações de Performance

- A busca usa `%termo%`, que **não aproveita índices B-tree comuns**. Para o volume atual do catálogo isso é aceitável, mas em bases muito grandes recomenda-se um índice trigram funcional:

  ```sql
  CREATE EXTENSION IF NOT EXISTS pg_trgm;

  CREATE INDEX IF NOT EXISTS ix_productv2_name_search_trgm
      ON productv2
      USING gin (
          translate(lower(name),
                    'áàâãäéèêëíìîïóòôõöúùûüçñ',
                    'aaaaaeeeeiiiiooooouuuucn') gin_trgm_ops
      );
  ```

- Cada requisição executa:
  1. uma consulta de `COUNT(*)` para o `total`;
  2. uma consulta paginada dos produtos;
  3. uma consulta de códigos de barras apenas dos produtos da página;
  4. uma consulta de estoque apenas se `local` for informado.
- Para telas de autocomplete, use `limit` entre `8` e `10` e debounce no cliente.
- Evite `offset` muito alto em bases grandes; para scroll infinito prefira avançar em páginas pequenas.

---

### 8. Relação com as Demais Rotas de Produtos

| Rota                                 | Uso                                                                                                                     |
| :----------------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| `GET /v2/products/search`            | Descobrir produtos por nome (esta rota).                                                                                |
| `GET /v2/products/{code}`            | Obter detalhes completos de um produto por código, incluindo todos os códigos de barras e estoques de todas as filiais. |
| `GET /v2/products/barcode/{barcode}` | Localizar um produto por código de barras.                                                                              |
| `GET /receipt/product-info/{code}`   | Auto-completar o formulário de recebimento a partir do código escolhido.                                                |

Fluxo sugerido para o recebimento:

```text
1. Operador digita parte do nome
   → GET /v2/products/search?q=arroz+camil&local=1
2. Seleciona o produto na lista (usa o `code` retornado)
   → GET /receipt/product-info/{code}
3. Formulário preenchido com nome, estoque do sistema e código de barras
```

---

### 9. Arquivos Envolvidos

| Arquivo                            | Responsabilidade                                                                  |
| :--------------------------------- | :-------------------------------------------------------------------------------- |
| `app/routers/v2/product_search.py` | Implementação da rota de busca, normalização de termos e montagem da resposta.    |
| `app/models/productsv2.py`         | Modelos `ProductSearchItem` e `ProductSearchResponse`.                            |
| `app/routers/v2/productsv2.py`     | Registro do router de busca **antes** de `/{code}` para evitar conflito de rotas. |
| `app/database/__init__.py`         | Sessão do banco de dados.                                                         |

> **Importante:** a rota de busca precisa continuar registrada antes de `GET /v2/products/{code}`. Caso contrário, `search` seria interpretado como um código de produto.

---

<a id="doc-rank"></a>

## Parte 15 — Plano de Redesenho do Rank / Point_Rank (justiça e profissionalização)

> Documento de planejamento. **Não implementa nada.** Nenhuma alteração de código, schema ou migration foi feita. Serve como base para decisão antes de qualquer implementação.

### 1. Contexto atual (resumo do que existe)

- Pontos são creditados em `Point_Rank` apenas após **aprovação administrativa** (`README.md#doc-approval`).
- Valores hoje são **fixos**:
  - Conferência (`Criar Conferência`): `+2` pontos, uma vez por cadastro, janela de validação `days=5`.
  - Avaria (`Criar Avaria`): `+5` pontos.
  - Task concluída (`Concluir Task`): `+5` pontos por task.
  - Item de task (`Conferir produto na task`): `+3` pontos por produto, janela `days=5`.
  - Recebimento finalizado: `+10` pontos.
  - Vencimento (`Criar Vencimento`): `+5` pontos.
- Anti-duplicidade via `Validation_Point_Rank` (mesma ação/código/local dentro da janela de dias).
- Estorno automático ao deletar/reprovar registros.
- Regra recente: item com `difference == 0` não gera `point_rank` (conference e task_item).

#### Limitações percebidas

1. **Pontos fixos por ação** não refletem dificuldade, volume, qualidade ou risco do trabalho.
2. **Incentivo a volume bruto**: quem processa mais itens ganha mais, mesmo com erros ou retrabalho.
3. **Ausência de gate de qualidade**: accuracy, segurança e conformidade não bloqueiam pontuação.
4. **Normalização fraca entre filiais/turnos**: tarefas mais fáceis ou turnos com mais volume distorcem o ranking.
5. **Janelas fixas de anti-duplicidade** podem ser exploradas (cadastros repetidos em dias diferentes).
6. **Sem componente de equipe/mentoria**, o que pode prejudicar colaboração (stack ranking puro).

### 2. Princípios de sistemas profissionais (referências)

Conceitos consolidados em gestão de desempenho e gamificação de armazém/operadores:

- **Balanced Scorecard / scorecard balanceado**: múltiplos fatores com pesos que somam 100%, evitando que um único KPI domine (`throughput` vs. `accuracy` vs. `safety`).
- **Quality gates**: pontos só são creditados se gates de qualidade/segurança forem atendidos (sem ponto para ação com erro crítico).
- **Normalização por dificuldade/tempo padrão**: pontos ajustados pelo tempo padrão da tarefa (standard time), reduzindo desigualdade entre tarefas leves e pesadas.
- **Diminishing returns / tetos diários**: ganhos marginais decrescentes e caps diários/semanais para evitar "farm" de pontos.
- **Ranking relativo/percentil** em vez de absoluto: compara desempenho dentro do mesmo grupo (filial/turno), reduzindo distorção por volume.
- **Anti-gaming**: auditoria, reversão, janelas, limites, revisão por pares/supervisor, transparência.
- **Componente de equipe**: parte da pontuação individual depende do resultado do time (colaboração).
- **Decaimento/recência**: pontos recentes pesam mais; desempenho antigo decai gradualmente.

Fontes consultadas (artigos/estudos): gamificação em armazéns (fairness, normalização por dificuldade e tempo padrão, quality/safety gates), McKinsey (fairness factor: metas ligadas a prioridades, coaching, standout vs. converging performance), Kellogg (riscos de stack ranking e combinação de ranking relativo + absoluto), Oracle (performance standards e reward criteria por throughput/efficiency), Culture Amp (escala com spread/validity e calibração), Hively HR (scorecard com pesos somando 100%).

### 3. Tipos de alteração de funcionamento do rank (ao menos 3)

Abaixo estão **4 tipos** independentes. Podem ser combinados. Cada um altera a forma como `point_rank` é calculado/creditado.

#### Tipo A — Scorecard balanceado com pesos e quality gates

**Mudança:** substituir pontos fixos por um **score composto** com fatores ponderados (soma 100%), onde cada fator só pontua se gates mínimos forem atendidos.

Exemplo de fatores para conferência/avaria/task:

- Accuracy (acurácia): peso 40% — baseado em `difference` vs. tolerância, erros de cadastro, retrabalho.
- Throughput (volume): peso 25% — quantidade de itens processados corretamente.
- Timeliness (prazo): peso 15% — dentro do prazo da task/recebimento.
- Safety/Compliance: peso 10% — checklist de segurança/EPI, sem incidentes.
- Collaboration/Team: peso 10% — apoio a colegas, mentoria, revisão.

**Quality gates (bloqueiam pontos):**

- Se houver erro crítico (ex.: `difference` fora da tolerância sem justificativa) → 0 pontos naquele item.
- Se safety checklist não concluído → 0 pontos naquele turno/ação.
- Se cadastro reprovado → estorno (já existe).

**Impacto no sistema:**

- Pontos deixam de ser inteiros fixos e passam a ser **decimais calculados** (ex.: 0–5 por ação).
- Necessário armazenar **score components** (breakdown) para transparência/auditoria.
- Frontend passa a exibir "por que" a pontuação foi X.

#### Tipo B — Normalização por dificuldade/tempo padrão + diminishing returns + caps

**Mudança:** ajustar pontos pelo **tempo padrão** da tarefa e aplicar **ganhos decrescentes** e **tetos** diários/semanais.

Componentes:

1. **Pontos base por standard time**: `pontos = base × (tempo padrão da tarefa / tempo médio)`, com clamp (min/max) para evitar extremos.
2. **Diminishing returns**: a N-ésima ação do mesmo tipo no dia vale menos (ex.: 100%, 80%, 60%, floor 30%).
3. **Caps**: teto diário/semanal por usuário e por tipo de ação (ex.: max 50 pts/dia em conferência).
4. **Anti-farm por janela**: janela de anti-duplicidade dinâmica (ex.: por produto+filial+semana) em vez de dias fixos.

**Impacto no sistema:**

- Requer **tabela de tempos padrão** por tipo de tarefa/produto (ou estimativa por dificuldade).
- `Validation_Point_Rank` passa a considerar contagem no período e aplicar fator.
- Ranking de volume puro deixa de dominar.

#### Tipo C — Ranking relativo/percentil + componente de equipe

**Mudança:** em vez de pontos absolutos, usar **percentil dentro do grupo** (filial/turno/período) e adicionar **componente de equipe**.

Componentes:

1. **Percentil**: a pontuação final do período = posição relativa do operador dentro do grupo (ex.: top 10% = 100 pts, mediano = 50).
2. **Componente de equipe**: parte da pontuação individual (ex.: 20%) depende do resultado agregado da equipe (accuracy média, zero incidentes).
3. **Calibração**: gestor pode ajustar dentro de banda (ex.: ±10%) com justificativa, registrada em auditoria.

**Impacto no sistema:**

- Requer **fechamento de período** (mensal/semanal) para calcular percentis.
- Ranking deixa de ser em tempo real absoluto; pode coexistir com "pontos de atividade" em tempo real.
- Reduz competição tóxica e incentiva mentoria (stars distribuídos).

#### Tipo D — Decaimento temporal + revisão por pares/supervisor + transparência

**Mudança:** pontos antigos perdem peso ao longo do tempo; revisão humana para casos excepcionais; painel transparente.

Componentes:

1. **Decay**: pontos com mais de X dias perdem Y% por semana (ex.: meia-vida de 30 dias), evitando que ranking histórico congele.
2. **Revisão por pares/supervisor**: ações de alto impacto (ex.: avaria de alto valor) exigem confirmação de segundo operador/supervisor para pontuar (4-eyes).
3. **Transparência**: cada `Point_Rank` expõe `score_breakdown` (fatores, pesos, gates, fatores de normalização) e motivo de não pontuação.
4. **Feedback loop**: operador vê "por que não pontuou" e "como melhorar" (mensagens acionáveis).

**Impacto no sistema:**

- Requer recalcular pontuação efetiva sob demanda (decay) ou job periódico.
- Aumenta carga de revisão humana; deve ser aplicado só a ações de alto risco/valor.

### 4. Combinações sugeridas (roadmap)

- **Fase 1 (baixo risco, alto valor):** Tipo A (scorecard + gates) + manter pontos atuais como fallback. Adiciona `score_breakdown` e gates de qualidade; não muda valores base ainda.
- **Fase 2:** Tipo B (normalização por standard time + caps + diminishing returns) para conferência e task_item.
- **Fase 3:** Tipo D (decay + transparência + 4-eyes para alto valor).
- **Fase 4 (opcional):** Tipo C (percentil + equipe) para ranking de período, mantendo pontos de atividade em tempo real.

### 5. Métricas de sucesso (para validar justiça)

- Redução de cadastros com `difference` fora da tolerância após pontuação ponderada.
- Redução de concentração de pontos no top 5% (Gini do ranking).
- Aumento de accuracy média sem queda de throughput.
- Redução de incidentes de segurança/retrabalho.
- Percepção de justiça (survey interno): ≥ 70% "sistema justo".
- Tempo de fechamento de período e carga de calibração aceitável.

### 6. Riscos e mitigação

- **Complexidade excessiva**: começar com poucos fatores e pesos simples; iterar.
- **Gaming de novos fatores**: auditoria contínua, revisão de pesos trimestral.
- **Resistência cultural**: comunicação clara, piloto em uma filial, opt-in inicial.
- **Performance de cálculo**: pré-calcular scores em job noturno; cache de percentis.
- **Dados incompletos** (standard time, safety checklist): não bloquear pontuação até dados existirem; aplicar fator neutro (1.0) inicialmente.

### 7. O que NÃO mudar sem decisão explícita

- Manter aprovação administrativa como gate final (não pontuar no cadastro).
- Manter estorno automático ao deletar/reprovar.
- Manter regra "difference == 0 não pontua" para conference/task_item.
- Não remover ranking existente; introduzir como "v2" em paralelo até validação.

### 8. Próximos passos (sem implementação)

1. Escolher quais tipos (A–D) e fatores entram na v1.
2. Definir pesos e gates com operação (supervisores + RH/qualidade).
3. Especificar schema de `score_breakdown` (JSON) e tabelas de standard time.
4. Piloto em uma filial por 30 dias; medir métricas da seção 5.
5. Só então implementar (fora do escopo deste documento).

---

<a id="doc-stock-tools"></a>

## Parte 16 — Ferramentas de estoque

Documentação das rotas de `/stock-tools`: listagem de frutas e verduras,
listagem a partir de PDF do ERP e listagem a partir de texto livre.

Todas as rotas exigem o token JWT no cabeçalho:

```
Authorization: Bearer <token>
```

### Formato comum da listagem

As listagens devolvem somente código e nome do produto. A listagem por PDF
também devolve o saldo lido do PDF. O estoque do sistema não é lido, e a filial
não é necessária nas listagens nem nas exportações.

| Campo         | Tipo          | Descrição                                          |
| ------------- | ------------- | -------------------------------------------------- |
| `code`        | string        | Código do produto no cadastro.                     |
| `external_id` | int           | ID externo do produto.                             |
| `name`        | string        | Nome do produto.                                   |
| `pdf_stock`   | float ou nulo | Saldo lido do PDF. Só aparece na listagem por PDF. |

Cada listagem também devolve:

| Campo           | Descrição                                         |
| --------------- | ------------------------------------------------- |
| `total`         | Quantidade de produtos encontrados.               |
| `missing_codes` | Códigos enviados que não existem no cadastro.     |
| `items`         | Lista de produtos na ordem dos códigos recebidos. |

A ordem dos códigos é mantida, e códigos repetidos aparecem uma vez só.

### Exportações comuns

As rotas de Excel, PDF e impressão usam as mesmas colunas:

| Código | Produto | Estoque atual | Estoque físico | Diferença |
| ------ | ------- | ------------- | -------------- | --------- |

Nas ferramentas de frutas e verduras e de texto livre, as colunas **Estoque
atual**, **Estoque físico** e **Diferença** ficam em branco.

Na ferramenta de PDF, o saldo lido do PDF pode preencher **Estoque atual**, mas
só quando o usuário pedir. O padrão é sem saldo. As colunas **Estoque físico** e
**Diferença** ficam sempre em branco.

| Rota        | Resultado                                                                   |
| ----------- | --------------------------------------------------------------------------- |
| `.../excel` | Arquivo `.xlsx`.                                                            |
| `.../pdf`   | Arquivo `.pdf` em A4.                                                       |
| `.../print` | Página HTML pronta para imprimir. Mostra também os códigos não encontrados. |

As rotas de exportação não guardam estado no servidor. Elas recebem os códigos
por query string, assim o arquivo ou o texto é lido uma vez só no primeiro POST.

Aceita os dois formatos:

```
?codes=1234&codes=5678
?codes=1234,5678
```

Nomes dos arquivos:

- `frutas_verduras.xlsx` e `frutas_verduras.pdf`;
- `listagem_texto.xlsx` e `listagem_texto.pdf`;
- `listagem_produtos.xlsx` e `listagem_produtos.pdf`.

### Criar task

As três ferramentas têm `POST .../task`. A rota cria uma `Task` com situação
`pending` (aguardando aprovação) e um `TaskItem` por produto.

A task recebe:

- `user_id` e `user_name` do usuário do token;
- `branch_code` do campo `local` do token;
- `quantity` igual ao número de itens;
- `quantity_system`, `quantity_real`, `difference` e `cost_total` vazios;
- `cost` igual ao preço unitário do produto no cadastro.

Se o token não tiver `local`, a rota devolve `400`. Se nenhum produto for
encontrado, a rota devolve `404`.

---

### 1. Frutas e verduras

Usa a lista fixa de códigos de `fruit_vegetable_codes.py` (198 códigos).

#### `GET /stock-tools/fruits-vegetables`

Devolve a listagem completa. Não recebe `branch_code`.

Resposta:

```json
{
  "total": 190,
  "total_codes": 198,
  "missing_codes": ["999999"],
  "items": [
    {
      "code": "002024",
      "external_id": 123,
      "name": "Banana prata kg"
    }
  ]
}
```

`total_codes` é o tamanho da lista fixa. `total` é o número de produtos
encontrados no cadastro.

#### Exportações

| Método | Rota                                   | Parâmetros |
| ------ | -------------------------------------- | ---------- |
| GET    | `/stock-tools/fruits-vegetables/excel` | nenhum     |
| GET    | `/stock-tools/fruits-vegetables/pdf`   | nenhum     |
| GET    | `/stock-tools/fruits-vegetables/print` | nenhum     |

As três colunas de estoque saem em branco.

#### `POST /stock-tools/fruits-vegetables/task`

Não recebe corpo. A filial vem do token.

Resposta:

```json
{
  "message": "Task criada com a listagem de frutas e verduras.",
  "task": {
    "id": 10,
    "user_id": 1,
    "user_name": "Lucas",
    "quantity": 190,
    "completed": false,
    "branch_code": 7,
    "created_date": "2026-12-09",
    "approval_status": "pending",
    "rejection_reason": null,
    "approved_by": null,
    "approved_at": null
  },
  "missing_codes": ["999999"],
  "items": []
}
```

---

### 2. Listagem a partir de PDF do ERP

Lê o PDF padrão do ERP, relatório "Produtos sem Venda no Período". O PDF deve
ter texto; PDF só com imagem não é aceito. Limite de 20 MB.

A leitura tenta dois caminhos:

1. Por linha, quando o PDF mantém as quebras de linha.
2. Pelo texto corrido, quando o PDF perde as quebras. Neste caso o código só é
   aceito se o nome depois dele bater com o nome do produto no cadastro.

O saldo é o último número da linha do item. Exemplo:
`001234 BANANA PRATA KG FORNECEDOR X 12,5`.

#### `POST /stock-tools/product-listing`

Envio `multipart/form-data`:

| Campo  | Tipo    | Obrigatório | Descrição   |
| ------ | ------- | ----------- | ----------- |
| `file` | arquivo | sim         | PDF do ERP. |

Exemplo:

```bash
curl -X POST "$BASE/stock-tools/product-listing" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@relatorio.pdf"
```

Resposta:

```json
{
  "source_file": "relatorio.pdf",
  "total": 58,
  "pdf_total_codes": 60,
  "codes": ["001234", "005678"],
  "missing_codes": ["009999"],
  "items": [
    {
      "code": "001234",
      "external_id": 123,
      "name": "Banana prata kg",
      "pdf_stock": 12.5
    }
  ]
}
```

`pdf_total_codes` é o número de códigos lidos do PDF. `total` é o número de
produtos encontrados no cadastro. `pdf_stock` só aparece quando o PDF traz um
saldo no fim da linha.

Erros:

| Código | Motivo                                                                    |
| ------ | ------------------------------------------------------------------------- |
| `400`  | PDF vazio, com mais de 20 MB, protegido por senha, sem texto ou inválido. |
| `422`  | Nenhum código de produto encontrado no PDF.                               |

#### Exportações

| Método | Rota                                 | Parâmetros                                          |
| ------ | ------------------------------------ | --------------------------------------------------- |
| GET    | `/stock-tools/product-listing/excel` | `codes`, `include_pdf_stock`, `pdf_stock`           |
| GET    | `/stock-tools/product-listing/pdf`   | `codes`, `include_pdf_stock`, `pdf_stock`           |
| GET    | `/stock-tools/product-listing/print` | `codes`, `include_pdf_stock`, `pdf_stock`, `source` |

| Parâmetro           | Tipo     | Padrão      | Uso                                            |
| ------------------- | -------- | ----------- | ---------------------------------------------- |
| `codes`             | lista    | obrigatório | Códigos da listagem.                           |
| `include_pdf_stock` | booleano | `false`     | Preenche **Estoque atual** com o saldo do PDF. |
| `pdf_stock`         | lista    | vazio       | Saldo no formato `CODIGO=VALOR`.               |
| `source`            | string   | vazio       | Nome do PDF de origem na impressão.            |

`source` aparece no cabeçalho da impressão.

`include_pdf_stock` é `false` por padrão. Quando é `true`, a coluna **Estoque
atual** recebe o saldo enviado em `pdf_stock`. O saldo vai no formato
`CODIGO=VALOR`. Para vários produtos, separe os pares com `;`. Código sem saldo
enviado fica em branco.

Exemplo:

```
/stock-tools/product-listing/excel?codes=001234,005678&include_pdf_stock=true&pdf_stock=001234=12,5;005678=3
```

O servidor não guarda o saldo. Envie de volta o `pdf_stock` recebido na resposta
do POST.

Sem `include_pdf_stock` ou sem `pdf_stock`, as três colunas de estoque saem em
branco.

#### `POST /stock-tools/product-listing/task`

Corpo:

```json
{ "codes": ["001234", "005678"] }
```

Resposta igual à resposta de task das frutas e verduras, com a mensagem
`"Task criada com a listagem do PDF."`.

---

### 3. Listagem a partir de texto livre

Lê os códigos de uma mensagem, por exemplo a do grupo de encarregados. Depois
procura cada código no cadastro e monta a listagem só com código e produto.

#### Como os códigos são lidos

As regras aceitam:

- número no começo da linha;
- número marcado com `*` (ou `•`, `·`, `▪`) em qualquer ponto da linha;
- número seguido de espaço, `-`, `/`, `,`, `;`, `:` ou fim de linha;
- um segundo código depois de `/` ou `-` na mesma linha
  (`54-12061`, `11378/ 11379`).

Exemplos aceitos:

```
114- Coxão mole bovino kg
*54-12061- Coxão mole
*11378/ 11379- Acém
*809/Frango carcaça cong 1.2kg
```

Assim, tamanhos e quantidades como `1.010kg`, `250g`, `144 sache`, `1.7`,
`175/154un` e `2kg` não entram como código.

Quando as regras não encontram nenhum código e existe a variável
`MARITACA_API_KEY`, o texto vai para a IA da Maritaca. A IA devolve os códigos e
o servidor valida cada número antes de usar. Se a IA falhar, a resposta é a
mesma de texto sem código.

#### Zeros à esquerda

Depois da leitura, cada código é procurado no cadastro nesta ordem:

1. Código exato.
2. Código com zeros à esquerda até 6 dígitos (`9342` vira `009342`).
3. Código sem zeros à esquerda, só quando não é ambíguo.

Código que continua sem correspondência vai para `missing_codes` como veio no
texto.

#### `POST /stock-tools/text-listing`

Corpo:

```json
{
  "text": "Bom dia! Segue a lista:\n*114- Coxão mole bovino kg\n*54-12061- Coxão mole\n*809/Frango carcaça cong 1.2kg"
}
```

`text` é obrigatório. Limite de 20.000 caracteres e de 1.000 códigos.

Exemplo:

```bash
curl -X POST "$BASE/stock-tools/text-listing" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"text": "*114- Coxão mole bovino kg\n*54-12061- Coxão mole"}'
```

Resposta:

```json
{
  "total": 2,
  "text_total_codes": 3,
  "codes": ["000114", "000054", "012061"],
  "missing_codes": [],
  "items": []
}
```

`text_total_codes` é o número de códigos lidos do texto. `total` é o número de
produtos encontrados no cadastro.

Erro:

| Código | Motivo                                                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `422`  | Nenhum código encontrado no texto. Mensagem: "Nenhum código de produto encontrado no texto. Coloque um código por linha ou marque cada código com \*." |

#### Exportações

| Método | Rota                              | Parâmetros |
| ------ | --------------------------------- | ---------- |
| GET    | `/stock-tools/text-listing/excel` | `codes`    |
| GET    | `/stock-tools/text-listing/pdf`   | `codes`    |
| GET    | `/stock-tools/text-listing/print` | `codes`    |

As três colunas de estoque saem em branco.

#### `POST /stock-tools/text-listing/task`

Corpo:

```json
{ "codes": ["000114", "000054", "012061"] }
```

Resposta igual à resposta de task das frutas e verduras, com a mensagem
`"Task criada com a listagem do texto."`.

---

### Variáveis de ambiente

| Variável            | Padrão                                                | Uso                                                      |
| ------------------- | ----------------------------------------------------- | -------------------------------------------------------- |
| `DATABASE_URL`      | `postgresql+psycopg2://user:password@localhost/banco` | Banco da API.                                            |
| `MARITACA_API_KEY`  | vazio                                                 | Chave da IA. Sem ela, a lista de texto usa só as regras. |
| `MARITACA_BASE_URL` | `https://chat.maritaca.ai/api`                        | Endereço da API da Maritaca.                             |
| `MARITACA_MODEL`    | `sabia-4`                                             | Modelo usado na leitura do texto.                        |

O arquivo `.envexample` na raiz mostra todas as variáveis, inclusive as de
alerta de valor alto e de cruzamento com o ERP.

### Erros comuns

| Código | Motivo                                                                                               |
| ------ | ---------------------------------------------------------------------------------------------------- |
| `400`  | Nenhum código na query (`codes`), `pdf_stock` inválido, PDF inválido ou usuário sem filial no token. |
| `401`  | Token ausente ou inválido.                                                                           |
| `404`  | Nenhum produto encontrado ao criar a task.                                                           |
| `422`  | Nenhum código encontrado no texto, no PDF ou na lista.                                               |

### Arquivos do código

| Arquivo                                            | Conteúdo                                                         |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| `app/routers/stock_tools/__init__.py`              | Registra o prefixo `/stock-tools`.                               |
| `app/routers/stock_tools/listing.py`               | Montagem da listagem, Excel, PDF, impressão e criação de task.   |
| `app/routers/stock_tools/fruit_vegetables.py`      | Rotas de frutas e verduras.                                      |
| `app/routers/stock_tools/fruit_vegetable_codes.py` | Lista fixa dos 198 códigos.                                      |
| `app/routers/stock_tools/product_listing.py`       | Rotas da listagem por PDF.                                       |
| `app/routers/stock_tools/pdf_codes.py`             | Leitura dos códigos e do saldo do PDF.                           |
| `app/routers/stock_tools/text_listing.py`          | Rotas da listagem por texto.                                     |
| `app/routers/stock_tools/text_codes.py`            | Leitura dos códigos do texto, fallback de IA e zeros à esquerda. |
| `app/models/stock_tools.py`                        | Modelos de entrada e saída das rotas.                            |
