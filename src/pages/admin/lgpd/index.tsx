import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Label,
  Select,
  Spinner,
  TextInput,
  Textarea,
} from "flowbite-react";
import { saveAs } from "file-saver";
import api from "../../../api";
import { getApiError } from "../../recebimento/types";

type TipoIdentificador = "user_id" | "username" | "nome";

interface AlertaSeguranca {
  timestamp?: string;
  tipo?: string;
  mensagem?: string;
  detalhes?: unknown;
}

interface ConsultaTitular {
  alvo?: unknown;
  resumo?: unknown;
  dados?: unknown;
  arquivos?: unknown;
}

function extrairNomeArquivo(disposition?: string): string | null {
  if (!disposition) return null;
  const utf8 = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8?.[1]) return decodeURIComponent(utf8[1]);
  const simples = disposition.match(/filename="?([^";]+)"?/i);
  return simples?.[1] ?? null;
}

function textoJson(valor: unknown) {
  try {
    return JSON.stringify(valor, null, 2);
  } catch {
    return String(valor);
  }
}

export default function AdminLgpdPage() {
  const [tipo, setTipo] = useState<TipoIdentificador>("user_id");
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState("");
  const [feedback, setFeedback] = useState("");
  const [carregandoConsulta, setCarregandoConsulta] = useState(false);
  const [consulta, setConsulta] = useState<ConsultaTitular | null>(null);
  const [exportando, setExportando] = useState(false);

  // Eliminação
  const [motivo, setMotivo] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [resultadoEliminacao, setResultadoEliminacao] = useState<
    unknown | null
  >(null);

  // Alertas de segurança
  const [alertas, setAlertas] = useState<AlertaSeguranca[]>([]);
  const [totalAlertas, setTotalAlertas] = useState(0);
  const [carregandoAlertas, setCarregandoAlertas] = useState(false);
  const [erroAlertas, setErroAlertas] = useState("");

  const montarParams = useCallback((): Record<
    string,
    string | number
  > | null => {
    const texto = valor.trim();
    if (!texto) {
      setErro("Informe o identificador do titular.");
      return null;
    }
    if (tipo === "user_id") {
      const id = Number(texto);
      if (!Number.isInteger(id) || id <= 0) {
        setErro("Informe um user_id válido (número inteiro).");
        return null;
      }
      return { user_id: id };
    }
    return { [tipo]: texto };
  }, [tipo, valor]);

  const consultar = async () => {
    setErro("");
    setFeedback("");
    setResultadoEliminacao(null);
    const params = montarParams();
    if (!params) return;

    try {
      setCarregandoConsulta(true);
      const res = await api.get<ConsultaTitular>("/admin/titulares/consulta", {
        params,
      });
      setConsulta(res.data ?? null);
    } catch (err) {
      setConsulta(null);
      setErro(
        getApiError(err, "Não foi possível consultar os dados do titular."),
      );
    } finally {
      setCarregandoConsulta(false);
    }
  };

  const exportar = async () => {
    setErro("");
    setFeedback("");
    const params = montarParams();
    if (!params) return;

    try {
      setExportando(true);
      const res = await api.get("/admin/titulares/exportar", {
        params,
        responseType: "blob",
      });
      const contentType = String(
        res.headers["content-type"] || "application/zip",
      );
      const nome =
        extrairNomeArquivo(res.headers["content-disposition"]) ||
        "titular_dados.zip";
      saveAs(new Blob([res.data], { type: contentType }), nome);
      setFeedback("Exportação gerada. O download do arquivo ZIP foi iniciado.");
    } catch (err) {
      setErro(
        getApiError(err, "Não foi possível exportar os dados do titular."),
      );
    } finally {
      setExportando(false);
    }
  };

  const eliminar = async () => {
    setErro("");
    setFeedback("");
    if (!confirmado) {
      setErro("Marque a confirmação de ação irreversível antes de eliminar.");
      return;
    }
    if (!motivo.trim()) {
      setErro("Informe o motivo da eliminação.");
      return;
    }
    const params = montarParams();
    if (!params) return;

    try {
      setEliminando(true);
      const res = await api.post("/admin/titulares/eliminar", {
        ...params,
        confirmar: true,
        motivo: motivo.trim(),
      });
      setResultadoEliminacao(res.data ?? true);
      setConsulta(null);
      setConfirmado(false);
      setMotivo("");
      setFeedback("Solicitação de eliminação concluída.");
    } catch (err) {
      setErro(
        getApiError(err, "Não foi possível eliminar os dados do titular."),
      );
    } finally {
      setEliminando(false);
    }
  };

  const carregarAlertas = useCallback(async () => {
    setErroAlertas("");
    try {
      setCarregandoAlertas(true);
      const res = await api.get("/admin/alertas", {
        params: { limit: 100 },
      });
      const lista: AlertaSeguranca[] = Array.isArray(res.data?.alertas)
        ? res.data.alertas
        : [];
      setAlertas(lista);
      setTotalAlertas(Number(res.data?.total ?? lista.length));
    } catch (err) {
      setAlertas([]);
      setErroAlertas(
        getApiError(err, "Não foi possível carregar os alertas de segurança."),
      );
    } finally {
      setCarregandoAlertas(false);
    }
  }, []);

  useEffect(() => {
    carregarAlertas();
  }, [carregarAlertas]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 rounded-2xl p-2 sm:p-6 dark:bg-gray-800">
      <div>
        <h1 className="text-2xl font-bold text-white">LGPD e Segurança</h1>
        <p className="text-sm text-gray-300">
          Atenda aos direitos do titular e acompanhe os alertas de segurança.
        </p>
      </div>

      {feedback && <Alert color="success">{feedback}</Alert>}
      {erro && <Alert color="failure">{erro}</Alert>}

      <Card className="shadow-md">
        <h2 className="text-lg font-bold text-gray-800 dark:text-white">
          Direitos do titular
        </h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="lgpd-tipo">Identificar por</Label>
            <Select
              id="lgpd-tipo"
              className="mt-1"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoIdentificador)}
            >
              <option value="user_id">ID do usuário</option>
              <option value="username">Usuário</option>
              <option value="nome">Nome</option>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="lgpd-valor">Identificador</Label>
            <TextInput
              id="lgpd-valor"
              className="mt-1"
              placeholder={
                tipo === "user_id"
                  ? "Ex.: 12"
                  : tipo === "username"
                    ? "Ex.: maria"
                    : "Ex.: Maria Silva"
              }
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            color="blue"
            onClick={consultar}
            disabled={carregandoConsulta}
          >
            {carregandoConsulta ? <Spinner size="sm" /> : "Consultar dados"}
          </Button>
          <Button color="gray" onClick={exportar} disabled={exportando}>
            {exportando ? <Spinner size="sm" /> : "Exportar ZIP"}
          </Button>
        </div>

        {consulta && (
          <div className="mt-4 space-y-3">
            <div>
              <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white">
                Titular
              </p>
              <pre className="max-h-48 overflow-auto rounded-lg bg-gray-100 p-3 text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-100">
                {textoJson(consulta.alvo)}
              </pre>
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white">
                Resumo
              </p>
              <pre className="max-h-48 overflow-auto rounded-lg bg-gray-100 p-3 text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-100">
                {textoJson(consulta.resumo)}
              </pre>
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white">
                Dados por tabela
              </p>
              <pre className="max-h-96 overflow-auto rounded-lg bg-gray-100 p-3 text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-100">
                {textoJson(consulta.dados)}
              </pre>
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white">
                Arquivos referenciados
              </p>
              <pre className="max-h-64 overflow-auto rounded-lg bg-gray-100 p-3 text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-100">
                {textoJson(consulta.arquivos)}
              </pre>
            </div>
          </div>
        )}
      </Card>

      <Card className="border border-red-300 shadow-md dark:border-red-800">
        <h2 className="text-lg font-bold text-red-700 dark:text-red-400">
          Eliminar / anonimizar dados do titular
        </h2>
        <Alert color="failure" className="mt-2">
          Ação irreversível: os dados pessoais do titular serão eliminados ou
          anonimizados e a ação fica registrada nos logs. Confira o
          identificador informado acima antes de continuar.
        </Alert>
        <div className="mt-3">
          <Label htmlFor="lgpd-motivo">Motivo da eliminação</Label>
          <Textarea
            id="lgpd-motivo"
            className="mt-1"
            rows={3}
            placeholder="Descreva a solicitação do titular ou o processo administrativo."
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </div>
        <div className="mt-3 flex items-start gap-2">
          <Checkbox
            id="lgpd-confirmar"
            checked={confirmado}
            onChange={(e) => setConfirmado(e.target.checked)}
          />
          <Label htmlFor="lgpd-confirmar" className="text-sm">
            Entendo que esta ação é irreversível e confirmo a eliminação dos
            dados do titular identificado acima.
          </Label>
        </div>
        <div className="mt-3">
          <Button
            color="failure"
            onClick={eliminar}
            disabled={eliminando || !confirmado}
          >
            {eliminando ? <Spinner size="sm" /> : "Eliminar dados"}
          </Button>
        </div>

        {resultadoEliminacao !== null && (
          <div className="mt-4">
            <p className="mb-1 text-sm font-semibold text-gray-800 dark:text-white">
              Resultado
            </p>
            <pre className="max-h-64 overflow-auto rounded-lg bg-gray-100 p-3 text-xs text-gray-800 dark:bg-gray-900 dark:text-gray-100">
              {textoJson(resultadoEliminacao)}
            </pre>
          </div>
        )}
      </Card>

      <Card className="shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-gray-800 dark:text-white">
              Alertas de segurança
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-300">
              {totalAlertas} alerta(s) registrado(s).
            </p>
          </div>
          <Button
            size="sm"
            color="gray"
            onClick={carregarAlertas}
            disabled={carregandoAlertas}
          >
            {carregandoAlertas ? <Spinner size="sm" /> : "Atualizar"}
          </Button>
        </div>

        {erroAlertas && (
          <Alert color="failure" className="mt-3">
            {erroAlertas}
          </Alert>
        )}

        {carregandoAlertas ? (
          <div className="flex justify-center py-6">
            <Spinner size="lg" />
          </div>
        ) : alertas.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500 dark:text-gray-300">
            Nenhum alerta de segurança.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {alertas.map((alerta, index) => (
              <div
                key={index}
                className="rounded-lg border border-gray-200 p-3 dark:border-gray-700"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge color="warning">{alerta.tipo || "Alerta"}</Badge>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {alerta.timestamp
                      ? new Date(alerta.timestamp).toLocaleString("pt-BR")
                      : ""}
                  </span>
                </div>
                <p className="mt-1 text-sm text-gray-800 dark:text-gray-100">
                  {alerta.mensagem || "—"}
                </p>
                {alerta.detalhes !== undefined && alerta.detalhes !== null && (
                  <pre className="mt-2 max-h-40 overflow-auto rounded bg-gray-100 p-2 text-xs text-gray-700 dark:bg-gray-900 dark:text-gray-200">
                    {typeof alerta.detalhes === "string"
                      ? alerta.detalhes
                      : textoJson(alerta.detalhes)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
