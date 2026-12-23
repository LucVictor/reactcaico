import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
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

interface Incidente {
  id: number;
  detected_at?: string;
  detected_by?: string;
  description?: string;
  responsible?: string;
  probable_cause?: string | null;
  affected_data?: string | null;
  risk_relevant?: boolean | null;
  risk_assessment?: string | null;
  containment_measures?: string | null;
  anpd_notified?: boolean | null;
  anpd_notification_date?: string | null;
  anpd_protocol?: string | null;
  non_notification_reason?: string | null;
  subjects_notified?: boolean | null;
  subjects_notification_date?: string | null;
  subjects_notification_method?: string | null;
  subjects_notification_text?: string | null;
  supplement?: string | null;
  status?: string;
  closure_notes?: string | null;
  created_at?: string;
}

interface FormIncidente {
  detected_at: string;
  detected_by: string;
  description: string;
  responsible: string;
  probable_cause: string;
  affected_data: string;
  risk_relevant: boolean;
  risk_assessment: string;
  containment_measures: string;
  anpd_notified: boolean;
  anpd_notification_date: string;
  anpd_protocol: string;
  non_notification_reason: string;
  subjects_notified: boolean;
  subjects_notification_date: string;
  subjects_notification_method: string;
  subjects_notification_text: string;
  supplement: string;
  status: "aberto" | "encerrado";
  closure_notes: string;
}

const FORM_VAZIO: FormIncidente = {
  detected_at: "",
  detected_by: "",
  description: "",
  responsible: "",
  probable_cause: "",
  affected_data: "",
  risk_relevant: false,
  risk_assessment: "",
  containment_measures: "",
  anpd_notified: false,
  anpd_notification_date: "",
  anpd_protocol: "",
  non_notification_reason: "",
  subjects_notified: false,
  subjects_notification_date: "",
  subjects_notification_method: "",
  subjects_notification_text: "",
  supplement: "",
  status: "aberto",
  closure_notes: "",
};

const PAGE_SIZE = 50;

function formDoIncidente(item: Incidente): FormIncidente {
  return {
    detected_at: item.detected_at ? item.detected_at.slice(0, 16) : "",
    detected_by: item.detected_by ?? "",
    description: item.description ?? "",
    responsible: item.responsible ?? "",
    probable_cause: item.probable_cause ?? "",
    affected_data: item.affected_data ?? "",
    risk_relevant: Boolean(item.risk_relevant),
    risk_assessment: item.risk_assessment ?? "",
    containment_measures: item.containment_measures ?? "",
    anpd_notified: Boolean(item.anpd_notified),
    anpd_notification_date: item.anpd_notification_date
      ? item.anpd_notification_date.slice(0, 10)
      : "",
    anpd_protocol: item.anpd_protocol ?? "",
    non_notification_reason: item.non_notification_reason ?? "",
    subjects_notified: Boolean(item.subjects_notified),
    subjects_notification_date: item.subjects_notification_date
      ? item.subjects_notification_date.slice(0, 10)
      : "",
    subjects_notification_method: item.subjects_notification_method ?? "",
    subjects_notification_text: item.subjects_notification_text ?? "",
    supplement: item.supplement ?? "",
    status: item.status === "encerrado" ? "encerrado" : "aberto",
    closure_notes: item.closure_notes ?? "",
  };
}

export default function AdminIncidentesPage() {
  const [incidentes, setIncidentes] = useState<Incidente[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [feedback, setFeedback] = useState("");
  const [page, setPage] = useState(1);

  const [filtroStatus, setFiltroStatus] = useState("");
  const [filtroAnpd, setFiltroAnpd] = useState("");
  const [date1, setDate1] = useState("");
  const [date2, setDate2] = useState("");

  const [modalAberto, setModalAberto] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [form, setForm] = useState<FormIncidente>(FORM_VAZIO);
  const [erroForm, setErroForm] = useState("");
  const [salvando, setSalvando] = useState(false);

  const fetchIncidentes = useCallback(
    async (targetPage = 1) => {
      setErro("");
      try {
        setLoading(true);
        const res = await api.get("/admin/incidentes", {
          params: {
            ...(filtroStatus ? { status: filtroStatus } : {}),
            ...(filtroAnpd ? { anpd_notified: filtroAnpd === "sim" } : {}),
            ...(date1 && date2 ? { date1, date2 } : {}),
            limit: PAGE_SIZE,
            offset: (targetPage - 1) * PAGE_SIZE,
          },
        });
        const lista: Incidente[] = Array.isArray(res.data?.incidentes)
          ? res.data.incidentes
          : [];
        setIncidentes(lista);
        setTotal(Number(res.data?.total ?? lista.length));
        setPage(targetPage);
      } catch (err) {
        setErro(getApiError(err, "Não foi possível carregar os incidentes."));
      } finally {
        setLoading(false);
      }
    },
    [filtroStatus, filtroAnpd, date1, date2],
  );

  useEffect(() => {
    fetchIncidentes(1);
  }, [fetchIncidentes]);

  const totalPaginas = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const abrirNovo = () => {
    setEditandoId(null);
    setForm(FORM_VAZIO);
    setErroForm("");
    setModalAberto(true);
  };

  const abrirEdicao = async (id: number) => {
    setErroForm("");
    try {
      setLoading(true);
      const res = await api.get<Incidente>(`/admin/incidentes/${id}`);
      setEditandoId(id);
      setForm(formDoIncidente(res.data ?? {}));
      setModalAberto(true);
    } catch (err) {
      setErro(getApiError(err, "Não foi possível abrir o incidente."));
    } finally {
      setLoading(false);
    }
  };

  const atualizarCampo = <K extends keyof FormIncidente>(
    campo: K,
    valor: FormIncidente[K],
  ) => setForm((prev) => ({ ...prev, [campo]: valor }));

  const salvar = async () => {
    setErroForm("");
    if (!form.detected_at || !form.detected_by.trim()) {
      setErroForm("Informe quando e por quem o incidente foi detectado.");
      return;
    }
    if (!form.description.trim() || !form.responsible.trim()) {
      setErroForm("Informe a descrição e o responsável.");
      return;
    }
    if (form.status === "encerrado") {
      if (!form.closure_notes.trim()) {
        setErroForm("Para encerrar, informe as notas de encerramento.");
        return;
      }
      if (!form.anpd_notified && !form.non_notification_reason.trim()) {
        setErroForm(
          "Para encerrar sem comunicado à ANPD, informe o motivo da não notificação.",
        );
        return;
      }
    }
    if (date1 && date2 && date1 > date2) {
      setErroForm("A data inicial não pode ser maior que a data final.");
      return;
    }

    const payload: Record<string, unknown> = {
      detected_at: form.detected_at,
      detected_by: form.detected_by.trim(),
      description: form.description.trim(),
      responsible: form.responsible.trim(),
      probable_cause: form.probable_cause.trim() || undefined,
      affected_data: form.affected_data.trim() || undefined,
      risk_relevant: form.risk_relevant,
      risk_assessment: form.risk_assessment.trim() || undefined,
      containment_measures: form.containment_measures.trim() || undefined,
      anpd_notified: form.anpd_notified,
      anpd_notification_date: form.anpd_notification_date || undefined,
      anpd_protocol: form.anpd_protocol.trim() || undefined,
      non_notification_reason: form.non_notification_reason.trim() || undefined,
      subjects_notified: form.subjects_notified,
      subjects_notification_date: form.subjects_notification_date || undefined,
      subjects_notification_method:
        form.subjects_notification_method.trim() || undefined,
      subjects_notification_text:
        form.subjects_notification_text.trim() || undefined,
      supplement: form.supplement.trim() || undefined,
      status: form.status,
      closure_notes: form.closure_notes.trim() || undefined,
    };

    try {
      setSalvando(true);
      if (editandoId === null) {
        const res = await api.post("/admin/incidentes", payload);
        setFeedback(`Incidente #${res.data?.id ?? ""} registrado com sucesso.`);
      } else {
        await api.patch(`/admin/incidentes/${editandoId}`, payload);
        setFeedback(`Incidente #${editandoId} atualizado com sucesso.`);
      }
      setModalAberto(false);
      fetchIncidentes(page);
    } catch (err) {
      setErroForm(getApiError(err, "Não foi possível salvar o incidente."));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 rounded-2xl p-2 sm:p-6 dark:bg-gray-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Incidentes de Segurança
          </h1>
          <p className="text-sm text-gray-300">
            Registre e acompanhe incidentes de segurança da informação.
          </p>
        </div>
        <Button color="green" onClick={abrirNovo}>
          Registrar incidente
        </Button>
      </div>

      {feedback && <Alert color="success">{feedback}</Alert>}
      {erro && <Alert color="failure">{erro}</Alert>}

      <Card className="shadow-md">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="i-status">Situação</Label>
            <Select
              id="i-status"
              className="mt-1"
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
            >
              <option value="">Todas</option>
              <option value="aberto">Abertos</option>
              <option value="encerrado">Encerrados</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="i-anpd">Comunicado à ANPD</Label>
            <Select
              id="i-anpd"
              className="mt-1"
              value={filtroAnpd}
              onChange={(e) => setFiltroAnpd(e.target.value)}
            >
              <option value="">Todos</option>
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="i-date1">Data inicial</Label>
            <TextInput
              id="i-date1"
              type="date"
              className="mt-1"
              value={date1}
              onChange={(e) => setDate1(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="i-date2">Data final</Label>
            <TextInput
              id="i-date2"
              type="date"
              className="mt-1"
              value={date2}
              onChange={(e) => setDate2(e.target.value)}
            />
          </div>
        </div>
        {date1 && date2 && date1 > date2 && (
          <p className="mt-2 text-xs text-red-600">
            A data inicial não pode ser maior que a data final.
          </p>
        )}
      </Card>

      <Card className="shadow-md">
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner size="xl" />
          </div>
        ) : incidentes.length === 0 ? (
          <p className="py-6 text-center text-gray-500 dark:text-gray-300">
            Nenhum incidente encontrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table hoverable className="text-center">
              <TableHead>
                <TableRow>
                  <TableHeadCell>#</TableHeadCell>
                  <TableHeadCell>Detectado em</TableHeadCell>
                  <TableHeadCell>Detectado por</TableHeadCell>
                  <TableHeadCell>Descrição</TableHeadCell>
                  <TableHeadCell>Responsável</TableHeadCell>
                  <TableHeadCell>ANPD</TableHeadCell>
                  <TableHeadCell>Situação</TableHeadCell>
                  <TableHeadCell>Ações</TableHeadCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {incidentes.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.id}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {item.detected_at
                        ? new Date(item.detected_at).toLocaleString("pt-BR")
                        : "—"}
                    </TableCell>
                    <TableCell>{item.detected_by || "—"}</TableCell>
                    <TableCell className="max-w-[260px] text-left text-sm whitespace-pre-wrap">
                      {item.description || "—"}
                    </TableCell>
                    <TableCell>{item.responsible || "—"}</TableCell>
                    <TableCell>
                      <Badge color={item.anpd_notified ? "success" : "gray"}>
                        {item.anpd_notified ? "Comunicado" : "Não comunicado"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        color={
                          item.status === "encerrado" ? "success" : "warning"
                        }
                      >
                        {item.status || "aberto"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="xs"
                        color="blue"
                        onClick={() => abrirEdicao(item.id)}
                      >
                        Abrir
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
            Página {page} de {totalPaginas} · {total} incidente(s)
          </span>
          <div className="flex gap-2">
            <Button
              size="xs"
              color="gray"
              disabled={loading || page <= 1}
              onClick={() => fetchIncidentes(page - 1)}
            >
              Anterior
            </Button>
            <Button
              size="xs"
              color="gray"
              disabled={loading || page >= totalPaginas}
              onClick={() => fetchIncidentes(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        show={modalAberto}
        onClose={() => {
          if (!salvando) setModalAberto(false);
        }}
        size="4xl"
        className="max-h-[90vh] overflow-y-auto"
      >
        <ModalHeader>
          {editandoId === null
            ? "Registrar incidente"
            : `Incidente #${editandoId}`}
        </ModalHeader>
        <ModalBody>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="inc-detected-at">Detectado em *</Label>
              <TextInput
                id="inc-detected-at"
                type="datetime-local"
                className="mt-1"
                value={form.detected_at}
                onChange={(e) => atualizarCampo("detected_at", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="inc-detected-by">Detectado por *</Label>
              <TextInput
                id="inc-detected-by"
                className="mt-1"
                value={form.detected_by}
                onChange={(e) => atualizarCampo("detected_by", e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="inc-description">Descrição *</Label>
              <Textarea
                id="inc-description"
                className="mt-1"
                rows={3}
                value={form.description}
                onChange={(e) => atualizarCampo("description", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="inc-responsible">Responsável *</Label>
              <TextInput
                id="inc-responsible"
                className="mt-1"
                value={form.responsible}
                onChange={(e) => atualizarCampo("responsible", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="inc-status">Situação</Label>
              <Select
                id="inc-status"
                className="mt-1"
                value={form.status}
                onChange={(e) =>
                  atualizarCampo(
                    "status",
                    e.target.value as FormIncidente["status"],
                  )
                }
              >
                <option value="aberto">Aberto</option>
                <option value="encerrado">Encerrado</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="inc-cause">Causa provável</Label>
              <TextInput
                id="inc-cause"
                className="mt-1"
                value={form.probable_cause}
                onChange={(e) =>
                  atualizarCampo("probable_cause", e.target.value)
                }
              />
            </div>
            <div>
              <Label htmlFor="inc-data">Dados afetados</Label>
              <TextInput
                id="inc-data"
                className="mt-1"
                value={form.affected_data}
                onChange={(e) =>
                  atualizarCampo("affected_data", e.target.value)
                }
              />
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <Checkbox
                id="inc-risk"
                checked={form.risk_relevant}
                onChange={(e) =>
                  atualizarCampo("risk_relevant", e.target.checked)
                }
              />
              <Label htmlFor="inc-risk">
                Incidente com risco relevante aos titulares
              </Label>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="inc-assessment">Avaliação de risco</Label>
              <Textarea
                id="inc-assessment"
                className="mt-1"
                rows={2}
                value={form.risk_assessment}
                onChange={(e) =>
                  atualizarCampo("risk_assessment", e.target.value)
                }
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="inc-measures">Medidas de contenção</Label>
              <Textarea
                id="inc-measures"
                className="mt-1"
                rows={2}
                value={form.containment_measures}
                onChange={(e) =>
                  atualizarCampo("containment_measures", e.target.value)
                }
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-2">
              <Checkbox
                id="inc-anpd"
                checked={form.anpd_notified}
                onChange={(e) =>
                  atualizarCampo("anpd_notified", e.target.checked)
                }
              />
              <Label htmlFor="inc-anpd">Comunicado à ANPD</Label>
            </div>
            <div>
              <Label htmlFor="inc-anpd-date">Data da notificação à ANPD</Label>
              <TextInput
                id="inc-anpd-date"
                type="date"
                className="mt-1"
                value={form.anpd_notification_date}
                onChange={(e) =>
                  atualizarCampo("anpd_notification_date", e.target.value)
                }
              />
            </div>
            <div>
              <Label htmlFor="inc-protocol">Protocolo ANPD</Label>
              <TextInput
                id="inc-protocol"
                className="mt-1"
                value={form.anpd_protocol}
                onChange={(e) =>
                  atualizarCampo("anpd_protocol", e.target.value)
                }
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="inc-non-reason">
                Motivo para não comunicar à ANPD
              </Label>
              <Textarea
                id="inc-non-reason"
                className="mt-1"
                rows={2}
                value={form.non_notification_reason}
                onChange={(e) =>
                  atualizarCampo("non_notification_reason", e.target.value)
                }
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-2">
              <Checkbox
                id="inc-subjects"
                checked={form.subjects_notified}
                onChange={(e) =>
                  atualizarCampo("subjects_notified", e.target.checked)
                }
              />
              <Label htmlFor="inc-subjects">Titulares comunicados</Label>
            </div>
            <div>
              <Label htmlFor="inc-subj-date">
                Data da comunicação aos titulares
              </Label>
              <TextInput
                id="inc-subj-date"
                type="date"
                className="mt-1"
                value={form.subjects_notification_date}
                onChange={(e) =>
                  atualizarCampo("subjects_notification_date", e.target.value)
                }
              />
            </div>
            <div>
              <Label htmlFor="inc-subj-method">Meio da comunicação</Label>
              <TextInput
                id="inc-subj-method"
                className="mt-1"
                value={form.subjects_notification_method}
                onChange={(e) =>
                  atualizarCampo("subjects_notification_method", e.target.value)
                }
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="inc-subj-text">Texto da comunicação</Label>
              <Textarea
                id="inc-subj-text"
                className="mt-1"
                rows={2}
                value={form.subjects_notification_text}
                onChange={(e) =>
                  atualizarCampo("subjects_notification_text", e.target.value)
                }
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="inc-supplement">Complemento</Label>
              <Textarea
                id="inc-supplement"
                className="mt-1"
                rows={2}
                value={form.supplement}
                onChange={(e) => atualizarCampo("supplement", e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="inc-closure">Notas de encerramento</Label>
              <Textarea
                id="inc-closure"
                className="mt-1"
                rows={2}
                value={form.closure_notes}
                onChange={(e) =>
                  atualizarCampo("closure_notes", e.target.value)
                }
              />
              <p className="mt-1 text-xs text-gray-500">
                Obrigatório para encerrar o incidente. Incidentes ficam
                guardados por no mínimo 5 anos.
              </p>
            </div>
          </div>

          {erroForm && (
            <Alert color="failure" className="mt-3">
              {erroForm}
            </Alert>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="green" onClick={salvar} disabled={salvando}>
            {salvando ? <Spinner size="sm" /> : "Salvar"}
          </Button>
          <Button
            color="gray"
            onClick={() => setModalAberto(false)}
            disabled={salvando}
          >
            Cancelar
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
