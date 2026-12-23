# Plano de adequação à LGPD — dividido em partes

> **Data:** 21/12/2026 (atualizado em 23/12/2026). **Status:** Parte 2 (P2-T1 a P2-T14),
> Parte 3 (P3-T2, P3-T4, P3-T5, P3-T6 e P3-T7), P4-T3/P4-T4/P4-T6, P5-T3,
> P6-T4/P6-T5/P6-T8 e P7-T2/P7-T5 implementadas em 22–23/12/2026, junto com a checagem de
> filial nas rotas antigas (recebimento, vencimento, avaria, conferência e aviso) e a auditoria/
> minimização; P2-T15 (infraestrutura) e as demais partes/rotinas seguem em planejamento.
> **Base:** diagnóstico de `docs/lgpd/adequacao_lgpd.md` (normas, ROPA, riscos R1–R12 e seções 5–14).
> **Natureza:** plano técnico e operacional; não substitui parecer jurídico.

## Foco atual — código primeiro (22/12/2026)

Decisão: corrigir primeiro o código (Parte 2), para fechar as brechas de vazamento. As decisões
de negócio da Parte 0 seguem em paralelo e travam somente o que depende delas (contratos,
retenção, terceiros). Ordem atual de execução: **2 → 0 (em paralelo) → 1 → 3 → 4 → 5 → 6 → 7**.
O diagrama de dependências abaixo continua sendo a referência das partes.

Decisões registradas com o negócio:

- **Rota pública de vencimentos mantida em aberto (por enquanto).** `GET /external/shelflife/visualization`
  continua sem login, mas devolve somente campos operacionais (`id`, `product_code`,
  `product_name`, `quantity`, `created_date`, `shelflife_date`, `local`). Não expõe
  `created_by` nem outro dado pessoal. R5 passa a ser risco residual aceito, com mitigação.
- **Sem retenção/expurgo ainda:** áudios, fotos, logs e históricos continuam guardados até a
  Parte 3 e as decisões P0-T1/P1-T6.
- **Efeito no frontend:** `/uploads` agora exige `Authorization: Bearer` (não é mais `StaticFiles`
  público). Imagens carregadas por `<img src="/uploads/...">` sem cabeçalho deixam de responder;
  o frontend precisa buscar o arquivo com o token (fetch) ou usar uma rota autenticada. Guia
  completo de migração: [`docs/seguranca/mudancas_rotas_frontend.md`](../seguranca/mudancas_rotas_frontend.md).
- **Mudanças de contrato:** `POST /auth/register` recebe JSON (não query string);
  `POST /auth/logout` é novo; `GET /logs/` é só admin e aceita `limit`/`offset`;
  `GET /external/shelflife/visualization` perde `created_by`.
- **Deploy:** definir `JWT_SECRET_KEY` (mínimo 32 caracteres) antes de subir; a rotação da chave
  invalida tokens atuais. Sessões antigas gravadas com token em texto claro são apagadas na
  inicialização. Opcionais: `CORS_ORIGINS` e `SQL_ECHO=false`.

## Como usar este plano

- As partes têm **dependências** (ver “Foco atual” para a ordem em vigor: Parte 2 primeiro).
- Cada tarefa tem um ID (`P2-T3`), um responsável sugerido, um prazo e um **critério de aceite**.
- Uma tarefa só fecha com **evidência** (print, arquivo, commit, ata, resposta de teste).
- Status: `[ ]` não iniciada · `[-]` em andamento · `[x]` concluída.
- Prazos contam a partir da aprovação do plano (D0).

### Responsáveis sugeridos

| Sigla | Papel | Atribuição |
| --- | --- | --- |
| DIR | Diretoria | Aprova orçamento, prazos, controlador e comunicação de incidente. |
| DPO | Encarregado (interno ou externo) | Conduz o plano, canal de titulares, ROPA, incidentes, treinamento. |
| DEV | Responsável técnico / desenvolvimento | Correções no código, scripts, testes. |
| INFRA | Infraestrutura / hospedagem | TLS, backup, Secrets, deploy, monitoramento. |
| JUR | Jurídico / contador | Bases legais, retenção, contratos, transferência internacional. |
| RH | Recursos Humanos | Treinamento, desligamento de colaboradores, aviso aos empregados. |

---

## Visão geral das partes

| Parte | Nome | Janela | Prioridade | Depende de |
| --- | --- | --- | --- | --- |
| **0** | Decisões e arranque | Semana 1 | P0 (em paralelo) | — |
| **1** | Governança e documentos | Semanas 1–2 | P0 | Parte 0 |
| **2** | Segurança crítica do sistema | Semanas 1–4 | P0 (foco atual) | — |
| **3** | Dados, retenção e minimização | Semanas 3–6 | P1 | Partes 1 e 2 |
| **4** | Direitos dos titulares e transparência | Semanas 4–8 | P1 | Parte 1 |
| **5** | Terceiros, contratos e RIPD | Semanas 4–10 | P1 | Parte 1 |
| **6** | Resposta a incidentes | Semanas 5–12 | P0/P1 | Partes 1 e 2 |
| **7** | Cultura, auditoria e melhoria contínua | Semana 8 em diante | Contínuo | Partes 1–6 |

Dependências principais:

```text
Parte 0 ──► Parte 1 (governança) ──► Parte 4 (titulares)
   │                  │
   │                  └────────────► Parte 5 (terceiros / RIPD)
   ├──────► Parte 2 (segurança) ───► Parte 3 (retenção / expurgo)
   │                  │
   │                  └────────────► Parte 6 (incidentes)
   └────────────────────────────────► Parte 7 (contínuo, após 1–6)
```

---

## Parte 0 — Decisões e arranque (semana 1)

**Objetivo:** fechar as decisões que travam o resto do plano e nomear quem faz o quê.

| ID | Tarefa | Resp. | Critério de aceite |
| --- | --- | --- | --- |
| P0-T1 | Responder as 10 decisões pendentes (seção 15 de `adequacao_lgpd.md`): controlador/CNPJ, enquadramento ATPP, hospedagem/país, Maritaca, prazos de retenção, guarda do áudio, quem vê ocorrências, dados sensíveis, canal de titulares, quem aprova incidente. | DIR + DPO + JUR | Documento de decisões datado e assinado (ou ata). |
| P0-T2 | Definir responsáveis do plano (quem faz cada papel DIR/DPO/DEV/INFRA/JUR/RH). | DIR | Nomes e contatos registrados; DPO com tempo reservado para a função. |
| P0-T3 | Aprovar orçamento mínimo: encarregado (se externo), storage privado, backup, treinamento. | DIR | Orçamento aprovado ou decisão de fazer com recursos internos. |
| P0-T4 | Criar pasta/repositório de evidências LGPD (documentos, atas, registros de pedidos e incidentes). | DPO | Pasta com controle de acesso e backup. |
| P0-T5 | Definir o prazo-alvo de conclusão das tarefas P0 (máximo 30 dias). | DIR | Data registrada. |

**Entrega da Parte 0:** documento de decisões + matriz de responsáveis + pasta de evidências.

---

## Parte 1 — Governança e documentos (semanas 1–2)

**Objetivo:** sair do zero em governança: encarregado, aviso de privacidade, ROPA, política de retenção e enquadramento.

| ID | Tarefa | Resp. | Critério de aceite |
| --- | --- | --- | --- |
| P1-T1 | Indicar o encarregado por escrito (Res. 18/2024), com atribuições e prevenção de conflito de interesses. | DIR | Documento datado e assinado; se pessoa jurídica, indicar também a pessoa física responsável. |
| P1-T2 | Publicar identidade e canal do encarregado no site e/ou app, de forma clara e fácil. | DEV + DPO | Link visível no rodapé e na tela de login; e-mail testado. |
| P1-T3 | Redigir e publicar o aviso de privacidade (seção 6 do documento principal). | DPO + JUR | Texto publicado, com data de atualização, bases legais, compartilhamentos, retenção e direitos. |
| P1-T4 | Preencher o ROPA a partir da seção 4 (Anexo A) e revisar com as áreas. | DPO | ROPA salvo na pasta de evidências, versionado. |
| P1-T5 | Avaliar e registrar o enquadramento na Res. 2/2022 (pequeno porte). | JUR | Ata com conclusão (elegível ou não) e data. |
| P1-T6 | Aprovar a política de retenção inicial (seção 7) com o jurídico. | JUR + DPO | Tabela de prazos aprovada; será a fonte da Parte 3. |
| P1-T7 | Abrir o livro de registro de pedidos de titulares e o livro de incidentes. | DPO | Modelos prontos (Anexo B para incidentes); numeração e responsável. |
| P1-T8 | Treinamento inicial de sensibilização (o que é dado pessoal, o que não registrar em texto livre, como relatar incidente/pedido, não compartilhar login). | DPO + RH | Lista de presença ou aceite eletrônico; material guardado. |

**Entrega da Parte 1:** encarregado nomeado e publicado, aviso no ar, ROPA, retenção aprovada, ATPP avaliado, treinamento inicial feito.

---

## Parte 2 — Segurança crítica do sistema (semanas 1–4)

**Objetivo:** eliminar os riscos R1–R8 e R11 do diagnóstico. É a parte com maior peso técnico.

| ID | Tarefa | Onde | Resp. | Critério de aceite |
| --- | --- | --- | --- | --- |
| P2-T1 | Tirar `SECRET_KEY` do código e ler de variável obrigatória (`JWT_SECRET_KEY`); falhar ao subir sem ela; gerar chave forte e rotacionar (invalida tokens atuais). | `app/routers/auth/auth.py`, `.envexample` | DEV + INFRA | Nenhum segredo no repositório; app recusa subir sem a variável; usuários refazem login uma vez. |
| P2-T2 | Reduzir o conteúdo do JWT a `sub`, `id`, `admin` (e expiração); buscar nome/e-mail/filial no banco quando precisar. | `auth.py` e rotas que leem o token | DEV | Token sem e-mail/foto/nome; rotas continuam funcionando (teste de fumaça). |
| P2-T3 | Parar de gravar o token integral em `activesession`; gravar hash SHA-256; criar `POST /auth/logout` que revoga; excluir sessões expiradas na limpeza; corrigir uso de `utcnow`/fuso. | `app/models/session.py`, `auth.py` | DEV | Banco sem token legível; logout faz o token antigo devolver 401; sessão expirada não aparece em `/admin/logged-users`. |
| P2-T4 | Restringir CORS: remover `"*"`; origens por variável de ambiente (web local e produção). | `main.py`, `.envexample` | DEV + INFRA | Requisição de origem não listada é bloqueada; frontend oficial continua funcionando. |
| P2-T5 | Proteger `/uploads`: substituir `StaticFiles` por rota autenticada que valide o usuário e a filial/admin de cada arquivo (perfil, avaria, recebimento, ocorrência) — ou migrar para storage privado com URL assinada de curta duração. O frontend precisa enviar `Authorization: Bearer` nas imagens. | `main.py` + novo router `app/routers/uploads/` | DEV | Acesso direto sem token devolve 401; usuário de outra filial devolve 403; admin vê tudo. |
| P2-T6 | Manter pública, por decisão do negócio, a rota de visualização de vencimentos (`GET /external/shelflife/visualization`), mas devolver só campos operacionais (sem `created_by` nem dados pessoais). Rotas ERP continuam exigindo login e admin confirmado no banco. | `main.py`, `app/routers/external/` | DEV | Rota pública responde sem dados pessoais; rota ERP sem token devolve 401 e usuário comum recebe 403. |
| P2-T7 | Restringir `GET /logs/` a admin (ou admin + gestor da filial); adicionar paginação e filtro por período. | `app/routers/logs/get_logs.py` | DEV | Usuário comum recebe 403; admin lista com paginação. |
| P2-T8 | `POST /register` com corpo JSON (sem senha na URL); política mínima de senha; registrar log de criação de usuário. | `auth.py` | DEV | Senha não aparece em URL/log; senha fraca é rejeitada. |
| P2-T9 | Limite de tentativas de login (por IP e por usuário), atraso progressivo e registro de bloqueio. | `auth.py` | DEV | Após N falhas, login bloqueado temporariamente; evento aparece no histórico. |
| P2-T10 | Desligar `echo=True` em produção (controlar por variável); devolver erro genérico em 500 e registrar detalhe só no log interno; remover `print` de dados. | `app/database/__init__.py`, `create_occurrence.py`, `audit/get_audit.py` | DEV | Resposta 500 sem nome de tabela/SQL; log de aplicação sem dados pessoais. |
| P2-T11 | Criar `.dockerignore` (`.env`, `.venv`, `.git`, `backups/`, `uploads/`, `test.db`, `teste.db`, `docs/`); conferir se `backups/` e `.db` locais têm dados reais; se tiverem, remover e registrar conforme Parte 6. | `Dockerfile`, raiz | DEV + INFRA | Build da imagem sem segredos nem dados; raiz sem bancos de teste com dados reais. |
| P2-T12 | Verificar que `sending_user` de mensagens vem do token, não do corpo; revisar edição de mensagens. | `app/routers/message/` | DEV | Usuário não consegue enviar mensagem como outro. |
| P2-T13 | Validar tipo real de arquivo (não só extensão) e limitar tamanho total do upload de fotos; manter nome UUID. | `stock_occurrence/`, `receipt/`, `damaged/` | DEV | Arquivo com extensão falsa é rejeitado; requisição gigante é cortada. |
| P2-T14 | Nome aleatório para foto de perfil e remoção do caminho direto em `FileResponse`. | `app/routers/profile/create_profile.py` | DEV | URL antiga previsível deixa de existir; foto só sai por rota autenticada. |
| P2-T15 | Exigir HTTPS no proxy (HSTS), segredo do banco só por ambiente, backup automático cifrado e teste de restauração documentado. | Infraestrutura | INFRA | HTTP redireciona para HTTPS; restauração testada com data e responsável. |

**Entrega da Parte 2:** todos os itens P2 com evidência de teste; revisão de segurança rápida (checklist OWASP básico: autenticação, autorização, upload, logs, segredos).

**Execução em 22/12/2026 (P2-T1 a P2-T14):**

- **P2-T1:** `JWT_SECRET_KEY` obrigatória (mínimo 32 caracteres) em `app/core/config.py`; a API não sobe sem ela. `.envexample` atualizado e `.env` local recebeu uma chave gerada (não versionado).
- **P2-T2:** JWT com apenas `sub`, `id`, `admin` e `exp`; `get_current_user` busca o usuário no banco e usa o `admin` do banco.
- **P2-T3:** `activesession.token` grava só o hash SHA-256 do token; `POST /auth/logout` revoga; login limpa sessões expiradas; migração de inicialização apaga sessões antigas em texto claro; datas em UTC (`app/core/time.py`).
- **P2-T4:** CORS sem `"*"`; origens vêm de `CORS_ORIGINS` (com lista padrão sem curinga).
- **P2-T5:** `StaticFiles` removido; `app/routers/uploads/get_file.py` valida login, filial/admin e bloqueia travessia de caminho. Sem token = 401; outra filial = 403.
- **P2-T6:** visualização pública de vencimentos com `response_model` sanitizado (`ShelflifePublicRead`), sem `created_by`; rotas ERP seguem com admin do banco.
- **P2-T7:** `GET /logs/` só admin; paginação `limit`/`offset`; filtro por período exige `date1` e `date2` juntos.
- **P2-T8:** `POST /auth/register` recebe JSON (`UserCreate`), senha mínima de 12 caracteres com letra e número, sem senha comum nem username, e registra log de criação.
- **Reforço de alta prioridade (22/12/2026):** política única de senha em
  `app/core/password_policy.py`, aplicada no cadastro e em `PUT /profile/change-password`; a troca
  de senha revoga as outras sessões e grava log; novo `POST /auth/logout-all`; JWT recebe `jti`
  único; `POST /admin/upload-products/` exige admin pelo banco, valida assinatura real de
  `.xlsx`/`.xls`, limita a 10 MB e grava log; `backups/`, `test.db` e `teste.db` foram removidos
  do índice do Git (arquivos locais mantidos) e adicionados ao `.gitignore`. A limpeza do
  histórico Git e a confirmação de dados reais nesses arquivos continuam operacionais (P2-T11).
- **P2-T9:** limite de 5 falhas por usuário e 20 por IP em 15 minutos; bloqueio temporário devolve 429 e fica no histórico.
- **P2-T10:** `echo` controlado por `SQL_ECHO` (padrão `false`); handler global de 500 devolve `{"detail": "Erro interno do servidor"}` e registra o detalhe só no log; `print` e `str(exc)` removidos das respostas.
- **P2-T11:** `.dockerignore` criado (sem `.env`, `.venv`, `.git`, bancos, `backups/`, `uploads/`, `docs/`). Conferir `backups/` e `test.db` locais conforme Parte 6.
- **P2-T12:** `sending_user` de mensagens vem do token; leitura/edição de mensagem restrita a destinatário, remetente ou admin; `/message/mailsystem` só admin.
- **P2-T13:** `app/core/upload_guard.py` valida o tipo real do arquivo (magic bytes) e limita tamanho (10 MB/imagem, 25 MB/áudio, 40 MB/requisição, 10 arquivos) em ocorrências, avarias, recebimentos e perfil.
- **P2-T14:** foto de perfil com nome aleatório `profile_<uuid>.<ext>`; foto antiga removida; `FileResponse` só devolve caminho validado dentro de `uploads/`.
- **P2-T15:** pendente (infraestrutura: HTTPS/HSTS, segredo do banco só por ambiente, backup cifrado e teste de restauração).
- **Evidência:** `compileall` ok; teste de fumaça em SQLite cobrindo rota pública sem dados pessoais, JWT enxuto, hash de sessão, 401/403 em `/uploads`, 403 em `/logs/` para usuário comum, register JSON e senha fraca, `sending_user` do token, logout revogando token, bloqueio 429, CORS restrito, imagem/áudio falsos rejeitados e 400 em ocorrência com imagem falsa.

---

## Parte 3 — Dados, retenção e minimização (semanas 3–6)

**Objetivo:** guardar só o necessário e pelo tempo aprovado; criar a rotina de expurgo.

| ID | Tarefa | Resp. | Critério de aceite |
| --- | --- | --- | --- |
| P3-T1 | Transformar os prazos aprovados (P1-T6) em tabela final por tabela/campo/arquivo, com quem executa e onde guardar a evidência. | DPO + JUR | Tabela final aprovada, anexada ao ROPA. |
| P3-T2 | Escrever rotina de expurgo/anonimização (script Python) com `--dry-run`: sessões expiradas, `loginhistory` vencido, `log`, `message`, `erpjsonfile`, ocorrências/arquivos vencidos; nunca apagar o que tiver guarda legal. | DEV | Dry-run lista o que seria removido; execução real registra contagem por tabela; rodar mensalmente (agendador). |
| P3-T3 | Guardar evidência de cada execução (data, tabelas, quantidades) na pasta LGPD por pelo menos 5 anos. | DPO + DEV | Relatório mensal arquivado. |
| P3-T4 | Minimizar o áudio da ocorrência: se a transcrição estiver `ok` e a decisão (P0-T1) permitir, apagar o arquivo de áudio e anotar; manter só o texto. | DEV | Campo `audio_url`/`audio_path` atualizado ou marcado como removido; arquivo fora do disco. |
| P3-T5 | Minimizar o JSON do ERP: apagar `filedata` após o cruzamento aprovado/prazo, mantendo hash e resultados. | DEV | `erpjsonfile` sem conteúdo após o prazo; `/files` continua listando metadados. |
| P3-T6 | Processo de desligamento de colaborador: bloquear login, revogar sessões, retirar acesso aos arquivos, decidir anonimização da autoria após o prazo legal. | RH + DEV + DPO | Checklist preenchido por desligamento; evidência na pasta. |
| P3-T7 | Reduzir campos não usados (ex.: `hostname` no histórico de login, se não tiver uso) e revisar textos livres orientando os usuários. | DEV + DPO | Decisão registrada; aviso na tela/treinamento. |
| P3-T8 | Atualizar o ROPA com os prazos finais e as minimizações feitas. | DPO | ROPA versão 2 arquivado. |

**Execução em 22/12/2026 (P3-T2, P3-T4, P3-T5, P3-T6 e P3-T7):**

Prazos definidos com o negócio: `loginhistory` 3 meses; `log` 6 meses; `message` e `warning`
6 meses; `erpjsonfile.filedata` 3 dias após a importação (mantém hash e metadados); ocorrências
2 anos; áudio apagado quando a transcrição fica `ok`. Atualização (23/12/2026): os logs das
operações de titular (`Consultar`, `Exportar` e `Eliminar dados do titular`) ficam guardados por
5 anos (`TITULAR_LOG_RETENTION_DAYS`, padrão 1825) como prova de atendimento.

- **P3-T2:** `app/core/purge.py` (expurgo e minimização), `scripts/purge_data.py` (`--dry-run`
  padrão e `--apply`) e agendador interno `app/core/purge_scheduler.py` (uma execução por mês,
  trava por arquivo e estado em `purge_reports/`; controlado por `PURGE_SCHEDULER_ENABLED` e
  `PURGE_REPORT_DIR`). Cada execução grava relatório JSON em `purge_reports/`.
- **P3-T4:** `POST /stock-occurrences/` apaga o arquivo de áudio depois da transcrição `ok` e
  limpa `audio_path`/`audio_url`; o expurgo faz o mesmo com ocorrências antigas com status `ok`.
  Se a transcrição falhar, o áudio fica.
- **P3-T5:** o expurgo esvazia `erpjsonfile.filedata` após 3 dias da importação, mantendo
  `content_hash`, `filename`, `erp_type` e `imported_at`.
- **P3-T6:** `user.active` (padrão `true`, migração no startup);
  `PATCH /admin/users/{id}/deactivate` bloqueia o login (403), apaga as sessões do usuário e
  grava log; `PATCH /admin/users/{id}/activate` reativa. O nome do usuário nos registros antigos
  é mantido.
- **P3-T7:** o login deixou de fazer DNS reverso; `hostname` foi removido das tabelas
  `activesession` e `loginhistory` pela migração `ensure_hostname_removed` (`ALTER TABLE ... DROP
  COLUMN`), inclusive os dados antigos. Nenhum outro campo foi removido.
- **Retenção ampliada (22/12/2026):** o expurgo passou a cobrir `point_rank`, `rank_user` e
  `rank_boost_snapshot` (2 anos / 730 dias, `POINT_RANK_RETENTION_DAYS`), registros operacionais
  e fotos (recebimentos, avarias, conferências, vencimentos, tasks, checklists, verificações;
  5 anos / 1825 dias, `OPERATIONAL_RETENTION_DAYS`) e usuários inativos (anonimização após 2 anos
  da desativação, `INACTIVE_USER_RETENTION_DAYS`). Os prazos são propostas até a aprovação da
  política de retenção (P1-T6). Migração `ensure_user_deactivated_at_column` adiciona
  `user.deactivated_at`; migração manual equivalente em `sql/migration_minimizacao.sql`.
- **Evidência:** `compileall` ok; teste em SQLite cobrindo hostname vazio, desativar/reativar
  (403/401), áudio apagado após transcrição `ok`, expurgo dry-run/apply com todos os prazos e
  proteção dos registros novos, agendador uma vez por mês com relatório JSON, script CLI
  `--dry-run` e migração de `user.active`. O checklist de desligamento (processo) e o
  arquivamento das evidências (P3-T3) continuam operacionais.

**Entrega da Parte 3:** rotina de expurgo rodando com evidência, minimizações decididas aplicadas, checklist de desligamento em uso.

---

## Parte 4 — Direitos dos titulares e transparência (semanas 4–8)

**Objetivo:** conseguir atender qualquer pedido de titular dentro do prazo legal, com registro.

| ID | Tarefa | Resp. | Critério de aceite |
| --- | --- | --- | --- |
| P4-T1 | Publicar o canal oficial de pedidos (e-mail do encarregado/formulário) e o prazo de resposta no aviso de privacidade. | DPO + DEV | Canal testado com pedido simulado. |
| P4-T2 | Criar procedimento interno: receber → registrar (data, titular, tipo) → verificar identidade de forma proporcional → localizar dados → responder → arquivar. | DPO | Modelo de registro e fluxo aprovados; responsável definido. |
| P4-T3 | Roteiro técnico por direito: onde estão os dados do titular (`user`, `loginhistory`, `log`, `message`, `warning`, `conference`, `damagedproduct`, `shelflife`, `task`, `receipt`, `point_rank`, `stockoccurrence*`, `uploads/`) e como exportar, corrigir e eliminar/bloquear. | DEV + DPO | Documento de consultas/script de extração por `user_id` e por nome; saída em JSON/CSV. |
| P4-T4 | Criar modo administrativo de consulta/exportação/eliminação (rota admin ou script) com log de quem executou. | DEV | Admin consegue atender um pedido de teste ponta a ponta e o log fica registrado. |
| P4-T5 | Prazos: confirmação/acesso simplificado imediato; declaração completa em até 15 dias; registrar o prazo aplicável (dobro se ATPP). | DPO | Resposta simulada dentro do prazo; registro arquivado. |
| P4-T6 | Ranking (art. 20): publicar explicação da fórmula e abrir caminho de revisão humana/contestação com o gestor. | DPO + RH + DEV | Texto no aviso e link para as regras; pedido de revisão respondido por pessoa. |
| P4-T7 | Treinar quem atende o canal (encarregado e apoio) para não pedir documento além do necessário e não vazar dados na resposta. | DPO + RH | Treinamento registrado. |

**Execução (22/12/2026):**

- **P4-T3:** roteiro e mapa de tabelas/campos/arquivos em `docs/lgpd/direitos_titulares.md`; a
  extração por `user_id`, `username` ou `nome` (campos estruturados e textos livres) fica em
  `app/core/titular.py`, com saída JSON e arquivos de `uploads/`.
- **P4-T4:** rotas admin `GET /admin/titulares/consulta`, `GET /admin/titulares/exportar` (ZIP
  com `dados.json` + `arquivos/`) e `POST /admin/titulares/eliminar` (exige `confirmar: true`);
  cada operação grava log com o admin que executou e sem repetir nome/username do titular.
  Eliminação de usuário: anonimiza cadastro e autoria, apaga sessões, histórico de login,
  mensagens/avisos do titular e foto de perfil;   mantém registros operacionais e pontuação no cadastro anonimizado. Pessoa por nome: redige
  campos de autoria e textos livres, sem alterar contas. Bloqueia eliminar a si mesmo e o último
  admin ativo.
- **Prova de atendimento (23/12/2026):** o expurgo passou a separar os logs de titular
  (`Consultar dados do titular`, `Exportar dados do titular`, `Eliminar dados do titular`), que
  ficam por 5 anos (`TITULAR_LOG_RETENTION_DAYS`, padrão 1825), dos demais logs de ação (180
  dias). Contagem própria no relatório: `titular_logs_deleted`.
- **P4-T6 (contestação de ranking, 23/12/2026):** tabela `rank_contestation` e rotas
  `POST /rank/contestacoes` (usuário contesta um ponto próprio ou o mês, com motivo),
  `GET /rank/contestacoes` (usuário vê as próprias; admin vê todas com filtros `status`,
  `user_id`, `month`, `limit`/`offset` e log), `GET /rank/contestacoes/{id}` e
  `PATCH /rank/contestacoes/{id}/revisao` (só admin: `aceita`/`recusada`, resposta
  `review_note` e `corrigir_pontos` opcional quando aceita e ligada a um ponto).
  `PATCH /rank/points/{id}/valor` (só admin) corrige o valor de qualquer ponto com motivo e log.
  A resposta e a correção gravam `log` (`Responder contestação de ranking` e
  `Corrigir pontos do ranking`). A fórmula continua explicada em `GET /rank/boost` e
  `docs/rank/rank_v1.md`; a contestação é registrada no mapa de titulares e expurgada junto com o
  ranking (2 anos).
- **Evidência:** `compileall` ok; teste em SQLite cobrindo autorização/validação, consulta por
  `user_id`/`nome` (palavra inteira), exportação ZIP com 7 arquivos, eliminação por nome e por
  usuário, idempotência, tokens inválidos após eliminação e logs de auditoria. Dados de teste
  em SQLite; validação com PostgreSQL/arquivos reais de produção e o atendimento simulado
  (P4-T1/P4-T2/P4-T5) continuam operacionais.

**Entrega da Parte 4:** canal publicado, procedimento aprovado, roteiro técnico pronto, atendimento simulado concluído.

---

## Parte 5 — Terceiros, contratos e RIPD (semanas 4–10)

**Objetivo:** fechar o que depende de fornecedor e documentar os tratamentos de maior risco.

| ID | Tarefa | Resp. | Critério de aceite |
| --- | --- | --- | --- |
| P5-T1 | Inventário de fornecedores: hospedagem/banco/backup, Maritaca, Hugging Face, suporte, ERP — com país, dados envolvidos, contato de segurança e contrato existente. | DPO + INFRA | Planilha de fornecedores no ROPA. |
| P5-T2 | Maritaca AI: confirmar país de processamento; firmar contrato/DPA (instruções, confidencialidade, não treinar com os dados, retenção, incidente, subcontratantes, eliminação) ou desativar a IA. | JUR + DPO + DEV | Contrato assinado ou `MARITACA_API_KEY` desligada; decisão registrada. |
| P5-T3 | Reduzir dados enviados à Maritaca (remover marcações `@pessoa` e números longos antes do envio) e limitar a chamada ao caso em que as regras falham (já é o comportamento atual). | DEV | Teste mostra que o texto enviado não contém marcações; log sem o texto integral. |
| P5-T4 | Contrato/DPA da hospedagem e do suporte: papel de operador, segurança, região, backup, incidentes, devolução/eliminação. | JUR + INFRA | Contrato arquivado com data de revisão. |
| P5-T5 | Transferência internacional (Res. 19/2024): se houver tratamento fora do Brasil, escolher mecanismo e anexar cláusulas-padrão sem alteração; registrar na ROPA e no aviso. | JUR | Documento de mecanismo assinado ou declaração de que não há transferência. |
| P5-T6 | RIPD dos três tratamentos de maior risco: (a) ocorrências com foto/áudio; (b) IA Maritaca sobre texto livre; (c) histórico de login/IP. Usar o roteiro da seção 12 do documento principal. | DPO + DEV + JUR | Três RIPDs datados, com riscos, medidas e plano de mitigação. |
| P5-T7 | Atualizar o aviso de privacidade com os compartilhamentos confirmados. | DPO | Aviso revisado e republicado. |

**Execução em 22/12/2026 (P5-T3):**

- `sanitize_text_for_ai` em `app/routers/stock_tools/text_codes.py` remove marcações `@pessoa` e
  números com 7 ou mais dígitos (com ou sem separadores, como telefone, CPF e CNPJ) antes de
  enviar o texto à Maritaca. Códigos de produto (até 6 dígitos) são preservados.
- A chamada continua só acontecendo quando as regras não acham códigos e `MARITACA_API_KEY`
  existe. Se o texto ficar vazio depois da limpeza, a API não é chamada.
- O log registra só caracteres enviados e quantidades removidas; nunca o texto integral, a
  marcação ou o número.
- **Evidência:** `compileall` ok; teste de fumaça com `httpx.post` simulado confirmou que o texto
  enviado não tem `@pessoa` nem número longo, mantém o código de produto e o log não contém o
  texto. P5-T2 (contrato/DPA da Maritaca) e a decisão P0-T1 sobre manter a IA continuam
  operacionais; se a decisão for desligar, basta deixar `MARITACA_API_KEY` vazia.

**Entrega da Parte 5:** contratos/DPA assinados ou serviços desligados, RIPDs concluídos, aviso atualizado.

---

## Parte 6 — Resposta a incidentes (semanas 5–12)

**Objetivo:** conseguir detectar, conter e comunicar um incidente dentro dos prazos da Res. 15/2024.

| ID | Tarefa | Resp. | Critério de aceite |
| --- | --- | --- | --- |
| P6-T1 | Aprovar o plano de resposta (seção 8 do documento principal): quem decide, quem fala com ANPD/titulares, fluxo 0–24h. | DIR + DPO + JUR | Plano datado e distribuído. |
| P6-T2 | Testar acesso ao SEI!ANPD e baixar o formulário oficial; guardar em local acessível mesmo sem internet. | DPO | Acesso confirmado; formulário e modelos na pasta LGPD. |
| P6-T3 | Lista de contatos de emergência (encarregado, TI, jurídico, diretoria, hospedagem, Maritaca) impressa e digital. | DPO | Lista atualizada. |
| P6-T4 | Criar o registro de incidentes (Anexo B) com campos mínimos e regra de guarda por 5 anos, inclusive incidentes não comunicados. | DPO | Modelo pronto; responsável definido. |
| P6-T5 | Preparar consultas de impacto: contar titulares afetados por tabela/campo e saber o que cada tabela guarda. | DEV + DPO | Consultas testadas e documentadas; resposta em até 1 hora. |
| P6-T6 | Modelo de comunicação aos titulares (linguagem simples, dados, riscos, medidas, contato, data do conhecimento). | DPO + JUR | Modelo aprovado. |
| P6-T7 | Simulação de mesa (tabletop) de um incidente (ex.: `/uploads` exposto ou chave JWT vazada), medindo o tempo de decisão e de registro. | DPO + DEV + DIR | Ata da simulação com lições e correções. |
| P6-T8 | Monitoramento básico: alerta de falhas repetidas de login, alerta de acesso a arquivos, revisão periódica de logs de acesso e de admins. | INFRA + DEV | Alertas configurados; revisão quinzenal registrada. |

**Execução em 22–23/12/2026 (P6-T4, P6-T5 e P6-T8):**

- **P6-T4 (registro de incidentes, 23/12/2026):** tabela `incident` com os campos mínimos do
  Anexo B (conhecimento, detecção, descrição, causa provável, dados/titulares afetados,
  risco/dano, contenção, comunicação à ANPD e aos titulares, motivo de não comunicar,
  complementação, responsável, status e encerramento/lições). Rotas só admin:
  `POST /admin/incidentes`, `GET /admin/incidentes` (filtros `status`, `anpd_notified`, `date1`,
  `date2`, paginação e log), `GET /admin/incidentes/{id}` e `PATCH /admin/incidentes/{id}`
  (encerrar exige `closure_notes` e, se não comunicado, `non_notification_reason`). Incidentes
  comunicados ou não ficam guardados por 5 anos; o expurgo só apaga incidentes encerrados com
  mais de 5 anos (`INCIDENT_RETENTION_DAYS`). O registro entra no mapa de titulares, na consulta
  de impacto e nos indicadores (total, situação, comunicados e tempo médio de registro).
- **P6-T5:** `app/core/impacto.py` (`build_impact_report`) e `scripts/impacto_incidente.py`
  (opções `--de`, `--ate` e `--json`) contam registros, `user_id` distintos, nomes citados e
  arquivos referenciados/existentes por tabela e campo, com descrição do que cada tabela guarda e
  resumo de `uploads/`. Guia em `docs/lgpd/incidentes.md`.
- **P6-T8:** `app/core/alerts.py` gera alertas de falhas repetidas de login (consulta
  `loginhistory` por usuário e por IP) e de acesso repetido a arquivos (contador por usuário em
  `/uploads`). Cada alerta vai para o log da aplicação e para `alert_reports/alerts.jsonl`
  (`ALERT_REPORT_DIR`), com intervalo mínimo entre alertas iguais
  (`ALERT_COOLDOWN_MINUTES`). Limites e janelas são variáveis de ambiente.
  `GET /admin/alertas` (só admin) lista os alertas recentes e grava log da consulta.
  O arquivo entra no expurgo mensal (`ALERT_RETENTION_DAYS`, padrão 180 dias), na exportação do
  titular (`dados.alertas_seguranca`) e na eliminação/anonimização (redige username, `user_id`,
  IP e caminho).
- **Evidência:** `compileall` ok; teste em SQLite cobrindo alerta de 2 falhas de login
  (`ALERT_LOGIN_USER_THRESHOLD=2`), alerta de 2 acessos a arquivo
  (`ALERT_FILE_ACCESS_THRESHOLD=2`), `403` para usuário comum em `/admin/alertas`, relatório de
  impacto com totais por tabela/campo, filtro por período e execução do script CLI com `--json`.
  O plano de resposta (P6-T1/P6-T2/P6-T3/P6-T6/P6-T7) e a revisão quinzenal registrada
  continuam operacionais.

**Entrega da Parte 6:** plano aprovado, formulário/contatos prontos, consultas de impacto testadas, simulação concluída.

---

## Parte 7 — Cultura, auditoria e melhoria contínua (semana 8 em diante)

**Objetivo:** manter a conformidade viva depois do projeto.

| ID | Tarefa | Resp. | Frequência | Critério de aceite |
| --- | --- | --- | --- | --- |
| P7-T1 | Treinamento de novos colaboradores e reciclagem dos atuais. | DPO + RH | Admissão + anual | Evidência por pessoa. |
| P7-T2 | Auditoria de leitura de ocorrências e arquivos (quem abriu foto/áudio, quando). | DEV + DPO | Contínuo | Log de leitura ativo e revisado. |
| P7-T3 | Revisão semestral: ROPA, acessos/admins, retenção, fornecedores, incidentes, canal de titulares. | DPO | Semestral | Ata de revisão arquivada. |
| P7-T4 | Acompanhar a Agenda Regulatória e novas resoluções da ANPD (segurança, IA, biometria, direitos) e atualizar documentos. | DPO + JUR | Mensal | Registro de acompanhamento. |
| P7-T5 | Indicadores: % de tarefas P0/P1 concluídas, tempo médio de resposta a titulares, nº de incidentes e tempo de registro, % de colaboradores treinados, execuções de expurgo em dia. | DPO | Mensal | Painel simples apresentado à diretoria. |
| P7-T6 | Teste anual de restauração de backup e de revogação de acessos. | INFRA | Anual | Relatório do teste. |

**Execução em 22/12/2026 (P7-T2 e P7-T5) e autorização por filial:**

- **P7-T2:** cada tentativa de abertura em `GET /uploads/...` grava uma linha em
  `fileaccesslog` (`app/models/file_access.py`, `app/core/file_access.py`): `user_id`, `username`,
  `file_path`, `ip_address`, `allowed`, `status_code` e `accessed_at`. Admin consulta com
  `GET /admin/acessos-arquivos` (filtros `user_id`, `allowed`, `file_path`, `date1`, `date2`,
  `limit`, `offset`) e a consulta grava log. O log entra no mapa de titulares (P4) e no expurgo
  mensal (padrão 180 dias, `FILE_ACCESS_RETENTION_DAYS`).
- **P7-T5:** `app/core/indicators.py` (`build_indicators`), `scripts/indicadores.py`
  (`--json`, `--manual`) e `GET /admin/indicadores` (só admin, grava log) mostram: situação do
  expurgo nos últimos 12 meses, operações de titular nos últimos 30 dias, alertas, acessos a
  arquivos, falhas de login, usuários/ativos/admins e pendências de aprovação. Indicadores de
  governança, tempo de resposta, incidentes e treinamento vêm do arquivo manual
  `lgpd_indicators.json` (`LGPD_INDICATORS_FILE`). Guia em `docs/lgpd/indicadores.md`.
- **Autorização por filial (rotas antigas):** `app/core/access.py` centraliza a checagem
  (admin pelo banco; filial do usuário). `GET /receipt/`, `/receipt/{id}`, `/receipt/items/{id}`
  e as escritas de recebimento (criar, editar item, finalizar, reabrir, foto, excluir) passam a
  exigir a filial do registro; `GET /shelflife/`, `/damaged/` e `/conference/` filtram pela
  filial do usuário e omitem `created_by` para não admin; edição/exclusão/criação de vencimento,
  criação/edição/exclusão de avaria e criação de conferência verificam a filial; `POST /warning/`
  usa o usuário do token e só permite destino da própria filial (admin qualquer) e
  `PUT /warning/read/{id}` só aceita o destinatário ou admin. Admin mantém acesso total e
  recebe `created_by`.
- **Autorização de leitura de registros sensíveis:** revisão dos fluxos de recebimento,
  vencimento, avaria, conferência e aviso mais rotas antigas de leitura. `GET /audit/` passou a
  exigir login, filtrar pela filial e omitir `created_by` para não admin; `GET /target/conference/{moth}`
  restringe não admin às próprias metas (e o filtro `user_id` foi corrigido); `POST /target/conference/`
  só permite criar meta para si (admin qualquer; desconhecido `404`); `POST /local/` é só admin;
  `GET /rank/` e `/rank/points/{AAAA-MM}` restringem não admin aos próprios pontos;
  `PUT /shelflife/` omite `created_by` para não admin; `DELETE /conference/{id}` exige dono ou
  admin. Detalhes em `docs/seguranca/mudancas_rotas_frontend.md`, seção 19.
- **Evidência:** `compileall` ok; teste de fumaça em SQLite cobrindo isolamento de filial em
  todas as rotas citadas (leituras, escritas, itens, fotos e exclusões), `created_by` omitido
  para não admin, aviso entre filiais bloqueado (403), log de leitura em `/uploads` (permitido e
  negado), `GET /admin/acessos-arquivos` (admin 200, comum 403), `/admin/indicadores` com
  percentuais manuais, expurgo e script CLI, expurgo apagando `fileaccesslog` antigo e eliminação
  de titular anonimizando `fileaccesslog.username`. PostgreSQL, frontend real e rotina mensal
  registrada continuam pendentes de validação.

**Entrega da Parte 7:** rotina documentada, painel de indicadores e atas semestrais.

---

## Cronograma resumido (12 semanas)

| Semana | Entregas principais |
| --- | --- |
| 1 | Parte 0 completa; P1-T1/P1-T2 (encarregado); início P2-T1 a P2-T4 |
| 2 | P1-T3 a P1-T8 (aviso, ROPA, retenção, ATPP, treinamento); P2-T5 a P2-T9 |
| 3 | P2-T10 a P2-T15; início P3-T1/P3-T2 |
| 4 | P2 concluída e revisada; P3-T2 a P3-T5; início Parte 4 e Parte 5 |
| 5 | P3 concluída; P4-T1 a P4-T4; P5-T1 a P5-T3; início Parte 6 |
| 6 | P4-T5 a P4-T7; P5-T4 a P5-T7; P6-T1 a P6-T4 |
| 7–8 | Fechamento de pendências das Partes 4 e 5; P6-T5/P6-T6; início P7 |
| 9–10 | RIPDs revisados; P6-T7 (simulação); correções da simulação |
| 11–12 | Revisão final, evidências organizadas, relatório para a diretoria; P7 em regime |

---

## Definição de pronto (para fechar cada tarefa)

1. A ação foi feita no ambiente de produção (ou no documento, quando for o caso).
2. O critério de aceite foi testado e tem evidência arquivada.
3. O ROPA/aviso/política foi atualizado, se a mudança afetar o que é tratado.
4. O responsável e o DPO confirmaram o fechamento.

## Riscos do plano e como reduzir

| Risco | Mitigação |
| --- | --- |
| Falta de gente para fazer (projeto pequeno) | Começar por P0 e P1; usar scripts simples; adiar P2 (melhorias) sem adiar P0. |
| Maritaca não responde ou não firma contrato | Desligar a chave (`MARITACA_API_KEY` vazia); a extração por regras continua funcionando. |
| Prazos jurídicos divergirem da proposta | Aprovar a retenção já na semana 2 (P1-T6); até lá, não apagar nada que possa ter guarda legal. |
| Correção de `/uploads` quebrar o app | A rota autenticada foi entregue nas mesmas URLs; o frontend precisa enviar `Authorization: Bearer` nas imagens. Testar o app antes do deploy. |
| Incidente durante o projeto | Aplicar a Parte 6 imediatamente, mesmo antes das demais partes. |
