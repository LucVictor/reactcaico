# Mudanças de rotas para o frontend — segurança (22/12/2026)

Guia de migração do frontend para as mudanças de segurança feitas no backend (Parte 2 do plano de
adequação à LGPD). Leia junto com o `README.md` atualizado.

> **Resumo:** o login continua igual, mas o token agora carrega só identificação mínima, as
> imagens de `/uploads` exigem `Authorization: Bearer`, o cadastro de usuário passou a ser JSON e
> a visualização pública de vencimentos deixou de expor quem cadastrou.

## 1. Resumo do impacto

| Rota | O que mudou | Ação no frontend |
| --- | --- | --- |
| `POST /auth/login` | Mesma resposta. Novo bloqueio `429` após 5 falhas do usuário ou 20 do IP em 15 min. | Tratar `429` e mostrar tempo de espera (`Retry-After`). |
| `POST /auth/logout` | **Nova rota.** Revoga o token no servidor. | Chamar no logout e apagar o token salvo. |
| `POST /auth/logout-all` | **Nova rota.** Revoga todas as sessões do usuário, inclusive a atual. | Opcional: usar em “sair de todos os dispositivos”. |
| `POST /auth/register` | Corpo **JSON** (não mais query/form). Resposta `201`. Senha mínima de **12** caracteres, com letra e número, sem senha comum nem username. | Enviar JSON; usar `admin` booleano; validar senha antes de enviar. |
| `PUT /profile/change-password` | Nova senha segue a mesma política (mínimo 12 caracteres, letras e números, sem senha comum nem username). Revoga as outras sessões (a atual continua válida) e grava log. Senha atual errada devolve `400`. | Tratar `400`; se `sessions_revoked > 0`, avisar que outros aparelhos foram desconectados. |
| `POST /admin/upload-products/` | Exige admin pelo banco (`403` para comum); valida Excel real; limite de 10 MB (`413`); grava log. | Nenhuma mudança de envio; mostrar erro de arquivo inválido/tamanho. |
| Rotas autenticadas | Token inválido, expirado, revogado ou ausente devolve `401` (antes, token ausente podia devolver `403`). | Em qualquer `401`, limpar sessão e ir para o login. |
| `GET /profile/` | Passou a devolver `local` e `admin`, além de `username`, `email`, `name` e `profile_photo`. | Buscar dados do usuário aqui, não decodificando o JWT. |
| `PATCH /admin/users/{id}/deactivate` e `/activate` | **Novas rotas** (só admin). Desativar revoga sessões e bloqueia login (`403`). | Usar no botão de desligar/reativar; `GET /admin/users` traz `active`. |
| `GET /admin/titulares/consulta`, `GET /admin/titulares/exportar` e `POST /admin/titulares/eliminar` | **Novas rotas** (só admin) para direitos do titular (LGPD). Consulta/exportação por `user_id`, `username` ou `nome`; eliminação exige `confirmar: true`. | Criar tela/aba admin só para administradores; exportação baixa um ZIP; tratar `400`, `403` e `404`. |
| `GET /admin/alertas` | **Nova rota** (só admin) que lista os alertas de segurança (falhas repetidas de login e acesso repetido a arquivos). `limit` de 1 a 500. | Opcional: mostrar em uma tela admin; esconder para não admin. Sem mudança em rotas existentes. |
| Rotas antigas de recebimento, vencimento, avaria, conferência e aviso | Passam a respeitar a filial do usuário. Usuário comum recebe `403` ao acessar/alterar registro de outra filial; listas mostram só a própria filial; `created_by` é omitido nas listas de vencimento/avaria/conferência para não admin. `POST /warning/` só aceita destino da própria filial (admin qualquer) e `PUT /warning/read/{id}` só o destinatário ou admin. | Tratar `403`, não depender de `created_by` para usuário comum e revisar telas que filtram por `local`. |
| `GET /admin/acessos-arquivos` e `GET /admin/indicadores` | **Novas rotas** (só admin) para o log de leitura de `/uploads` (P7-T2) e o painel de indicadores (P7-T5). | Opcional: mostrar em telas admin; esconder para não admin. `GET /uploads/...` continua igual para o frontend. |
| `POST /stock-occurrences/` | Com transcrição `ok`, o áudio original é apagado e `audio_url` fica `null`. | Mostrar o player só quando `audio_url` existir. |
| `GET /uploads/...` | **Exige `Authorization: Bearer`.** Sem token: `401`; outra filial: `403`; admin vê tudo. | Carregar imagens com `fetch` + header (exemplo na seção 5). |
| `POST /profile/upload-photo` | Nome aleatório `profile_<uuid>.<ext>`, validação do tipo real e limite de 10 MB. | Usar o campo `profile_photo` retornado; não montar URL pelo id do usuário. |
| `GET /external/shelflife/visualization` | Continua pública, mas sem `created_by` e sem `last_mod`. | Remover o uso de `created_by` na tela pública. |
| `GET /logs/` | Agora é **só admin** (`403` para usuário comum); aceita `limit` e `offset`. | Esconder a tela de logs para não admin; paginar. |
| `POST /message/` e `/message/mailsystem` | `sending_user` do corpo é ignorado (vem do token). `/mailsystem` é só admin. | Remover `sending_user` do corpo; tratar `403`. |
| `GET /message/{id}` e `PUT /message/{id}` | Só destinatário, remetente ou admin; caso contrário, `404`. | Não exibir mensagem de terceiros. |
| Uploads em geral | Tipo real do arquivo e limites de tamanho; `400`/`413`. | Aceitar só formatos válidos; mostrar mensagem de `detail`. |
| Qualquer rota | Erro `500` devolve `{"detail": "Erro interno do servidor"}`. | Não depender de texto técnico na resposta. |

Caminho da rota pública: o backend usa `GET /external/shelflife/visualization`. Não existe rota
`/vencimentos/visualizar`.

## 2. Autenticação e sessão

### 2.1 Conteúdo do token JWT

O token agora tem somente:

```json
{
  "sub": "operador1",
  "id": 12,
  "admin": false,
  "exp": 1790000000
}
```

**Não estão mais no token:** `name`, `email`, `local`, `profile_photo`. Se o frontend decodificava
o JWT para obter esses dados, use:

- `GET /profile/` (Bearer) → `username`, `email`, `name`, `profile_photo`, `local`, `admin`.
- `admin` e `local` também são aplicados pelo backend nas rotas; o valor do token não libera
  permissão.

O backend guarda apenas o hash do token no banco. O token só vale enquanto a sessão existir e não
estiver expirada (120 minutos).

### 2.2 Respostas de sessão

| Situação | Status | Corpo |
| --- | --- | --- |
| Login ok | `200` | `{"access_token": "...", "token_type": "bearer"}` |
| Credenciais inválidas | `401` | `{"detail": "Credenciais inválidas"}` |
| Muitas tentativas | `429` | `{"detail": "Muitas tentativas de login. Tente novamente em 15 minutos."}` + header `Retry-After: 900` |
| Token ausente/inválido/expirado/revogado | `401` | `{"detail": "Token ausente"}` / `"Token inválido"` / `"Sessão inválida ou encerrada"` / `"Sessão expirada"` |

Recomendação: criar um tratamento global para `401` que apaga o token e redireciona para o login
(evita laço de requisições com token velho).

### 2.3 Logout

```http
POST /auth/logout
Authorization: Bearer <token>
```

Resposta (`200`):

```json
{ "message": "Logout realizado" }
```

Depois disso, o token antigo devolve `401`. O frontend deve chamar essa rota e apagar o token
local mesmo se a chamada falhar (por rede, por exemplo).

```ts
export async function logout(token: string) {
  try {
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } finally {
    localStorage.removeItem("access_token"); // ou o storage usado
    // redirecionar para a tela de login
  }
}
```

### 2.4 Deploy e tokens antigos

A rotação de `JWT_SECRET_KEY` (e a migração que apaga sessões antigas em texto claro) invalida
todos os tokens existentes. Após o deploy do backend, os usuários precisam fazer login de novo.
O frontend já deve tratar `401` como sessão encerrada.

## 3. Cadastro de usuário — `POST /auth/register`

**Antes:** parâmetros na query string (`?username=...&password=...`), resposta `200`.

**Agora:** corpo JSON, resposta `201`.

```http
POST /auth/register
Authorization: Bearer <token-de-admin>
Content-Type: application/json
```

```json
{
  "username": "operador2",
  "password": "NovaSenha1234",
  "local": 1,
  "name": "Operador Dois",
  "email": "operador2@empresa.com",
  "admin": false
}
```

Resposta (`201`):

```json
{ "id": 2, "username": "operador2" }
```

Regras:

- Só admin (pelo banco) pode cadastrar; usuário comum recebe `403`.
- Senha: mínimo 12 caracteres, com pelo menos uma letra e um número; sem senha comum e sem
  conter o username. Senha fraca ou dados inválidos: `400`.
- `admin` é booleano (`true`/`false`).
- A senha nunca vai na URL.
- Enviar como query string gera `422`.

## 4. Perfil do usuário

### `GET /profile/` (Bearer)

```json
{
  "username": "operador1",
  "email": "operador1@empresa.com",
  "name": "Operador Um",
  "profile_photo": "uploads/profile_9f2c...e1.png",
  "local": 3,
  "admin": false
}
```

Use esse retorno para preencher o usuário na tela. O valor de `profile_photo` pode ser:

- novo formato: `uploads/profile_<uuid>.<ext>`;
- formato antigo (contas que ainda não trocaram a foto): `uploads/user_<id>.<ext>`.

Não monte o caminho da foto pelo id do usuário. Use sempre o valor de `profile_photo` ou a rota
`GET /profile/photo` (Bearer).

### `POST /profile/upload-photo` (Bearer, `multipart/form-data`)

- Campo: `file` (imagem `jpg`, `jpeg`, `png` ou `webp`; até 10 MB).
- A extensão precisa bater com o conteúdo real do arquivo.
- Resposta `200`: `{"message": "Foto enviada com sucesso!", "profile_photo": "uploads/profile_<uuid>.<ext>"}`.
- Erros: `400` (formato/conteúdo inválido), `413` (arquivo grande), `500` (erro ao salvar).
- A foto antiga é removida do servidor após a troca.

### `GET /profile/photo` (Bearer)

Devolve o arquivo da foto do usuário logado. Também exige `Authorization: Bearer`.

## 5. Arquivos de `/uploads` (mudança crítica)

`/uploads` **não é mais público**. O backend trocou o serviço estático por uma rota autenticada
que confere o usuário, a filial e o admin.

| Acesso | Resultado |
| --- | --- |
| Sem token | `401` |
| Usuário de outra filial | `403` |
| Usuário da mesma filial (ou dono da foto de perfil) | `200` |
| Admin | `200` para todos |
| Arquivo inexistente ou caminho inválido | `404` |

Isso vale para todo caminho retornado pela API, por exemplo:

- `profile_photo` → `/uploads/profile_...` ou `/uploads/user_1.png`;
- `url`/`photo` de avarias (`/uploads/damaged_photos/...`);
- `url`/`photo`/`invoice_photo` de recebimentos (`/uploads/receipts/...`);
- `url` e `audio_url` de ocorrências (`/uploads/stock_occurrences/...`).

### O que quebra

```html
<!-- Deixa de funcionar: <img> não envia o header Authorization -->
<img src="https://api.exemplo.com/uploads/profile_abc.png" />
```

### Como carregar a imagem

Busque o arquivo com `fetch` incluindo o header e use um `blob:` temporário:

```ts
const API_URL = "https://caicoestoque.lucascoding.xyz"; // mesma base atual

export async function fetchProtectedImage(
  pathOrUrl: string,
  token: string,
): Promise<string> {
  const url = pathOrUrl.startsWith("http")
    ? pathOrUrl
    : `${API_URL}/${pathOrUrl.replace(/^\/+/, "")}`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Falha ao carregar imagem (${response.status})`);
  }

  const blob = await response.blob();
  return URL.createObjectURL(blob);
}
```

Uso típico em um componente:

```ts
let objectUrl: string | null = null;

async function loadPhoto() {
  objectUrl = await fetchProtectedImage(profile.profile_photo, token);
  imageElement.src = objectUrl;
}

// ao desmontar o componente ou trocar a imagem:
if (objectUrl) URL.revokeObjectURL(objectUrl);
```

Regras práticas:

- Não coloque o token na URL (`?token=...`); use sempre o header.
- Revogue o `blob:` com `URL.revokeObjectURL` para não vazar memória.
- Não use cache HTTP compartilhado; o backend já envia `Cache-Control: private, no-store`.
- Em caso de `401`/`403`, mostre um placeholder e não exiba erro técnico.

## 6. Visualização pública de vencimentos

`GET /external/shelflife/visualization` **continua pública** (sem token), por decisão do negócio.
A resposta agora tem só campos operacionais:

```json
[
  {
    "id": 10,
    "product_code": "1001",
    "product_name": "Leite Integral 1L",
    "quantity": 20.0,
    "created_date": "2026-12-22",
    "shelflife_date": "2027-01-15",
    "local": 1
  }
]
```

- **Removidos:** `created_by` (nome de quem cadastrou) e `last_mod`.
- Ordenação: por `shelflife_date` e depois por `id`.
- Sem registros: `404` com `{"detail": "Nenhum vencimento encontrado"}`.
- Não há rota `/vencimentos/visualizar`; use o caminho acima.

Se a tela pública mostrava o nome do responsável pelo cadastro, remova essa coluna. O frontend
não deve tentar obter esse nome por fora.

## 7. Logs — `GET /logs/`

- **Somente admin.** Usuário comum recebe `403` com
  `{"detail": "Apenas administradores podem consultar logs."}`.
- Query params: `user`, `date1`, `date2` (juntos), `limit` (1 a 500, padrão 100) e `offset`
  (padrão 0).
- `date1` ou `date2` sozinho: `400` ("Informe date1 e date2 juntos.").
- Formato de data inválido: `400`.
- Ordem: mais recentes primeiro.
- Nenhum log no filtro/página: `404` (`"Logs not found"`).

Exemplo:

```http
GET /logs/?date1=2026-12-01&date2=2026-12-22&limit=50&offset=0
Authorization: Bearer <token-de-admin>
```

Ação no frontend: esconder o menu/tela de logs para `admin === false` e carregar com paginação.

## 8. Mensagens

### `POST /message/` (Bearer)

Corpo:

```json
{
  "message": "Texto",
  "title": "Assunto",
  "destination_user": 12
}
```

- O campo `sending_user` **não é mais aceito como origem**. O backend usa o usuário do token.
  Se o frontend ainda enviar `sending_user`, ele é ignorado; remova do corpo.
- Destinatário inexistente: `404`.

### `POST /message/mailsystem` (Bearer, **somente admin**)

- Mesmo corpo sem `sending_user`: `{"title": "...", "message": "..."}`.
- Usuário comum: `403`.
- Resposta `200`: `{"message": "Mensagens enviadas para todos os usuários"}`.

### `GET /message/mailbox` (Bearer)

Sem mudança: lista só as mensagens do destinatário logado.

### `GET /message/{message_id}` e `PUT /message/{message_id}` (Bearer)

- `GET`: só destinatário, remetente ou admin. Caso contrário, `404`.
- `PUT`: só destinatário ou admin pode marcar `read`/`ok_`. Caso contrário, `404`.
- Se a tela de mensagens buscava mensagens de outros usuários, isso deixa de funcionar (por
  design).

## 9. Uploads: formatos, limites e erros

A validação agora confere o **conteúdo real** do arquivo (não só a extensão).

| Tipo | Formatos aceitos | Limite por arquivo |
| --- | --- | --- |
| Imagem | `jpg`, `jpeg`, `png`, `webp` | 10 MB |
| Áudio (ocorrência) | `m4a`, `mp3`, `ogg`, `wav`, `webm`, `mp4`, `aac` | 25 MB |

Limites da requisição: até **10 arquivos** e **40 MB no total** (imagens + áudio).

Erros:

- `400`: extensão inválida, conteúdo diferente da extensão (ex.: PNG renomeado para `.jpg`),
  arquivo vazio/sem extensão, arquivo grande demais por outro motivo de negócio.
- `413`: arquivo/requisição passa do limite.
- Corpo padrão: `{"detail": "..."}`. Mostre o `detail` para o usuário.

Rotas afetadas:

| Rota | Observação |
| --- | --- |
| `POST /stock-occurrences/` | Fotos (`files`) e `audio`; máx. 10 fotos; 40 MB no total. |
| `POST /damaged/{damaged_id}/photos` | `files`; máx. 10 imagens; 40 MB no total. |
| `POST /receipt/` | Foto legada opcional no `multipart`; valida tipo e tamanho. |
| `POST /receipt/items` e `POST /receipt/{receipt_id}/items` | Fotos de baia, prateleira e nota fiscal; valida tipo e tamanho. |
| `POST /receipt/items/{item_id}/photos` | Novas fotos de item. |
| `POST /receipt/items/{item_id}/invoice-photo` | Foto da nota fiscal. |
| `PATCH /receipt/{receipt_id}/photo/` | Agora exige filial do recebimento ou admin (`403` se outra filial). |
| `POST /profile/upload-photo` | Foto de perfil; 10 MB. |

Dica para o frontend: se o arquivo vier de um `canvas`/`blob` sem extensão, defina o nome com a
extensão correta antes de montar o `FormData` (ex.: `photo.png` para PNG).

## 10. Erros e códigos HTTP

| Código | Significado comum | Ação sugerida |
| --- | --- | --- |
| `400` | Dados/arquivo inválido (ex.: senha fraca, imagem falsa, data inválida) | Mostrar `detail`. |
| `401` | Sem token, token inválido/expirado, sessão revogada | Limpar sessão e ir para o login. |
| `403` | Sem permissão (logs sem admin, arquivo/recebimento de outra filial) | Mostrar "sem permissão". |
| `404` | Registro/arquivo não encontrado (inclui mensagem de terceiro e visualização sem dados) | Mostrar estado vazio. |
| `413` | Upload acima do limite | Reduzir/comprimir o arquivo. |
| `422` | Corpo/query com formato inválido (ex.: cadastro por query string) | Corrigir a chamada. |
| `429` | Login bloqueado por tentativas | Mostrar aviso e usar `Retry-After`. |
| `500` | Erro interno (detalhe não é exposto) | Mensagem genérica; registrar para suporte. |

## 11. CORS

As origens permitidas agora são explícitas no backend (`CORS_ORIGINS`, sem `*`). Se o frontend
roda em outro domínio/porta, peça para incluir a origem no ambiente do backend. Não use
`credentials: "include"` se a autenticação for só por Bearer token.

## 12. Checklist de migração do frontend

- [ ] Tratar `401` de forma global (limpar token e redirecionar para login).
- [ ] Parar de ler `name`, `email`, `local`, `profile_photo` do JWT; usar `GET /profile/`.
- [ ] Chamar `POST /auth/logout` no botão de sair e apagar o token local.
- [ ] Trocar `POST /auth/register` para JSON, `admin` booleano e resposta `201`; validar senha
      (8+ com letra e número).
- [ ] Remover `sending_user` do corpo das mensagens; restringir `/message/mailsystem` a admin.
- [ ] Esconder `GET /logs/` para não admin e usar `limit`/`offset`.
- [ ] Trocar `<img src="/uploads/...">` por carga autenticada (`fetch` + Bearer + `blob:`),
      com `URL.revokeObjectURL` ao desmontar.
- [ ] Usar o campo `profile_photo` retornado (novo nome `profile_<uuid>`), sem montar URL pelo id.
- [ ] Remover a coluna `created_by` da visualização pública de vencimentos.
- [ ] Tratar `429` no login com tempo de espera.
- [ ] Tratar `400`, `413` e `500` nos uploads com mensagens claras e sem detalhe técnico.
- [ ] Atualizar os tipos TypeScript abaixo.
- [ ] Confirmar que a origem do frontend está em `CORS_ORIGINS` no servidor.
- [ ] Coordenar o deploy: backend e frontend juntos (o `/uploads` antigo quebra assim que o
      backend subir).

## 13. Tipos TypeScript de referência

```ts
export interface LoginResponse {
  access_token: string;
  token_type: "bearer";
}

export interface Profile {
  username: string;
  email: string;
  name: string;
  profile_photo: string | null; // ex.: "uploads/profile_...png" ou "uploads/user_1.png"
  local: number;
  admin: boolean;
}

export interface RegisterPayload {
  username: string;
  password: string; // mínimo 12 caracteres, com letra e número, sem senha comum nem username
  local: number;
  name: string;
  email: string;
  admin: boolean;
}

export interface PublicShelflife {
  id: number;
  product_code: string;
  product_name: string;
  quantity: number;
  created_date: string; // YYYY-MM-DD
  shelflife_date: string; // YYYY-MM-DD
  local: number;
}

export interface MessageCreatePayload {
  message: string;
  title: string;
  destination_user: number;
}

export interface SystemMessagePayload {
  message: string;
  title: string;
}
```

## 14. Teste rápido após o deploy

```bash
# 1. A rota pública continua sem token e sem created_by
curl -s https://API/external/shelflife/visualization

# 2. /uploads sem token deve devolver 401
curl -i https://API/uploads/profile_exemplo.png

# 3. Logs com usuário comum: 403; com admin: 200
curl -i -H "Authorization: Bearer <token-comum>" https://API/logs/

# 4. Logout revoga o token
curl -X POST -H "Authorization: Bearer <token>" https://API/auth/logout
curl -i -H "Authorization: Bearer <token>" https://API/profile/   # deve dar 401
```

## 15. Usuário desativado e expurgo (22/12/2026)

- `GET /admin/users` inclui `active` (booleano).
- `PATCH /admin/users/{user_id}/deactivate` (Bearer de admin): marca o usuário como inativo, revoga todas as sessões dele e bloqueia novo login. Resposta: `{"id": 2, "username": "operador2", "active": false, "sessions_revoked": 1}`.
- `PATCH /admin/users/{user_id}/activate` (Bearer de admin): reativa o usuário. Resposta: `{"id": 2, "username": "operador2", "active": true}`.
- Login de usuário desativado: `403` com `{"detail": "Usuário desativado. Procure o administrador."}`.
- Token de usuário desativado: `401`; o frontend deve limpar a sessão (mesmo tratamento global do `401`).
- `hostname` foi removido das tabelas e das respostas de `/admin/logged-users` e `/admin/login-history` (migração automática no startup).
- Ocorrência com `transcription_status: "ok"` devolve `audio_url: null` (o arquivo de áudio é apagado após a transcrição). Não exibir player de áudio nesse caso.

## 15.1. Auditoria e minimização (22/12/2026)

- `GET /admin/users`: query `username`, `name` (trecho), `local`, `active`, `admin`, `limit` (1–500, padrão 100), `offset`. Resposta continua lista; inclui `active` e `deactivated_at`.
- `GET /admin/login-history`: query `user_id`, `username` (trecho), `success`, `date1`, `date2`, `limit`, `offset`. `400` se `date1 > date2`.
- `GET /admin/logged-users`: query `local`, `limit`, `offset`. Resposta sem `hostname`.
- As três rotas gravam log de quem consultou (`Consultar usuários`, `Consultar histórico de logins`, `Consultar usuários logados`).
- `GET /stock-occurrences/` e `GET /stock-occurrences/{id}` gravam log de auditoria (`Consultar ocorrências`, `Consultar ocorrência`). A forma da resposta não muda.
- `PATCH /admin/users/{id}/deactivate` grava `deactivated_at`; `/activate` limpa. O expurgo mensal usa esse campo para anonimizar usuários inativos após 2 anos (padrão).
- Expurgo ampliado: ranking (2 anos), registros operacionais/fotos (5 anos) e usuários inativos (2 anos, anonimizados). Prazos ajustáveis por `POINT_RANK_RETENTION_DAYS`, `OPERATIONAL_RETENTION_DAYS` e `INACTIVE_USER_RETENTION_DAYS`.

## 16. Direitos dos titulares — rotas admin (22/12/2026)

Rotas exclusivas de administrador (`401` sem token, `403` para usuário comum):

- `GET /admin/titulares/consulta?user_id=12` (ou `?username=maria` ou `?nome=Maria%20Silva`): devolve JSON com `alvo`, `resumo`, `dados` (por tabela) e `arquivos` (referências em `uploads/`). Exige exatamente um identificador; `400` se faltar/sobrar; `404` se o usuário não existir. Senha e hash de token não são devolvidos.
- `GET /admin/titulares/exportar?user_id=12` (ou `username`/`nome`): devolve `application/zip` com `dados.json` e os arquivos existentes em `arquivos/`. Nome: `titular_user_<id>.zip` ou `titular_nome_<hash>.zip`. No frontend, baixar com `fetch` + `Authorization` e gerar o download pelo blob (não abrir a URL direto, pois exige o header).
- `POST /admin/titulares/eliminar`: corpo `{"user_id": 12, "confirmar": true, "motivo": "..."}` (ou `username` ou `nome`). Sem `confirmar: true` devolve `400`. Elimina/anonimiza os dados do titular e registra o admin na tabela `log`. Resposta traz contagens (`sessoes_apagadas`, `historicos_login_apagados`, `mensagens_apagadas`, `avisos_apagados`, `foto_perfil_apagada`, `tabelas_alteradas`, `registros_alterados`, `campos_alterados`). Eliminar por nome não altera contas de usuário.
- O backend grava log de quem consultou, exportou ou eliminou. O frontend deve mostrar aviso claro de ação irreversível antes da eliminação e pedir o motivo.

Detalhes e mapa de tabelas: `docs/lgpd/direitos_titulares.md`.

## 17. Alertas de segurança (22/12/2026)

- `GET /admin/alertas?limit=100` (Bearer de admin): devolve `{"total": N, "alertas": [...]}`, com os alertas mais recentes primeiro. Cada item tem `timestamp`, `tipo` (`login_falhas_usuario`, `login_falhas_ip`, `acesso_arquivos_repetido`), `mensagem` e `detalhes`.
- `401` sem token; `403` para usuário comum; `limit` entre 1 e 500 (padrão 100).
- A rota não altera nenhuma rota existente. `POST /auth/login` continua com as mesmas respostas (`401`, `403`, `429`); os alertas são gravados no servidor (log e arquivo `alert_reports/alerts.jsonl`), não na resposta do login.
- O `alerts.jsonl` entra no expurgo mensal (`ALERT_RETENTION_DAYS`, padrão 180 dias), na exportação do titular (`dados.alertas_seguranca`) e tem username, `user_id`, IP e caminho redigidos na eliminação/anonimização do titular.
- `GET /uploads/...` continua igual para o frontend; cada leitura agora alimenta o contador de alerta de acesso repetido.
- Guia operacional: `docs/lgpd/incidentes.md`.

## 18. Autorização por filial e novas rotas admin (22/12/2026)

### 18.1 O que mudou nas rotas antigas

| Rota | Usuário comum | Admin |
| --- | --- | --- |
| `GET /receipt/` | Só recebimentos da própria filial; o parâmetro `local` é ignorado. | Vê todos e filtra por `local`. |
| `GET /receipt/{id}`, `/receipt/id/{id}`, `/receipt/items/{id}` | `403` se o recebimento/item for de outra filial; `404` se não existir. | Acesso total. |
| `POST /receipt/` | `local` diferente da própria filial devolve `403`; sem `local`, usa a filial do usuário. | Pode escolher a filial. |
| `POST /receipt/{id}/items`, `PATCH /receipt/items/{id}`, `PATCH /receipt/{id}`, `/complete`, `/reopen`, `/photo/`, `POST /receipt/items/{id}/photos`, `/invoice-photo`, `DELETE /receipt/...` | `403` se o recebimento for de outra filial. | Acesso total. |
| `GET /receipt/today`, `/active`, `/product-info/{code}` | Sempre a própria filial; o parâmetro `local` é ignorado. | Pode escolher a filial. |
| `GET /shelflife/`, `/damaged/`, `/damaged/between`, `/conference/`, `/conference/between` | Só registros da própria filial; `created_by` **não** vem na resposta. O parâmetro `local` (vencimento) é só admin. | Vê tudo, filtra por `local` e recebe `created_by`. |
| `POST /shelflife/`, `PUT /shelflife/`, `DELETE /shelflife/{id}`, `POST /damaged/`, `POST /damaged/{id}/photos`, `DELETE /damaged/{id}`, `GET /damaged/photo/{id}`, `POST /conference/` | `403` (`Sem acesso a registros de outra filial.`) quando o registro/corpo é de outra filial. | Acesso total. |
| `POST /warning/` | Só para usuário da própria filial; destino de outra filial ou inexistente devolve `403`/`404`. | Pode avisar qualquer usuário. |
| `PUT /warning/read/{id}` | Só o destinatário do aviso; outro usuário recebe `403`. | Pode alterar qualquer aviso. |

O `403` de filial usa `{"detail": "Sem acesso a registros de outra filial."}`. Avisos criados
agora gravam log `Enviar aviso` com o usuário do token.

### 18.2 Novas rotas admin (P7-T2 e P7-T5)

- `GET /admin/acessos-arquivos`: log de leitura de `/uploads`. Query: `user_id`, `allowed` (bool), `file_path` (trecho), `date1`, `date2` (`YYYY-MM-DD`), `limit` (1–500, padrão 100), `offset`. Devolve lista com `id`, `user_id`, `username`, `file_path`, `ip_address`, `allowed`, `status_code`, `accessed_at`. `403` para não admin.
- `GET /admin/indicadores`: painel JSON com `governanca_manual`, `expurgo`, `titulares`, `seguranca`, `usuarios`, `pendencias`. `403` para não admin.
- O frontend não precisa mudar `GET /uploads/...`: cada leitura agora é registrada no servidor.

Guias: `docs/lgpd/incidentes.md` e `docs/lgpd/indicadores.md`.

## 19. Autorização de leitura de registros sensíveis (22/12/2026)

Revisão dos fluxos de recebimento, vencimento, avaria, conferência, aviso e rotas antigas de
leitura de registros de operação.

| Rota | Usuário comum | Admin |
| --- | --- | --- |
| `GET /audit/?code_product=` | Só conferências da própria filial; `created_by` não vem na resposta. | Vê todas as filiais e recebe `created_by`. |
| `GET /target/conference/{moth}` | Só as próprias metas; o parâmetro `user_id` é ignorado. | Vê todas e pode filtrar por `user_id`. |
| `POST /target/conference/` | Só cria meta para o próprio `user_id` (`403` para outro usuário). | Cria para qualquer usuário; usuário inexistente devolve `404`. |
| `POST /local/` | `403` (catálogo de locais é só admin). | Cria local. `GET /local/` continua disponível para logados. |
| `GET /rank/` e `GET /rank/points/{AAAA-MM}` | Só os próprios pontos; `user` em `GET /rank/` é ignorado. | Vê todos e pode filtrar por `user`. |
| `PUT /shelflife/` | Resposta sem `created_by`. | Resposta com `created_by`. |
| `DELETE /conference/{id}` | Só o dono (`user_id` ou, em registro legado sem `user_id`, `created_by` igual ao nome do usuário). | Pode excluir qualquer conferência. |

Os demais fluxos de recebimento, vencimento, avaria, conferência e aviso mantêm as regras da
seção 18. `POST /damaged/type` e `POST /damaged/origin` continuam disponíveis para usuários
logados porque são catálogos operacionais compartilhados.

## 20. Registro de incidentes e contestação de ranking (23/12/2026)

### 20.1 Registro de incidentes (P6-T4) — só admin

- `POST /admin/incidentes`: registra um incidente de segurança (comunicado ou não). Obrigatórios:
  `detected_at`, `detected_by`, `description`, `responsible`. Opcionais: `probable_cause`,
  `affected_data`, `risk_relevant`, `risk_assessment`, `containment_measures`, `anpd_notified`,
  `anpd_notification_date`, `anpd_protocol`, `non_notification_reason`, `subjects_notified`,
  `subjects_notification_date`, `subjects_notification_method`, `subjects_notification_text`,
  `supplement`, `status` (`aberto`/`encerrado`), `closure_notes`. Resposta `201` com o registro e
  `id` (número sequencial).
- `GET /admin/incidentes`: filtros `status`, `anpd_notified` (bool), `date1`, `date2`
  (`AAAA-MM-DD`), `limit` (1–500, padrão 100) e `offset`. Resposta
  `{"total": N, "limit": L, "offset": O, "incidentes": [...]}`.
- `GET /admin/incidentes/{id}`: detalhe. `PATCH /admin/incidentes/{id}`: atualização parcial;
  encerrar exige `closure_notes` e, se não comunicado, `non_notification_reason`.
- `401` sem token; `403` para usuário comum; `404` para id inexistente; `400` para validação.
- Todas gravam log (`Registrar`, `Consultar`, `Atualizar incidente`). Incidentes ficam guardados
  por no mínimo 5 anos.
- Guia: `docs/lgpd/incidentes.md`.

### 20.2 Contestação de ranking (P4-T6)

- `POST /rank/contestacoes`: qualquer usuário logado (não admin) pede revisão humana. Corpo
  `{"point_id": 123, "month": "2026-12", "reason": "..."}` — `point_id` opcional (só ponto
  próprio; o mês é derivado do ponto); sem `point_id`, informe `month` (`AAAA-MM`) ou use o mês
  atual. `reason` obrigatório (até 2000 caracteres). Bloqueia contestação pendente duplicada
  para o mesmo ponto/mês. Resposta `201` com o registro (`status: "pendente"`).
- `GET /rank/contestacoes`: usuário comum vê só as próprias; admin vê todas e pode filtrar por
  `status` (`pendente`/`aceita`/`recusada`), `user_id` e `month`, com `limit` (1–500, padrão 100)
  e `offset`. Resposta `{"total": N, "limit": L, "offset": O, "contestacoes": [...]}`.
- `GET /rank/contestacoes/{id}`: dono ou admin.
- `PATCH /rank/contestacoes/{id}/revisao` (só admin): corpo
  `{"status": "aceita", "review_note": "...", "corrigir_pontos": 12.5}`. `status` só
  `aceita`/`recusada`; `review_note` obrigatório; `corrigir_pontos` opcional, só em contestação
  aceita com `point_id`, entre 0 e 1000. A contestação já respondida devolve `400`.
- `PATCH /rank/points/{point_id}/valor` (só admin): corpo `{"value": 12.5, "reason": "..."}`
  corrige o valor de qualquer ponto (motivo obrigatório, até 500 caracteres).
- A resposta e as correções gravam log (`Responder contestação de ranking`, `Corrigir pontos do
  ranking`). O ranking/boost e as rotas existentes não mudam.
- Regras da fórmula: `GET /rank/boost` (bloco `regras`) e `docs/rank/rank_v1.md`.

## 21. Ranking anonimizado do mês (LGPD)

- `GET /rank/anonimizado?month=AAAA-MM&local_id=`: rota pública (token opcional) com o ranking
  do mês por filial: `posicao`, `nome`, `local_id`, `total` e `sou_eu`. Admins ficam fora; a ordem é
  a mesma do `GET /rank/summary`.
- Sem token, todos os nomes vêm como `Usuário desconhecido`. Com token válido, só o nome do
  usuário que solicitou é retornado; os demais continuam `Usuário desconhecido`.
- Não expõe `user_id`, e-mail, boosts, categorias nem outros dados pessoais. É uma rota para o
  frontend exibir a posição no mês sem identificar colegas.

