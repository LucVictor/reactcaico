import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import {
  Badge,
  Button,
  Card,
  Select,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadCell,
  TableRow,
} from "flowbite-react";
import {
  HiCalendar,
  HiCheckCircle,
  HiChevronDown,
  HiChevronUp,
  HiClock,
  HiDownload,
  HiExclamationCircle,
  HiLightningBolt,
  HiOfficeBuilding,
  HiRefresh,
  HiShieldCheck,
  HiUserGroup,
} from "react-icons/hi";
import { saveAs } from "file-saver";
import api from "../../../api";

dayjs.locale("pt-br");

interface Loja {
  id: number;
  name: string;
}

interface RankPointRead {
  id: number;
  descricao: string;
  data: string | null;
  product_code: string;
  action_id: number | null;
  regra: string;
  ponto_base: number;
  fator_esforco: number;
  ponto_original_sem_boost: number;
  boost_atraso_pct: number;
  boost_dias_pct: number;
  ponto_final: number;
  descricao_boost: string;
  calculo: string;
}

interface RankWeekBoost {
  vigente: boolean;
  inicio: string;
  fim: string;
  sexta_referencia: string | null;
  boost_atraso: number;
  congelado_em: string | null;
  pontos_semana: number;
  total_semana: number;
}

interface RankBoostUser {
  user_id: number;
  nome: string;
  local_id: number;
  posicao: number;
  total: number;
  total_sem_boost: number;
  boost_atraso_atual: number;
  boost_dias_atual: number;
  categorias_ontem: string[] | number;
  multiplicador_atual: number;
  multiplicador_dias_atual: number;
  pontos: RankPointRead[];
  semana?: RankWeekBoost;
}

interface RankRuleDescription {
  acao: string;
  valor_base: number;
  fator: string;
  janela_dias: number;
  descricao: string;
}

interface RankBoostResponse {
  month: string;
  local_id: number | null;
  branch_code: number | null;
  usuarios_ativos: number;
  calculado_em: string;
  boost_atraso_vigente: string | null;
  regras: RankRuleDescription[] | Record<string, string>;
  usuarios: RankBoostUser[];
}

type StatusPonto = "ok" | "divergencia" | "legado";
type StatusUsuario = "ok" | "divergencia" | "sem-pontos";

interface PontoVerificado extends RankPointRead {
  status: StatusPonto;
  motivos: string[];
  recalculado: number | null;
}

interface VerificacaoUsuario {
  status: StatusUsuario;
  motivos: string[];
  pontos: PontoVerificado[];
  divergentes: PontoVerificado[];
}

const CATEGORIAS_VALIDAS = [
  "conferencia",
  "vencimento",
  "recebimento",
  "task",
  "avaria",
];

const ALIAS_CATEGORIA: Record<string, string> = {
  "criar conferência": "conferencia",
  "criar conferencia": "conferencia",
  conferência: "conferencia",
  conferencia: "conferencia",
  "criar vencimento": "vencimento",
  "editar vencimento": "vencimento",
  vencimento: "vencimento",
  "criar recebimento": "recebimento",
  recebimento: "recebimento",
  "concluir task": "task",
  "conferir produto na task": "task",
  task: "task",
  tarefa: "task",
  "criar avaria": "avaria",
  avaria: "avaria",
};

const NOME_CATEGORIA: Record<string, string> = {
  conferencia: "Conferência",
  vencimento: "Vencimento",
  recebimento: "Recebimento",
  task: "Tarefa",
  avaria: "Avaria",
};

function numero(valor: number, casas = 2) {
  return (Number(valor) || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: casas,
  });
}

function pontos(valor: number) {
  return (Number(valor) || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

function arredondar(valor: number, casas: number) {
  const fator = 10 ** casas;
  return Math.round((valor + 1e-9) * fator) / fator;
}

function formatarData(valor: string | null | undefined, formato: string) {
  if (!valor) return "—";
  const data = dayjs(valor);
  return data.isValid() ? data.format(formato) : "—";
}

function formatarMultiplicador(valor: number) {
  return (Number(valor) || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function normalizarCategorias(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const resultado = new Set<string>();
  raw.forEach((item) => {
    const chave = String(item ?? "")
      .trim()
      .toLowerCase();
    const mapeada = ALIAS_CATEGORIA[chave] ?? chave;
    if (CATEGORIAS_VALIDAS.includes(mapeada)) resultado.add(mapeada);
  });
  return Array.from(resultado);
}

function verificarPonto(ponto: RankPointRead): PontoVerificado {
  const motivos: string[] = [];

  if (ponto.regra !== "v1.2") {
    return { ...ponto, status: "legado", motivos, recalculado: null };
  }

  const base = Number(ponto.ponto_base) || 0;
  const fator = Number(ponto.fator_esforco) || 0;
  const atraso = Number(ponto.boost_atraso_pct) || 0;
  const dias = Number(ponto.boost_dias_pct) || 0;
  const original = Number(ponto.ponto_original_sem_boost) || 0;
  const final = Number(ponto.ponto_final) || 0;

  if (![1, 1.25, 1.5].includes(fator)) {
    motivos.push(`Fator de esforço fora das faixas (${numero(fator)}).`);
  }
  if (!Number.isInteger(atraso) || atraso < 0 || atraso > 100) {
    motivos.push(`Boost de atraso fora de 0–100% (${numero(atraso)}%).`);
  }
  if (![0, 6, 8, 10].includes(dias)) {
    motivos.push(`Boost de dias fora de 0, 6, 8 ou 10% (${numero(dias)}%).`);
  }

  const originalCalculado = arredondar(base * fator, 2);
  if (Math.abs(originalCalculado - original) > 0.011) {
    motivos.push(
      `Ponto sem boost ${numero(original)} difere de base × fator (${numero(originalCalculado)}).`,
    );
  }

  const bruto = base * fator * (1 + atraso / 100) * (1 + dias / 100);
  const recalculado = bruto > 0 ? arredondar(Math.max(bruto, 1), 1) : 0;

  if (Math.abs(recalculado - final) > 0.0501) {
    motivos.push(
      `Valor final ${numero(final)} difere do recalculado ${numero(recalculado)}.`,
    );
  }

  return {
    ...ponto,
    status: motivos.length > 0 ? "divergencia" : "ok",
    motivos,
    recalculado,
  };
}

function verificarUsuario(usuario: RankBoostUser): VerificacaoUsuario {
  const pontosOriginais = usuario.pontos ?? [];
  const pontosVerificados = pontosOriginais.map(verificarPonto);
  const divergentes = pontosVerificados.filter(
    (ponto) => ponto.status === "divergencia",
  );
  const motivos: string[] = [];

  if (divergentes.length > 0) {
    motivos.push(
      `${divergentes.length} ponto${divergentes.length === 1 ? "" : "s"} com cálculo divergente.`,
    );
  }

  const total = Number(usuario.total) || 0;
  const totalSemBoost = Number(usuario.total_sem_boost) || 0;
  const somaFinal = arredondar(
    pontosOriginais.reduce(
      (soma, ponto) => soma + (Number(ponto.ponto_final) || 0),
      0,
    ),
    2,
  );
  const somaSemBoost = arredondar(
    pontosOriginais.reduce(
      (soma, ponto) => soma + (Number(ponto.ponto_original_sem_boost) || 0),
      0,
    ),
    2,
  );

  if (Math.abs(total - somaFinal) > 0.02) {
    motivos.push(
      `Total do mês (${numero(total)}) difere da soma dos pontos finais (${numero(somaFinal)}).`,
    );
  }
  if (Math.abs(totalSemBoost - somaSemBoost) > 0.02) {
    motivos.push(
      `Total sem boost (${numero(totalSemBoost)}) difere da soma dos pontos sem boost (${numero(somaSemBoost)}).`,
    );
  }

  const boostAtraso = Number(usuario.boost_atraso_atual) || 0;
  const boostDias = Number(usuario.boost_dias_atual) || 0;

  if (!Number.isInteger(boostAtraso) || boostAtraso < 0 || boostAtraso > 100) {
    motivos.push(
      `Boost de atraso atual fora de 0–100% (${numero(boostAtraso)}%).`,
    );
  }
  if (![0, 6, 8, 10].includes(boostDias)) {
    motivos.push(
      `Boost de dias atual fora de 0, 6, 8 ou 10% (${numero(boostDias)}%).`,
    );
  }

  if (Array.isArray(usuario.categorias_ontem)) {
    const categorias = normalizarCategorias(usuario.categorias_ontem);
    const listaVazia = usuario.categorias_ontem.length === 0;
    const reconheceuAlguma =
      listaVazia || usuario.categorias_ontem.length === categorias.length;

    if (reconheceuAlguma) {
      const esperado =
        categorias.length >= 3 ? Math.min(categorias.length * 2, 10) : 0;
      if (esperado !== boostDias) {
        motivos.push(
          `Boost de dias (${numero(boostDias)}%) não corresponde às ${categorias.length} categoria(s) de ontem (esperado ${numero(esperado)}%).`,
        );
      }
    }
  }

  if (usuario.semana && Number(usuario.semana.boost_atraso) !== boostAtraso) {
    motivos.push(
      `Boost de atraso atual (${numero(boostAtraso)}%) difere do congelado na semana (${numero(usuario.semana.boost_atraso)}%).`,
    );
  }

  const status: StatusUsuario =
    pontosOriginais.length === 0
      ? "sem-pontos"
      : motivos.length > 0
        ? "divergencia"
        : "ok";

  return { status, motivos, pontos: pontosVerificados, divergentes };
}

const gerarUltimos12Meses = () => {
  const meses: { label: string; value: string }[] = [];
  const agora = dayjs();
  for (let i = 0; i < 12; i++) {
    const data = agora.subtract(i, "month");
    meses.push({
      label: data.format("MMMM [de] YYYY"),
      value: data.format("YYYY-MM"),
    });
  }
  return meses.reverse();
};

function mensagemDeErro(erro: unknown) {
  const erroTipado = erro as {
    response?: { data?: { detail?: string } };
    message?: string;
  };
  return (
    erroTipado?.response?.data?.detail ||
    erroTipado?.message ||
    "Não foi possível carregar a verificação de boosts."
  );
}

function escaparCsv(valor: unknown) {
  const texto = String(valor ?? "");
  return /[;"\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

function numeroCsv(valor: number, casas = 2) {
  return (Number(valor) || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: casas,
  });
}

export default function AdminRankBoost() {
  const [dados, setDados] = useState<RankBoostResponse | null>(null);
  const [lojas, setLojas] = useState<Loja[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [mesSelecionado, setMesSelecionado] = useState(() =>
    dayjs().format("YYYY-MM"),
  );
  const [filialSelecionada, setFilialSelecionada] = useState("todas");
  const [atualizarEm, setAtualizarEm] = useState(0);
  const [expandidos, setExpandidos] = useState<Record<number, boolean>>({});

  const meses = useMemo(() => gerarUltimos12Meses(), []);

  useEffect(() => {
    api
      .get("/local/")
      .then((resposta) => setLojas(resposta.data || []))
      .catch(() => setLojas([]));
  }, []);

  useEffect(() => {
    let ativo = true;

    async function buscarDados() {
      setCarregando(true);
      setErro(null);

      try {
        const params: Record<string, string | number> = {
          month: mesSelecionado,
        };
        if (filialSelecionada !== "todas") {
          params.local_id = Number(filialSelecionada);
        }

        const resposta = await api.get("/rank/boost", { params });
        if (!ativo) return;

        const dadosResposta = resposta.data as RankBoostResponse;
        setDados(dadosResposta);

        const iniciais: Record<number, boolean> = {};
        (dadosResposta.usuarios ?? []).forEach((usuario) => {
          if (verificarUsuario(usuario).status === "divergencia") {
            iniciais[usuario.user_id] = true;
          }
        });
        setExpandidos(iniciais);
      } catch (error) {
        if (!ativo) return;
        setDados(null);
        setErro(mensagemDeErro(error));
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    buscarDados();
    return () => {
      ativo = false;
    };
  }, [mesSelecionado, filialSelecionada, atualizarEm]);

  const usuariosVerificados = useMemo(() => {
    return (dados?.usuarios ?? []).map((usuario) => ({
      usuario,
      verificacao: verificarUsuario(usuario),
    }));
  }, [dados]);

  const totais = useMemo(() => {
    const comBoost = usuariosVerificados.reduce(
      (soma, item) => soma + (Number(item.usuario.total) || 0),
      0,
    );
    const semBoost = usuariosVerificados.reduce(
      (soma, item) => soma + (Number(item.usuario.total_sem_boost) || 0),
      0,
    );
    const pontosAnalisados = usuariosVerificados.reduce(
      (soma, item) => soma + item.verificacao.pontos.length,
      0,
    );
    const pontosDivergentes = usuariosVerificados.reduce(
      (soma, item) => soma + item.verificacao.divergentes.length,
      0,
    );
    const usuariosComDivergencia = usuariosVerificados.filter(
      (item) => item.verificacao.status === "divergencia",
    ).length;

    return {
      comBoost,
      semBoost,
      ganho: Math.max(0, comBoost - semBoost),
      pontosAnalisados,
      pontosDivergentes,
      usuariosComDivergencia,
    };
  }, [usuariosVerificados]);

  const regras = useMemo(() => {
    if (!dados?.regras) return [];
    if (Array.isArray(dados.regras)) return dados.regras;
    return Object.entries(dados.regras).map(([acao, descricao]) => ({
      acao,
      valor_base: 0,
      fator: "—",
      janela_dias: 0,
      descricao,
    }));
  }, [dados]);

  const alternarExpandido = (userId: number) => {
    setExpandidos((atual) => ({
      ...atual,
      [userId]: !atual[userId],
    }));
  };

  const exportarCsv = () => {
    if (!dados) return;

    const cabecalho = [
      "Usuário",
      "User ID",
      "Filial",
      "Posição",
      "Ponto ID",
      "Data",
      "Descrição",
      "Produto",
      "Action ID",
      "Regra",
      "Ponto base",
      "Fator de esforço",
      "Ponto sem boost",
      "Boost de atraso (%)",
      "Boost de dias (%)",
      "Ponto final",
      "Valor recalculado",
      "Situação",
      "Motivos",
      "Descrição do boost",
      "Cálculo",
    ];

    const linhas: string[] = [];
    usuariosVerificados.forEach(({ usuario, verificacao }) => {
      verificacao.pontos.forEach((ponto) => {
        linhas.push(
          [
            usuario.nome,
            usuario.user_id,
            usuario.local_id,
            usuario.posicao,
            ponto.id,
            ponto.data ? dayjs(ponto.data).format("DD/MM/YYYY HH:mm") : "",
            ponto.descricao,
            ponto.product_code,
            ponto.action_id ?? "",
            ponto.regra,
            numeroCsv(ponto.ponto_base),
            numeroCsv(ponto.fator_esforco),
            numeroCsv(ponto.ponto_original_sem_boost),
            numeroCsv(ponto.boost_atraso_pct),
            numeroCsv(ponto.boost_dias_pct),
            numeroCsv(ponto.ponto_final),
            ponto.recalculado == null ? "" : numeroCsv(ponto.recalculado),
            ponto.status === "ok"
              ? "Confere"
              : ponto.status === "legado"
                ? "Regra antiga (sem boost)"
                : "Divergência",
            ponto.motivos.join(" "),
            ponto.descricao_boost,
            ponto.calculo,
          ]
            .map(escaparCsv)
            .join(";"),
        );
      });
    });

    const csv = `\uFEFF${[cabecalho.join(";"), ...linhas].join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, `verificacao_boosts_${mesSelecionado}.csv`);
  };

  const corStatusUsuario = (status: StatusUsuario) => {
    if (status === "divergencia") return "failure";
    if (status === "sem-pontos") return "gray";
    return "success";
  };

  const textoStatusUsuario = (status: StatusUsuario) => {
    if (status === "divergencia") return "Divergência encontrada";
    if (status === "sem-pontos") return "Sem pontos no mês";
    return "Cálculos conferem";
  };

  return (
    <div className="m-1 mx-auto flex max-w-7xl flex-col gap-6 sm:m-5">
      <Card className="w-full bg-white p-4 shadow-md sm:p-6 dark:bg-gray-800">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <HiShieldCheck className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />
              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl dark:text-white">
                Verificação Completa de Boosts
              </h1>
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Confira ponto a ponto como o boost de atraso, o boost de dias e o
              total do mês foram calculados.
            </p>
          </div>
          {dados?.calculado_em && (
            <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
              <HiClock className="h-4 w-4" />
              Atualizado em{" "}
              {formatarData(dados.calculado_em, "DD/MM/YYYY [às] HH:mm")}
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Mês
            </label>
            <div className="flex items-center gap-2">
              <HiCalendar className="h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" />
              <Select
                value={mesSelecionado}
                onChange={(evento) => setMesSelecionado(evento.target.value)}
                className="w-full"
              >
                {meses.map((mes) => (
                  <option key={mes.value} value={mes.value}>
                    {mes.label.charAt(0).toUpperCase() + mes.label.slice(1)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Filial
            </label>
            <div className="flex items-center gap-2">
              <HiOfficeBuilding className="h-5 w-5 shrink-0 text-gray-500 dark:text-gray-400" />
              <Select
                value={filialSelecionada}
                onChange={(evento) => setFilialSelecionada(evento.target.value)}
                className="w-full"
              >
                <option value="todas">Todas as filiais</option>
                {lojas.map((loja) => (
                  <option key={loja.id} value={String(loja.id)}>
                    {loja.name} (Filial {loja.id})
                  </option>
                ))}
              </Select>
            </div>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
              O filtro limita só a lista de operadores. O boost de atraso é
              global e não muda com a filial.
            </p>
          </div>

          <div className="flex items-end">
            <Button
              color="gray"
              onClick={() => setAtualizarEm((valor) => valor + 1)}
              className="flex w-full items-center justify-center gap-2"
            >
              <HiRefresh className="h-5 w-5" />
              Atualizar
            </Button>
          </div>

          <div className="flex items-end">
            <Button
              color="green"
              onClick={exportarCsv}
              disabled={!dados || usuariosVerificados.length === 0}
              className="flex w-full items-center justify-center gap-2"
            >
              <HiDownload className="h-5 w-5" />
              Exportar CSV
            </Button>
          </div>
        </div>

        {dados?.boost_atraso_vigente && (
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Sexta-feira de referência do boost de atraso:{" "}
            <strong className="text-gray-700 dark:text-gray-200">
              {formatarData(dados.boost_atraso_vigente, "DD/MM/YYYY")}
            </strong>
          </p>
        )}
      </Card>

      {carregando ? (
        <Card className="w-full p-10 text-center shadow-md dark:bg-gray-800">
          <div className="flex flex-col items-center justify-center gap-3">
            <Spinner size="xl" />
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Carregando cálculos dos boosts...
            </p>
          </div>
        </Card>
      ) : erro ? (
        <Card className="w-full border-l-4 border-l-red-500 p-6 shadow-md dark:bg-gray-800">
          <div className="flex items-start gap-3">
            <HiExclamationCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-500" />
            <div>
              <p className="font-semibold text-gray-800 dark:text-white">
                Não foi possível carregar a verificação.
              </p>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                {erro}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4 shadow-md dark:bg-gray-800">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Operadores no mês
                  </p>
                  <p className="mt-1 text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    {dados?.usuarios_ativos ?? 0}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {usuariosVerificados.length} com pontos detalhados
                    {filialSelecionada !== "todas"
                      ? ` (Filial ${filialSelecionada})`
                      : " (todas as filiais)"}
                  </p>
                </div>
                <HiUserGroup className="h-9 w-9 text-indigo-200 dark:text-indigo-700" />
              </div>
            </Card>

            <Card className="p-4 shadow-md dark:bg-gray-800">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Total com boosts
                  </p>
                  <p className="mt-1 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {pontos(totais.comBoost)}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    +{pontos(totais.ganho)} pts vindos de boosts
                  </p>
                </div>
                <HiLightningBolt className="h-9 w-9 text-amber-300 dark:text-amber-600" />
              </div>
            </Card>

            <Card className="p-4 shadow-md dark:bg-gray-800">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Total sem boosts
                  </p>
                  <p className="mt-1 text-3xl font-extrabold text-gray-800 dark:text-white">
                    {pontos(totais.semBoost)}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Soma de base × fator de esforço
                  </p>
                </div>
                <HiShieldCheck className="h-9 w-9 text-gray-200 dark:text-gray-600" />
              </div>
            </Card>

            <Card className="p-4 shadow-md dark:bg-gray-800">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                    Verificação dos cálculos
                  </p>
                  {totais.usuariosComDivergencia > 0 ? (
                    <p className="mt-1 text-xl font-extrabold text-red-600 dark:text-red-400">
                      {totais.usuariosComDivergencia} operador
                      {totais.usuariosComDivergencia === 1 ? "" : "es"} com
                      divergência
                    </p>
                  ) : (
                    <p className="mt-1 flex items-center gap-1 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                      <HiCheckCircle className="h-6 w-6" />
                      Tudo confere
                    </p>
                  )}
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {totais.pontosAnalisados} pontos analisados ·{" "}
                    {totais.pontosDivergentes} com divergência
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {regras.length > 0 && (
            <Card className="w-full bg-white p-4 shadow-md sm:p-6 dark:bg-gray-800">
              <div className="mb-3 flex items-center gap-2">
                <HiLightningBolt className="h-5 w-5 text-amber-500" />
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                  Como o boost é calculado
                </h2>
              </div>

              <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700 dark:bg-gray-700 dark:text-gray-200">
                <p className="font-mono">
                  valor = base × fator × (1 + boost de atraso / 100) × (1 +
                  boost de dias / 100)
                </p>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Arredonda para 1 casa decimal e tem mínimo de 1,0 quando o
                  resultado é maior que zero. Boost de atraso: 0 a 100%,
                  calculado de forma global com todas as filiais juntas na
                  sexta-feira; o líder global fica com 0% e o valor fica
                  congelado até a próxima sexta. O filtro de filial não muda o
                  boost de atraso. Boost de dias: 0%, 6%, 8% ou 10% conforme as
                  categorias pontuadas no dia anterior. Administradores não
                  pontuam e não aparecem no ranking.
                </p>
              </div>

              <div className="mt-4 overflow-x-auto">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeadCell>Ação</TableHeadCell>
                      <TableHeadCell>Base</TableHeadCell>
                      <TableHeadCell>Fator</TableHeadCell>
                      <TableHeadCell>Janela</TableHeadCell>
                      <TableHeadCell>Descrição</TableHeadCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {regras.map((regra) => (
                      <TableRow key={regra.acao}>
                        <TableCell className="font-medium">
                          {regra.acao}
                        </TableCell>
                        <TableCell>{numero(regra.valor_base)}</TableCell>
                        <TableCell className="max-w-xs text-xs">
                          {regra.fator}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          {regra.janela_dias
                            ? `${regra.janela_dias} dia${
                                regra.janela_dias === 1 ? "" : "s"
                              }`
                            : "—"}
                        </TableCell>
                        <TableCell className="max-w-xl text-xs text-gray-600 dark:text-gray-300">
                          {regra.descricao}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}

          {usuariosVerificados.length === 0 ? (
            <Card className="w-full p-10 text-center shadow-md dark:bg-gray-800">
              <p className="text-gray-600 dark:text-gray-300">
                Nenhum operador com pontos neste mês
                {filialSelecionada !== "todas"
                  ? ` na filial ${filialSelecionada}`
                  : ""}
                .
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {usuariosVerificados.map(({ usuario, verificacao }) => {
                const aberto = Boolean(expandidos[usuario.user_id]);
                const categorias = normalizarCategorias(
                  usuario.categorias_ontem,
                );
                const boostAtraso = Number(usuario.boost_atraso_atual) || 0;
                const boostDias = Number(usuario.boost_dias_atual) || 0;
                const multiplicadorAtraso = 1 + boostAtraso / 100;
                const multiplicadorDias = 1 + boostDias / 100;
                const multiplicadorTotal =
                  Number(usuario.multiplicador_atual) ||
                  0 ||
                  multiplicadorAtraso * multiplicadorDias;
                const ganhoUsuario = Math.max(
                  0,
                  (Number(usuario.total) || 0) -
                    (Number(usuario.total_sem_boost) || 0),
                );
                const semana = usuario.semana;
                const borda =
                  verificacao.status === "divergencia"
                    ? "border-l-4 border-l-red-500"
                    : verificacao.status === "ok"
                      ? "border-l-4 border-l-emerald-500"
                      : "border-l-4 border-l-gray-300 dark:border-l-gray-600";

                return (
                  <Card
                    key={usuario.user_id}
                    className={`w-full p-4 shadow-md sm:p-6 dark:bg-gray-800 ${borda}`}
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200">
                          #{usuario.posicao}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                              {usuario.nome}
                            </h2>
                            <Badge color="gray" size="sm">
                              Filial {usuario.local_id}
                            </Badge>
                          </div>
                          <p className="mt-1 text-2xl font-extrabold text-gray-900 dark:text-white">
                            {pontos(usuario.total)} pts
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Sem boost: {pontos(usuario.total_sem_boost)} pts ·
                            Ganho com boosts: +{pontos(ganhoUsuario)} pts
                          </p>
                        </div>
                      </div>

                      <Badge
                        color={corStatusUsuario(verificacao.status)}
                        size="sm"
                        className="w-fit"
                      >
                        {textoStatusUsuario(verificacao.status)}
                      </Badge>
                    </div>

                    {verificacao.motivos.length > 0 && (
                      <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-200">
                        <div className="flex items-start gap-2">
                          <HiExclamationCircle className="mt-0.5 h-5 w-5 shrink-0" />
                          <div>
                            <p className="font-semibold">
                              Pontos para conferir
                            </p>
                            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                              {verificacao.motivos.map((motivo, indice) => (
                                <li key={indice}>{motivo}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                      <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-900/20">
                        <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-300">
                          Boost de atraso
                        </p>
                        <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-300">
                          +{numero(boostAtraso)}%
                        </p>
                        <p className="text-xs text-gray-600 dark:text-gray-300">
                          Multiplicador ×
                          {formatarMultiplicador(multiplicadorAtraso)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-900/20">
                        <p className="text-xs font-semibold tracking-wide text-emerald-700 uppercase dark:text-emerald-300">
                          Boost de dias
                        </p>
                        <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-300">
                          +{numero(boostDias)}%
                        </p>
                        <p className="text-xs text-gray-600 dark:text-gray-300">
                          Multiplicador ×
                          {formatarMultiplicador(multiplicadorDias)}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {categorias.length > 0 ? (
                            categorias.map((categoria) => (
                              <span
                                key={categoria}
                                className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                              >
                                {NOME_CATEGORIA[categoria] ?? categoria}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-gray-500 dark:text-gray-400">
                              Nenhuma categoria pontuada ontem.
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                          {categorias.length >= 3
                            ? "Meta de 3 categorias ontem atingida."
                            : `Faltam ${3 - categorias.length} categoria${
                                3 - categorias.length === 1 ? "" : "s"
                              } para liberar o boost.`}
                        </p>
                      </div>

                      <div className="rounded-xl bg-indigo-50 p-3 dark:bg-indigo-900/20">
                        <p className="text-xs font-semibold tracking-wide text-indigo-700 uppercase dark:text-indigo-300">
                          Boost total atual
                        </p>
                        <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-300">
                          ×{formatarMultiplicador(multiplicadorTotal)}
                        </p>
                        <p className="text-xs text-gray-600 dark:text-gray-300">
                          Vale para os próximos pontos do operador.
                        </p>
                      </div>
                    </div>

                    {semana && (
                      <div className="mt-3 rounded-xl border border-gray-200 p-3 text-xs dark:border-gray-700">
                        <div className="flex flex-wrap items-center gap-2">
                          <HiCalendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                          <span className="font-semibold text-gray-800 dark:text-white">
                            Semana do boost
                          </span>
                          <Badge
                            color={semana.vigente ? "success" : "gray"}
                            size="sm"
                          >
                            {semana.vigente ? "Vigente" : "Virada de mês"}
                          </Badge>
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-gray-600 sm:grid-cols-2 lg:grid-cols-4 dark:text-gray-300">
                          <p>
                            <span className="text-gray-500 dark:text-gray-400">
                              Período:
                            </span>{" "}
                            {formatarData(semana.inicio, "DD/MM/YYYY")} a{" "}
                            {formatarData(semana.fim, "DD/MM/YYYY")}
                          </p>
                          <p>
                            <span className="text-gray-500 dark:text-gray-400">
                              Sexta de referência:
                            </span>{" "}
                            {formatarData(
                              semana.sexta_referencia,
                              "DD/MM/YYYY",
                            )}
                          </p>
                          <p>
                            <span className="text-gray-500 dark:text-gray-400">
                              Congelado em:
                            </span>{" "}
                            {formatarData(
                              semana.congelado_em,
                              "DD/MM/YYYY HH:mm",
                            )}
                          </p>
                          <p>
                            <span className="text-gray-500 dark:text-gray-400">
                              Pontos na semana:
                            </span>{" "}
                            {semana.pontos_semana} (
                            {pontos(semana.total_semana)} pts)
                          </p>
                        </div>
                        {!semana.vigente && (
                          <p className="mt-2 text-gray-500 dark:text-gray-400">
                            Na virada do mês o boost de atraso zera.
                          </p>
                        )}
                      </div>
                    )}

                    <div className="mt-4">
                      <Button
                        size="sm"
                        color="gray"
                        onClick={() => alternarExpandido(usuario.user_id)}
                        className="flex items-center gap-1"
                      >
                        {aberto ? (
                          <HiChevronUp className="h-4 w-4" />
                        ) : (
                          <HiChevronDown className="h-4 w-4" />
                        )}
                        {aberto
                          ? "Ocultar pontos e cálculos"
                          : `Ver pontos e cálculos (${verificacao.pontos.length})`}
                      </Button>
                    </div>

                    {aberto && (
                      <div className="mt-3 overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
                        {verificacao.pontos.length === 0 ? (
                          <p className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                            Este operador não tem pontos neste mês.
                          </p>
                        ) : (
                          <Table className="min-w-[1150px]">
                            <TableHead>
                              <TableRow>
                                <TableHeadCell>Data</TableHeadCell>
                                <TableHeadCell>Ponto</TableHeadCell>
                                <TableHeadCell>Produto</TableHeadCell>
                                <TableHeadCell>Base</TableHeadCell>
                                <TableHeadCell>Fator</TableHeadCell>
                                <TableHeadCell>Sem boost</TableHeadCell>
                                <TableHeadCell>Atraso</TableHeadCell>
                                <TableHeadCell>Dias</TableHeadCell>
                                <TableHeadCell>Final</TableHeadCell>
                                <TableHeadCell>Cálculo</TableHeadCell>
                                <TableHeadCell>Situação</TableHeadCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {verificacao.pontos.map((ponto) => (
                                <TableRow
                                  key={ponto.id}
                                  className={
                                    ponto.status === "divergencia"
                                      ? "bg-red-50 dark:bg-red-900/20"
                                      : undefined
                                  }
                                >
                                  <TableCell className="text-xs whitespace-nowrap">
                                    {formatarData(
                                      ponto.data,
                                      "DD/MM/YYYY HH:mm",
                                    )}
                                  </TableCell>
                                  <TableCell className="min-w-[220px]">
                                    <p className="text-xs font-medium text-gray-800 dark:text-white">
                                      {ponto.descricao}
                                    </p>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                      Ponto #{ponto.id} · regra {ponto.regra}
                                    </p>
                                  </TableCell>
                                  <TableCell className="text-xs whitespace-nowrap">
                                    {ponto.product_code || "Geral"}
                                    {ponto.action_id != null && (
                                      <span className="block text-[11px] text-gray-500 dark:text-gray-400">
                                        Ação #{ponto.action_id}
                                      </span>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-xs whitespace-nowrap">
                                    {numero(ponto.ponto_base)}
                                  </TableCell>
                                  <TableCell className="text-xs whitespace-nowrap">
                                    ×{numero(ponto.fator_esforco)}
                                  </TableCell>
                                  <TableCell className="text-xs whitespace-nowrap">
                                    {numero(ponto.ponto_original_sem_boost)}
                                  </TableCell>
                                  <TableCell className="text-xs whitespace-nowrap">
                                    +{numero(ponto.boost_atraso_pct)}%
                                  </TableCell>
                                  <TableCell className="text-xs whitespace-nowrap">
                                    +{numero(ponto.boost_dias_pct)}%
                                  </TableCell>
                                  <TableCell className="text-sm font-bold whitespace-nowrap text-gray-900 dark:text-white">
                                    {numero(ponto.ponto_final)}
                                  </TableCell>
                                  <TableCell className="min-w-[230px]">
                                    <p className="font-mono text-[11px] text-gray-700 dark:text-gray-200">
                                      {ponto.calculo}
                                    </p>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                      {ponto.descricao_boost}
                                    </p>
                                  </TableCell>
                                  <TableCell className="min-w-[160px]">
                                    {ponto.status === "ok" && (
                                      <Badge color="success" size="sm">
                                        Confere
                                      </Badge>
                                    )}
                                    {ponto.status === "legado" && (
                                      <Badge color="gray" size="sm">
                                        Regra antiga (sem boost)
                                      </Badge>
                                    )}
                                    {ponto.status === "divergencia" && (
                                      <>
                                        <Badge color="failure" size="sm">
                                          Divergência
                                        </Badge>
                                        {ponto.recalculado != null && (
                                          <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-300">
                                            Recalculado:{" "}
                                            {numero(ponto.recalculado)}
                                          </p>
                                        )}
                                        <ul className="mt-1 list-disc pl-4 text-[11px] text-red-600 dark:text-red-300">
                                          {ponto.motivos.map(
                                            (motivo, indice) => (
                                              <li key={indice}>{motivo}</li>
                                            ),
                                          )}
                                        </ul>
                                      </>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
