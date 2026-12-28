// Servidor local da raiz: serve o portal em / e encaminha /web/ e /mobile/
// para os servidores Vite de cada app. Assim os três ficam na mesma origem
// (127.0.0.1:3000) e compartilham a escolha salva no localStorage.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const portalDir = path.join(root, "portal");

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
};

function servirPortal(req, res, next) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    next();
    return;
  }

  let url;
  try {
    url = new URL(req.url || "/", "http://127.0.0.1");
  } catch {
    res.statusCode = 400;
    res.end("Endereço inválido");
    return;
  }

  // /web e /mobile sem barra no fim ganham a barra, como na publicação.
  if (url.pathname === "/web" || url.pathname === "/mobile") {
    res.statusCode = 308;
    res.setHeader("Location", `${url.pathname}/${url.search}`);
    res.end();
    return;
  }

  // /web/ e /mobile/ são encaminhados para os servidores dos apps.
  if (url.pathname.startsWith("/web/") || url.pathname.startsWith("/mobile/")) {
    next();
    return;
  }

  let caminho;
  try {
    caminho = decodeURIComponent(url.pathname);
  } catch {
    res.statusCode = 400;
    res.end("Endereço inválido");
    return;
  }

  const relativo =
    caminho === "/" || caminho === "/escolher" || caminho === "/escolher/"
      ? "index.html"
      : caminho.replace(/^\/+/, "");
  const arquivo = path.resolve(portalDir, relativo);
  if (arquivo !== portalDir && !arquivo.startsWith(portalDir + path.sep)) {
    res.statusCode = 403;
    res.end("Acesso negado");
    return;
  }

  let info;
  try {
    info = fs.statSync(arquivo);
  } catch {
    info = null;
  }
  if (!info || !info.isFile()) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Arquivo não encontrado");
    return;
  }

  res.statusCode = 200;
  res.setHeader(
    "Content-Type",
    contentTypes[path.extname(arquivo).toLowerCase()] ||
      "application/octet-stream",
  );
  res.setHeader("Content-Length", info.size);
  res.setHeader("Cache-Control", "no-cache");
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(arquivo).pipe(res);
}

export default {
  root,
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    proxy: {
      // Portas internas dos Vites de web/ e mobile/ (veja scripts/dev.mjs).
      "/web": { target: "http://127.0.0.1:5183", ws: true },
      "/mobile": { target: "http://127.0.0.1:5184", ws: true },
    },
  },
  plugins: [
    {
      name: "caico-portal-dev",
      configureServer(server) {
        server.middlewares.use(servirPortal);
      },
    },
  ],
};
