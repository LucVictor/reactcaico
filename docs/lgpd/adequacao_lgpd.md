# Adequação à LGPD e às normas da ANPD — API de Estoque

> **Data:** 21/12/2026 (atualizado em 22/12/2026). **Status:** diagnóstico e plano. As Partes 2
> (segurança) e 3 do plano (retenção/minimização: P3-T2, P3-T4, P3-T5, P3-T6 e P3-T7), as
> tarefas P4-T3 e P4-T4 (roteiro e rotas admin de consulta/exportação/eliminação de titulares),
> P5-T3 (sanitização do texto enviado à Maritaca), P6-T5/P6-T8 (consulta de impacto e alertas de
> login/arquivos), P7-T2 (log de leitura de arquivos) e P7-T5 (indicadores) foram implementadas
> em 22/12/2026, junto com a checagem de filial nas rotas antigas; as demais partes seguem em
> planejamento. **Natureza:** documento
> técnico de conformidade, não parecer jurídico. Antes de decidir
> prazos de retenção, bases legais e contratos, valide com o responsável jurídico da empresa.
>
> **Base do diagnóstico:** código atual em `app/`, `main.py`, `Dockerfile`, `.envexample`,
> `.gitignore`, `README.md` e `docs/stock_occurrence/stock_occurrence.md`. Nenhum dado real foi
> consultado; o texto cita tabelas, campos e rotas.
>
> **Plano executável em partes:** [`docs/lgpd/plano_adequacao.md`](plano_adequacao.md).

## 1. Resumo executivo

O sistema trata dados pessoais de **colaboradores que usam a API** (nome, usuário, e-mail, senha,
filial, foto de perfil, IP, horário de login) e pode capturar dados de **terceiros** em fotos,
áudios, transcrições, textos livres, mensagens, notas fiscais e JSON do ERP (clientes, motoristas,
fornecedores, pessoas que aparecem nas fotos e vozes gravadas).

Hoje não existe **nenhum** documento de governança de privacidade: não há aviso de privacidade,
encarregado indicado, canal para titulares, registro de operações, política de retenção, contrato
de tratamento com fornecedores nem plano de incidentes. Há também **falhas técnicas graves** que
precisam ser corrigidas com urgência, independentemente da LGPD:

| # | Risco | Gravidade | Onde |
| --- | --- | --- | --- |
| R1 | Chave do token JWT fixa no código (`SECRET_KEY` literal) | Crítica | `app/routers/auth/auth.py` |
| R2 | Pasta `/uploads` servida sem login (fotos de perfil, notas fiscais, ocorrências, áudios com voz) | Crítica | `main.py` (`app.mount("/uploads", ...)`) |
| R3 | Token JWT completo gravado em texto claro no banco, sem logout/revogação | Alta | `app/models/session.py`, `login` |
| R4 | CORS liberado para qualquer origem (`"*"`) com credenciais | Alta | `main.py` |
| R5 | Rota pública de vencimentos sem login (mantida por decisão do negócio); risco residual de exposição de dados operacionais | Baixa/Média (aceito) | `/external/shelflife/visualization` (resposta sem `created_by`) |
| R6 | Qualquer usuário logado vê todos os logs da empresa, inclusive descrições | Alta | `app/routers/logs/get_logs.py` |
| R7 | Docker `COPY . .` pode levar `.env`, `backups/`, `test.db`, `uploads/` e `.git` para a imagem | Alta | `Dockerfile` |
| R8 | Erros 500 devolvem detalhes internos do banco (`str(exc)`); SQL com `echo=True` grava consultas no log | Média | `stock_occurrence/create_occurrence.py`, `app/database/__init__.py` |
| R9 | Texto livre (mensagens e ferramentas de estoque) enviado à Maritaca AI sem contrato/aviso documentado | Média/Alta | `app/routers/stock_tools/text_codes.py` |
| R10 | Sem retenção, expurgo ou anonimização: sessões, históricos de login, logs, fotos e áudios ficam para sempre | Média | Todo o banco e `uploads/` |
| R11 | Senha trafega na URL em `POST /register` (query string) e não há política de senha nem limite de tentativas | Média | `app/routers/auth/auth.py` |
| R12 | Sem procedimento de direitos do titular, incidentes, encarregado, ROPA ou RIPD | Alta (legal) | Governança |

**Status em 22/12/2026:** R1 a R8 e R11 foram corrigidos no código (Parte 2 do
[`plano_adequacao.md`](plano_adequacao.md), tarefas P2-T1 a P2-T14, implementadas e testadas em
SQLite). A rota pública de vencimentos foi mantida aberta por decisão do negócio, com resposta
sanitizada (sem dados pessoais). O R10 (retenção) foi tratado no código pela Parte 3
(expurgo/minimização em prazos definidos). O R12 (governança) tem agora o roteiro técnico e as
rotas admin de direitos do titular (P4-T3/P4-T4, ver `docs/lgpd/direitos_titulares.md`), mas
canal, procedimento, encarregado, ROPA, incidentes e RIPD seguem dependendo de decisão de
negócio e das Partes 0, 1, 2 e 5. R9 (Maritaca) tem mitigação técnica desde P5-T3 (remoção de
marcações `@pessoa` e números longos antes do envio); contrato/DPA (P5-T2) e a decisão P0-T1
sobre manter ou desligar a IA continuam pendentes. Para incidentes há agora a consulta de
impacto por tabela/campo (P6-T5) e alertas de falhas repetidas de login e de acesso repetido a
arquivos (P6-T8), descritos em `docs/lgpd/incidentes.md`. A leitura de arquivos em `/uploads`
passou a ser registrada em `fileaccesslog` (P7-T2); veja também os indicadores em
`docs/lgpd/indicadores.md` (P7-T5). As rotas antigas de recebimento, vencimento, avaria,
conferência e aviso agora respeitam a filial do usuário e não mostram `created_by` de outros
usuários para não admin. A revisão de leitura de registros sensíveis também restringiu `GET /audit/`
(por filial, sem `created_by`), metas (`/target/conference*`), `GET /rank/` e `/rank/points` (próprios
pontos para não admin), `GET /rank/anonimizado` (posição do mês sem nomes de terceiros; token
opcional), `POST /local/` (só admin) e `DELETE /conference/{id}` (dono ou admin).
Detalhes em `docs/seguranca/mudancas_rotas_frontend.md`, seção 19.

**O que já está correto e deve ser mantido:** senhas com hash Argon2 (`passlib`); token com
expiração (120 min no login); rotas protegidas por `get_current_user`; bloqueio de admin na
maioria das rotas administrativas; senha excluída em `GET /admin/users`; `.env` no `.gitignore`;
transcrição de áudio local (o áudio **não** sai para API externa); logs de ação e aprovação em
4 olhos; nomes de arquivos de upload aleatórios (UUID) em avarias, recebimentos e ocorrências.

**Prioridade:** (1) corrigir R1–R7 em até 30 dias; (2) montar a governança (encarregado, canal,
aviso de privacidade, ROPA, retenção, plano de incidentes) em até 60 dias; (3) fechar contratos,
RIPD e rotina de direitos dos titulares em até 90 dias; (4) manter revisão contínua.

## 2. Normas aplicáveis (estado em dezembro/2026)

| Norma | O que exige | Fonte |
| --- | --- | --- |
| **LGPD — Lei 13.709/2018** | Bases legais (arts. 7º e 11), princípios (art. 6º), direitos do titular (arts. 17–20), encarregado (art. 41), registro de operações (art. 37), relatório de impacto (art. 38), segurança (arts. 46–49), comunicação de incidentes (art. 48), sanções (arts. 52–54). | [Planalto](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) |
| **Resolução CD/ANPD nº 2/2022** — agentes de tratamento de pequeno porte (ATPP) | Simplificações para microempresas, EPP e startups elegíveis: ROPA simplificado, possibilidade de dispensa de encarregado (mantendo canal), prazos em dobro em hipóteses previstas. Não dispensa princípios, segurança e direitos. Há critérios de exclusão (alto risco, receita, grupo econômico). | [ANPD](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022) |
| **Resolução CD/ANPD nº 15/2024** — comunicação de incidente de segurança | Comunicar à ANPD e aos titulares incidente com dados pessoais que possa causar risco ou dano relevante, em regra em **3 dias úteis** do conhecimento. Complementação em até **20 dias úteis**. Guardar registro de **todos** os incidentes (comunicados ou não) por pelo menos **5 anos**. ATPP elegível: prazos em dobro, com exceções. | [DOU](https://www.in.gov.br/en/web/dou/-/resolucao-cd/anpd-n-15-de-24-de-abril-de-2024-556243024) · [ANPD](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis) |
| **Resolução CD/ANPD nº 18/2024** — encarregado (DPO) | Encarregado pode ser pessoa física ou jurídica, interna ou externa. Indicação por escrito, sem cadastro obrigatório na ANPD. Identidade e contato divulgados de forma clara e fácil. Atribuições: receber pedidos de titulares e comunicações da ANPD, orientar a equipe, assessorar em proteção de dados. Evitar conflito de interesses. | [DOU](https://in.gov.br/en/web/dou/-/resolucao-cd/anpd-n-18-de-16-de-julho-de-2024-572632074) · [Guia ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_da_atuacao_do_encarregado_anpd.pdf/@@display-file/file) |
| **Resolução CD/ANPD nº 19/2024** — transferência internacional (RDTI) | Mecanismos válidos: adequação, cláusulas-padrão contratuais, cláusulas específicas, normas corporativas globais. Cláusulas-padrão da ANPD devem ser incorporadas **sem alteração**; prazo de transição terminou em agosto/2025. | [ANPD](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados) |
| **Resolução CD/ANPD nº 32/2026** | Reconhece a União Europeia como organismo com nível adequado de proteção (para transferências cobertas pela decisão). | [Regulamentações ANPD](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd) |
| **Resolução CD/ANPD nº 4/2023** — dosimetria | Critérios para classificar infrações e calcular sanções (advertência, multa de até 2% do faturamento no Brasil, limitada a R$ 50 milhões por infração, publicização, bloqueio, suspensão). | [DOU](https://www.in.gov.br/en/web/dou/-/resolucao-cd/anpd-n-4-de-24-de-fevereiro-de-2023-466146077) |
| **Guia de Segurança da Informação para ATPP** | Boas práticas de orientação: política de segurança proporcional, controle de acesso, autenticação, criptografia, backup, registro de atividades, treinamento. Não é resolução vinculante, mas demonstra diligência. | [ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte) |

Notas de estado atual (dez/2026): não há regulamento geral da ANPD já vigente sobre segurança da
informação, IA ou reconhecimento facial; esses temas constam da Agenda Regulatória. A obrigação de
segurança do art. 46 e a regra do art. 20 (revisão de decisões automatizadas) já valem. A
Resolução nº 20/2024 trata da política interna da própria ANPD e não se aplica à empresa.

## 3. Papéis e terceiros

| Papel | Quem | Observação |
| --- | --- | --- |
| **Controlador** | A empresa dona do sistema (ex.: rede de supermercados / "Caicó") | Decide finalidades e bases legais. Precisa indicar encarregado e publicar canal. |
| **Operador** | Prestadores que tratam dados em nome do controlador (hospedagem, suporte, Maritaca AI) | Exigem contrato com instruções, segurança, confidencialidade, subcontratação, incidentes e devolução/eliminação. |
| **Usuários internos** | Funcionários que usam a API (app/web) | Acesso por conta individual; sem compartilhar login. |

Terceiros identificados no código:

| Terceiro | Dados que recebe | Situação |
| --- | --- | --- |
| **Maritaca AI** (`chat.maritaca.ai`) | Texto livre de mensagens/ferramentas de estoque quando as regras não acham códigos (`text_codes.py`). Antes do envio, P5-T3 remove marcações `@fulano` e números longos (7+ dígitos); códigos de produto (até 6 dígitos) seguem. | Chamada ativada se `MARITACA_API_KEY` existir; se a chave ficar vazia, a IA não é chamada e as regras continuam. **Não há contrato/DPA documentado.** Confirmar se o processamento ocorre no Brasil. Se houver armazenamento/acesso fora do Brasil, aplicar a Resolução nº 19/2024. |
| **Hugging Face** | Baixa o modelo `faster-whisper` na primeira execução. **Não envia dados do sistema.** | Apenas download de software/modelo. Documentar que não há envio de dados pessoais. |
| **Hospedagem / servidor / banco** | Todo o banco e `uploads/` | Não está documentado no repositório onde a API roda em produção. **Preencher:** provedor, região e se há backup. |
| **ERP (JSON importado)** | Arquivos JSON de ajuste/avaria ingeridos pelo admin, guardados inteiros em `ERPJsonFile.filedata`. | Origem interna (ERP da empresa). O JSON pode ter nomes de fornecedores/transportadoras e é guardado por tempo indeterminado. |
| **Fontes do frontend** | CORS liberado para `caicoestoque.lucascoding.xyz` e `"*"`. | Restringir. |

## 4. Inventário de dados pessoais (ROPA)

Titulares: **colaboradores/usuários** (contas do sistema), **pessoas que aparecem nos registros**
(fotos, áudios, textos, notas fiscais), **fornecedores/transportadoras** (JSON do ERP, notas fiscais).
A empresa deve confirmar se há titulares menores, clientes ou dados sensíveis nesses registros.

| # | Operação | Dados | Onde (tabela/campo/arquivo) | Titulares | Finalidade | Base legal sugerida* | Compartilhamento | Retenção recomendada |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Cadastro de usuários | Nome, usuário, e-mail, filial, flag admin, foto de perfil, senha (hash Argon2) | `user`; `uploads/user_<id>.<ext>` | Colaboradores | Acesso ao sistema e identificação da autoria | Execução de contrato de trabalho / procedimentos preliminares (art. 7º, V) | Hospedagem | Vigência do vínculo + prazo legal aplicável |
| 2 | Login e sessão | Usuário, senha (verificada), IP, hash do token JWT, datas de início/fim (hostname não é mais coletado) | `activesession`; `loginhistory` (inclui tentativas falhas com o username digitado) | Colaboradores e qualquer username tentado | Autenticação, segurança e auditoria de acesso | Legítimo interesse (art. 7º, IX) para segurança; obrigação legal de guarda de registros de acesso (Marco Civil, art. 15) quando aplicável | Hospedagem | Sessão: excluir ao expirar. Histórico de login: 3 meses (decidido em 22/12/2026) |
| 3 | Logs de ação | `user_id`, `user_name`, ação, descrição (pode conter dados de ocorrências), data/hora | `log` | Colaboradores e terceiros citados no texto | Rastreabilidade e auditoria | Legítimo interesse / exercício regular de direitos | Hospedagem | 6 meses (decidido em 22/12/2026); logs de operações de titular: 5 anos (prova de atendimento) |
| 4 | Conferências, avarias, vencimentos, tasks, recebimentos | `user_id`, `user_name`/`created_by`, `approved_by`, `approved_at`, nomes de produtos, quantidades, custos, observações livres, fotos (inclusive notas fiscais e possíveis pessoas), `ERPJsonFile` (JSON inteiro) | `conference`, `damagedproduct`, `damagedproductphoto`, `shelflife`, `task`, `taskitem`, `receipt`, `receiptitem`, `receiptitemphoto`, `erpjsonfile`, `uploads/receipts/`, `uploads/damaged_photos/` | Colaboradores, fornecedores, pessoas em fotos | Controle de estoque, aprovação, auditoria e prevenção a fraude | Execução de contrato / legítimo interesse; obrigação legal (fiscal/contábil) para notas | Hospedagem; ERP (origem) | Operacional: conforme necessidade; notas fiscais: prazo fiscal (5 anos, validar) |
| 5 | Ranking e pontos | `user_id`, nome, pontos, posição, categorias, percentuais de boost e contestações (motivo e resposta do gestor) | `point_rank`, `rank_user`, `rank_boost_snapshot`, `rank_contestation`, rotas `/rank/*`, `/target/*` | Colaboradores | Avaliação de desempenho, incentivo e revisão humana (art. 20) | Execução de contrato de trabalho / legítimo interesse | Hospedagem | 2 anos (730 dias, proposto; ajustável por `POINT_RANK_RETENTION_DAYS`) |
| 6 | Mensagens e avisos internos | Remetente, destinatário, título, texto livre (pode conter dados pessoais), leitura | `message`, `warning` | Colaboradores e pessoas citadas | Comunicação de trabalho | Execução de contrato / legítimo interesse | Hospedagem; **Maritaca** quando o texto vai para extração de códigos | 6 meses (decidido em 22/12/2026) |
| 7 | Relatórios de ocorrência de estoque | `user_id`, `user_name`, filial, local físico livre, descrição livre, fotos, áudio (voz), transcrição, status, `manager_notified` | `stockoccurrence`, `stockoccurrenceproduct`, `stockoccurrencephoto`, `uploads/stock_occurrences/` | Colaboradores e pessoas visíveis/audíveis | Registro de ocorrência no estoque e comunicação ao gestor | Legítimo interesse / cumprimento de obrigação (procedimento interno) | Hospedagem | 2 anos (decidido em 22/12/2026); áudio original apagado após transcrição `ok` |
| 8 | Exportações | Nome de usuário, produtos, quantidades | Planilhas geradas por `/task/export`, `/task/admin/export`, `/task/.../print` | Colaboradores | Gestão e relatórios | Execução de contrato / legítimo interesse | Quem receber a planilha | Não guardar no servidor; controlar destino |
| 9 | Autenticação de usuários via token | Conteúdo mínimo do JWT (`sub`, `id`, `admin`, `exp`); usuário lido do banco a cada requisição | Token no header e hash SHA-256 em `activesession.token` | Colaboradores | Identificação na requisição | Execução de contrato | Hospedagem | Token só com dados mínimos; hash no banco; não guardar token integral |
| 10 | Auditoria de leitura de arquivos | `user_id`, `username`, caminho do arquivo, IP, permitido, status HTTP, data/hora | `fileaccesslog` | Colaboradores | Segurança e rastreabilidade de acesso a fotos/áudios | Legítimo interesse (art. 7º, IX) | Hospedagem | 180 dias (padrão; ajustável por `FILE_ACCESS_RETENTION_DAYS` até o DPO fixar) |
| 11 | Registro de incidentes de segurança | Quem detectou/como, descrição, causa provável, titulares afetados, avaliação de risco, medidas, comunicações à ANPD e aos titulares, responsável e encerramento (pode citar pessoas) | `incident`, rotas `/admin/incidentes` | Colaboradores e terceiros citados no incidente | Registro legal de incidentes (Res. 15/2024, art. 10) | Obrigação legal (art. 7º, II) / exercício regular de direitos | Hospedagem | Mínimo 5 anos, inclusive não comunicados; expurgo de encerrados após 5 anos (`INCIDENT_RETENTION_DAYS`) |
| 12 | Alertas de segurança | `user_id`, `username`, IP, caminho do último arquivo e contagens (em `alert_reports/alerts.jsonl`) | `alert_reports/alerts.jsonl` | Colaboradores | Monitoramento de falhas de login e acesso repetido a arquivos | Legítimo interesse (art. 7º, IX) | Hospedagem | 6 meses / 180 dias (ajustável por `ALERT_RETENTION_DAYS`) |

\* Base legal sugerida para discussão com o jurídico. Para **dados sensíveis** (art. 11) só vale
hipótese própria: saúde, biometria, origem racial etc. **Atenção:** textos livres, fotos e áudios
podem capturar dado de saúde (ex.: atestado, sintoma) ou opinião; orientar os usuários a não
registrar dado sensível sem necessidade e tratar o caso com o jurídico.

### Dados que merecem atenção especial

- **Áudio da ocorrência:** contém a voz do colaborador. Voz é dado pessoal; vira dado sensível se
  usada para identificação biométrica — **não é o caso** (o sistema só transcreve). Ainda assim,
  divulgar no aviso, limitar acesso e definir retenção.
- **Fotos:** podem mostrar rostos, crachás, placas e notas fiscais. Hoje servidas sem login.
- **Ranking:** a posição e o boost são calculados por fórmula automática. O art. 20 dá ao titular
  direito a informação e revisão; manter as regras publicadas (`docs/rank/rank_v1.md`) e um caminho
  para contestação humana com o gestor.
- **Histórico de login com username inexistente:** quem digita um usuário errado (ou tenta adivinhar)
  também é titular desses dados. Manter retenção curta.

## 5. Lacunas e ações por área

### 5.1 Segurança técnica (código)

| # | Problema observado | Ação | Arquivo |
| --- | --- | --- | --- |
| S1 | `SECRET_KEY` literal no código | Mover para variável de ambiente obrigatória (`JWT_SECRET_KEY`), falhar ao subir sem ela em produção, gerar chave forte e **rotacionar** a atual (invalida tokens antigos) | `app/routers/auth/auth.py` |
| S2 | JWT carrega nome, e-mail, foto e filial; token integral salvo em `activesession` | Guardar no token só `sub`, `id`, `admin` e versão de expiração; em `activesession` guardar hash SHA-256 do token (não o token); criar `/logout` e revogação; limpar sessões expiradas | `auth.py`, `app/models/session.py` |
| S3 | `/uploads` público sem autenticação | Trocar `StaticFiles` por rota autenticada (ou storage privado com URL assinada de curta duração) que verifique filial/admin de cada arquivo (perfil, avaria, recebimento, ocorrência) | `main.py` |
| S4 | CORS com `"*"` + credenciais | Remover `"*"`; listar só domínios reais (web e produção) | `main.py` |
| S5 | `external/shelflife/visualization` sem login e `external.router` incluído sem dependência | Adicionar `Depends(get_current_user)` no router `external` e filtrar por filial/admin; revisar o que o "external" deve expor | `main.py`, `app/routers/external/get_external.py` |
| S6 | `GET /logs/` sem checagem de admin ou filial | Restringir a admin (ou admin + gestor da filial); limitar campos e paginação | `app/routers/logs/get_logs.py` |
| S7 | `POST /register` recebe senha na query string | Mover todos os campos para corpo JSON; exigir política de senha (mínimo 12 caracteres, verificação de vazamento); registrar log | `auth.py` |
| S8 | Sem limite de tentativas de login; sem bloqueio temporário | Rate limit por IP + usuário, atraso progressivo, alerta no log | `auth.py` |
| S9 | Docker copia tudo (`COPY . .`) | Criar `.dockerignore` (`.env`, `.venv`, `.git`, `backups/`, `uploads/`, `test.db`, `teste.db`, `docs/`); subir configs só via ambiente; conferir se `backups/` e arquivos `.db` locais contêm dados reais e removê-los do repositório (se tiverem, tratar como incidente interno) | `Dockerfile` |
| S10 | `echo=True` no SQLAlchemy | Desligar em produção (`echo` por env); logs podem conter dados pessoais | `app/database/__init__.py` |
| S11 | Erros 500 devolvem `str(exc)` | Devolver mensagem genérica ao cliente e registrar o detalhe só no log interno (com cuidado para não logar dado pessoal) | `stock_occurrence/create_occurrence.py` e demais rotas |
| S12 | `print(code_product)` e possíveis prints de debug | Remover e usar logger sem dados pessoais | `app/routers/audit/get_audit.py` |
| S13 | `create_message` recebe `sending_user` no corpo | Verificar se o remetente vem do token, não do corpo; revisar `message/edit_message` | `app/routers/message/` |
| S14 | Sessões/histórico sem limpeza; sem exclusão em cascata de dados de ex-colaborador | Criar rotina de limpeza (sessões expiradas, histórico antigo) e procedimento de desligamento (desativar usuário, transferir autoria, eliminar/anonymizar o que não tiver obrigação de guarda) | Script de manutenção |
| S15 | Uploads sem verificar conteúdo real, sem limite de tamanho de fotos e sem varredura | Validar MIME real (não só extensão), limitar tamanho total da requisição, considerar antivírus; manter nomes UUID | `create_occurrence.py`, `receipt/`, `damaged/`, `profile/` |
| S16 | Foto de perfil em `uploads/user_<id>.<ext>` (nome previsível) e `FileResponse` direto do caminho | Nome aleatório e rota autenticada | `app/routers/profile/create_profile.py` |
| S17 | Sem TLS documentado, sem backup documentado, com 2 workers e banco local padrão | Exigir HTTPS no proxy (HSTS), cifrar banco e backup em repouso, documentar backup e testar restauração, usar senha forte de banco vinda do ambiente | Infraestrutura |
| S18 | `GET /admin/users` e `/admin/login-history` expõem IP, hostname e e-mail a admin | **Implementado em 22/12/2026:** `GET /admin/users`, `/admin/login-history` e `/admin/logged-users` aceitam `limit`/`offset` e filtros (`username`, `local`, `active`, datas, `success`) e gravam log de quem consultou; `hostname` foi removido das tabelas e das respostas. | `app/routers/admin/users.py` |
| S19 | Sem auditoria de leitura de dados sensíveis (quem viu foto/áudio/ocorrência) | **Implementado em 22/12/2026:** `fileaccesslog` grava cada leitura/tentativa em `/uploads` (quem, quando, qual, permitido); `GET /admin/acessos-arquivos` consulta; expurgo padrão 180 dias. `GET /stock-occurrences/` e `GET /stock-occurrences/{id}` gravam na tabela `log` quem leu descrição/transcrição (`Consultar ocorrências` / `Consultar ocorrência`). | `app/core/file_access.py`, `app/routers/stock_occurrence/get_occurrence.py` |

### 5.2 Governança e documentos (administrativo)

| # | Item | Ação |
| --- | --- | --- |
| G1 | Encarregado (DPO) | Indicar por escrito (Res. 18/2024); plantar no site/app e no aviso de privacidade o nome e o e-mail/canal; dar condições de atuação e evitar conflito de interesses. Se a empresa for ATPP elegível, avaliar a dispensa — mas mantenha um canal de titulares. |
| G2 | Aviso de privacidade | Publicar texto claro (ver seção 6) para colaboradores e para o site; incluir o encarregado e o canal de direitos. |
| G3 | ROPA | Preencher e manter o registro das operações (seção 4 vira o ROPA; ver Anexo A). Usar o modelo simplificado da ANPD se ATPP. |
| G4 | Política de retenção e eliminação | Aprovar os prazos da seção 4; criar rotina mensal de expurgo/anonimização e guardar evidência. |
| G5 | Plano de resposta a incidentes | Aprovar o fluxo da seção 8, com pessoas, contatos, formulário ANPD e registro de incidentes. |
| G6 | Procedimento de direitos dos titulares | Definir canal, prazo, verificação de identidade e roteiro técnico (seção 9). |
| G7 | Contratos com operadores | Maritaca (DPA/instruções, confidencialidade, não treinar com os dados, retenção, incidentes, região), hospedagem e suporte. Guardar registros. Se houver transferência internacional, anexar cláusulas-padrão da Res. 19/2024 sem alteração. |
| G8 | RIPD (relatório de impacto) | Elaborar ao menos para: (a) ocorrências com foto/áudio; (b) uso de IA da Maritaca sobre textos livres; (c) histórico de login/IP. Estrutura no Anexo B. |
| G9 | Avaliação de ATPP | Verificar enquadramento na Res. 2/2022 (porte, receita, risco, grupo econômico) e registrar a conclusão. |
| G10 | Treinamento | Treinar colaboradores: não usar o sistema para dado pessoal desnecessário; não registrar dado de saúde em texto livre; não compartilhar login; não fotografar pessoas sem necessidade; como relatar incidente e pedido de titular. |
| G11 | Inventário de fornecedores e regiões | Documentar onde rodam API, banco, backup, Maritaca, Hugging Face e o ERP; avaliar transferência internacional. |
| G12 | Revisão periódica | Revisar ROPA, acessos, retenção e incidentes a cada 6 meses; guardar ata. |

### 5.3 Dados e minimização

- **Áudio (implementado em 22/12/2026):** depois da transcrição `ok`, o arquivo original é
  apagado e `audio_url`/`audio_path` ficam nulos; fica só a transcrição. Se a transcrição falhar
  (`erro`), o áudio é mantido.
- **`ERPJsonFile` (implementado em 22/12/2026):** o conteúdo `filedata` é esvaziado após 3 dias
  da importação; hash e metadados permanecem. O cruzamento deve ser aplicado dentro desse prazo.
- **Histórico de login (implementado em 22/12/2026):** eliminado após 3 meses pelo expurgo;
  o `hostname` deixou de ser coletado e fica vazio.
- **Observações/descrições livres:** orientar e, se possível, alertar no app; não copiar texto de
  ocorrência para logs além do necessário.
- **Planilhas exportadas:** ficam fora do sistema; orientar onde salvar e quando apagar.

## 6. Aviso de privacidade — conteúdo mínimo

Deve ser publicável no site e no app (e acessível por link na tela de login). Itens obrigatórios:

1. Identificação do controlador (razão social, CNPJ, endereço) e do encarregado (nome/canal).
2. Quais dados são tratados e para quê: contas de colaboradores (nome, usuário, e-mail, filial,
   foto, IP, data de login), registros de estoque (autoria, fotos, áudios, transcrições, textos,
   produtos), ranking e mensagens internas.
3. Bases legais por finalidade (execução de contrato/trabalho, legítimo interesse, obrigação legal).
4. Compartilhamentos: hospedagem; Maritaca AI (extração de códigos de texto) com indicação do país
   quando confirmado; ausência de venda de dados.
5. Retenção: prazos da política aprovada.
6. Direitos do titular e canal para exercício (e-mail/encarregado), com prazo de resposta (LGPD:
   imediato para confirmação/acesso simplificado; até 15 dias para declaração completa).
7. Uso de decisões automatizadas (ranking) com descrição da lógica e como pedir revisão humana.
8. Medidas de segurança resumidas.
9. Data da última atualização.

## 7. Política de retenção (proposta inicial)

Os prazos abaixo são uma **proposta técnica** para discussão com o jurídico. O que a lei manda
guardar prevalece: registro de incidentes por pelo menos 5 anos (Res. 15/2024); guarda de notas e
documentos fiscais/contábeis (avaliar 5 anos); registros de acesso a aplicações de internet
(Marco Civil, art. 15: 6 meses para provedores de aplicação, sob guarda de autoridade — avaliar se
o sistema se enquadra). Não guardar "para sempre" por falta de decisão.

| Dado | Ponto no sistema | Prazo proposto | Ação no fim do prazo |
| --- | --- | --- | --- |
| Sessões ativas | `activesession` | Excluir ao expirar o token + expurgo mensal | Excluir |
| Histórico de login | `loginhistory` | 3 meses (decidido em 22/12/2026) | Excluir (expurgo mensal) |
| Logs de ação | `log` | 6 meses (decidido em 22/12/2026) | Excluir (expurgo mensal) |
| Logs de operações de titular (consulta, exportação, eliminação) | `log` (ações `Consultar dados do titular`, `Exportar dados do titular`, `Eliminar dados do titular`) | 5 anos / 1825 dias (ajustável por `TITULAR_LOG_RETENTION_DAYS`) | Excluir (expurgo mensal após 5 anos) |
| Alertas de segurança | `alert_reports/alerts.jsonl` | 6 meses / 180 dias (ajustável por `ALERT_RETENTION_DAYS`) | Excluir linhas antigas (expurgo mensal); na eliminação do titular, redigir `username`, `user_id`, IP e caminho |
| Log de leitura de arquivos | `fileaccesslog` | 6 meses (padrão de 22/12/2026, ajustável por `FILE_ACCESS_RETENTION_DAYS`) | Excluir (expurgo mensal) |
| Ocorrências (fotos, áudio, transcrição, descrição) | `stockoccurrence*` e `uploads/stock_occurrences` | 2 anos (decidido em 22/12/2026); áudio original apagado após transcrição `ok` | Excluir registros, fotos e pasta; áudio já minimizado |
| Fotos de avarias e recebimentos | `damagedproductphoto`, `receiptitemphoto`, `uploads/` | Seguir o prazo do registro (notas fiscais: prazo fiscal de 5 anos) | Excluir arquivos junto com o registro (expurgo mensal) |
| Registros operacionais (conferência, avaria, vencimento, task, checklist, verificação, recebimento) | Tabelas de estoque | 5 anos / 1825 dias (proposto, ajustável por `OPERATIONAL_RETENTION_DAYS`) | Excluir registros, itens, fotos e arquivos (expurgo mensal) |
| Mensagens e avisos | `message`, `warning` | 6 meses (decidido em 22/12/2026) | Excluir (expurgo mensal) |
| Ranking e pontos | `point_rank`, `rank_user`, `rank_boost_snapshot`, `rank_contestation` | 2 anos / 730 dias (proposto, ajustável por `POINT_RANK_RETENTION_DAYS`) | Excluir (expurgo mensal) |
| Registro de incidentes | `incident` | Mínimo 5 anos (Res. 15/2024, art. 10); ajustável por `INCIDENT_RETENTION_DAYS` | Manter abertos; excluir encerrados após 5 anos (expurgo mensal) |
| Usuários inativos | `user` (após `deactivated_at`) | 2 anos / 730 dias da desativação (proposto, ajustável por `INACTIVE_USER_RETENTION_DAYS`) | Anonimizar cadastro e autoria; apagar sessões, histórico, mensagens/avisos e foto |
| JSON do ERP | `erpjsonfile` | 3 dias após a importação (decidido em 22/12/2026) | Esvaziar `filedata`; manter hash e metadados |
| Backups | Infra | 30 a 90 dias | Rotação automática; restaurar só o necessário |

**Implementado em 22/12/2026 (P3):** prazos acima aplicados em `app/core/purge.py`, script
`scripts/purge_data.py` (`--dry-run`/`--apply`) e agendador interno mensal
(`app/core/purge_scheduler.py`, relatórios em `purge_reports/`). Também implementados: apagamento
do áudio após transcrição `ok`, campo `user.active` com bloqueio de login e revogação de sessões
(`PATCH /admin/users/{id}/deactivate` e `/activate`) e fim da coleta de `hostname` (grava vazio).

Conta desligada: no desligamento do colaborador, bloquear login, revogar sessões, retirar acesso
aos arquivos e avaliar anonimização de autoria após o prazo legal (a autoria de aprovações e
estoque pode precisar ser mantida por auditoria — decidir com o jurídico).

## 8. Plano de resposta a incidentes

**Incidente:** acesso não autorizado, vazamento, perda, alteração ou indisponibilidade de dados
pessoais. Exemplos neste sistema: `/uploads` aberto expondo fotos/áudios; chave JWT vazada
permitindo emitir token; banco ou backup acessado; `backups/` ou `.db` com dados reais em local
público; texto com dados pessoais enviado a terceiro sem contrato; e-mail enviado para pessoa
errada com planilha de exportação.

### Fluxo

1. **Detectar e registrar** (quem viu, quando, o quê). Abrir o registro do incidente com data/hora
   de conhecimento.
2. **Conter** em até 24h quando possível: revogar chave/tokens, bloquear rota, remover exposição,
   isolar servidor, trocar senhas.
3. **Avaliar** (em até 1 dia útil, no máximo): houve dado pessoal confirmado? Qual categoria?
   Quantos titulares? Há dados sensíveis, financeiros, de autenticação (senha/token) ou larga
   escala? Pode causar dano relevante? **Anotar a data do conhecimento** — é o marco do prazo.
4. **Comunicar à ANPD** em até **3 dias úteis** do conhecimento, se houver risco/dano relevante,
   pelo formulário oficial no SEI!ANPD (Res. 15/2024). Levar: descrição, natureza/categoria dos
   dados, número de titulares afetados (destacando crianças, adolescentes e idosos), total de
   titulares nas atividades afetadas, causa provável, data de ocorrência e do conhecimento,
   medidas antes e depois, riscos/impactos, medidas de mitigação, atraso justificado (se houver),
   identificação do controlador/operador/encarregado.
5. **Comunicar aos titulares** em até **3 dias úteis**, em linguagem simples e, se possível,
   individualizada. Se não for possível, divulgação pública por no mínimo 3 meses.
6. **Complementar** a comunicação à ANPD em até **20 dias úteis** (prorrogável uma vez com
   justificativa) e informar à ANPD quando os titulares forem comunicados.
7. **Registrar e aprender:** fechar o registro com causa raiz e correção; manter por **5 anos**
   todos os incidentes (comunicados ou não).
8. **ATPP elegível:** os prazos dos arts. 6º e 9º contam em dobro, salvo exceções — confirmar antes.

### Registro de incidente (campos mínimos — Res. 15/2024, art. 10)

Número; data/hora do conhecimento; descrição e circunstâncias; causa provável; dados e titulares
afetados (quantidades); avaliação de risco/dano; medidas de contenção, correção e mitigação;
conteúdo e data das comunicações (ANPD e titulares); motivo de não comunicar, quando for o caso;
responsável pelo registro.

### Preparação (antes de qualquer incidente)

- Guardar e testar acesso ao SEI!ANPD e o formulário oficial.
- Lista de contatos: encarregado, responsável técnico, jurídico, diretoria, hospedagem, Maritaca.
- Modelo de comunicação aos titulares.
- Saber responder em 1 hora: quantos titulares têm dados nas tabelas afetadas; quais campos
  aquela tabela guarda; quanto tempo os dados ficam.

## 9. Direitos dos titulares

Canal: e-mail do encarregado divulgado no site/app (e, se houver dispensa ATPP, canal equivalente).
Registrar todo pedido (data, titular, tipo, responsável, resposta, data da resposta) e guardar por
pelo menos 5 anos como prova de atendimento.

| Direito | Como atender neste sistema |
| --- | --- |
| Confirmação e acesso | Confirmar existência; entregar cópia de: dados de `user` (sem senha), `loginhistory`, `log`, registros de estoque/mensagens/ocorrências em que o titular aparece. Acesso simplificado: imediato. Declaração completa (origem, critérios, finalidade): até 15 dias. |
| Correção | Corrigir nome, e-mail, foto em `user` e dados incorretos nos cadastros. Corrigir dados em `log`/`stockoccurrence.user_name` se estiverem errados (ou anotar). |
| Eliminação | Eliminar dados sem base de guarda (ex.: histórico de login, mensagens, ocorrências após prazo). O que tem obrigação legal/fiscal é bloqueado/anonimizado, com explicação. |
| Portabilidade | Exportar dados em formato aberto (JSON/CSV) após regulamentação específica da ANPD; já é possível entregar cópia estruturada. |
| Informação sobre compartilhamento | Indicar hospedagem, Maritaca e ERP, conforme ROPA. |
| Revogação de consentimento | Só se houver tratamento por consentimento; hoje não há fluxo por consentimento — confirmar nas bases legais escolhidas. |
| Revisão de decisão automatizada (ranking) | Explicar a fórmula e a posição (`GET /rank/boost` e `docs/rank/rank_v1.md`); pedido de revisão humana via `POST /rank/contestacoes`; o gestor responde em `PATCH /rank/contestacoes/{id}/revisao` e pode corrigir pontos (`corrigir_pontos` ou `PATCH /rank/points/{id}/valor`); o estorno por `action_id` continua na regra do rank. |

Os logs das operações de titular (`Consultar`, `Exportar` e `Eliminar dados do titular`) ficam
guardados por 5 anos no expurgo mensal (`TITULAR_LOG_RETENTION_DAYS`, padrão 1825), como prova
de atendimento; os demais logs de ação continuam com 6 meses.
| Oposição a legítimo interesse | Avaliar o pedido e responder com a análise registrada. |

Verificação de identidade: proporcional. Para usuário do sistema, confirmar pelo próprio acesso
autenticado (ou e-mail cadastrado). Não pedir documentos além do necessário.

## 10. Transferência internacional e fornecedores

1. **Maritaca AI:** confirmar em contrato/documentação onde o texto é processado e armazenado.
   Se houver tratamento fora do Brasil, usar mecanismo da Res. 19/2024 (ex.: cláusulas-padrão
   contratuais **sem alteração**). Pedir no contrato: não usar o texto para treinar modelos,
   retenção mínima, segurança, aviso de incidente, subcontratantes, eliminação. Alternativa
   técnica: remover marcações `@pessoa` e números longos antes de enviar o texto (reduz dados
   pessoais) ou desativar a IA (`MARITACA_API_KEY` vazia) quando não for essencial.
2. **Hugging Face:** apenas baixa código/modelo; registrar que não envia dados pessoais.
3. **Hospedagem/banco/backup:** preencher provedor e região; se fora do Brasil, mecanismo da
   Res. 19/2024 (UE já tem adequação pela Res. 32/2026, nos limites da decisão).
4. **ERP:** o JSON é originado internamente; confirmar se há dados de terceiros e reduzir o que
   é guardado.
5. **Registro de contratos:** para cada operador, guardar contrato/DPA, contato de segurança,
   data de revisão e país de tratamento. Se a empresa for controladora, o fornecedor do sistema
   (se terceirizado) entra como operador.

## 11. Análise de pequeno porte (Res. 2/2022)

Só vale se a empresa cumprir os requisitos da resolução. Se valer:

- ROPA simplificado (Anexo A);
- avaliar dispensa de encarregado, mantendo canal de titulares;
- prazos em dobro para comunicações de incidente e pedidos de titular, salvo exceções.

Registrar em ata a conclusão (elegível ou não) com a data. Mesmo elegível, as prioridades P0 de
segurança não mudam.

## 12. RIPD — relatório de impacto (mínimo)

Fazer para cada tratamento de maior risco:

1. Descrição do tratamento (ocorrência com foto/áudio; IA Maritaca; login/IP).
2. Necessidade e proporcionalidade (por que foto/áudio; por que texto vai para a IA; por que
   guardar IP/hostname e por quanto tempo).
3. Riscos aos titulares (exposição de voz/imagem, dados de saúde em texto, credenciais, uso
   indevido por outro setor, acesso público por `/uploads`).
4. Medidas já existentes e pendentes (seções 5.1 e 5.2).
5. Plano de mitigação com prazos e responsáveis.
6. Conclusão e data; revisão quando mudar o tratamento.

## 13. Cronograma sugerido

| Fase | Prazo | Entregas |
| --- | --- | --- |
| **P0 — Parar o sangramento** | 0 a 30 dias | R1 chave JWT fora do código e rotacionada; R2 `/uploads` autenticado; R3 token não guardado/hash + logout; R4 CORS restrito; R5 `/external` protegido; R6 `/logs` restrito; R7 `.dockerignore` e limpeza de `backups/`/`.db`; R8 logs/erros sem dados; R11 senha no corpo + política + limite de login; indicar encarregado e canal; publicar aviso de privacidade; abrir ROPA; plano de incidentes e contato ANPD; treinamento inicial. |
| **P1 — Estruturar** | 31 a 60 dias | Retenção e rotina mensal de expurgo/anonimização; procedimento de direitos dos titulares (com scripts de busca/exportação/eliminação); contrato com Maritaca e hospedagem; `.dockerignore` validado; TLS e backup cifrado com teste de restauração; limpeza de sessões; revisão de quem é admin; RIPD inicial; enquadramento ATPP registrado. |
| **P2 — Consolidar** | 61 a 90 dias | Auditoria de leitura de ocorrências/arquivos; minimização do áudio e do JSON do ERP; revisão de compartilhamentos e transferência internacional (Res. 19); simulação de incidente; revisão do aviso de privacidade; relatório de conformidade para a diretoria. |
| **Contínuo** | Semestral | Revisar ROPA, acessos, retenção, fornecedores e incidentes; treinamento de novos colaboradores; acompanhar novas resoluções da ANPD (Agenda Regulatória). |

## 14. Checklist

**P0 (marker para acompanhar)**
- [ ] Chave JWT em variável de ambiente, forte e rotacionada
- [ ] Token JWT não gravado em texto claro; logout/revogação; limpeza de sessões expiradas
- [ ] `/uploads` exige login e respeita filial/admin (ou storage privado com URL assinada)
- [ ] CORS só com domínios reais
- [ ] `external.router` com `get_current_user`; `/external/shelflife/visualization` protegido
- [ ] `/logs/` restrito a admin (ou admin + filial)
- [ ] `.dockerignore` criado; `.env`, `backups/`, `uploads/`, `test.db`, `teste.db`, `.git` fora da imagem
- [ ] `backups/` e `.db` locais conferidos (se têm dados reais, tratar como incidente e remover)
- [ ] `echo=True` desligado em produção; erros 500 genéricos; sem `print` de dados
- [ ] `POST /register` com corpo JSON; política de senha; limite de tentativas de login
- [ ] Encarregado indicado por escrito e contato publicado
- [ ] Aviso de privacidade publicado (site/app)
- [ ] ROPA preenchido e guardado
- [ ] Plano de incidentes aprovado, com formulário ANPD e contatos
- [ ] Treinamento inicial registrado

**P1**
- [ ] Política de retenção aprovada e rotina de expurgo mensal com evidência
- [ ] Procedimento de direitos dos titulares, com registro de pedidos e prazos
- [ ] Contrato/DPA com Maritaca e hospedagem; país de tratamento confirmado
- [ ] Cláusulas-padrão da Res. 19/2024 se houver transferência internacional
- [ ] TLS obrigatório; backup cifrado com teste de restauração
- [ ] Revisão de acessos e admins; processo de desligamento de usuário
- [ ] RIPD (ocorrências com foto/áudio; IA Maritaca; login/IP)
- [ ] Enquadramento ATPP avaliado e registrado

**P2 / contínuo**
- [ ] Auditoria de leitura de ocorrências e arquivos
- [ ] Áudio original e JSON do ERP com prazo de guarda (minimização)
- [ ] Simulação de incidente (teste do prazo de 3 dias úteis)
- [ ] Revisão semestral do ROPA, acessos, retenção e fornecedores
- [ ] Acompanhamento da Agenda Regulatória da ANPD (segurança, IA, biometria, direitos)

## 15. Decisões que dependem do negócio (preencher)

1. Quem é o controlador (razão social/CNPJ) e quem será o encarregado (interno ou externo)?
2. A empresa se enquadra como ATPP na Res. 2/2022? (porte, receita, risco, grupo)
3. Onde roda a produção (provedor, país, backup)? Há contrato de hospedagem?
4. A Maritaca será mantida? Em que país processa/armazena? Há contrato/DPA?
5. Quais prazos de retenção o jurídico aprova para ocorrências, logs, mensagens e notas?
6. O áudio original pode ser apagado após a transcrição?
7. Quem pode ver ocorrências/áudios: só a filial, ou também RH/diretoria? Por quanto tempo?
8. Há dados de clientes, menores ou dados sensíveis (saúde) nesses registros? Como evitar?
9. Qual o canal oficial para titulares (e-mail, formulário) e quem responde no dia a dia?
10. Quem aprova a comunicação de incidente à ANPD (diretoria/jurídico) e em quanto tempo?

## 16. Fontes oficiais

- LGPD compilada — https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
- Regulamentações da ANPD (lista e status) — https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd
- Agenda Regulatória — https://www.gov.br/anpd/pt-br/assuntos/regulacao/agenda-regulatoria-1
- Comunicação de incidente (formulário e orientações) — https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis
- Resolução nº 15/2024 — https://www.in.gov.br/en/web/dou/-/resolucao-cd/anpd-n-15-de-24-de-abril-de-2024-556243024
- Resolução nº 18/2024 — https://in.gov.br/en/web/dou/-/resolucao-cd/anpd-n-18-de-16-de-julho-de-2024-572632074
- Resolução nº 19/2024 e transferência internacional — https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados
- Direitos dos titulares — https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares
- Guia de segurança para ATPP — https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte
- Guia do encarregado — https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_da_atuacao_do_encarregado_anpd.pdf/@@display-file/file

## Anexo A — Modelo de ROPA simplificado (preencher por operação)

| Campo | Preenchimento |
| --- | --- |
| Nome da operação | Ex.: "Relatório de ocorrência de estoque" |
| Área responsável | Ex.: Operações / Logística |
| Encarregado / contato | Nome e e-mail |
| Finalidade | Por que os dados são usados |
| Base legal | Art. 7º, inciso; ou art. 11, inciso |
| Titulares | Colaboradores, pessoas em fotos, fornecedores |
| Categorias de dados | Identificação, contato, imagem, voz, acesso (IP), financeiro |
| Sistemas/tabelas/arquivos | Tabelas e pastas |
| Compartilhamentos | Hospedagem, Maritaca, ERP, órgãos públicos |
| Transferência internacional | País, mecanismo (Res. 19/2024) |
| Prazo de retenção | Prazo e critério |
| Medidas de segurança | Hash de senha, controle de acesso, TLS, backup, log |
| Incidentes/observações | Pendências |

## Anexo B — Modelo de registro de incidente

| Campo | Preenchimento |
| --- | --- |
| Nº do registro | Sequencial |
| Data/hora do conhecimento | Marco do prazo de 3 dias úteis |
| Quem detectou / como | Pessoa, sistema, alerta |
| Descrição e circunstâncias | O que aconteceu |
| Causa provável | Falha, ataque, erro humano |
| Dados e titulares afetados | Categorias, quantidade, sensíveis?, crianças/idosos? |
| Avaliação de risco/dano | Relevante? Sim/Não + justificativa |
| Medidas de contenção/correção | O que foi feito e quando |
| Comunicação à ANPD | Data, protocolo, se não comunicou, motivo |
| Comunicação aos titulares | Data, meio, texto |
| Complementação (20 dias úteis) | Data e conteúdo |
| Responsável pelo registro | Nome |
| Encerramento e lições | Correções definitivas |
