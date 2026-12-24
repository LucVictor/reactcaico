# Assistente de IA e dicas contextuais

Rotas autenticadas (exigem `Authorization: Bearer <access_token>`). Todas usam o
usuário e a filial do cadastro no banco.

## `POST /assistant/chat`

Conversa com a IA da Maritaca (API compatível com OpenAI). O assistente responde
somente sobre o sistema e pode usar duas ferramentas:

- `consultar_documentacao`: pesquisa no `README.md`, em `docs/` e no
  `PLANO_RANK.md`.
- `consultar_banco_de_dados`: executa um único `SELECT`/`WITH ... SELECT`
  somente leitura, com limite de 200 linhas e timeout. Tabelas sensíveis
  (`user`, `activesession`, `loginhistory`, `fileaccesslog`, `erpjsonfile`)
  são bloqueadas.

Corpo:

```json
{
  "message": "Quantas conferências foram aprovadas este mês?",
  "history": [
    { "role": "user", "content": "Olá" },
    { "role": "assistant", "content": "Olá! Como posso ajudar?" }
  ]
}
```

Resposta:

```json
{
  "reply": "...",
  "model": "Estoque-AI",
  "tools_used": ["consultar_documentacao", "consultar_banco_de_dados"]
}
```

Variáveis de ambiente: `MARITACA_API_KEY`, `MARITACA_BASE_URL`,
`MARITACA_MODEL`, `ASSISTANT_TIMEOUT_SECONDS`, `ASSISTANT_MAX_TOOL_ROUNDS`,
`ASSISTANT_MAX_ROWS` e `ASSISTANT_SQL_TIMEOUT_MS`.

## `GET /assistant/tips`

Devolve dicas contextuais calculadas com dados reais, sem chamar a IA.
Resposta:

```json
{
  "gerado_em": "2026-12-24T12:00:00",
  "filial": 1,
  "administrador": false,
  "dicas": [
    {
      "id": "rank_atual",
      "categoria": "rank",
      "prioridade": "baixa",
      "titulo": "Ranking de 2026-12: 2º lugar",
      "mensagem": "...",
      "dados": {}
    }
  ]
}
```

Categorias e IDs possíveis:

- `vencimentos`: `vencimentos_vencidos`, `vencimentos_proximos`,
  `vencimentos_em_dia`, `vencimentos_sem_cadastro`,
  `vencimentos_outra_filial` (produtos com vencimento em outra filial que não
  têm vencimento na filial do usuário).
- `rank`: `rank_atual` (posição na filial, pontos, boost de atraso, boost de
  dias, multiplicador e categorias pontuadas ontem), apenas para não admin.
- `atividade`: `ausencia_avaria`, `ausencia_conferencia`, `ausencia_task`
  (dias desde o último cadastro do usuário no módulo).
- `aprovacoes`: `aprovacoes_pendentes_admin` (fila total para admin),
  `aprovacoes_pendentes_usuario`, `aprovacoes_recentes_usuario` e
  `aprovacoes_reprovadas_usuario`.
- `meta`: `meta_semanal` (semana atual de sexta a quinta; só conta
  conferências e itens de task aprovados; para admin considera a equipe toda).

As dicas vêm ordenadas por prioridade (`alta`, `media`, `baixa`, `info`) e
categoria. O campo `dados` traz os números estruturados para o frontend montar
cards, links ou destacar valores.
