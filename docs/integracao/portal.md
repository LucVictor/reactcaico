# Integração das versões: portal, desktop e celular

Este documento fixa as regras para juntar as duas versões do sistema sem misturar o código.
Leia antes de mexer em qualquer pasta.

## 1. Estrutura de pastas

```
reactcaico/
  package.json       comandos "npm run dev" e "npm run build" da raiz (sem dependências)
  scripts/
    dev.mjs          sobe portal, web e mobile juntos
    build.mjs        compila os dois apps e monta dist/
    vite.portal.config.mjs  serve o portal e encaminha /web/ e /mobile/
  Dockerfile         build completo e Nginx em um container
  nginx.conf         rotas, fallback de SPA e cache do container
  .dockerignore      arquivos que não entram no build Docker
  portal/            tela de escolha da versão (estático, sem build)
    index.html
    styles.css
    app.js
    config.js        endereços de cada versão
    logo.png
    README.md
  web/               frontend desktop (React 19, Vite 7, Flowbite)
    src/
    scripts/
    public/
    index.html
    package.json
    vite.config.ts
    tsconfig*.json
    .env               NÃO versionar
    .env.example
  mobile/            frontend celular (React 18, Vite 6, CSS próprio)
    src/
    public/
    index.html
    package.json
    vite.config.ts
    tsconfig*.json
    .env               NÃO versionar
    .env.example
  docs/
    integracao/portal.md   este arquivo
    seguranca/
    lgpd/
    rank/
    ...
  README.md
```

## 2. Regras para o código não se misturar

1. Cada app é independente: `web/`, `mobile/` e `portal/` têm seu próprio `package.json`,
   `node_modules`, `.env`, `vite.config.ts` e `dist/`.
2. **Não usar npm workspaces** nem mover dependências para a raiz. `web/` usa React 19 e
   `mobile/` usa React 18; os dois não podem compartilhar o mesmo `node_modules`.
   O `package.json` da raiz só tem os comandos `dev` e `build`; não tem dependências nem workspaces.
3. **Não importar arquivos entre apps.** Nada em `web/` importa de `mobile/` ou `portal/`,
   e vice-versa. Se a regra for igual nas duas versões (endpoint, texto), copie e documente.
4. Cada app roda e compila na própria pasta:
   - `web/`: `npm run dev`, `npm run verify` (typecheck + lint + verify:imports + build)
   - `mobile/`: `npm run dev`, `npm run build`
   - `portal/`: não tem build; é só abrir/copiar os arquivos
5. O `.gitignore` da raiz já ignora `node_modules`, `dist` e `.env` em qualquer subpasta.

## 3. Portal de escolha

- URL: raiz do domínio. Ex.: `https://estoque.caicodistribuidora.com/`
- Tela com dois botões: **Computador** (`desktop`) e **Celular** (`mobile`).
- Ao clicar, salva `localStorage["caico:portal:versao"]` e redireciona:
  - `desktop` -> `webUrl` (padrão `/web/`)
  - `mobile` -> `mobileUrl` (padrão `/mobile/`)
- Nos acessos seguintes ao portal, a escolha salva é lida e o redirecionamento é automático.
- Para forçar a escolha: abrir o portal com `?escolher=1` (funciona em qualquer servidor estático)
  ou `/escolher` (precisa de rewrite da hospedagem para `index.html`).
- A escolha só é visível para o portal e os apps se todos estiverem na **mesma origem**
  (mesmo domínio e mesma porta). Subpastas diferentes não contam como origens diferentes.

### Trocar de versão dentro dos apps

- `web/`: menu do avatar -> “Trocar de versão”.
- `mobile/`: menu lateral -> “Trocar de versão”.

O botão apaga `caico:portal:versao` e abre `VITE_PORTAL_URL` (padrão `/`). O portal mostra
os dois botões de novo.

## 4. Endereços e portas

| Parte | Produção | Desenvolvimento (pelo `npm run dev` da raiz) | Porta interna | Env do app |
| --- | --- | --- | --- | --- |
| Portal | `/` | `http://127.0.0.1:3000/` | 3000 | — |
| Desktop (`web/`) | `/web/` | `http://127.0.0.1:3000/web/` | 5183 | `VITE_PORTAL_URL=/` |
| Celular (`mobile/`) | `/mobile/` | `http://127.0.0.1:3000/mobile/` | 5184 | `VITE_PORTAL_URL=/` |

As portas 5183 e 5184 são internas do comando da raiz; não abra essas URLs no navegador.
Elas ficam diferentes de 5173/5174 para não conflitar com um app iniciado sozinho na pasta.

- `web/vite.config.ts` usa `base: "/web/"` e `BrowserRouter` com `basename="/web"`.
- `mobile/vite.config.ts` usa `base: "/mobile/"`. A navegação é por hash, então não precisa de rewrite.
- O logo do celular usa `import.meta.env.BASE_URL`, então funciona em `/mobile/`.

## 5. Variáveis de ambiente

`web/.env`

| Variável | Para que serve |
| --- | --- |
| `VITE_API_URL` | URL da API |
| `VITE_PORTAL_URL` | Endereço do portal para o botão “Trocar de versão” (padrão `/`) |

`mobile/.env`

| Variável | Para que serve |
| --- | --- |
| `VITE_API_BASE_URL` | URL da API (com a barra no fim) |
| `VITE_CORS_ORIGINS` | Origens liberadas no CORS da API (referência para o backend) |
| `VITE_PORTAL_URL` | Endereço do portal para o botão “Trocar de versão” (padrão `/`) |
| `VITE_DEV_HOST` / `VITE_DEV_PORT` | Host e porta do servidor de desenvolvimento (padrão `127.0.0.1` e `5174`) |

`portal/config.js`

```js
window.CAIKO_PORTAL_CONFIG = {
  webUrl: "/web/",
  mobileUrl: "/mobile/",
};
```

## 6. Como rodar localmente

Na raiz do projeto, com um único comando:

```bash
npm run dev
```

Depois abra `http://127.0.0.1:3000/`. O comando inicia os três de uma vez, na mesma origem:

- Portal: `http://127.0.0.1:3000/`
- Desktop: `http://127.0.0.1:3000/web/`
- Celular: `http://127.0.0.1:3000/mobile/`

Como funciona: `scripts/dev.mjs` inicia o Vite de `web/` (porta interna 5183) e o Vite de
`mobile/` (porta interna 5184), sem misturar código nem dependências. Um terceiro Vite, na
porta 3000, serve os arquivos de `portal/` em `/` e encaminha `/web/` e `/mobile/` para os
apps. Assim a escolha salva e o botão “Trocar de versão” funcionam como em produção, sem
precisar mexer em `portal/config.js` nem em `VITE_PORTAL_URL`.

Antes do primeiro uso, instale as dependências de cada app (cada um na própria pasta):

```bash
cd web && npm install
cd ../mobile && npm install
```

Cada app ainda pode ser iniciado sozinho na própria pasta (`npm run dev` em `web/` ou em
`mobile/`), mas nesse modo as portas são diferentes e a escolha salva não é compartilhada
entre elas. Para o fluxo completo, use o comando da raiz.

Se a API bloquear a origem local no CORS, libere também `http://127.0.0.1:3000` e
`http://localhost:3000` no backend (e ajuste `VITE_CORS_ORIGINS` do mobile se quiser manter
a referência atualizada).

## 7. Como gerar e publicar

Na raiz do projeto, rode um único comando:

```bash
npm run build
```

Ele compila `web/` e `mobile/` cada um na própria pasta e monta `dist/` assim:

```
dist/
  index.html, app.js, config.js, styles.css, logo.png   (conteúdo de portal/)
  web/                                                  (conteúdo de web/dist)
  mobile/                                               (conteúdo de mobile/dist)
```

Publique o conteúdo de `dist/` na raiz do domínio. O script fica em `scripts/build.mjs` e
não compartilha código nem dependências entre os apps. Os builds individuais
(`cd web && npm run build` e `cd mobile && npm run build`) continuam funcionando.

### Docker

O `Dockerfile` da raiz compila as duas versões e serve tudo com Nginx em um único container:
portal em `/`, desktop em `/web/` e celular em `/mobile/`.

```bash
docker build -t caico-frontend .
docker run --rm -p 8080:80 caico-frontend
# abrir http://localhost:8080/
```

O build usa como padrão a API `https://apicaico.caicodistribuidora.com`. Para trocar os
endereços no momento do build:

```bash
docker build -t caico-frontend \
  --build-arg VITE_API_URL=https://api.exemplo.com \
  --build-arg VITE_API_BASE_URL=https://api.exemplo.com/ \
  --build-arg VITE_PORTAL_URL=/ .
```

Arquivos do Docker:

- `Dockerfile`: etapa de build com Node 22 e etapa final com `nginx:alpine`.
- `nginx.conf`: serve `dist/`, fallback de SPA para `/web/`, `/escolher` e cache de assets.
- `.dockerignore`: deixa de fora `node_modules`, `dist`, `.env`, `.git` e documentação.

O Nginx escuta a porta 80 do container. Use `-p` para escolher a porta do computador.
As variáveis `VITE_*` são lidas no build e ficam gravadas nos arquivos estáticos; por isso
são argumentos do `docker build`, não do `docker run`. O `.env` local não entra na imagem.

- `dist/web/` deve ser servido com fallback de SPA (qualquer rota desconhecida em `/web/...`
  devolve `/web/index.html`).
- `mobile` usa hash, então não precisa de fallback.
- No CORS da API, libere a origem pública do domínio (ex.: `https://estoque.caicodistribuidora.com`).
- Login e sessão são separados por versão: `web/` guarda em `localStorage["token"]` e
  `mobile/` em `localStorage["ferramentas_estoque_session"]`. Entrar em uma versão não
  autentica a outra.

## 9. Checklist antes de publicar

- [ ] `npm run dev` na raiz abre portal em `/` e os apps em `/web/` e `/mobile/`
- [ ] `npm run build` na raiz gera `dist/` com portal, `/web/` e `/mobile/`
- [ ] `docker build -t caico-frontend .` conclui sem erro
- [ ] `docker run --rm -p 8080:80 caico-frontend` abre o portal em `http://localhost:8080/`
- [ ] `cd web && npm run verify`
- [ ] `cd mobile && npm run build`
- [ ] `portal/config.js` com os endereços finais
- [ ] Portal abre em `/` com os dois botões
- [ ] Escolher “Computador” abre `/web/` e, ao voltar ao portal, redireciona sozinho
- [ ] “Trocar de versão” nos dois apps volta para o portal
- [ ] Logo e imagens aparecem em `/web/` e `/mobile/`
- [ ] CORS da API libera a origem pública
