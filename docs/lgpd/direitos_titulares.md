# Direitos dos titulares — roteiro e rotas admin (P4-T3 e P4-T4)

> **Data:** 22/12/2026. **Natureza:** roteiro técnico de onde estão os dados pessoais, como
> consultar/exportar e como eliminar/anonimizar com registro. Não é parecer jurídico. Antes de
> atender um pedido, confirme a identidade do titular de forma proporcional e valide com o
> encarregado/jurídico o que tem guarda legal.

As rotas ficam em `app/routers/admin/titulares.py`. A lógica comum (busca, exportação, ZIP e
anonimização) fica em `app/core/titular.py`.

## 1. Rotas admin (P4-T4)

Todas exigem `Authorization: Bearer` de um administrador. Sem token: `401`. Sem admin: `403`.
O administrador que executou fica gravado na tabela `log` (ações `Consultar dados do titular`,
`Exportar dados do titular` e `Eliminar dados do titular`). O log não guarda o nome nem o
username do titular; para busca por nome guarda só um hash curto.

### 1.1 Consultar — `GET /admin/titulares/consulta`

Informe **exatamente um** identificador:

- `user_id=<id>` — usuário cadastrado;
- `username=<login>` — usuário cadastrado;
- `nome=<nome>` — pessoa citada em registros, sem conta (busca por palavra/frase inteira, sem
  diferenciar maiúsculas/minúsculas; exige pelo menos 2 caracteres).

Exemplo:

```bash
curl -H "Authorization: Bearer <token-admin>" \
  "https://API/admin/titulares/consulta?user_id=12"

curl -H "Authorization: Bearer <token-admin>" \
  "https://API/admin/titulares/consulta?username=maria"

curl -H "Authorization: Bearer <token-admin>" \
  "https://API/admin/titulares/consulta?nome=Maria%20Silva"
```

Resposta (JSON):

```json
{
  "gerado_em": "2026-12-22T12:00:00",
  "alvo": {"tipo": "usuario", "user_id": 12, "username": "maria", "nome": "Maria Silva"},
  "resumo": {
    "total_registros": 25,
    "por_tabela": {"user": 1, "log": 3, "receipt": 1},
    "total_arquivos": 7,
    "arquivos_existentes": 7
  },
  "dados": {
    "user": [{"id": 12, "username": "maria", "name": "Maria Silva"}],
    "log": []
  },
  "arquivos": [
    {
      "origem": "user",
      "registro_id": 12,
      "campo": "profile_photo",
      "referencia": "uploads/profile_maria.jpg",
      "caminho": "profile_maria.jpg",
      "existe": true
    }
  ]
}
```

Observações:

- `dados` só traz as tabelas que tiveram registros.
- O cadastro `user` sai **sem `password`**; `activesession` sai **sem `token`** (o hash do token).
- `arquivos` lista referências a `uploads/` e só usa caminho relativo (nunca caminho absoluto).
- Erros: `400` sem identificador, com mais de um, com nome curto ou valor inválido; `404`
  usuário inexistente.

### 1.2 Exportar — `GET /admin/titulares/exportar`

Aceita os mesmos parâmetros da consulta. Devolve um ZIP (`application/zip`) com:

- `dados.json` — o mesmo JSON da consulta;
- `arquivos/<caminho relativo>` — cada arquivo existente em `uploads/` referenciado pelos
  registros encontrados (foto de perfil, fotos de avaria, fotos/notas de recebimento, fotos/áudio
  de ocorrência).

Nome do arquivo: `titular_user_<id>.zip` ou `titular_nome_<hash>.zip`.

```bash
curl -L -H "Authorization: Bearer <token-admin>" \
  -o titular_12.zip \
  "https://API/admin/titulares/exportar?user_id=12"
```

O ZIP é montado em memória. Pedidos com muitos arquivos/áudios podem ficar grandes; nesse caso,
exporte em horário de baixo uso.

### 1.3 Eliminar — `POST /admin/titulares/eliminar`

```bash
curl -X POST -H "Authorization: Bearer <token-admin>" \
  -H "Content-Type: application/json" \
  -d '{"user_id":12,"confirmar":true,"motivo":"Pedido LGPD protocolo 123"}' \
  "https://API/admin/titulares/eliminar"
```

Corpo:

- `user_id` **ou** `username` **ou** `nome` — exatamente um;
- `confirmar: true` — obrigatório; sem isso devolve `400`;
- `motivo` — opcional, até 500 caracteres.

Regras:

- **Usuário cadastrado (`user_id`/`username`)**
  - Anonimiza o cadastro: `username = removido_<id>`, `name = "Usuário removido"`,
    `email = removido_<id>@anon.invalid`, senha aleatória (hash novo), `profile_photo = null`,
    `admin = 0`, `active = false`.
  - Apaga o arquivo da foto de perfil.
  - Apaga sessões ativas, histórico de login (pelo `user_id` e pelo username antigo),
    mensagens enviadas ou recebidas pelo titular e avisos destinados ao titular.
  - Substitui a autoria (`user_name`, `created_by`, `approved_by`, `name_user`, `Point_Rank.name`)
    que for igual ao nome do titular por `"Usuário removido"`.
  - Nos textos livres, troca o nome exato por `[removido]` (respeitando palavra/frase inteira;
    "Maria Silvana" não é alterada por causa de "Maria Silva").
  - Mantém os registros operacionais e a pontuação ligados ao `user_id` do cadastro agora
    anonimizado, para não quebrar estoque, notas, histórico e ranking.
  - `foto de perfil` é apagada; fotos e áudios ligados a avarias, recebimentos e ocorrências ficam
    enquanto esses registros existirem (o áudio já é apagado quando a transcrição fica `ok`).
  - Bloqueia eliminar o próprio usuário (`400`) e o último administrador ativo (`400`).
  - Repetir a eliminação do mesmo `user_id` não altera nada e devolve `ja_anonimizado: true`.
- **Pessoa por nome (`nome`)**
  - Troca o nome exato em campos de autoria e em textos livres por `[removido]`.
  - **Não** altera contas de usuário, sessões, login, mensagens/avisos (só redige textos que
    citam o nome). Se a pessoa tiver conta, use `user_id` ou `username`.

Resposta de eliminação de usuário:

```json
{
  "alvo": {"tipo": "usuario", "user_id": 12},
  "ja_anonimizado": false,
  "sessoes_apagadas": 1,
  "historicos_login_apagados": 2,
  "mensagens_apagadas": 1,
  "avisos_apagados": 1,
  "foto_perfil_apagada": true,
  "tabelas_alteradas": {"log": 2, "conference": 1, "receipt": 1},
  "registros_alterados": 14,
  "campos_alterados": 24,
  "executado_por": {"user_id": 1, "user_name": "Admin Master"}
}
```

O log da eliminação não repete nome nem username do titular; o `motivo` é redigido antes de ir
para o log.

## 2. Mapa de tabelas e campos (P4-T3)

Busca:
- **Usuário:** `user_id` nas colunas de FK **ou** nome estruturado igual ao `user.name` **ou**
  (em `loginhistory`) `username` antigo **ou** nome do titular em texto livre.
- **Nome:** nome estruturado igual ao nome informado **ou** nome em texto livre (palavra/frase
  inteira).

| Tabela | Dados pessoais | Busca | Na eliminação |
| --- | --- | --- | --- |
| `user` | `username`, `name`, `email`, `profile_photo`, `local`, `admin`, `active`, `deactivated_at` (senha nunca sai) | `user_id`/`username` | Cadastro anonimizado e desativado; foto apagada |
| `activesession` | `user_id`, `ip_address`, horários (hash do token não sai; sem `hostname`) | `user_id` | Sessões apagadas |
| `loginhistory` | `user_id`, `username`, `ip_address`, `success`, `message` (sem `hostname`) | `user_id` + username antigo | Apagado |
| `log` | `user_id`, `user_name`, `description` | `user_id`, `user_name`, texto | `user_name` vira `Usuário removido`; descrição redigida; linha mantida |
| `message` | `destination_user`, `sending_user`, `title`, `message` | remetente/destinatário, texto | Apagada se o titular for remetente/destinatário; nas demais, texto redigido |
| `warning` | `destination_user`, `title`, `message` | destinatário, texto | Apagado se for destinado ao titular; nos demais, texto redigido |
| `conference` | `user_id`, `created_by`, `approved_by`, `rejection_reason` | `user_id`, autoria, texto | Autoria/texto anonimizados; registro mantido |
| `damagedproduct` | `user_id`, `created_by`, `approved_by`, `rejection_reason` | `user_id`, autoria, texto | Autoria/texto anonimizados; registro mantido |
| `damagedproductphoto` | `damaged_id`, arquivo `filepath`/`url` | fotos das avarias encontradas | Arquivo/linha mantidos; listados na exportação |
| `shelflife` | `created_by` | `created_by` | `created_by` vira `Usuário removido` |
| `receipt` | `user_id`, `user_name`, `observations`, `photo` | `user_id`, `user_name`, texto | Autoria/texto anonimizados; foto/registro mantidos |
| `receipt_item` | `user_id`, `user_name`, `observations`, `invoice_photo` | `user_id`, `user_name`, texto | Autoria/texto anonimizados; arquivo/registro mantidos |
| `receipt_item_photo` | `receipt_item_id`, `filepath`/`url` | fotos dos itens encontrados | Arquivo/linha mantidos; listados na exportação |
| `task` | `user_id`, `user_name`, `approved_by`, `rejection_reason` | `user_id`, autoria, texto | Autoria/texto anonimizados; registro mantido |
| `productverification` | `user_id` | `user_id` | Mantido ligado ao cadastro anonimizado |
| `point_rank` | `user_id`, `name` | `user_id`, `name` | `name` anonimizado; pontuação mantida |
| `rank_user` | `user_id`, `name_user` | `user_id`, `name_user` | `name_user` anonimizado |
| `rank_boost_snapshot` | `user_id`, `boost` | `user_id` | Mantido ligado ao cadastro anonimizado |
| `checklist` | `user_id`, `user_name`, `created_by` | `user_id`, autoria | Autoria anonimizada |
| `checklistitem` | `user_id` | `user_id` | Mantido ligado ao cadastro anonimizado |
| `target_conference` | `user_id`, `user_name` | `user_id`, `user_name` | `user_name` anonimizado |
| `stockoccurrence` | `user_id`, `user_name`, `storage_location`, `description`, `audio_transcription`, `audio_path`/`audio_url` | `user_id`, `user_name`, texto | Autoria/textos anonimizados; áudio/fotos mantidos conforme o registro |
| `stockoccurrencephoto` | `occurrence_id`, `filepath`/`url` | fotos das ocorrências encontradas | Arquivo/linha mantidos; listados na exportação |
| `stockoccurrenceproduct` | `occurrence_id`, produto | ocorrências encontradas | Mantido; listado na exportação |
| `fileaccesslog` | `user_id`, `username`, `file_path`, `ip_address`, `allowed`, `status_code`, `accessed_at` | `user_id` + username antigo | `username` vira `Usuário removido`; linha mantida (auditoria) |
| `alert_reports/alerts.jsonl` | `user_id`, `username`, IP, caminho do último arquivo e contagens (em `detalhes`) | `user_id` + username (exportado em `dados.alertas_seguranca`) | `username` vira `Usuário removido`; `user_id`, IP e caminho redigidos; evento mantido |
| `rank_contestation` | `user_id`, `user_name`, `point_id`, `month`, `reason`, `review_note`, `reviewed_by_name`, valores do ponto | `user_id`, `user_name`, texto | Nome e textos redigidos; registro mantido (histórico da revisão) |
| `incident` | `created_by_id`/`created_by_name`, `detected_by`, `responsible`, descrição, causa, titulares afetados, medidas, comunicações, encerramento | `created_by_id`, nomes, texto | Nomes e textos redigidos; registro mantido pela guarda legal de 5 anos (Res. 15/2024) |

O `fileaccesslog` (P7-T2) guarda cada leitura ou tentativa em `/uploads` e é apagado pelo expurgo
mensal após 180 dias (`FILE_ACCESS_RETENTION_DAYS`).

O expurgo também anonimiza usuários inativos após 2 anos da desativação
(`INACTIVE_USER_RETENTION_DAYS`, proposto), usando a mesma rotina de anonimização da eliminação de
titular. `GET /stock-occurrences/` e `GET /stock-occurrences/{id}` gravam na tabela `log` quem leu
cada relatório.

Tabelas sem dados pessoais diretos do titular e fora do mapa: `taskitem`, `productv2`, `local`,
`typedamagedproduct`, `origindamagedproduct`, `target_damaged`, `erpjsonfile` e
`erpcrosscheckmatch`. O conteúdo do `erpjsonfile` é minimizado pelo expurgo (P3-T5).

## 3. Arquivos em `uploads/`

| Origem | Campo | Na exportação | Na eliminação |
| --- | --- | --- | --- |
| `user` | `profile_photo` | incluído no ZIP | apagado |
| `damagedproductphoto` | `filepath`/`url` | incluído no ZIP | mantido (avaria mantida) |
| `receipt` | `photo` | incluído no ZIP | mantido (recebimento mantido) |
| `receipt_item` | `invoice_photo` | incluído no ZIP | mantido |
| `receipt_item_photo` | `filepath`/`url` | incluído no ZIP | mantido |
| `stockoccurrence` | `audio_path`/`audio_url` | incluído no ZIP | mantido (já apagado quando transcrição `ok`) |
| `stockoccurrencephoto` | `filepath`/`url` | incluído no ZIP | mantido |

Caminhos são resolvidos sempre dentro de `UPLOAD_DIR` (`app/core/upload_guard.py`); referência
fora da pasta ou arquivo ausente é marcada com `existe: false` e não entra no ZIP.

## 4. Limitações e cuidados

- **Nome:** a busca textual usa palavra/frase inteira, mas nomes iguais (homônimos) são
  indistinguíveis em tabelas sem `user_id`. Prefira `user_id`/`username` para colaboradores.
- **Fotos e voz:** a anonimização de texto não apaga rostos em fotos nem voz em áudios de
  registros mantidos. Se o pedido exigir isso, o encarregado deve decidir entre apagar o arquivo
  ou o registro, com registro do motivo.
- **Guarda legal:** notas fiscais, registros contábeis, logs e o registro de incidentes podem ter
  prazo legal. A eliminação mantém esses registros sem a identificação do titular (no incidente,
  os textos são redigidos); o descarte definitivo segue a política de retenção e o expurgo
  (`docs/lgpd/adequacao_lgpd.md`, seção 7). O incidente encerrado só é expurgado após 5 anos;
  o registro de incidentes abertos nunca é expurgado.
- **Logs da operação:** cada consulta/exportação/eliminação gera linha em `log` com o admin que
  executou. Esses logs de operações de titular ficam guardados por 5 anos
  (`TITULAR_LOG_RETENTION_DAYS`, padrão 1825) como prova de atendimento; os demais logs de ação
  são apagados pelo expurgo após 6 meses.
- **Alertas de segurança:** `alert_reports/alerts.jsonl` entra na exportação do titular
  (`dados.alertas_seguranca`) e é redigido na eliminação/anonimização (username, `user_id`, IP e
  caminho). O expurgo mensal apaga linhas com mais de `ALERT_RETENTION_DAYS` (padrão 180 dias).
- **Purge/expurgo:** a rotina mensal (`app/core/purge.py`) não faz anonimização por nome; ela
  apaga dados antigos pelos prazos definidos.
