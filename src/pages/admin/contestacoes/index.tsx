import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Select,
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
import api from "../../../api";
import { getApiError } from "../../recebimento/types";

type StatusContestacao = "pendente" | "aceita" | "recusada";

interface Contestacao {
  id: number;
  user_id?: number;
  username?: string;
  user_name?: string;
  point_id?: number | null;
  month?: string;
  reason?: string;
  status: StatusContestacao;
  review_note?: string | null;
  corrigir_pontos?: number | null;
  created_at?: string;
  reviewed_at?: string | null;
}

const PAGE_SIZE = 50;

const corStatus = (status: string) => {
  if (status === "aceita") return "success";
  if (status === "recusada") return "failure";
  return "warning";
};

export default function AdminContestacoesPage() {
  const [contestacoes, setContestacoes] = useState<Contestacao[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [feedback, setFeedback] = useState("");
  const [page, setPage] = useState(1);

  const [filtroStatus, setFiltroStatus] = useState("");
  const [filtroMes, setFiltroMes] = useState("");
  const [filtroUsuario, setFiltroUsuario] = useState("");

  const [alvo, setAlvo] = useState<Contestacao | null>(null);
  const [statusRevisao, setStatusRevisao] = useState<"aceita" | "recusada">(
    "aceita",
  );
  const [notaRevisao, setNotaRevisao] = useState("");
  const [corrigirPontos, setCorrigirPontos] = useState("");
  const [erroRevisao, setErroRevisao] = useState("");
  const [salvandoRevisao, setSalvandoRevisao] = useState(false);

  // Correção direta de ponto
  const [pontoId, setPontoId] = useState("");
  const [pontoValor, setPontoValor] = useState("");
  const [pontoMotivo, setPontoMotivo] = useState("");
  const [erroCorrecao, setErroCorrecao] = useState("");
  const [salvandoCorrecao, setSalvandoCorrecao] = useState(false);

  const fetchContestacoes = useCallback(
    async (targetPage = 1) => {
      setErro("");
      try {
        setLoading(true);
        const res = await api.get("/rank/contestacoes", {
          params: {
            ...(filtroStatus ? { status: filtroStatus } : {}),
            ...(filtroMes ? { month: filtroMes } : {}),
            ...(filtroUsuario.trim()
              ? { user_id: Number(filtroUsuario.trim()) }
              : {}),
            limit: PAGE_SIZE,
            offset: (targetPage - 1) * PAGE_SIZE,
          },
        });
        const lista: Contestacao[] = Array.isArray(res.data?.contestacoes)
          ? res.data.contestacoes
          : [];
        setContestacoes(lista);
        setTotal(Number(res.data?.total ?? lista.length));
        setPage(targetPage);
      } catch (err) {
        setErro(getApiError(err, "Não foi possível carregar as contestações."));
      } finally {
        setLoading(false);
      }
    },
    [filtroStatus, filtroMes, filtroUsuario],
  );

  useEffect(() => {
    fetchContestacoes(1);
  }, [fetchContestacoes]);

  const totalPaginas = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const abrirRevisao = (contestacao: Contestacao) => {
    setAlvo(contestacao);
    setStatusRevisao(contestacao.status === "recusada" ? "recusada" : "aceita");
    setNotaRevisao(contestacao.review_note ?? "");
    setCorrigirPontos("");
    setErroRevisao("");
  };

  const enviarRevisao = async () => {
    if (!alvo) return;
    setErroRevisao("");
    if (!notaRevisao.trim()) {
      setErroRevisao("Informe a resposta ao usuário (review_note).");
      return;
    }

    const payload: Record<string, unknown> = {
      status: statusRevisao,
      review_note: notaRevisao.trim(),
    };

    if (statusRevisao === "aceita" && alvo.point_id) {
      if (corrigirPontos.trim() !== "") {
        const numero = Number(corrigirPontos.replace(",", "."));
        if (!Number.isFinite(numero) || numero < 0 || numero > 1000) {
          setErroRevisao(
            "A correção de pontos deve ser um número entre 0 e 1000.",
          );
          return;
        }
        payload.corrigir_pontos = numero;
      }
    }

    try {
      setSalvandoRevisao(true);
      await api.patch(`/rank/contestacoes/${alvo.id}/revisao`, payload);
      setAlvo(null);
      setFeedback(`Contestação #${alvo.id} respondida com sucesso.`);
      fetchContestacoes(page);
    } catch (err) {
      setErroRevisao(
        getApiError(err, "Não foi possível responder a contestação."),
      );
    } finally {
      setSalvandoRevisao(false);
    }
  };

  const corrigirPonto = async () => {
    setErroCorrecao("");
    setFeedback("");
    const id = Number(pontoId.trim());
    if (!Number.isInteger(id) || id <= 0) {
      setErroCorrecao("Informe um ID de ponto válido.");
      return;
    }
    const valor = Number(pontoValor.replace(",", "."));
    if (!Number.isFinite(valor)) {
      setErroCorrecao("Informe um valor numérico para o ponto.");
      return;
    }
    if (!pontoMotivo.trim()) {
      setErroCorrecao("Informe o motivo da correção.");
      return;
    }
    if (pontoMotivo.trim().length > 500) {
      setErroCorrecao("O motivo deve ter no máximo 500 caracteres.");
      return;
    }

    try {
      setSalvandoCorrecao(true);
      await api.patch(`/rank/points/${id}/valor`, {
        value: valor,
        reason: pontoMotivo.trim(),
      });
      setPontoId("");
      setPontoValor("");
      setPontoMotivo("");
      setFeedback(`Valor do ponto #${id} corrigido.`);
    } catch (err) {
      setErroCorrecao(getApiError(err, "Não foi possível corrigir o ponto."));
    } finally {
      setSalvandoCorrecao(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 rounded-2xl p-2 sm:p-6 dark:bg-gray-800">
      <div>
        <h1 className="text-2xl font-bold text-white">
          Contestações de Ranking
        </h1>
        <p className="text-sm text-gray-300">
          Responda os pedidos de revisão de pontos e corrija valores quando
          necessário.
        </p>
      </div>

      {feedback && <Alert color="success">{feedback}</Alert>}
      {erro && <Alert color="failure">{erro}</Alert>}

      <Card className="shadow-md">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="c-status">Situação</Label>
            <Select
              id="c-status"
              className="mt-1"
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
            >
              <option value="">Todas</option>
              <option value="pendente">Pendentes</option>
              <option value="aceita">Aceitas</option>
              <option value="recusada">Recusadas</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="c-mes">Mês</Label>
            <TextInput
              id="c-mes"
              type="month"
              className="mt-1"
              value={filtroMes}
              onChange={(e) => setFiltroMes(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="c-usuario">ID do usuário</Label>
            <TextInput
              id="c-usuario"
              type="number"
              min={1}
              className="mt-1"
              value={filtroUsuario}
              onChange={(e) => setFiltroUsuario(e.target.value)}
            />
          </div>
        </div>
      </Card>

      <Card className="shadow-md">
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner size="xl" />
          </div>
        ) : contestacoes.length === 0 ? (
          <p className="py-6 text-center text-gray-500 dark:text-gray-300">
            Nenhuma contestação encontrada.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table hoverable className="text-center">
              <TableHead>
                <TableRow>
                  <TableHeadCell>#</TableHeadCell>
                  <TableHeadCell>Usuário</TableHeadCell>
                  <TableHeadCell>Mês</TableHeadCell>
                  <TableHeadCell>Ponto</TableHeadCell>
                  <TableHeadCell>Motivo</TableHeadCell>
                  <TableHeadCell>Situação</TableHeadCell>
                  <TableHeadCell>Resposta</TableHeadCell>
                  <TableHeadCell>Ações</TableHeadCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {contestacoes.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.id}</TableCell>
                    <TableCell>
                      {c.username ||
                        c.user_name ||
                        `Usuário #${c.user_id ?? "—"}`}
                    </TableCell>
                    <TableCell>{c.month || "—"}</TableCell>
                    <TableCell>{c.point_id ?? "—"}</TableCell>
                    <TableCell className="max-w-[260px] text-left text-sm whitespace-pre-wrap">
                      {c.reason || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge color={corStatus(c.status)}>{c.status}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[220px] text-left text-sm whitespace-pre-wrap">
                      {c.review_note || "—"}
                      {c.corrigir_pontos !== undefined &&
                        c.corrigir_pontos !== null && (
                          <span className="block text-xs text-gray-500">
                            Correção: {c.corrigir_pontos} ponto(s)
                          </span>
                        )}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="xs"
                        color="blue"
                        disabled={c.status !== "pendente"}
                        onClick={() => abrirRevisao(c)}
                      >
                        Responder
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-gray-500 dark:text-gray-300">
            Página {page} de {totalPaginas} · {total} contestação(ões)
          </span>
          <div className="flex gap-2">
            <Button
              size="xs"
              color="gray"
              disabled={loading || page <= 1}
              onClick={() => fetchContestacoes(page - 1)}
            >
              Anterior
            </Button>
            <Button
              size="xs"
              color="gray"
              disabled={loading || page >= totalPaginas}
              onClick={() => fetchContestacoes(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      </Card>

      <Card className="shadow-md">
        <h2 className="text-lg font-bold text-gray-800 dark:text-white">
          Corrigir valor de um ponto
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-300">
          Use quando for necessário ajustar manualmente o valor de um ponto do
          ranking. A correção fica registrada nos logs.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="p-id">ID do ponto</Label>
            <TextInput
              id="p-id"
              type="number"
              min={1}
              className="mt-1"
              value={pontoId}
              onChange={(e) => setPontoId(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="p-valor">Novo valor</Label>
            <TextInput
              id="p-valor"
              type="number"
              step="0.1"
              className="mt-1"
              value={pontoValor}
              onChange={(e) => setPontoValor(e.target.value)}
            />
          </div>
          <div className="sm:col-span-3">
            <Label htmlFor="p-motivo">Motivo (até 500 caracteres)</Label>
            <Textarea
              id="p-motivo"
              className="mt-1"
              rows={2}
              value={pontoMotivo}
              onChange={(e) => setPontoMotivo(e.target.value)}
            />
          </div>
        </div>
        {erroCorrecao && (
          <Alert color="failure" className="mt-3">
            {erroCorrecao}
          </Alert>
        )}
        <div className="mt-3">
          <Button
            color="blue"
            onClick={corrigirPonto}
            disabled={salvandoCorrecao}
          >
            {salvandoCorrecao ? <Spinner size="sm" /> : "Corrigir ponto"}
          </Button>
        </div>
      </Card>

      {/* Modal de resposta */}
      <Modal
        show={alvo !== null}
        onClose={() => {
          if (!salvandoRevisao) setAlvo(null);
        }}
        size="lg"
      >
        <ModalHeader>Responder contestação #{alvo?.id}</ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-3">
            <div className="rounded-lg bg-gray-100 p-3 text-sm dark:bg-gray-700">
              <p className="font-semibold text-gray-800 dark:text-white">
                Motivo do usuário
              </p>
              <p className="mt-1 whitespace-pre-wrap text-gray-700 dark:text-gray-200">
                {alvo?.reason || "—"}
              </p>
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-300">
                Mês: {alvo?.month || "—"} · Ponto: {alvo?.point_id ?? "—"}
              </p>
            </div>

            <div>
              <Label htmlFor="r-status">Resultado</Label>
              <Select
                id="r-status"
                className="mt-1"
                value={statusRevisao}
                onChange={(e) =>
                  setStatusRevisao(e.target.value as "aceita" | "recusada")
                }
              >
                <option value="aceita">Aceitar</option>
                <option value="recusada">Recusar</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="r-nota">Resposta ao usuário</Label>
              <Textarea
                id="r-nota"
                className="mt-1"
                rows={3}
                value={notaRevisao}
                onChange={(e) => setNotaRevisao(e.target.value)}
              />
            </div>

            {statusRevisao === "aceita" && alvo?.point_id && (
              <div>
                <Label htmlFor="r-pontos">
                  Corrigir pontos (opcional, 0 a 1000)
                </Label>
                <TextInput
                  id="r-pontos"
                  type="number"
                  step="0.1"
                  min={0}
                  max={1000}
                  className="mt-1"
                  value={corrigirPontos}
                  onChange={(e) => setCorrigirPontos(e.target.value)}
                />
              </div>
            )}

            {erroRevisao && <Alert color="failure">{erroRevisao}</Alert>}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button
            color={statusRevisao === "aceita" ? "success" : "failure"}
            onClick={enviarRevisao}
            disabled={salvandoRevisao}
          >
            {salvandoRevisao ? <Spinner size="sm" /> : "Enviar resposta"}
          </Button>
          <Button
            color="gray"
            onClick={() => setAlvo(null)}
            disabled={salvandoRevisao}
          >
            Cancelar
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
