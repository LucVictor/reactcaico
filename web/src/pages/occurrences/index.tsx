import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
  Pagination,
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
import {
  Bell,
  CalendarDays,
  Camera,
  ClipboardList,
  Eye,
  Image as ImageIcon,
  MapPin,
  Mic,
  Package,
  Plus,
  RefreshCw,
  Search,
  Square,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import api from "../../api";
import { useAuthStore } from "../../store/authStore";
import { getApiError } from "../receipt/types";
import {
  ProtectedImage,
  openProtectedFile,
  useProtectedUrl,
} from "../../components/ProtectedImage";

dayjs.locale("pt-br");

/* ============================================================
   Tipos (espelham docs/stock_occurrence/stock_occurrence.md)
============================================================ */
interface OccurrenceProduct {
  id: number;
  product_code: string;
  product_name: string | null;
}

interface OccurrencePhoto {
  id: number;
  filename: string;
  url: string | null;
  created_at?: string;
}

interface StockOccurrence {
  id: number;
  user_id: number;
  user_name: string;
  local: number;
  created_at: string;
  storage_location: string | null;
  description: string | null;
  audio_url: string | null;
  audio_transcription: string | null;
  transcription_status: string;
  manager_notified: boolean;
  products: OccurrenceProduct[];
  photos: OccurrencePhoto[];
}

interface LocalOption {
  id: number;
  name: string;
}

interface UserOption {
  id: number;
  name: string;
}

interface Filtros {
  dataInicial: string;
  dataFinal: string;
  localId: string;
  userId: string;
}

type Feedback = { type: "success" | "error"; text: string } | null;

/* ============================================================
   Constantes e helpers
============================================================ */
const ITENS_POR_PAGINA = 10;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const PHOTO_EXT = ["jpg", "jpeg", "png", "webp"];
const AUDIO_EXT = ["m4a", "mp3", "ogg", "wav", "webm", "mp4", "aac"];

const criarFiltrosPadrao = (): Filtros => ({
  dataInicial: dayjs().startOf("month").format("YYYY-MM-DD"),
  dataFinal: dayjs().format("YYYY-MM-DD"),
  localId: "",
  userId: "",
});

const STATUS_TRANSCRICAO: Record<string, string> = {
  sem_audio: "Sem áudio",
  pendente: "Transcrição em andamento",
  ok: "Transcrição concluída",
  erro: "Não foi possível transcrever",
};

const extensao = (nome: string) => {
  const partes = nome.split(".");
  return partes.length > 1 ? partes.pop()!.toLowerCase() : "";
};

const formatarDataHora = (valor?: string | null) =>
  valor ? dayjs(valor).format("DD/MM/YYYY HH:mm") : "—";

const formatarDuracao = (segundos: number) =>
  `${String(Math.floor(segundos / 60)).padStart(2, "0")}:${String(
    segundos % 60,
  ).padStart(2, "0")}`;

const corStatus = (status: string) => {
  if (status === "ok") return "success";
  if (status === "erro") return "failure";
  if (status === "pendente") return "warning";
  return "gray";
};

/* ============================================================
   Peças visuais
============================================================ */
function InfoItem({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-gray-700 bg-gray-900/40 p-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
      <div className="min-w-0">
        <p className="text-xs text-gray-400">{label}</p>
        <div className="text-sm text-gray-100">{children}</div>
      </div>
    </div>
  );
}

/* ============================================================
   Modal: nova ocorrência
============================================================ */
function NovaOcorrenciaModal({
  show,
  onClose,
  onCriada,
}: {
  show: boolean;
  onClose: () => void;
  onCriada: () => void;
}) {
  const [descricao, setDescricao] = useState("");
  const [localFisico, setLocalFisico] = useState("");
  const [codigosTexto, setCodigosTexto] = useState("");
  const [gerenteAvisado, setGerenteAvisado] = useState(false);
  const [fotos, setFotos] = useState<File[]>([]);
  const [audio, setAudio] = useState<File | null>(null);
  const [fotosKey, setFotosKey] = useState(0);
  const [audioKey, setAudioKey] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [gravando, setGravando] = useState(false);
  const [segundosGravacao, setSegundosGravacao] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const descartarRef = useRef(false);

  const encerrarMic = () => {
    streamRef.current?.getTracks().forEach((faixa) => faixa.stop());
    streamRef.current = null;
    recorderRef.current = null;
  };

  const descartarGravacao = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      descartarRef.current = true;
      recorder.stop();
    }
    encerrarMic();
  };

  useEffect(() => {
    if (!gravando) return;
    const id = window.setInterval(
      () => setSegundosGravacao((s) => s + 1),
      1000,
    );
    return () => window.clearInterval(id);
  }, [gravando]);

  useEffect(
    () => () => {
      descartarRef.current = true;
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          /* ignore */
        }
      }
      streamRef.current?.getTracks().forEach((faixa) => faixa.stop());
      streamRef.current = null;
      recorderRef.current = null;
    },
    [],
  );

  const limpar = () => {
    descartarGravacao();
    setGravando(false);
    setSegundosGravacao(0);
    setDescricao("");
    setLocalFisico("");
    setCodigosTexto("");
    setGerenteAvisado(false);
    setFotos([]);
    setAudio(null);
    setFotosKey((k) => k + 1);
    setAudioKey((k) => k + 1);
    setFeedback(null);
  };

  const fechar = () => {
    if (enviando) return;
    limpar();
    onClose();
  };

  const selecionarFotos = (lista: FileList | null) => {
    const arquivos = Array.from(lista ?? []);
    const invalidas = arquivos.filter(
      (arquivo) => !PHOTO_EXT.includes(extensao(arquivo.name)),
    );
    if (invalidas.length > 0) {
      setFeedback({
        type: "error",
        text: "Foto inválida. Use arquivos jpg, jpeg, png ou webp.",
      });
      setFotos([]);
      setFotosKey((k) => k + 1);
      return;
    }
    setFeedback(null);
    setFotos(arquivos);
  };

  const selecionarAudio = (arquivo: File | null) => {
    if (!arquivo) {
      setAudio(null);
      return;
    }
    if (!AUDIO_EXT.includes(extensao(arquivo.name))) {
      setFeedback({
        type: "error",
        text: "Áudio inválido. Use m4a, mp3, ogg, wav, webm, mp4 ou aac.",
      });
      setAudio(null);
      setAudioKey((k) => k + 1);
      return;
    }
    if (arquivo.size > MAX_AUDIO_BYTES) {
      setFeedback({
        type: "error",
        text: "O áudio deve ter no máximo 25 MB.",
      });
      setAudio(null);
      setAudioKey((k) => k + 1);
      return;
    }
    setFeedback(null);
    descartarGravacao();
    setGravando(false);
    setAudio(arquivo);
  };

  const iniciarGravacao = async () => {
    setFeedback(null);
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setFeedback({
        type: "error",
        text: "Seu navegador não permite gravar áudio. Anexe um arquivo de áudio.",
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const opcoes = ["audio/webm", "audio/mp4", "audio/ogg"];
      const mime = opcoes.find(
        (tipo) =>
          typeof MediaRecorder.isTypeSupported === "function" &&
          MediaRecorder.isTypeSupported(tipo),
      );
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      descartarRef.current = false;

      recorder.ondataavailable = (evento) => {
        if (evento.data.size > 0) chunksRef.current.push(evento.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((faixa) => faixa.stop());
        if (streamRef.current === stream) streamRef.current = null;
        if (recorderRef.current === recorder) recorderRef.current = null;
        setGravando(false);
        const pedacos = chunksRef.current;
        chunksRef.current = [];
        if (descartarRef.current) {
          descartarRef.current = false;
          return;
        }
        const tipo = recorder.mimeType || mime || "audio/webm";
        const extensaoGravacao = tipo.includes("mp4")
          ? "m4a"
          : tipo.includes("ogg")
            ? "ogg"
            : "webm";
        if (pedacos.length === 0) {
          setFeedback({
            type: "error",
            text: "Não foi possível capturar o áudio. Tente gravar de novo.",
          });
          return;
        }
        const arquivo = new File(
          pedacos,
          `gravacao-${dayjs().format("YYYYMMDD-HHmmss")}.${extensaoGravacao}`,
          { type: tipo },
        );
        if (arquivo.size > MAX_AUDIO_BYTES) {
          setFeedback({
            type: "error",
            text: "O áudio deve ter no máximo 25 MB.",
          });
          return;
        }
        setAudio(arquivo);
        setAudioKey((k) => k + 1);
      };

      streamRef.current = stream;
      recorderRef.current = recorder;
      setAudio(null);
      setAudioKey((k) => k + 1);
      setSegundosGravacao(0);
      recorder.start();
      setGravando(true);
    } catch {
      setGravando(false);
      encerrarMic();
      setFeedback({
        type: "error",
        text: "Não foi possível usar o microfone. Verifique a permissão de áudio do navegador.",
      });
    }
  };

  const pararGravacao = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
  };

  const enviar = async () => {
    setFeedback(null);
    if (!descricao.trim() && !audio) {
      setFeedback({
        type: "error",
        text: "Escreva uma descrição ou anexe um áudio (pelo menos um dos dois).",
      });
      return;
    }

    const codigos = Array.from(
      new Set(
        codigosTexto
          .split(/[\s,;]+/)
          .map((c) => c.trim())
          .filter(Boolean),
      ),
    );

    const form = new FormData();
    if (descricao.trim()) form.append("description", descricao.trim());
    if (audio) form.append("audio", audio);
    fotos.forEach((foto) => form.append("files", foto));
    codigos.forEach((codigo) => form.append("product_codes", codigo));
    if (localFisico.trim()) form.append("storage_location", localFisico.trim());
    form.append("manager_notified", gerenteAvisado ? "true" : "false");

    setEnviando(true);
    try {
      await api.post("/stock-occurrences/", form);
      setEnviando(false);
      limpar();
      onCriada();
      onClose();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiError(err, "Não foi possível salvar a ocorrência."),
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal
      show={show}
      onClose={fechar}
      size="3xl"
      className="max-h-[90vh] overflow-y-auto"
    >
      <ModalHeader>Nova ocorrência</ModalHeader>
      <ModalBody className="dark:bg-gray-800">
        <div className="space-y-4">
          <div>
            <Label htmlFor="occ-local" className="text-white">
              Local físico
            </Label>
            <TextInput
              id="occ-local"
              className="mt-1"
              placeholder="Ex.: Depósito, Câmara fria"
              value={localFisico}
              onChange={(e) => setLocalFisico(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="occ-descricao" className="text-white">
              Descrição
            </Label>
            <Textarea
              id="occ-descricao"
              className="mt-1"
              rows={4}
              placeholder="Descreva o que aconteceu. Ex.: Palete molhado na câmara fria."
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
            <p className="mt-1 text-xs text-gray-400">
              A descrição ou o áudio é obrigatório. Se enviar os dois, ambos
              ficam salvos.
            </p>
          </div>

          <div>
            <Label htmlFor="occ-codigos" className="text-white">
              Códigos dos produtos (opcional)
            </Label>
            <Textarea
              id="occ-codigos"
              className="mt-1"
              rows={3}
              placeholder={"1234\n9999"}
              value={codigosTexto}
              onChange={(e) => setCodigosTexto(e.target.value)}
            />
            <p className="mt-1 text-xs text-gray-400">
              Um código por linha (ou separados por vírgula/espaço). Código não
              cadastrado também é aceito.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="occ-fotos" className="text-white">
                Fotos (opcional)
              </Label>
              <TextInput
                key={fotosKey}
                id="occ-fotos"
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,image/*"
                className="mt-1"
                onChange={(e) => selecionarFotos(e.target.files)}
              />
              <p className="mt-1 text-xs text-gray-400">
                JPG, JPEG, PNG ou WEBP. Pode escolher várias.
              </p>
              {fotos.length > 0 && (
                <p className="mt-1 text-xs text-blue-300">
                  {fotos.length} foto(s) selecionada(s).
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="occ-audio" className="text-white">
                Áudio (opcional)
              </Label>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {gravando ? (
                  <>
                    <Button
                      size="sm"
                      color="failure"
                      onClick={pararGravacao}
                      disabled={enviando}
                    >
                      <Square className="mr-1 h-3.5 w-3.5" />
                      Parar gravação
                    </Button>
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-red-300">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                      {formatarDuracao(segundosGravacao)}
                    </span>
                  </>
                ) : (
                  <Button
                    size="sm"
                    color="blue"
                    onClick={iniciarGravacao}
                    disabled={enviando}
                  >
                    <Mic className="mr-1 h-3.5 w-3.5" />
                    Gravar áudio
                  </Button>
                )}
              </div>
              <TextInput
                key={audioKey}
                id="occ-audio"
                type="file"
                accept=".m4a,.mp3,.ogg,.wav,.webm,.mp4,.aac,audio/*"
                className="mt-1"
                disabled={gravando || enviando}
                onChange={(e) => selecionarAudio(e.target.files?.[0] ?? null)}
              />
              <p className="mt-1 text-xs text-gray-400">
                Grave pelo microfone ou anexe M4A, MP3, OGG, WAV, WEBM, MP4 ou
                AAC. Até 25 MB.
              </p>
              {gravando && (
                <p className="mt-1 text-xs text-red-300">
                  Gravando pelo microfone... Clique em "Parar gravação" ao
                  terminar.
                </p>
              )}
              {audio && (
                <p className="mt-1 text-xs text-blue-300">{audio.name}</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-gray-700 bg-gray-900/40 p-3">
            <Checkbox
              id="occ-avisado"
              checked={gerenteAvisado}
              onChange={(e) => setGerenteAvisado(e.target.checked)}
            />
            <label
              htmlFor="occ-avisado"
              className="text-sm text-gray-100 select-none"
            >
              O encarregado/gerente foi avisado
            </label>
          </div>

          <p className="text-xs text-gray-400">
            O horário, o usuário e a filial são preenchidos automaticamente pelo
            sistema. Se houver áudio, a transcrição é feita depois de salvar e
            pode levar alguns segundos.
          </p>

          {feedback && (
            <Alert color={feedback.type === "success" ? "success" : "failure"}>
              {feedback.text}
            </Alert>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button color="green" onClick={enviar} disabled={enviando}>
          {enviando ? (
            <>
              <Spinner size="sm" className="mr-2" />
              Salvando e transcrevendo...
            </>
          ) : (
            "Salvar ocorrência"
          )}
        </Button>
        <Button color="gray" onClick={fechar} disabled={enviando}>
          Cancelar
        </Button>
      </ModalFooter>
    </Modal>
  );
}

/* ============================================================
   Modal: detalhes
============================================================ */
function DetalheModal({
  ocorrenciaId,
  onClose,
  nomeFilial,
}: {
  ocorrenciaId: number | null;
  onClose: () => void;
  nomeFilial: (id: number) => string;
}) {
  const [detalhe, setDetalhe] = useState<StockOccurrence | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async (id: number) => {
    setCarregando(true);
    setErro(null);
    try {
      const res = await api.get<StockOccurrence>(`/stock-occurrences/${id}`);
      setDetalhe(res.data);
    } catch (err) {
      setDetalhe(null);
      setErro(getApiError(err, "Não foi possível carregar a ocorrência."));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (ocorrenciaId === null) {
      setDetalhe(null);
      setErro(null);
      return;
    }
    carregar(ocorrenciaId);
  }, [ocorrenciaId, carregar]);

  const audioSrc = useProtectedUrl(detalhe?.audio_url);

  return (
    <Modal
      show={ocorrenciaId !== null}
      onClose={onClose}
      size="4xl"
      className="max-h-[90vh] overflow-y-auto"
    >
      <ModalHeader>Ocorrência #{ocorrenciaId}</ModalHeader>
      <ModalBody className="dark:bg-gray-800">
        {carregando ? (
          <div className="flex justify-center py-10">
            <Spinner size="xl" />
          </div>
        ) : erro ? (
          <Alert color="failure">{erro}</Alert>
        ) : detalhe ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <InfoItem icon={CalendarDays} label="Data e hora">
                {formatarDataHora(detalhe.created_at)}
              </InfoItem>
              <InfoItem icon={MapPin} label="Local físico">
                {detalhe.storage_location || "—"}
              </InfoItem>
              <InfoItem icon={Package} label="Filial">
                {nomeFilial(detalhe.local)}
              </InfoItem>
              <InfoItem icon={ClipboardList} label="Registrado por">
                {detalhe.user_name}
              </InfoItem>
            </div>

            <div>
              <p className="mb-1 text-xs text-gray-400">Gerente avisado</p>
              <Badge color={detalhe.manager_notified ? "success" : "gray"}>
                {detalhe.manager_notified ? "Sim" : "Não"}
              </Badge>
            </div>

            <div>
              <p className="mb-1 text-sm font-semibold text-white">Descrição</p>
              <p className="rounded-lg border border-gray-700 bg-gray-900/40 p-3 text-sm whitespace-pre-wrap text-gray-100">
                {detalhe.description || "Sem descrição escrita."}
              </p>
            </div>

            <div>
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-white">
                <Package className="h-4 w-4 text-blue-300" />
                Produtos ({detalhe.products.length})
              </p>
              {detalhe.products.length === 0 ? (
                <p className="text-sm text-gray-400">
                  Nenhum produto informado.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-gray-700">
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableHeadCell>Código</TableHeadCell>
                        <TableHeadCell>Produto</TableHeadCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {detalhe.products.map((produto) => (
                        <TableRow key={produto.id}>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {produto.product_code}
                          </TableCell>
                          <TableCell>
                            {produto.product_name ?? "Não cadastrado"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>

            <div>
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-white">
                <Camera className="h-4 w-4 text-blue-300" />
                Fotos ({detalhe.photos.length})
              </p>
              {detalhe.photos.length === 0 ? (
                <p className="text-sm text-gray-400">Nenhuma foto anexada.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {detalhe.photos.map((foto) =>
                    foto.url ? (
                      <button
                        key={foto.id}
                        type="button"
                        onClick={() =>
                          void openProtectedFile(foto.url as string).catch(
                            () => undefined,
                          )
                        }
                        className="block overflow-hidden rounded-lg border border-gray-700 text-left"
                      >
                        <ProtectedImage
                          path={foto.url}
                          alt={foto.filename}
                          className="h-32 w-full object-cover sm:h-40"
                        />
                      </button>
                    ) : null,
                  )}
                </div>
              )}
            </div>

            <div>
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-white">
                <Mic className="h-4 w-4 text-blue-300" />
                Áudio e transcrição
                <Badge
                  color={corStatus(detalhe.transcription_status)}
                  className="ml-1"
                >
                  {STATUS_TRANSCRICAO[detalhe.transcription_status] ??
                    detalhe.transcription_status}
                </Badge>
              </p>

              {audioSrc || detalhe.transcription_status !== "sem_audio" ? (
                <div className="space-y-2 rounded-lg border border-gray-700 bg-gray-900/40 p-3">
                  {audioSrc && (
                    <audio controls src={audioSrc} className="w-full" />
                  )}
                  {!audioSrc && detalhe.transcription_status === "ok" && (
                    <p className="text-xs text-gray-400">
                      O áudio original foi removido após a transcrição.
                    </p>
                  )}
                  {detalhe.transcription_status === "pendente" && (
                    <p className="text-sm text-amber-300">
                      A transcrição ainda está em andamento. Feche e abra de
                      novo em alguns instantes.
                    </p>
                  )}
                  {detalhe.transcription_status === "ok" &&
                    detalhe.audio_transcription && (
                      <div>
                        <p className="mb-1 flex items-center gap-1 text-xs text-gray-400">
                          <Volume2 className="h-3.5 w-3.5" />
                          Transcrição
                        </p>
                        <p className="text-sm whitespace-pre-wrap text-gray-100">
                          {detalhe.audio_transcription}
                        </p>
                      </div>
                    )}
                  {detalhe.transcription_status === "erro" && (
                    <p className="text-sm text-red-300">
                      Não foi possível transcrever este áudio. O relatório
                      continua salvo com o áudio.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-400">Sem áudio anexado.</p>
              )}
            </div>
          </div>
        ) : null}
      </ModalBody>
      <ModalFooter>
        {ocorrenciaId !== null && (
          <Button
            color="gray"
            onClick={() => carregar(ocorrenciaId)}
            disabled={carregando}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Atualizar
          </Button>
        )}
        <Button color="gray" onClick={onClose}>
          Fechar
        </Button>
      </ModalFooter>
    </Modal>
  );
}

/* ============================================================
   Página
============================================================ */
export default function OcorrenciasPage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = Boolean(user?.admin);

  const [filtros, setFiltros] = useState<Filtros>(criarFiltrosPadrao);
  const [aplicados, setAplicados] = useState<Filtros>(criarFiltrosPadrao);
  const [ocorrencias, setOcorrencias] = useState<StockOccurrence[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [pagina, setPagina] = useState(1);
  const [locais, setLocais] = useState<LocalOption[]>([]);
  const [usuarios, setUsuarios] = useState<UserOption[]>([]);
  const [modalNova, setModalNova] = useState(false);
  const [detalheId, setDetalheId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    api
      .get<LocalOption[]>("/local/")
      .then((res) => setLocais(Array.isArray(res.data) ? res.data : []))
      .catch((err) => console.error("Erro ao carregar filiais:", err));

    if (isAdmin) {
      api
        .get<UserOption[]>("/admin/users", { params: { limit: 500 } })
        .then((res) => setUsuarios(Array.isArray(res.data) ? res.data : []))
        .catch((err) => console.error("Erro ao carregar usuários:", err));
    }
  }, [isAdmin]);

  const buscar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const params: Record<string, string | number> = {};
      if (aplicados.dataInicial) params.start_date = aplicados.dataInicial;
      if (aplicados.dataFinal) params.end_date = aplicados.dataFinal;
      if (isAdmin && aplicados.localId)
        params.local_id = Number(aplicados.localId);
      if (isAdmin && aplicados.userId)
        params.user_id = Number(aplicados.userId);

      const res = await api.get<StockOccurrence[]>("/stock-occurrences/", {
        params,
      });
      setOcorrencias(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setOcorrencias([]);
      setErro(getApiError(err, "Não foi possível carregar as ocorrências."));
    } finally {
      setCarregando(false);
    }
  }, [aplicados, isAdmin]);

  useEffect(() => {
    buscar();
  }, [buscar]);

  useEffect(() => {
    setPagina(1);
  }, [aplicados]);

  const nomeFilial = useCallback(
    (id: number) => {
      const local = locais.find((l) => l.id === id);
      return local ? `${local.id} - ${local.name}` : String(id);
    },
    [locais],
  );

  const aplicarFiltros = () => {
    if (
      filtros.dataInicial &&
      filtros.dataFinal &&
      filtros.dataInicial > filtros.dataFinal
    ) {
      setErro("A data inicial não pode ser maior que a data final.");
      return;
    }
    setFeedback(null);
    setAplicados({ ...filtros });
  };

  const limparFiltros = () => {
    const padrao = criarFiltrosPadrao();
    setFiltros(padrao);
    setAplicados(padrao);
    setFeedback(null);
  };

  const totalPaginas = Math.max(
    1,
    Math.ceil(ocorrencias.length / ITENS_POR_PAGINA),
  );

  useEffect(() => {
    if (pagina > totalPaginas) setPagina(totalPaginas);
  }, [pagina, totalPaginas]);

  const ocorrenciasPagina = useMemo(() => {
    const inicio = (pagina - 1) * ITENS_POR_PAGINA;
    return ocorrencias.slice(inicio, inicio + ITENS_POR_PAGINA);
  }, [ocorrencias, pagina]);

  const aoCriar = () => {
    setFeedback({
      type: "success",
      text: "Ocorrência registrada com sucesso.",
    });
    buscar();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-2 py-4 sm:px-5">
      <header className="rounded-2xl border border-gray-700 bg-gradient-to-br from-gray-800 to-gray-900 p-5 shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
              <ClipboardList className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-blue-300 uppercase">
                Estoque
              </p>
              <h1 className="text-2xl font-bold text-white">Ocorrências</h1>
              <p className="mt-1 max-w-2xl text-sm text-gray-300">
                Registre problemas encontrados no estoque, com fotos, produtos e
                descrição escrita ou em áudio.
              </p>
            </div>
          </div>
          <Button color="green" onClick={() => setModalNova(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nova ocorrência
          </Button>
        </div>
      </header>

      {/* Filtros */}
      <Card className="border border-gray-700 bg-gray-800 shadow-lg">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="filtro-inicial" className="text-white">
              Data inicial
            </Label>
            <TextInput
              id="filtro-inicial"
              type="date"
              className="mt-1"
              value={filtros.dataInicial}
              onChange={(e) =>
                setFiltros({ ...filtros, dataInicial: e.target.value })
              }
            />
          </div>
          <div>
            <Label htmlFor="filtro-final" className="text-white">
              Data final
            </Label>
            <TextInput
              id="filtro-final"
              type="date"
              className="mt-1"
              value={filtros.dataFinal}
              onChange={(e) =>
                setFiltros({ ...filtros, dataFinal: e.target.value })
              }
            />
          </div>
          {isAdmin && (
            <>
              <div>
                <Label htmlFor="filtro-filial" className="text-white">
                  Filial
                </Label>
                <Select
                  id="filtro-filial"
                  className="mt-1"
                  value={filtros.localId}
                  onChange={(e) =>
                    setFiltros({ ...filtros, localId: e.target.value })
                  }
                >
                  <option value="">Todas</option>
                  {locais.map((local) => (
                    <option key={local.id} value={local.id}>
                      {local.id} - {local.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="filtro-usuario" className="text-white">
                  Usuário
                </Label>
                <Select
                  id="filtro-usuario"
                  className="mt-1"
                  value={filtros.userId}
                  onChange={(e) =>
                    setFiltros({ ...filtros, userId: e.target.value })
                  }
                >
                  <option value="">Todos</option>
                  {usuarios.map((usuario) => (
                    <option key={usuario.id} value={usuario.id}>
                      {usuario.name}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button color="blue" size="sm" onClick={aplicarFiltros}>
            <Search className="mr-2 h-4 w-4" />
            Filtrar
          </Button>
          <Button color="gray" size="sm" onClick={limparFiltros}>
            <X className="mr-2 h-4 w-4" />
            Limpar
          </Button>
          <Button color="gray" size="sm" onClick={buscar} disabled={carregando}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Atualizar
          </Button>
          <span className="ml-auto text-sm text-gray-300">
            {ocorrencias.length} ocorrência(s)
          </span>
        </div>
      </Card>

      {feedback && (
        <Alert color={feedback.type === "success" ? "success" : "failure"}>
          {feedback.text}
        </Alert>
      )}
      {erro && <Alert color="failure">{erro}</Alert>}

      {carregando ? (
        <div className="flex justify-center py-12">
          <Spinner size="xl" />
        </div>
      ) : ocorrencias.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-600 bg-gray-900/30 p-8 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-gray-400" />
          <p className="mt-3 font-semibold text-white">
            Nenhuma ocorrência encontrada
          </p>
          <p className="mt-1 text-sm text-gray-400">
            Ajuste o período ou registre uma nova ocorrência.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {ocorrenciasPagina.map((ocorrencia) => {
              const primeiraFoto = ocorrencia.photos[0];
              const fotoSrc = primeiraFoto?.url ?? null;
              return (
                <Card
                  key={ocorrencia.id}
                  className="border border-gray-700 bg-gray-800 shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-gray-400">
                          #{ocorrencia.id}
                        </span>
                        <Badge color="blue">
                          {formatarDataHora(ocorrencia.created_at)}
                        </Badge>
                        <Badge
                          color={
                            ocorrencia.manager_notified ? "success" : "gray"
                          }
                        >
                          <Bell className="mr-1 h-3 w-3" />
                          {ocorrencia.manager_notified
                            ? "Gerente avisado"
                            : "Gerente não avisado"}
                        </Badge>
                      </div>
                      <p className="mt-2 line-clamp-3 text-sm text-gray-100">
                        {ocorrencia.description || "Sem descrição escrita."}
                      </p>
                    </div>
                    {fotoSrc && primeiraFoto && (
                      <ProtectedImage
                        path={fotoSrc}
                        alt={primeiraFoto.filename}
                        className="h-16 w-16 shrink-0 rounded-lg border border-gray-700 object-cover"
                      />
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-300">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-blue-300" />
                      {ocorrencia.storage_location || "Local não informado"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Package className="h-3.5 w-3.5 text-blue-300" />
                      {ocorrencia.products.length} produto(s)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ImageIcon className="h-3.5 w-3.5 text-blue-300" />
                      {ocorrencia.photos.length} foto(s)
                    </span>
                    {(ocorrencia.audio_url ||
                      ocorrencia.transcription_status !== "sem_audio") && (
                      <span className="inline-flex items-center gap-1">
                        <Mic className="h-3.5 w-3.5 text-blue-300" />
                        {STATUS_TRANSCRICAO[ocorrencia.transcription_status] ??
                          ocorrencia.transcription_status}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-700 pt-3 text-xs text-gray-400">
                    <span>
                      {ocorrencia.user_name} • {nomeFilial(ocorrencia.local)}
                    </span>
                    <Button
                      size="xs"
                      color="gray"
                      onClick={() => setDetalheId(ocorrencia.id)}
                    >
                      <Eye className="mr-1 h-4 w-4" />
                      Ver detalhes
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="flex justify-center">
            <Pagination
              currentPage={pagina}
              totalPages={totalPaginas}
              onPageChange={setPagina}
              showIcons
            />
          </div>
        </>
      )}

      <NovaOcorrenciaModal
        show={modalNova}
        onClose={() => setModalNova(false)}
        onCriada={aoCriar}
      />

      <DetalheModal
        ocorrenciaId={detalheId}
        onClose={() => setDetalheId(null)}
        nomeFilial={nomeFilial}
      />
    </div>
  );
}
