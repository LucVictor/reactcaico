# Caicó Estoque - Frontend

Aplicação frontend em React + TypeScript + Vite para gestão operacional de estoque, vencimentos, avarias, conferências, metas e auditoria.

## Visão geral

Este projeto fornece uma interface web para o fluxo diário de operação da unidade. A aplicação conecta-se a uma API backend para:

- controlar produtos próximos do vencimento;
- registrar avarias e anexar fotos;
- registrar conferências de estoque;
- acompanhar metas e indicadores;
- disponibilizar ferramentas administrativas para supervisão.

## Stack utilizada

- React 19
- TypeScript
- Vite
- React Router DOM
- Zustand para estado global
- Flowbite React para componentes UI
- Axios para comunicação com a API
- Day.js para manipulação de datas
- Recharts / React Chart.js 2 para gráficos
- Framer Motion para animações

## Funcionalidades principais

### 1. Vencimentos

Página dedicada ao acompanhamento de produtos com validade próxima. Permite:

- listar produtos por local de estoque;
- calcular dias restantes até a validade;
- cadastrar, editar e excluir registros;
- abrir opção de impressão/compartilhamento.

### 2. Avarias

Módulo para registrar problemas de estoque e perdas. Inclui:

- listagem de avarias por local;
- filtros por período;
- relatório consolidado;
- visualização de fotos relacionadas ao registro.

### 3. Conferências

Tela para registrar conferências de estoque com base em produtos conferidos. Oferece:

- cadastro de conferências;
- resumo de produtos conferidos no dia e no mês;
- tabela dinâmica;
- gráfico com indicadores do período.

### 4. Metas

Seção para acompanhar metas e indicadores de desempenho, incluindo:

- calendário de conferência;
- indicadores relacionados a avarias e metas;
- visão consolidada para tomada de decisão.

### 5. Outros módulos

A aplicação também possui telas para:

- recebimentos;
- tarefas;
- pontos;
- checklist;
- auditoria;
- perfil do usuário;
- mensagens internas.

### 6. Administração

Usuários com perfil administrativo podem acessar rotas como:

- logs;
- checklist admin;
- pontos admin;
- rank e análise;
- análise de conferência;
- definição de metas administrativas.

## Fluxo de funcionamento

1. O usuário acessa a tela de login.
2. O login envia as credenciais para a API em /auth/login.
3. O token JWT retornado é armazenado no localStorage e carregado na store global de autenticação.
4. O layout principal é exibido com barra superior, navegação, avatar e caixa de mensagens.
5. Cada módulo consome endpoints específicos da API e filtra os dados pelo local de estoque do usuário.
6. Em caso de token inválido ou expirado, a sessão é encerrada e o usuário é redirecionado para a tela de login.

## Rotas principais

| Rota | Descrição |
| --- | --- |
| /login | Tela de autenticação |
| / | Página inicial da aplicação |
| /vencimentos | Gestão de vencimentos |
| /avarias | Gestão de avarias |
| /conferencias | Conferências de estoque |
| /recebimento | Página de recebimentos |
| /metas | Acompanhamento de metas |
| /pontos | Indicadores e pontuação |
| /checklist | Checklist operacional |
| /auditoria | Auditoria |
| /profile | Perfil do usuário |
| /admin/* | Recursos restritos para administradores |

## Estrutura de pastas

- src/ - código principal da aplicação
  - api.ts - configuração central do Axios e interceptors
  - routes.tsx - definição das rotas e proteção por autenticação
  - pages/ - telas e componentes por módulo
  - static/ - assets estáticos como logos e imagens

## Estrutura do repositório

O projeto tem duas versões independentes e um portal de escolha. Não misture código entre as pastas.
Regras completas em `docs/integracao/portal.md`.

| Pasta | Conteúdo | Endereço publicado |
| --- | --- | --- |
| `package.json` e `scripts/` | Comandos `npm run dev` e `npm run build` da raiz (sem dependências) | — |
| `Dockerfile`, `nginx.conf`, `.dockerignore` | Container que compila e serve portal, desktop e celular | `:80` no container |
| `portal/` | Tela de escolha da versão (estática, sem build) | `/` |
| `web/` | Frontend desktop (React 19, Vite 7, Flowbite) | `/web/` |
| `mobile/` | Frontend celular (React 18, Vite 6, CSS próprio) | `/mobile/` |

- Cada app tem seu próprio `package.json`, `node_modules`, `.env` e `vite.config.ts`.
- Não importe arquivos de uma pasta em outra.
- A escolha do portal fica em `localStorage["caico:portal:versao"]` (`desktop` ou `mobile`).
- Os dois apps têm o botão “Trocar de versão” no menu.

## Requisitos

- Node.js 20+ recomendado
- npm ou pnpm

## Como rodar localmente

Instale as dependências de cada versão uma vez (cada uma na própria pasta):

```bash
cd web && npm install
cd ../mobile && npm install
```

Depois, na raiz do projeto, rode um único comando:

```bash
npm run dev
```

Ele inicia o portal, a versão desktop e a versão celular juntos, na mesma origem:

- Portal: `http://127.0.0.1:3000/`
- Desktop (`web/`): `http://127.0.0.1:3000/web/`
- Celular (`mobile/`): `http://127.0.0.1:3000/mobile/`

O comando fica no `package.json` da raiz e usa `scripts/dev.mjs`. Ele não tem dependênciase não mistura o código das pastas. Cada app ainda pode rodar sozinho com `npm run dev`na própria pasta (veja `web/` e `mobile/README.md`), mas o fluxo completo pelo portal épelo comando da raiz. Se a API bloquear a origem local no CORS, libere`http://127.0.0.1:3000` e `http://localhost:3000` no backend.

## Build e validação

Build completo pela raiz (gera `dist/` com o portal na raiz e as versões em `/web/` e
`/mobile/`):

```bash
npm run build
```

Validação do desktop (`web/`):

```bash
cd web
npm run lint
npm run verify
```

O build individual de cada app também funciona na própria pasta (`npm run build` em
`web/` e em `mobile/`).

## Docker

O `Dockerfile` da raiz compila o portal, o desktop e o celular e serve tudo com Nginx em um
único container:

```bash
docker build -t caico-frontend .
docker run --rm -p 8080:80 caico-frontend
# abrir http://localhost:8080/
```

Para trocar a URL da API no build:

```bash
docker build -t caico-frontend \
  --build-arg VITE_API_URL=https://api.exemplo.com \
  --build-arg VITE_API_BASE_URL=https://api.exemplo.com/ \
  --build-arg VITE_PORTAL_URL=/ .
```

As variáveis `VITE_*` são gravadas nos arquivos estáticos durante o build. O `.env` local
não entra na imagem. Detalhes em `docs/integracao/portal.md`, seção 7.

## Observações importantes

- A aplicação depende fortemente de uma API backend funcional.
- O local de estoque é carregado a partir do token do usuário e do endpoint de locais.
- Algumas telas são restritas a administradores, controladas pelo campo admin no token.
- O fluxo atual foi mapeado a partir da estrutura das rotas e dos módulos principais do projeto.

## Próximo passo recomendado

A próxima etapa de evolução da interface pode concentrar-se em:

- padronizar cores e componentes;
- melhorar responsividade em telas menores;
- simplificar navegação;
- unificar visual dos cards, tabelas e modais.
