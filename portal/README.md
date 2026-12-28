# portal — Escolha de versão

Página estática que pergunta ao usuário qual versão do sistema ele quer abrir:

- **Computador**: `/web/`
- **Celular**: `/mobile/`

Não precisa de build nem de dependências. Basta copiar esta pasta para a raiz do domínio.

## Arquivos

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | Tela com os dois botões de escolha. |
| `styles.css` | Estilo da tela. |
| `app.js` | Salva a escolha e redireciona para a versão escolhida. |
| `config.js` | Endereços das versões (`webUrl` e `mobileUrl`). Ajuste aqui se mudar a publicação. |
| `logo.png` | Logo exibida na tela. |

## Regras

- A escolha é salva em `localStorage["caico:portal:versao"]` com o valor `desktop` ou `mobile`.
- Ao abrir o portal de novo, ele redireciona sozinho para a versão salva.
- Para forçar a tela de escolha, abra o portal com `?escolher=1` ou `/escolher`.
  Os apps também têm o botão “Trocar de versão”, que apaga a escolha e volta para o portal.
- A escolha só é lida pelos apps se o portal e as versões estiverem no mesmo domínio (subpastas).

## Testar localmente

Na raiz do projeto, rode `npm run dev` e abra `http://127.0.0.1:3000/`. O mesmo comando
sobe o portal em `/` e as versões em `/web/` e `/mobile/`, na mesma origem.

Mais detalhes em `docs/integracao/portal.md`.
