# Resposta a incidentes — registro, impacto e alertas (P6-T4, P6-T5 e P6-T8)

> **Data:** 23/12/2026. **Natureza:** guia técnico para registrar um incidente, dimensionar o
> impacto e operar os alertas básicos. O plano de resposta, contatos, formulário do SEI!ANPD e
> a simulação continuam sendo tarefas operacionais da Parte 6.

## 1. Consulta de impacto (P6-T5)

Use o script para contar titulares afetados por tabela e campo, dentro de um período:

```bash
.venv/Scripts/python.exe scripts/impacto_incidente.py
.venv/Scripts/python.exe scripts/impacto_incidente.py --de 2026-12-01 --ate 2026-12-22
.venv/Scripts/python.exe scripts/impacto_incidente.py --de 2026-12-01 --ate 2026-12-22 --json impacto_2026-12-22.json
```

- Sem `--de/--ate`, conta tudo. O período filtra cada tabela pela coluna de data mais próxima
  (`created_at`, `time_stamp`, `created_date`, `received_at`, `approved_at`, `imported_at`).
  A tabela `user` e o resumo de `uploads/` não são filtrados por período.
- `--json <arquivo>` grava o mesmo JSON do stdout como evidência do incidente.
- A lógica fica em `app/core/impacto.py` (`build_impact_report`) e usa a lista de tabelas
  pessoais de `app/core/titular.py` (`MODEL_SPECS`).

O JSON tem:

- `periodo`: datas usadas;
- `resumo`: `total_registros`, `titulares_usuarios` (`user_id` distintos),
  `nomes_citados_distintos`, `arquivos_referenciados`, `arquivos_existentes`;
- `tabelas`: para cada tabela (incluindo `user`), `descricao` (o que guarda), `registros`,
  `titulares_usuarios`, `nomes_citados`/`nomes_distintos`, `arquivos_referenciados`,
  `arquivos_existentes` e `campos`:
  - `user_id`: `preenchidos`, `titulares_distintos`;
  - `nome`/`username`: `preenchidos`, `valores_distintos`;
  - `texto_livre`: `preenchidos` (pessoas citadas em texto livre não têm contagem confiável);
  - `arquivo`: `preenchidos`, `referencias_distintas`, `existentes`.
- `uploads`: contagem de arquivos e bytes por pasta de `uploads/`;
- `observacoes`: notas de leitura.

O relatório mostra só contagens; não devolve o conteúdo dos registros. Contas já anonimizadas
(`Usuário removido`) não entram em `nomes_citados`.

### O que cada tabela guarda

| Tabela | Conteúdo resumido |
| --- | --- |
| `user` | Nome, usuário, e-mail, filial, foto de perfil, admin/ativo (senha em hash). |
| `log` | Autor, ação e descrição livre. |
| `activesession` | Usuário, IP e horários (hash do token). |
| `loginhistory` | Usuário, username tentado, IP, sucesso e mensagem. |
| `message` | Remetente, destinatário, título e texto livre. |
| `warning` | Destinatário, título e texto livre. |
| `conference` | Autor, aprovador e motivo de rejeição. |
| `damagedproduct` | Autor, aprovador, motivo de rejeição, produto, quantidade e custo. |
| `shelflife` | Autor (`created_by`), produto, quantidade e datas. |
| `receipt` | Autor, observações e foto geral. |
| `receipt_item` | Autor, observações e foto da nota. |
| `task` | Autor, aprovador e motivo de rejeição. |
| `productverification` | Usuário responsável. |
| `point_rank` / `rank_user` / `rank_boost_snapshot` | Usuário, nome, pontos e boost. |
| `checklist` / `checklistitem` | Usuário, nome e criador. |
| `target_conference` | Usuário e nome. |
| `stockoccurrence` | Autor, local, descrição, transcrição e áudio. |

Fotos de avaria, recebimento e ocorrência ficam em `uploads/damaged_photos/`,
`uploads/receipts/` e `uploads/stock_occurrences/`; a foto de perfil e o legado ficam na raiz
de `uploads/`.

## 2. Alertas (P6-T8)

Os alertas ficam em `app/core/alerts.py`. Cada alerta vai para o log da aplicação
(`logger.warning`, prefixo `ALERTA`) e é acrescentado em
`<ALERT_REPORT_DIR>/alerts.jsonl` (padrão `alert_reports/alerts.jsonl`, fora do Git).
O mesmo assunto não repete alerta antes de `ALERT_COOLDOWN_MINUTES`.

### 2.1 Falhas repetidas de login

- Disparado no login (`app/routers/auth/auth.py`) depois de cada falha, bloqueio `429` ou login de
  usuário desativado.
- Conta falhas em `loginhistory` na janela `ALERT_LOGIN_WINDOW_MINUTES` (padrão 15):
  - por username: alerta `login_falhas_usuario` quando atinge `ALERT_LOGIN_USER_THRESHOLD`
    (padrão 10);
  - por IP: alerta `login_falhas_ip` quando atinge `ALERT_LOGIN_IP_THRESHOLD` (padrão 20).
- O alerta guarda username/IP e a contagem, nunca a senha.

### 2.2 Acesso repetido a arquivos

- Disparado em `GET /uploads/...` (`app/routers/uploads/get_file.py`) em toda tentativa de leitura.
- Conta acessos por usuário em uma janela na memória do processo:
  `ALERT_FILE_WINDOW_MINUTES` (padrão 15) e `ALERT_FILE_ACCESS_THRESHOLD` (padrão 50).
- Gera `acesso_arquivos_repetido` com `user_id`, `username`, contagem, IP e o último caminho
  acessado. O contador é por processo; reiniciar a API zera a contagem.

### 2.3 Consulta admin

```http
GET /admin/alertas?limit=100
Authorization: Bearer <token-admin>
```

- `401` sem token; `403` para usuário comum.
- `limit` de 1 a 500 (padrão 100). Devolve `{"total": N, "alertas": [...]}` com os mais
  recentes primeiro (`timestamp`, `tipo`, `mensagem`, `detalhes`).
- A consulta grava log `Consultar alertas` com o admin que executou.
- O arquivo `alerts.jsonl` passou a fazer parte do expurgo mensal (padrão 180 dias,
  `ALERT_RETENTION_DAYS`), da exportação do titular (`dados.alertas_seguranca`) e da
  eliminação/anonimização do titular (redige `username`, `user_id`, IP e caminho do último
  arquivo, mantendo o evento para auditoria).

### 2.4 Indicadores

O painel mensal fica em `GET /admin/indicadores` e em `scripts/indicadores.py`; veja
`docs/lgpd/indicadores.md`.

### 2.5 Variáveis de ambiente

| Variável | Padrão | Uso |
| --- | --- | --- |
| `ALERT_REPORT_DIR` | `alert_reports` | Pasta do `alerts.jsonl`. |
| `ALERT_LOGIN_WINDOW_MINUTES` | `15` | Janela das falhas de login. |
| `ALERT_LOGIN_USER_THRESHOLD` | `10` | Falhas por username para alertar. |
| `ALERT_LOGIN_IP_THRESHOLD` | `20` | Falhas por IP para alertar. |
| `ALERT_FILE_WINDOW_MINUTES` | `15` | Janela de acesso a arquivos. |
| `ALERT_FILE_ACCESS_THRESHOLD` | `50` | Acessos por usuário na janela para alertar. |
| `ALERT_COOLDOWN_MINUTES` | `15` | Intervalo mínimo entre alertas iguais. |
| `ALERT_RETENTION_DAYS` | `180` | Dias que as linhas do `alerts.jsonl` ficam guardadas antes do expurgo. |

### 2.6 Revisão periódica (operacional)

- Revisar `GET /admin/alertas` e `GET /admin/login-history` a cada 15 dias; registrar a revisão
  na pasta de evidências LGPD.
- Revisar também a lista de administradores (`GET /admin/users`, campo `admin`/`active`).
- `/uploads` dispara alerta por volume por usuário (P6-T8) e grava cada leitura em
  `fileaccesslog` (P7-T2). Consulte com `GET /admin/acessos-arquivos` (filtros `user_id`,
  `allowed`, `file_path`, `date1`, `date2`, `limit`, `offset`). O log de leitura é apagado pelo
  expurgo após 180 dias (`FILE_ACCESS_RETENTION_DAYS`).

## 3. Registro de incidentes (P6-T4)

A tabela `incident` guarda todos os incidentes de segurança com dados pessoais, **comunicados ou
não** à ANPD, com os campos mínimos da Res. CD/ANPD nº 15/2024, art. 10 (Anexo B de
`docs/lgpd/adequacao_lgpd.md`). O `id` é o número sequencial do registro.

### 3.1 Campos

| Campo | Obrigatório | Conteúdo |
| --- | :---: | --- |
| `detected_at` | sim | Data/hora do conhecimento (marco dos 3 dias úteis). |
| `detected_by` | sim | Quem detectou e como (pessoa, sistema, alerta). |
| `description` | sim | Descrição e circunstâncias. |
| `probable_cause` | não | Causa provável. |
| `affected_data` | não | Dados e titulares afetados (categorias, quantidade, sensíveis, crianças/idosos). |
| `risk_relevant` | não | Risco/dano relevante (`true`/`false`). |
| `risk_assessment` | não | Avaliação de risco/dano e justificativa. |
| `containment_measures` | não | Medidas de contenção, correção e mitigação. |
| `anpd_notified` | não (padrão `false`) | Se houve comunicação à ANPD. |
| `anpd_notification_date` | se `anpd_notified=true` | Data da comunicação. |
| `anpd_protocol` | não | Protocolo/número do processo. |
| `non_notification_reason` | se encerrar sem comunicar | Motivo de não comunicar. |
| `subjects_notified` | não (padrão `false`) | Se os titulares foram comunicados. |
| `subjects_notification_date` | se `subjects_notified=true` | Data da comunicação. |
| `subjects_notification_method` | não | Meio usado (e-mail, aviso, etc.). |
| `subjects_notification_text` | não | Texto enviado. |
| `supplement` | não | Complementação (20 dias úteis): data e conteúdo. |
| `responsible` | sim | Responsável pelo registro. |
| `status` | não (padrão `aberto`) | `aberto` ou `encerrado`. |
| `closure_notes` | ao encerrar | Encerramento e lições. |
| `closed_at` | automático | Data/hora do encerramento. |
| `created_by_id` / `created_by_name` | automático | Admin que registrou. |
| `created_at` / `updated_at` | automático | Criação e última alteração (UTC). |

### 3.2 Rotas (só admin)

Todas exigem administrador pelo banco (`401` sem token, `403` para usuário comum) e gravam log:

```http
POST  /admin/incidentes
GET   /admin/incidentes?status=&anpd_notified=&date1=&date2=&limit=100&offset=0
GET   /admin/incidentes/{id}
PATCH /admin/incidentes/{id}
Authorization: Bearer <token-admin>
```

- `POST`: corpo JSON com os campos acima (`detected_at`, `detected_by`, `description` e
  `responsible` obrigatórios). Resposta `201` com o registro, incluindo `id`. Grava log
  `Registrar incidente`.
- `GET` lista: filtros opcionais `status` (`aberto`/`encerrado`), `anpd_notified` (`true`/`false`),
  `date1`/`date2` (`AAAA-MM-DD`, filtram `detected_at`), `limit` (1–500, padrão 100) e `offset`.
  Ordem: mais recentes primeiro. Resposta: `{"total": N, "limit": L, "offset": O,
  "incidentes": [...]}`. Grava log `Consultar incidentes`.
- `GET /{id}`: detalhe do registro. Grava log `Consultar incidente`.
- `PATCH /{id}`: atualização parcial (só os campos enviados). Ao encerrar (`status: "encerrado"`),
  exige `closure_notes` e, se `anpd_notified` for `false`, exige `non_notification_reason`; grava
  `closed_at`. Reabrir com `status: "aberto"` limpa `closed_at`. Grava log `Atualizar incidente`.
- `400` para campo obrigatório ausente, texto acima do limite, status inválido, comunicação sem
  data ou encerramento sem motivo/lições. `404` para id inexistente.

Exemplo de registro de incidente não comunicado:

```json
{
  "detected_at": "2026-12-23T09:30:00",
  "detected_by": "Alerta de acesso repetido a arquivos",
  "description": "Usuário acessou arquivos de outra filial;",
  "affected_data": "Fotos de avaria de 3 titulares da filial 2",
  "risk_relevant": false,
  "risk_assessment": "Acesso interno breve, sem indício de uso indevido",
  "containment_measures": "Acesso bloqueado e sessão revogada",
  "anpd_notified": false,
  "non_notification_reason": "Risco não relevante conforme avaliação registrada",
  "responsible": "Encarregado (DPO)",
  "status": "encerrado",
  "closure_notes": "Revisão de acessos concluída; lição registrada"
}
```

### 3.3 Guarda e expurgo

- Guarda mínima de **5 anos** para todos os incidentes, comunicados ou não (Res. 15/2024,
  art. 10). O expurgo mensal só apaga incidentes **encerrados** com mais de 5 anos
  (`INCIDENT_RETENTION_DAYS`, padrão `1825`). Incidentes abertos nunca são apagados.
- O registro entra no mapa de titulares (`docs/lgpd/direitos_titulares.md`) e na consulta de
  impacto (`app/core/impacto.py`). Na eliminação de titular, os textos do incidente são redigidos,
  mas o registro é mantido pela obrigação legal de guarda.
- O painel `GET /admin/indicadores` mostra total, abertos, encerrados, comunicados não
  comunicados à ANPD e tempo médio entre conhecimento e registro.

## 4. Limitações

- Contadores de acesso a arquivos e o intervalo entre alertas ficam em memória: com vários
  workers, cada worker conta e grava no mesmo `alerts.jsonl`; use um volume compartilhado para
  `ALERT_REPORT_DIR` e revise duplicidades.
- O arquivo `alerts.jsonl` é expurgado pelo serviço de expurgo mensal após `ALERT_RETENTION_DAYS`
  (padrão 180 dias). Linhas sem `timestamp` válido são mantidas para não perder evidência.
  Alertas por IP sem `username`/`user_id` não são associados a um titular na exportação nem na
  eliminação; eles saem pelo prazo de retenção.
- A contagem de impacto lê as tabelas em memória; em bases muito grandes, rode com `--de/--ate`
  para reduzir o volume e evitar pico de uso.
- O registro de incidentes guarda o texto livre informado pelo admin; oriente para não copiar
  dado pessoal além do necessário. A consulta de impacto continua sendo um retrato das tabelas,
  não um vínculo com o incidente.
