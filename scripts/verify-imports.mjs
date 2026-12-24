import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, "..");
const srcDir = path.join(root, "src");
const entryFile = path.join(srcDir, "main.tsx");

const KNOWN_FLAGS = new Set([
  "--no-inline-api",
  "--no-native-dialogs",
  "--no-pt-identifiers",
  "--en-ui-check",
  "--fail-on-cycles",
  "--allow-unreachable",
]);

const args = new Set(process.argv.slice(2));
for (const arg of args) {
  if (!KNOWN_FLAGS.has(arg)) {
    console.warn(`[verify-imports] Unknown flag ignored: ${arg}`);
  }
}

function toPosix(filePath) {
  return filePath.split(path.sep).join("/");
}

function relativePath(filePath) {
  return toPosix(path.relative(root, filePath));
}

function walkSourceFiles(dir) {
  const files = [];
  for (const entry of fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkSourceFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

const readdirCache = new Map();
function readdirEntries(dir) {
  if (!readdirCache.has(dir)) {
    readdirCache.set(dir, fs.readdirSync(dir));
  }
  return readdirCache.get(dir);
}

const statCache = new Map();
function statPath(filePath) {
  if (!statCache.has(filePath)) {
    let stat = null;
    try {
      stat = fs.statSync(filePath);
    } catch {
      stat = null;
    }
    statCache.set(filePath, stat);
  }
  return statCache.get(filePath);
}

/**
 * Checks a path segment by segment against real directory entries so that
 * casing mistakes fail on Windows too (where the filesystem is
 * case-insensitive but Linux servers are not).
 */
function inspectPathCase(absolutePath) {
  const parsed = path.parse(absolutePath);
  let current = parsed.root;
  const segments = absolutePath
    .slice(parsed.root.length)
    .split(path.sep)
    .filter(Boolean);

  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];
    let entries;
    try {
      entries = readdirEntries(current);
    } catch {
      return { exists: false, mismatch: null };
    }

    if (entries.includes(segment)) {
      current = path.join(current, segment);
      if (!statPath(current)) {
        return { exists: false, mismatch: null };
      }
      continue;
    }

    const caseInsensitiveMatch = entries.find(
      (entry) => entry.toLowerCase() === segment.toLowerCase(),
    );
    if (caseInsensitiveMatch) {
      const actualSegments = [
        caseInsensitiveMatch,
        ...segments.slice(index + 1),
      ];
      return {
        exists: false,
        mismatch: {
          expected: relativePath(absolutePath),
          actual: relativePath(path.join(current, ...actualSegments)),
        },
      };
    }

    return { exists: false, mismatch: null };
  }

  const stat = statPath(current);
  if (stat?.isFile()) {
    return { exists: true, path: current, mismatch: null };
  }
  return { exists: false, mismatch: null };
}

function resolveRelativeImport(fromFile, specifier) {
  const normalizedSpecifier = specifier.replace(/\\/g, "/");
  if (
    !normalizedSpecifier.startsWith("./") &&
    !normalizedSpecifier.startsWith("../") &&
    normalizedSpecifier !== "." &&
    normalizedSpecifier !== ".."
  ) {
    return { kind: "external" };
  }

  const base = path.resolve(path.dirname(fromFile), normalizedSpecifier);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.d.ts`,
    `${base}.css`,
    `${base}.json`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
    path.join(base, "index.d.ts"),
    path.join(base, "index.css"),
  ];

  let firstMismatch = null;
  for (const candidate of candidates) {
    const result = inspectPathCase(candidate);
    if (result.exists) {
      return { kind: "resolved", path: result.path };
    }
    if (result.mismatch && !firstMismatch) {
      firstMismatch = result.mismatch;
    }
  }

  if (firstMismatch) {
    return { kind: "case-mismatch", ...firstMismatch };
  }
  return { kind: "missing" };
}

function extractModuleReferences(sourceFile, text) {
  const references = [];
  const add = (node, specifier) => {
    if (typeof specifier !== "string") return;
    const position = node.getStart(sourceFile);
    const { line } = sourceFile.getLineAndCharacterOfPosition(position);
    references.push({ specifier, line: line + 1 });
  };

  const visit = (node) => {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      add(node, node.moduleSpecifier.text);
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      add(node, node.moduleSpecifier.text);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      add(node, node.arguments[0].text);
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      add(node, node.argument.literal.text);
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return references;
}

const sourceFiles = walkSourceFiles(srcDir);
const sourceFileSet = new Set(sourceFiles);
const parsedSources = new Map();
const graph = new Map();
const errors = [];
const warnings = [];

const specifierCasing = new Map();
let totalImports = 0;
let relativeImports = 0;

for (const file of sourceFiles) {
  const text = fs.readFileSync(file, "utf8");
  const scriptKind = file.endsWith(".tsx")
    ? ts.ScriptKind.TSX
    : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKind,
  );
  parsedSources.set(file, { text, sourceFile });

  const references = extractModuleReferences(sourceFile, text);
  const dependencies = new Set();
  const resolvedByTarget = new Map();
  graph.set(file, dependencies);

  for (const reference of references) {
    totalImports++;
    const resolution = resolveRelativeImport(file, reference.specifier);

    if (resolution.kind === "external") {
      continue;
    }

    relativeImports++;

    if (resolution.kind === "missing") {
      errors.push({
        file,
        line: reference.line,
        message: `Cannot resolve import "${reference.specifier}"`,
      });
      continue;
    }

    if (resolution.kind === "case-mismatch") {
      errors.push({
        file,
        line: reference.line,
        message: `Case mismatch in import "${reference.specifier}" (expected "${resolution.actual}" instead of "${resolution.expected}")`,
      });
      continue;
    }

    const target = resolution.path;
    dependencies.add(target);

    const previousTargetSpecifier = resolvedByTarget.get(target);
    if (
      previousTargetSpecifier &&
      previousTargetSpecifier.specifier !== reference.specifier
    ) {
      errors.push({
        file,
        line: reference.line,
        message: `Module "${relativePath(target)}" imported with multiple spellings: "${previousTargetSpecifier.specifier}" and "${reference.specifier}"`,
      });
    } else {
      resolvedByTarget.set(target, {
        specifier: reference.specifier,
        line: reference.line,
      });
    }

    const lowerSpecifier = reference.specifier.toLowerCase();
    if (!specifierCasing.has(lowerSpecifier)) {
      specifierCasing.set(lowerSpecifier, new Map());
    }
    const variants = specifierCasing.get(lowerSpecifier);
    if (!variants.has(reference.specifier)) {
      variants.set(reference.specifier, {
        file,
        line: reference.line,
      });
    }
  }
}

for (const [, variants] of specifierCasing) {
  if (variants.size <= 1) continue;
  const entries = [...variants.entries()];
  const [firstSpecifier, firstLocation] = entries[0];
  for (const [specifier, location] of entries.slice(1)) {
    errors.push({
      file: location.file,
      line: location.line,
      message: `Module specifier "${specifier}" differs only by case from "${firstSpecifier}" used at ${relativePath(firstLocation.file)}:${firstLocation.line}`,
    });
  }
}

// Circular dependency check (warning by default, error with --fail-on-cycles).
const visitState = new Map();
const stack = [];
const seenCycles = new Set();

function findCycles(file) {
  visitState.set(file, "visiting");
  stack.push(file);

  for (const dependency of graph.get(file) ?? []) {
    if (!sourceFileSet.has(dependency)) continue;
    const state = visitState.get(dependency);
    if (!state) {
      findCycles(dependency);
    } else if (state === "visiting") {
      const cycleStart = stack.indexOf(dependency);
      const cycle = [...stack.slice(cycleStart), dependency];
      const key = cycle.map(relativePath).join(" -> ");
      if (!seenCycles.has(key)) {
        seenCycles.add(key);
        const entry = {
          file,
          line: 1,
          message: `Circular import: ${key}`,
        };
        if (args.has("--fail-on-cycles")) {
          errors.push(entry);
        } else {
          warnings.push(entry);
        }
      }
    }
  }

  stack.pop();
  visitState.set(file, "done");
}

for (const file of sourceFiles) {
  if (!visitState.has(file)) {
    findCycles(file);
  }
}

// Files not reachable from src/main.tsx (dead code).
const reachable = new Set();
function markReachable(file) {
  if (reachable.has(file)) return;
  reachable.add(file);
  for (const dependency of graph.get(file) ?? []) {
    if (sourceFileSet.has(dependency)) {
      markReachable(dependency);
    }
  }
}

if (fs.existsSync(entryFile)) {
  markReachable(entryFile);
} else {
  errors.push({
    file: entryFile,
    line: 1,
    message: "Entry file src/main.tsx not found",
  });
}

function isWhitelistedUnreachable(file) {
  const rel = relativePath(file);
  return (
    rel === "src/vite-env.d.ts" ||
    rel === "src/test/setup.ts" ||
    rel.startsWith("src/test/") ||
    /\.(test|spec)\.(ts|tsx)$/.test(rel)
  );
}

if (!args.has("--allow-unreachable")) {
  for (const file of sourceFiles) {
    if (reachable.has(file) || isWhitelistedUnreachable(file)) continue;
    errors.push({
      file,
      line: 1,
      message: "File is not reachable from src/main.tsx (dead code?)",
    });
  }
}

function scanLines(file, callback) {
  const parsed = parsedSources.get(file);
  if (!parsed) return;
  const lines = parsed.text.split(/\r?\n/);
  lines.forEach((line, index) => callback(line, index + 1));
}

// Guardrails for later phases (opt-in flags).
if (args.has("--no-inline-api")) {
  for (const file of sourceFiles) {
    const rel = relativePath(file);
    if (
      rel.startsWith("src/services/") ||
      rel.startsWith("src/lib/api.") ||
      rel === "src/api.ts"
    ) {
      continue;
    }
    scanLines(file, (line, lineNumber) => {
      if (/\bapi\s*\.\s*(?:get|post|put|patch|delete)\s*\(/.test(line)) {
        errors.push({
          file,
          line: lineNumber,
          message: "Inline API call found outside src/services",
        });
      }
    });
  }
}

if (args.has("--no-native-dialogs")) {
  const dialogNames = new Set(["alert", "confirm", "prompt"]);
  for (const file of sourceFiles) {
    const parsed = parsedSources.get(file);
    if (!parsed) continue;
    const { sourceFile } = parsed;
    const visit = (node) => {
      if (ts.isCallExpression(node)) {
        const expression = node.expression;
        const isNativeDialog =
          (ts.isIdentifier(expression) && dialogNames.has(expression.text)) ||
          (ts.isPropertyAccessExpression(expression) &&
            ts.isIdentifier(expression.expression) &&
            expression.expression.text === "window" &&
            dialogNames.has(expression.name.text));
        if (isNativeDialog) {
          const { line } = sourceFile.getLineAndCharacterOfPosition(
            node.getStart(sourceFile),
          );
          errors.push({
            file,
            line: line + 1,
            message: `Native dialog "${expression.getText(sourceFile)}()" found`,
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
}

if (args.has("--no-pt-identifiers")) {
  const ptTokens = new Set(
    [
      "carregar",
      "carrega",
      "carregando",
      "buscar",
      "busca",
      "buscando",
      "salvar",
      "salvando",
      "enviar",
      "enviando",
      "excluir",
      "deletar",
      "cadastrar",
      "adicionar",
      "remover",
      "concluir",
      "confirmar",
      "filtrar",
      "filtro",
      "filtros",
      "ordenar",
      "dados",
      "erro",
      "aviso",
      "mensagem",
      "mensagens",
      "selecionado",
      "selecionar",
      "usuario",
      "usuarios",
      "pagina",
      "paginas",
      "produto",
      "produtos",
      "quantidade",
      "codigo",
      "descricao",
      "observacao",
      "observacoes",
      "grafico",
      "tabela",
      "relatorio",
      "vencimento",
      "vencimentos",
      "avaria",
      "avarias",
      "conferencia",
      "conferencias",
      "ocorrencia",
      "ocorrencias",
      "recebimento",
      "tarefa",
      "tarefas",
      "aprovacao",
      "aprovacoes",
      "contestacao",
      "contestacoes",
      "meta",
      "metas",
      "semana",
      "hoje",
      "ontem",
      "amanha",
      "nome",
      "valor",
      "total",
      "locais",
      "local",
      "parabens",
      "sessao",
      "perfil",
      "formulario",
      "categoria",
      "ativo",
      "inativo",
      "pendente",
      "lida",
      "lidas",
      "confirmado",
      "conferido",
      "selecionar",
      "localEstoque",
      "mesSelecionado",
      "itensPorPagina",
      "totalPaginas",
    ].map((word) => word.toLowerCase()),
  );

  const splitIdentifier = (identifier) =>
    identifier
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .map((part) => part.toLowerCase());

  for (const file of sourceFiles) {
    const parsed = parsedSources.get(file);
    if (!parsed) continue;
    const { sourceFile } = parsed;
    const reported = new Set();
    const visit = (node) => {
      if (ts.isIdentifier(node)) {
        const identifier = node.text;
        const hasPtPart = splitIdentifier(identifier).some(
          (part) => part.length >= 3 && ptTokens.has(part),
        );
        if (hasPtPart && !reported.has(identifier)) {
          reported.add(identifier);
          const { line } = sourceFile.getLineAndCharacterOfPosition(
            node.getStart(sourceFile),
          );
          errors.push({
            file,
            line: line + 1,
            message: `Portuguese identifier "${identifier}" found`,
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
}

if (args.has("--en-ui-check")) {
  const enUiPatterns = [
    /\bQuantity System\b/,
    /\bUpload ERP\b/,
    /\bUser ID\b/,
    /\bUser profile\b/,
    /\bLoading\.\.\./,
    />\s*Edit\s*</,
  ];
  for (const file of sourceFiles) {
    scanLines(file, (line, lineNumber) => {
      for (const pattern of enUiPatterns) {
        if (pattern.test(line)) {
          errors.push({
            file,
            line: lineNumber,
            message: `Possible English UI text (${pattern.source})`,
          });
        }
      }
    });
  }
}

for (const warning of warnings) {
  console.warn(
    `[verify-imports] WARNING ${relativePath(warning.file)}:${warning.line} - ${warning.message}`,
  );
}

if (errors.length > 0) {
  console.error(
    `[verify-imports] FAIL: ${errors.length} problem(s) found in ${relativePath(srcDir)}`,
  );
  for (const error of errors) {
    console.error(
      `  ${relativePath(error.file)}:${error.line} - ${error.message}`,
    );
  }
  process.exitCode = 1;
} else {
  console.log(
    `[verify-imports] OK: ${sourceFiles.length} TS/TSX files checked, ${relativeImports} relative imports resolved (${totalImports} total imports).`,
  );
}
