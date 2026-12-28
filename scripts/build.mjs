// Build completo pela raiz (npm run build):
// 1. compila web/ e mobile/ cada um na própria pasta, sem misturar código;
// 2. monta dist/ com o portal na raiz e as versões em /web/ e /mobile/,
//    igual à estrutura de publicação descrita em docs/integracao/portal.md.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webDir = path.join(root, "web");
const mobileDir = path.join(root, "mobile");
const portalDir = path.join(root, "portal");
const distDir = path.join(root, "dist");

function compilar(nome, cwd) {
  console.log(`[build] Compilando ${nome}...`);
  const resultado = spawnSync("npm run build", {
    cwd,
    stdio: "inherit",
    shell: true,
  });
  if (resultado.error) {
    console.error(`[build] Erro ao compilar ${nome}: ${resultado.error.message}`);
    process.exit(1);
  }
  if (resultado.status !== 0) {
    console.error(`[build] Falha ao compilar ${nome} (código ${resultado.status}).`);
    process.exit(resultado.status ?? 1);
  }
}

function conferirPasta(caminho, nome) {
  if (!fs.existsSync(caminho)) {
    console.error(`[build] Pasta não encontrada: ${nome}.`);
    process.exit(1);
  }
}

compilar("web", webDir);
compilar("mobile", mobileDir);

conferirPasta(path.join(webDir, "dist"), "web/dist");
conferirPasta(path.join(mobileDir, "dist"), "mobile/dist");

console.log("[build] Montando dist/...");
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

// Portal na raiz, sem o README (não é arquivo da tela).
fs.cpSync(portalDir, distDir, {
  recursive: true,
  filter: (origem) => path.basename(origem).toLowerCase() !== "readme.md",
});

// Versões nas subpastas /web/ e /mobile/.
fs.cpSync(path.join(webDir, "dist"), path.join(distDir, "web"), {
  recursive: true,
});
fs.cpSync(path.join(mobileDir, "dist"), path.join(distDir, "mobile"), {
  recursive: true,
});

console.log("[build] Pronto: dist/");
console.log("[build]   dist/index.html   (portal)");
console.log("[build]   dist/web/          (versão desktop)");
console.log("[build]   dist/mobile/       (versão celular)");
