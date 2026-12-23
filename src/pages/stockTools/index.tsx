import { useCallback, useEffect, useState, type ReactNode } from "react";
import { saveAs } from "file-saver";
import {
  Alert,
  Badge,
  Button,
  Card,
  Label,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadCell,
  TableRow,
  TextInput,
  Textarea,
} from "flowbite-react";
import {
  Apple,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  FileUp,
  History,
  Info,
  ListChecks,
  Package,
  PackageSearch,
  Printer,
  RefreshCw,
  Search,
  Upload,
  type LucideIcon,
} from "lucide-react";
import api from "../../api";
import { printStockListing } from "../../utils/taskExport";
import { getApiError } from "../recebimento/types";
import dayjs from "dayjs";

/* ============================================================
   Tipos (espelham STOCK_TOOLS_DOCUMENTATION.md)
============================================================ */
type ToolKey = "fruits-vegetables" | "product-listing" | "text-listing";
type TabKey = ToolKey | "audit";

interface StockProduct {
  code: string;
  external_id: number | null;
  name: string;
  pdf_stock?: number | null;
}

interface StockListing {
  branch_code: number | null;
  total: number;
  missing_codes: string[];
  items: StockProduct[];
  codes?: string[];
  total_codes?: number;
  pdf_total_codes?: number;
  text_total_codes?: number;
  source_file?: string;
}

interface TaskResponse {
  message?: string;
  task?: { id: number; quantity: number };
}

type Feedback = { type: "success" | "error"; text: string } | null;
type ExportFormat = "excel" | "pdf";

interface AuditItem {
  id: number;
  product_name: string;
  product_code: string;
  quantity_real: number;
  quantity_system: number;
  diference: number;
  cost_total: number;
  created_date: string;
  created_by: string;
  date_: string;
}

/* ============================================================
   Textos da página
============================================================ */
const TABS: {
  key: TabKey;
  label: string;
  short: string;
  icon: LucideIcon;
}[] = [
  {
    key: "fruits-vegetables",
    label: "Frutas e verduras",
    short: "Lista pronta",
    icon: Apple,
  },
  {
    key: "product-listing",
    label: "Lista do sistema",
    short: "Enviar PDF",
    icon: FileUp,
  },
  {
    key: "text-listing",
    label: "Lista colada",
    short: "Colar códigos",
    icon: ClipboardList,
  },
  {
    key: "audit",
    label: "Histórico do produto",
    short: "Consultar",
    icon: History,
  },
];

const TOOL_INFO: Record<
  TabKey,
  { title: string; description: string; steps: string[] }
> = {
  "fruits-vegetables": {
    title: "Lista de frutas e verduras",
    description:
      "A lista já vem pronta com os itens de frutas e verduras. Confira os produtos e use os botões no topo da tabela.",
    steps: [
      "A lista é carregada assim que a página abre.",
      "Confira os produtos encontrados e os códigos que não foram localizados.",
      "Baixe a planilha, baixe o PDF, imprima ou crie uma tarefa de conferência.",
    ],
  },
  "product-listing": {
    title: "Lista a partir do PDF do sistema",
    description:
      "Envie o PDF do relatório de produtos sem venda. O sistema lê o arquivo e monta a lista para você.",
    steps: [
      "Clique em Escolher arquivo e selecione o PDF do sistema.",
      "Clique em Ler PDF e aguarde a lista aparecer.",
      "Confira os produtos e escolha o que fazer com a lista.",
    ],
  },
  "text-listing": {
    title: "Lista a partir de códigos colados",
    description:
      "Cole os códigos de uma mensagem ou de outro arquivo. O sistema monta a lista com os produtos encontrados.",
    steps: [
      "Cole os códigos, um por linha.",
      "Se quiser, coloque * antes do código. Exemplo: *54-12061- Coxão mole.",
      "Clique em Ler lista e confira os produtos encontrados.",
    ],
  },
  audit: {
    title: "Histórico do produto",
    description:
      "Digite o código de um produto para ver todas as conferências registradas e as diferenças de estoque.",
    steps: [
      "Digite o código do produto.",
      "Clique em Buscar.",
      "Confira as datas, as quantidades e as diferenças.",
    ],
  },
};

/* ============================================================
   Helpers
============================================================ */
const formatarQuantidade = (valor?: number | null) => {
  if (valor === null || valor === undefined) return "—";
  return valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
};

function extractFilename(disposition?: string): string | null {
  if (!disposition) return null;
  const utf8 = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8?.[1]) return decodeURIComponent(utf8[1]);
  const legacy = disposition.match(/filename="?([^";]+)"?/i);
  return legacy?.[1] ?? null;
}

async function getExportError(err: unknown): Promise<string> {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (typeof parsed?.detail === "string") return parsed.detail;
      if (typeof parsed?.message === "string") return parsed.message;
    } catch {
      // usa a mensagem padrão abaixo
    }
  }
  return getApiError(err, "Não foi possível baixar o arquivo. Tente de novo.");
}

/* ============================================================
   Peças visuais reutilizadas
============================================================ */
function Guide({ steps }: { steps: string[] }) {
  return (
    <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4">
      <div className="flex items-center gap-2 text-blue-200">
        <Info className="h-4 w-4 shrink-0" />
        <p className="text-sm font-semibold">Como usar</p>
      </div>
      <ol className="mt-2 space-y-1.5 text-sm text-gray-200">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-xs font-bold text-blue-200">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone = "gray",
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: "gray" | "blue" | "green" | "amber";
}) {
  const tones = {
    gray: "border-gray-700 bg-gray-900/50 text-gray-300",
    blue: "border-blue-500/30 bg-blue-500/10 text-blue-200",
    green: "border-green-500/30 bg-green-500/10 text-green-200",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  };

  return (
    <div className={`rounded-xl border p-3 ${tones[tone]}`}>
      <div className="flex items-center gap-2 text-xs">
        <Icon className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </div>
      <p className="mt-1 text-lg font-bold text-white">{value}</p>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-gray-600 bg-gray-900/30 p-8 text-center">
      <Icon className="mx-auto h-10 w-10 text-gray-400" />
      <p className="mt-3 font-semibold text-white">{title}</p>
      <p className="mt-1 text-sm text-gray-400">{text}</p>
    </div>
  );
}

/* ============================================================
   Resultado compartilhado (tabela + downloads + tarefa)
============================================================ */
function ListingResult({
  listing,
  toolKey,
  includePdfStock,
}: {
  listing: StockListing;
  toolKey: ToolKey;
  includePdfStock?: boolean;
}) {
  const [exportando, setExportando] = useState<ExportFormat | null>(null);
  const [criando, setCriando] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const missingCodes = listing.missing_codes ?? [];
  const podeExportar =
    toolKey === "fruits-vegetables" || Boolean(listing.codes?.length);

  const buildParams = () => {
    const params: Record<string, string | number | boolean> = {};
    if (listing.codes?.length) params.codes = listing.codes.join(",");
    if (toolKey === "product-listing") {
      if (listing.source_file) params.source = listing.source_file;
      if (includePdfStock) {
        params.include_pdf_stock = true;
        const pdfStock = listing.items
          .filter((i) => i.pdf_stock !== null && i.pdf_stock !== undefined)
          .map((i) => `${i.code}=${i.pdf_stock}`)
          .join(";");
        if (pdfStock) params.pdf_stock = pdfStock;
      }
    }
    return params;
  };

  const baixar = async (formato: ExportFormat) => {
    setFeedback(null);
    setExportando(formato);
    try {
      const res = await api.get(`/stock-tools/${toolKey}/${formato}`, {
        params: buildParams(),
        responseType: "blob",
      });
      const contentType = String(
        res.headers["content-type"] || "application/octet-stream",
      );
      const padrao = `${toolKey}.${formato === "excel" ? "xlsx" : "pdf"}`;
      const nome =
        extractFilename(res.headers["content-disposition"]) ?? padrao;
      saveAs(new Blob([res.data], { type: contentType }), nome);
    } catch (err) {
      setFeedback({ type: "error", text: await getExportError(err) });
    } finally {
      setExportando(null);
    }
  };

  const imprimir = () => {
    setFeedback(null);
    printStockListing(
      listing.items.map((item) => ({
        code: item.code,
        name: item.name,
        quantity_system: includePdfStock ? item.pdf_stock : null,
      })),
      {
        id: toolKey,
        missingCodes,
      },
    );
  };

  const criarTask = async () => {
    setFeedback(null);
    setCriando(true);
    try {
      const body: Record<string, unknown> = {};
      if (toolKey !== "fruits-vegetables") body.codes = listing.codes ?? [];

      const res = await api.post<TaskResponse>(
        `/stock-tools/${toolKey}/task`,
        body,
      );
      setFeedback({
        type: "success",
        text:
          res.data.message ??
          `Tarefa #${res.data.task?.id ?? "—"} criada com sucesso.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiError(err, "Não foi possível criar a tarefa."),
      });
    } finally {
      setCriando(false);
    }
  };

  const totalExtra =
    toolKey === "fruits-vegetables"
      ? listing.total_codes
      : toolKey === "product-listing"
        ? listing.pdf_total_codes
        : listing.text_total_codes;

  const extraLabel =
    toolKey === "fruits-vegetables"
      ? "Códigos na lista"
      : toolKey === "product-listing"
        ? "Códigos no PDF"
        : "Códigos no texto";

  return (
    <div className="mt-5 space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard
          label="Produtos encontrados"
          value={listing.total}
          icon={Package}
          tone="green"
        />
        <StatCard
          label="Filial"
          value={listing.branch_code ?? "—"}
          icon={PackageSearch}
          tone="blue"
        />
        {totalExtra !== undefined && (
          <StatCard
            label={extraLabel}
            value={totalExtra}
            icon={ClipboardList}
          />
        )}
        {missingCodes.length > 0 && (
          <StatCard
            label="Não encontrados"
            value={missingCodes.length}
            icon={Search}
            tone="amber"
          />
        )}
      </div>

      {missingCodes.length > 0 && (
        <Alert color="warning">
          <span className="font-semibold">Códigos não encontrados:</span>{" "}
          {missingCodes.join(", ")}
        </Alert>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-700 bg-gray-900/40">
        <div className="flex flex-col gap-3 border-b border-gray-700 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-white">
              Produtos da lista
            </p>
            <p className="text-xs text-gray-400">
              Role a tabela para ver todos os produtos.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              color="gray"
              disabled={!podeExportar || exportando !== null}
              onClick={() => baixar("excel")}
            >
              <FileSpreadsheet className="mr-1 h-4 w-4" />
              {exportando === "excel" ? "Gerando..." : "Planilha"}
            </Button>
            <Button
              size="sm"
              color="gray"
              disabled={!podeExportar || exportando !== null}
              onClick={() => baixar("pdf")}
            >
              <FileText className="mr-1 h-4 w-4" />
              {exportando === "pdf" ? "Gerando..." : "PDF"}
            </Button>
            <Button
              size="sm"
              color="gray"
              disabled={listing.items.length === 0}
              onClick={imprimir}
            >
              <Printer className="mr-1 h-4 w-4" />
              Imprimir
            </Button>
            <Button
              size="sm"
              color="gray"
              disabled={listing.items.length === 0 || criando}
              onClick={criarTask}
            >
              <ListChecks className="mr-1 h-4 w-4" />
              {criando ? "Criando..." : "Criar tarefa"}
            </Button>
          </div>
        </div>

        {feedback && (
          <div className="p-3 pb-0">
            <Alert color={feedback.type === "success" ? "success" : "failure"}>
              {feedback.text}
            </Alert>
          </div>
        )}

        {listing.items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={PackageSearch}
              title="Nenhum produto encontrado"
              text="Confira os códigos enviados e tente de novo."
            />
          </div>
        ) : (
          <>
            <div className="max-h-[440px] overflow-auto">
              <Table
                hoverable
                className="min-w-full"
                style={{ tableLayout: "fixed" }}
              >
                <TableHead className="sticky top-0 z-10 bg-gray-800">
                  <TableRow>
                    <TableHeadCell style={{ width: "130px" }}>
                      Código
                    </TableHeadCell>
                    <TableHeadCell>Produto</TableHeadCell>
                    {toolKey === "product-listing" && (
                      <TableHeadCell
                        className="text-right"
                        style={{ width: "130px" }}
                      >
                        Estoque no PDF
                      </TableHeadCell>
                    )}
                  </TableRow>
                </TableHead>
                <TableBody className="divide-y divide-gray-700">
                  {listing.items.map((item) => (
                    <TableRow
                      key={item.code}
                      className="bg-gray-900/20 dark:border-gray-700 dark:bg-gray-800"
                    >
                      <TableCell className="font-mono text-xs whitespace-nowrap text-gray-200">
                        {item.code}
                      </TableCell>
                      <TableCell
                        className="truncate text-gray-200"
                        title={item.name}
                      >
                        {item.name}
                      </TableCell>
                      {toolKey === "product-listing" && (
                        <TableCell className="text-right whitespace-nowrap text-gray-200">
                          {formatarQuantidade(item.pdf_stock)}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-700 px-3 py-2 text-xs text-gray-400">
              <span>{listing.items.length} produto(s) na lista</span>
              <span>Os botões ficam no topo da tabela.</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   Painel: frutas e verduras
============================================================ */
function FruitsPanel() {
  const [listing, setListing] = useState<StockListing | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const res = await api.get<StockListing>("/stock-tools/fruits-vegetables");
      setListing(res.data);
    } catch (err) {
      setListing(null);
      setErro(getApiError(err, "Não foi possível carregar a lista."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <div className="space-y-4">
      <Guide steps={TOOL_INFO["fruits-vegetables"].steps} />

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" color="gray" onClick={carregar} disabled={loading}>
          <RefreshCw className="mr-1 h-4 w-4" />
          {loading ? "Atualizando..." : "Atualizar lista"}
        </Button>
        {listing && (
          <span className="text-sm text-gray-400">
            {listing.total} produto(s) encontrado(s)
          </span>
        )}
      </div>

      {erro && <Alert color="failure">{erro}</Alert>}

      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner size="xl" />
        </div>
      ) : listing ? (
        <ListingResult listing={listing} toolKey="fruits-vegetables" />
      ) : (
        <EmptyState
          icon={Apple}
          title="Lista não carregada"
          text="Clique em Atualizar lista para tentar de novo."
        />
      )}
    </div>
  );
}

/* ============================================================
   Painel: lista por PDF do sistema
============================================================ */
function PdfPanel() {
  const [file, setFile] = useState<File | null>(null);
  const [listing, setListing] = useState<StockListing | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [includePdfStock, setIncludePdfStock] = useState(false);

  const enviar = async () => {
    if (!file) {
      setErro("Selecione o PDF do sistema.");
      return;
    }
    setLoading(true);
    setErro(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await api.post<StockListing>(
        "/stock-tools/product-listing",
        form,
      );
      setListing(res.data);
    } catch (err) {
      setListing(null);
      setErro(getApiError(err, "Não foi possível ler o PDF."));
    } finally {
      setLoading(false);
    }
  };

  const limpar = () => {
    setFile(null);
    setListing(null);
    setErro(null);
    setIncludePdfStock(false);
  };

  return (
    <div className="space-y-4">
      <Guide steps={TOOL_INFO["product-listing"].steps} />

      <div className="rounded-xl border border-dashed border-gray-600 bg-gray-900/40 p-4">
        <Label htmlFor="pdf-file" className="text-white">
          PDF da lista
        </Label>
        <TextInput
          id="pdf-file"
          type="file"
          accept="application/pdf"
          className="mt-1"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <p className="mt-2 text-xs text-gray-400">
          O arquivo precisa ter texto selecionável. Tamanho máximo: 20 MB.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button color="blue" onClick={enviar} disabled={loading || !file}>
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Upload className="mr-2 h-4 w-4" />
          )}
          {loading ? "Lendo..." : "Ler PDF"}
        </Button>
        {file && (
          <Button color="gray" onClick={limpar} disabled={loading}>
            Limpar
          </Button>
        )}
      </div>

      {erro && <Alert color="failure">{erro}</Alert>}

      {listing && (
        <div className="flex items-start gap-3 rounded-xl border border-gray-700 bg-gray-900/40 p-3">
          <input
            id="include-pdf-stock"
            type="checkbox"
            className="mt-1 h-4 w-4 rounded border-gray-500 bg-gray-800"
            checked={includePdfStock}
            onChange={(e) => setIncludePdfStock(e.target.checked)}
          />
          <div>
            <label
              htmlFor="include-pdf-stock"
              className="text-sm font-medium text-white"
            >
              Incluir o estoque atual do PDF
            </label>
            <p className="text-xs text-gray-400">
              Preenche a coluna Estoque Atual na impressão e inclui o estoque
              nos arquivos baixados.
            </p>
          </div>
        </div>
      )}

      {listing && (
        <ListingResult
          listing={listing}
          toolKey="product-listing"
          includePdfStock={includePdfStock}
        />
      )}

      {!listing && !loading && (
        <EmptyState
          icon={FileUp}
          title="Nenhuma lista carregada"
          text="Selecione o PDF do sistema e clique em Ler PDF."
        />
      )}
    </div>
  );
}

/* ============================================================
   Painel: lista por texto colado
============================================================ */
function TextPanel() {
  const [texto, setTexto] = useState("");
  const [listing, setListing] = useState<StockListing | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async () => {
    if (!texto.trim()) {
      setErro("Cole os códigos dos produtos.");
      return;
    }
    setLoading(true);
    setErro(null);
    try {
      const res = await api.post<StockListing>("/stock-tools/text-listing", {
        text: texto,
      });
      setListing(res.data);
    } catch (err) {
      setListing(null);
      setErro(getApiError(err, "Não foi possível ler o texto."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Guide steps={TOOL_INFO["text-listing"].steps} />

      <div>
        <Label htmlFor="texto-lista" className="text-white">
          Códigos dos produtos
        </Label>
        <Textarea
          id="texto-lista"
          rows={7}
          className="mt-1"
          placeholder={"*114- Coxão mole bovino kg\n*54-12061- Coxão mole"}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <p className="mt-2 text-xs text-gray-400">
          Um código por linha. O * é opcional.
        </p>
      </div>

      <Button color="blue" onClick={enviar} disabled={loading || !texto.trim()}>
        {loading ? (
          <Spinner size="sm" />
        ) : (
          <ClipboardList className="mr-2 h-4 w-4" />
        )}
        {loading ? "Lendo..." : "Ler lista"}
      </Button>

      {erro && <Alert color="failure">{erro}</Alert>}

      {listing && <ListingResult listing={listing} toolKey="text-listing" />}

      {!listing && !loading && (
        <EmptyState
          icon={ClipboardList}
          title="Nenhuma lista carregada"
          text="Cole os códigos e clique em Ler lista."
        />
      )}
    </div>
  );
}

/* ============================================================
   Painel: histórico do produto
============================================================ */
function AuditPanel() {
  const [codigo, setCodigo] = useState("");
  const [items, setItems] = useState<AuditItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const buscar = async () => {
    if (!codigo.trim()) return;
    setLoading(true);
    setErro(null);
    try {
      const res = await api.get<AuditItem[]>(
        `/audit/?code_product=${encodeURIComponent(codigo.trim())}`,
      );
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setItems(null);
      setErro(getApiError(err, "Não foi possível buscar o histórico."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Guide steps={TOOL_INFO.audit.steps} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="audit-code" className="text-white">
            Código do produto
          </Label>
          <TextInput
            id="audit-code"
            className="mt-1"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") buscar();
            }}
            placeholder="Ex.: 001234"
          />
        </div>
        <Button
          color="blue"
          onClick={buscar}
          disabled={loading || !codigo.trim()}
        >
          {loading ? (
            <Spinner size="sm" />
          ) : (
            <Search className="mr-2 h-4 w-4" />
          )}
          {loading ? "Buscando..." : "Buscar"}
        </Button>
      </div>

      {erro && <Alert color="failure">{erro}</Alert>}

      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner size="xl" />
        </div>
      ) : items && items.length === 0 ? (
        <EmptyState
          icon={History}
          title="Nenhuma conferência encontrada"
          text="Confira o código do produto e tente de novo."
        />
      ) : items && items.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-gray-700 bg-gray-900/40">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-700 p-3">
            <div>
              <p className="text-sm font-semibold text-white">
                {items.length} conferência(s) encontrada(s)
              </p>
              <p className="text-xs text-gray-400">
                Sobra em verde. Falta em vermelho.
              </p>
            </div>
          </div>

          <div className="max-h-[440px] overflow-auto">
            <Table
              hoverable
              className="min-w-[760px]"
              style={{ tableLayout: "fixed" }}
            >
              <TableHead className="sticky top-0 z-10 bg-gray-800">
                <TableRow>
                  <TableHeadCell style={{ width: "160px" }}>
                    Produto
                  </TableHeadCell>
                  <TableHeadCell style={{ width: "110px" }}>
                    Código
                  </TableHeadCell>
                  <TableHeadCell style={{ width: "100px" }}>Data</TableHeadCell>
                  <TableHeadCell style={{ width: "120px" }}>Por</TableHeadCell>
                  <TableHeadCell
                    className="text-right"
                    style={{ width: "90px" }}
                  >
                    Sistema
                  </TableHeadCell>
                  <TableHeadCell
                    className="text-right"
                    style={{ width: "90px" }}
                  >
                    Real
                  </TableHeadCell>
                  <TableHeadCell
                    className="text-right"
                    style={{ width: "100px" }}
                  >
                    Diferença
                  </TableHeadCell>
                </TableRow>
              </TableHead>
              <TableBody className="divide-y divide-gray-700">
                {items.map((p) => (
                  <TableRow
                    key={p.id}
                    className="bg-gray-900/20 dark:border-gray-700 dark:bg-gray-800"
                  >
                    <TableCell
                      className="truncate text-gray-200"
                      title={p.product_name}
                    >
                      {p.product_name}
                    </TableCell>
                    <TableCell className="font-mono text-xs whitespace-nowrap text-gray-300">
                      {p.product_code}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-gray-300">
                      {dayjs(p.created_date).format("DD/MM/YYYY")}
                    </TableCell>
                    <TableCell
                      className="truncate text-xs text-gray-300"
                      title={p.created_by || "—"}
                    >
                      {p.created_by || "—"}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap text-gray-200">
                      {formatarQuantidade(p.quantity_system)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap text-gray-200">
                      {formatarQuantidade(p.quantity_real)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Badge
                        color={
                          p.diference > 0
                            ? "success"
                            : p.diference < 0
                              ? "failure"
                              : "gray"
                        }
                        className="inline-flex justify-center"
                      >
                        {p.diference > 0 ? "+" : ""}
                        {formatarQuantidade(p.diference)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ============================================================
   Página
============================================================ */
export default function StockToolsPage() {
  const [tab, setTab] = useState<TabKey>("fruits-vegetables");
  const info = TOOL_INFO[tab];
  const activeTab = TABS.find((item) => item.key === tab);
  const ActiveIcon = activeTab?.icon ?? PackageSearch;

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-5">
      <header className="rounded-2xl border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 p-5 shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
              <PackageSearch className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-blue-300 uppercase">
                Estoque
              </p>
              <h1 className="text-2xl font-bold text-white">
                Ferramentas de estoque
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-gray-300">
                Escolha uma forma de montar a lista. Depois confira os produtos,
                baixe os arquivos ou crie uma tarefa de conferência.
              </p>
            </div>
          </div>
          <Badge color="blue" className="w-fit">
            4 formas de montar a lista
          </Badge>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            "1. Escolha a forma",
            "2. Confira os produtos",
            "3. Baixe ou crie a tarefa",
          ].map((step) => (
            <div
              key={step}
              className="rounded-lg border border-gray-700 bg-gray-900/40 px-3 py-2 text-xs font-medium text-gray-300"
            >
              {step}
            </div>
          ))}
        </div>
      </header>

      <div className="mt-4 grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
        <nav
          className="rounded-2xl border border-gray-700 p-3 dark:bg-gray-800"
          aria-label="Formas de montar a lista"
        >
          <p className="mb-2 text-xs font-semibold tracking-wide text-gray-400 uppercase">
            Escolha uma forma
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setTab(item.key)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-blue-400 bg-blue-500/15 text-white ring-1 ring-blue-400/30"
                      : "border-gray-700 bg-gray-800/60 text-gray-300 hover:border-gray-500 hover:bg-gray-800"
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      active ? "text-blue-300" : "text-gray-400"
                    }`}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">
                      {item.label}
                    </span>
                    <span className="block text-xs text-gray-400">
                      {item.short}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 rounded-xl border border-gray-700 bg-gray-800/60 p-3">
            <div className="flex items-center gap-2 text-gray-300">
              <Info className="h-4 w-4 shrink-0 text-blue-300" />
              <p className="text-xs font-semibold">Dica</p>
            </div>
            <p className="mt-1 text-xs text-gray-400">
              Todos os botões de ação ficam no topo da tabela de produtos.
            </p>
          </div>
        </nav>

        <section className="min-w-0">
          <Card className="border border-gray-700 bg-gray-800 shadow-lg">
            <div className="flex items-start gap-3 border-b border-gray-700 pb-4">
              <div className="rounded-xl bg-blue-500/15 p-2 text-blue-300">
                <ActiveIcon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wide text-gray-400 uppercase">
                  {activeTab?.short}
                </p>
                <h2 className="text-xl font-semibold text-white">
                  {info.title}
                </h2>
                <p className="mt-1 text-sm text-gray-300">{info.description}</p>
              </div>
            </div>

            <div className="pt-4">
              {tab === "fruits-vegetables" && <FruitsPanel />}
              {tab === "product-listing" && <PdfPanel />}
              {tab === "text-listing" && <TextPanel />}
              {tab === "audit" && <AuditPanel />}
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}
