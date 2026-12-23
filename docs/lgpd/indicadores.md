# Indicadores LGPD (P7-T5)

> **Data:** 22/12/2026. **Natureza:** painel JSON para apresentação mensal à diretoria.
> Não guarda dados pessoais; só contagens.

## 1. Como gerar

Pela rota admin:

```http
GET /admin/indicadores
Authorization: Bearer <token-admin>
```

Pelo script (grava opcionalmente o JSON como evidência mensal):

```bash
.venv/Scripts/python.exe scripts/indicadores.py
.venv/Scripts/python.exe scripts/indicadores.py --json indicadores-2026-12.json
.venv/Scripts/python.exe scripts/indicadores.py --manual lgpd_indicators.json
```

A lógica fica em `app/core/indicators.py` (`build_indicators`). A rota grava log
`Consultar indicadores` com o admin que executou.

## 2. Indicadores do sistema

- `expurgo`: lê os relatórios `expurgo-*.json` de `purge_reports/` (`PURGE_REPORT_DIR`) e mostra
  os últimos 12 meses: `meses_com_execucao_apply`, `meses_sem_execucao`, `em_dia`,
  `ultima_execucao_apply` e as 6 últimas execuções.
- `titulares`: operações de titular (`Consultar`, `Exportar`, `Eliminar dados do titular`) na
  tabela `log` nos últimos 30 dias, por ação. O tempo médio de resposta vem do arquivo manual.
- `seguranca.alertas`: alertas de `alert_reports/alerts.jsonl` nos últimos 30 dias por tipo.
- `seguranca.acessos_arquivos`: linhas de `fileaccesslog` nos últimos 30 dias: total, negados e
  usuários distintos.
- `seguranca.logins`: linhas de `loginhistory` nos últimos 30 dias: total e falhas.
- `incidentes`: total de registros na tabela `incident`, abertos, encerrados, comunicados e
  não comunicados à ANPD, e tempo médio (horas) entre o conhecimento (`detected_at`) e o registro
  (`created_at`).
- `usuarios`: total, ativos e administradores ativos.
- `pendencias`: avarias e conferências aguardando aprovação e contestações de ranking pendentes.

A janela padrão é de 30 dias (`WINDOW_DAYS` em `app/core/indicators.py`).

## 3. Indicadores manuais

Estes indicadores não existem no banco. Informe-os em um JSON apontado por
`LGPD_INDICATORS_FILE` (padrão `lgpd_indicators.json`) ou por `--manual`:

```json
{
  "tarefas_p0_p1_concluidas": 10,
  "tarefas_p0_p1_total": 20,
  "tempo_medio_resposta_titulares_dias": 5,
  "incidentes_registrados": 1,
  "tempo_registro_incidente_horas": 2,
  "colaboradores_treinados": 8,
  "colaboradores_total": 12
}
```

O painel calcula `percentual_tarefas_p0_p1` e `percentual_colaboradores_treinados`. Se o arquivo
não existir, esses campos ficam `null` e `governanca_manual.arquivo_encontrado` é `false`.

## 4. Limitações

- O sistema não guarda a data de abertura e de resposta de cada pedido de titular: o tempo médio
  de resposta é manual. As operações de titular são contadas pelo log.
- O tempo médio de registro de incidente usa `created_at - detected_at` do registro; se o
  incidente foi cadastrado depois do fato, o número reflete a diferença informada.
- O `log` usa data/hora local do servidor; a janela de 30 dias é aproximada nesse limite.
- O expurgo olha o mês corrente e os 11 anteriores; o mês atual só fica "em dia" depois de uma
  execução `apply` (o agendador roda uma vez por mês).
