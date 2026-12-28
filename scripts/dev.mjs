// Sobe o ambiente local completo com um único comando (npm run dev na raiz):
// - portal em http://127.0.0.1:3000/
// - desktop em http://127.0.0.1:3000/web/
// - celular em http://127.0.0.1:3000/mobile/
// Os Vite de web/ e mobile/ rodam em portas internas (5183 e 5184) e são
// encaminhados pelo servidor da raiz. Essas portas não são para abrir no
// navegador; use as URLs da porta 3000. Nenhuma dependência ou código é
// compartilhado entre as pastas.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webDir = path.join(root, "web");
const mobileDir = path.join(root, "mobile");
const webVite = path.join(webDir, "node_modules", "vite", "bin", "vite.js");
const mobileVite = path.join(mobileDir, "node_modules", "vite", "bin", "vite.js");
const portalConfig = path.join(root, "scripts", "vite.portal.config.mjs");

for (const [nome, arquivo] of [
  ["web", webVite],
  ["mobile", mobileVite],
]) {
  if (!fs.existsSync(arquivo)) {
    console.error(
      `[dev] Dependências de ${nome}/ não encontradas. Rode "npm install" em ${nome}/.`,
    );
    process.exit(1);
  }
}

const children = [];
let stopping = false;

function encerrar(codigo = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) {
      try {
        child.kill();
      } catch {
        // Processo já encerrado.
      }
    }
  }
  if (children.length === 0) {
    process.exit(codigo);
    return;
  }
  const timer = setTimeout(() => process.exit(codigo), 3000);
  timer.unref();
  Promise.all(
    children.map(
      (child) =>
        new Promise((resolve) => {
          if (child.exitCode !== null || child.signalCode !== null) resolve();
          else child.once("close", resolve);
        }),
    ),
  ).then(() => process.exit(codigo));
}

function iniciar(nome, args, cwd) {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio: "inherit",
    env: process.env,
  });
  child.on("error", (erro) => {
    console.error(`[dev] Erro ao iniciar ${nome}: ${erro.message}`);
    encerrar(1);
  });
  child.on("exit", (codigo, sinal) => {
    if (stopping) return;
    if (codigo === 0 && sinal === null) return;
    console.error(
      `[dev] ${nome} terminou (${codigo ?? sinal}). Encerrando o ambiente...`,
    );
    encerrar(codigo ?? 1);
  });
  children.push(child);
}

console.log("[dev] Iniciando portal, versão desktop e versão celular...");
console.log("[dev] Portal:  http://127.0.0.1:3000/");
console.log("[dev] Desktop: http://127.0.0.1:3000/web/");
console.log("[dev] Celular: http://127.0.0.1:3000/mobile/");

// Portas internas: cada app continua com a própria configuração e dependências.
// Ficam fora de 5173/5174 para não conflitar com um app rodando sozinho.
iniciar(
  "web",
  [webVite, "--host", "127.0.0.1", "--port", "5183", "--strictPort"],
  webDir,
);
iniciar(
  "mobile",
  [mobileVite, "--host", "127.0.0.1", "--port", "5184", "--strictPort"],
  mobileDir,
);
// Servidor da raiz: portal estático em / e encaminhamento para /web/ e /mobile/.
iniciar("portal", [webVite, "--config", portalConfig], root);

process.on("SIGINT", () => encerrar(0));
process.on("SIGTERM", () => encerrar(0));
