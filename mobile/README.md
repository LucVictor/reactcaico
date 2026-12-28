# mobile — Ferramentas de Estoque (versão web)

Versão web do app Android, feita para o Chrome do Android. Mesmas telas, botões, textos, cores e regras do app.

## Rodar localmente

Pelo comando único da raiz (recomendado, sobe portal, desktop e celular na mesma origem):

```bash
npm run dev
# abrir http://127.0.0.1:3000/mobile/
```

Ou sozinho na pasta do celular:

```bash
cd mobile
npm install
npm run dev
```

Abre em `http://127.0.0.1:5174/mobile/` (ou `http://localhost:5174/mobile/`). O app é publicado na subpasta `/mobile/`; veja `docs/integracao/portal.md`.

## Configuração (`.env`)

| Variável | Para que serve | Valor local |
| --- | --- | --- |
| `VITE_API_BASE_URL` | URL da API (com a barra no fim) | `https://apicaico.caicodistribuidora.com/` |
| `VITE_CORS_ORIGINS` | Origens da página que a API deve liberar no CORS | `http://localhost:5174,http://127.0.0.1:5174` (some também `http://127.0.0.1:3000` para o comando da raiz) |
| `VITE_PORTAL_URL` | Endereço do portal para o botão “Trocar de versão” | `/` |
| `VITE_DEV_HOST` | Host do servidor de desenvolvimento | `127.0.0.1` |
| `VITE_DEV_PORT` | Porta do servidor de desenvolvimento | `5174` |

### CORS

No CORS da API, coloque as origens de `VITE_CORS_ORIGINS` (sem caminho e sem barra no fim):

- Teste local: `http://localhost:5174` e `http://127.0.0.1:5174`
- Produção: troque `VITE_CORS_ORIGINS` no `.env` pela URL pública da página (ex.: `https://web.caicodistribuidora.com`) e libere essa mesma origem na API.

Libere também os métodos `GET, POST, PUT, PATCH, DELETE, OPTIONS`, os cabeçalhos `Authorization, Content-Type, Accept` e a resposta ao `OPTIONS` (preflight). Não abra o `index.html` direto como arquivo (`file://`): o navegador envia origem `null` e o CORS bloqueia.

## Build de produção

```bash
npm run build      # gera dist/
npm run preview    # serve dist/ em http://127.0.0.1:4174/mobile/
```

Publique o conteúdo de `dist/` na subpasta `/mobile/` da hospedagem estática (HTTPS), junto com o portal e a versão desktop. Veja `docs/integracao/portal.md`. Ajuste `VITE_CORS_ORIGINS` antes do build.

## Diferenças assumidas em relação ao APK

- "Forçar atualização" recarrega a página (limpando caches do navegador) em vez de baixar um APK; o diálogo de atualização do Android não existe na web.
- Câmera, microfone e fotos usam `getUserMedia`, `MediaRecorder` e o seletor de arquivos do navegador. A câmera precisa de HTTPS (ou `localhost`/`127.0.0.1`) para funcionar.
- Leitura de código de barras usa o `BarcodeDetector` do Chrome Android, com o ZXing como alternativa.
- Sessão e rascunhos ficam no `localStorage`, com as mesmas regras (expiração de 2h, aviso de 5 min, rascunho a cada 400 ms).
