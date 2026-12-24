import { useEffect, useState, useMemo } from "react";
import dayjs from "dayjs";
import "dayjs/locale/pt-br";
import {
  Alert,
  Button,
  Card,
  Table,
  Spinner,
  TableHead,
  TableHeadCell,
  TableBody,
  TableCell,
  TableRow,
  Select,
  Badge,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Textarea,
} from "flowbite-react";
import { HiTrendingUp, HiUser, HiClock, HiLightningBolt } from "react-icons/hi";
import { HiTrophy } from "react-icons/hi2";
import { FaMedal } from "react-icons/fa";
import axios from "axios";
import api, { API_URL } from "../../api";
import { useAuthStore } from "../../store/authStore";
import avatarPadrao from "../../static/uknow_user.jpg";

dayjs.locale("pt-br");

export interface PontosProps {
  user_id: number;
  id: number;
  action_id: number;
  local_id: number;
  value: number;
  time_stamp: string;
  name: string;
  product_code: string;
  base_value?: number | null;
  effort_factor?: number | null;
  boost?: number | null;
  streak_boost?: number | null;
  rule_version?: string | null;
}

interface RankAnonimizado {
  posicao: number;
  nome: string;
  local_id?: number | null;
  total: number;
  sou_eu?: boolean;
}

interface RankBoostUser {
  user_id: number;
  boost_atraso_atual: number;
  boost_dias_atual: number;
  multiplicador_atual: number;
}

const CATEGORIA_POR_ACAO: Record<string, string> = {
  "Criar Conferência": "conferencia",
  "Criar Vencimento": "vencimento",
  "Editar Vencimento": "vencimento",
  "Criar recebimento": "recebimento",
  "Concluir Task": "task",
  "Conferir produto na task": "task",
  "Criar Avaria": "avaria",
};

const NOME_CATEGORIA: Record<string, string> = {
  conferencia: "Conferência",
  vencimento: "Vencimento",
  recebimento: "Recebimento",
  task: "Tarefa",
  avaria: "Avaria",
};

interface Contestacao {
  id: number;
  point_id?: number | null;
  month?: string;
  reason?: string;
  status: "pendente" | "aceita" | "recusada";
  review_note?: string | null;
  created_at?: string;
}

const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function formatarPontos(valor: number) {
  return (Number(valor) || 0).toFixed(1);
}

function getPointBoostMultiplier(p: PontosProps) {
  const atraso = Number(p.boost ?? 0) || 0;
  const dias = Number(p.streak_boost ?? 0) || 0;
  return (1 + atraso / 100) * (1 + dias / 100);
}

const generateLast12Months = () => {
  const months: { label: string; value: string }[] = [];
  const now = dayjs();
  for (let i = 0; i < 12; i++) {
    const d = now.subtract(i, "month");
    months.push({
      label: d.format("MMMM [de] YYYY"),
      value: d.format("YYYY-MM"),
    });
  }
  return months.reverse();
};

function PointsComponente() {
  const [pontos, setPontos] = useState<PontosProps[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    dayjs().format("YYYY-MM"),
  );
  // Mês padrão do histórico = atual
  const [filterMonth, setFilterMonth] = useState<string>(() =>
    dayjs().format("YYYY-MM"),
  );
  const [boostAtual, setBoostAtual] = useState<RankBoostUser | null>(null);
  const [boostLoading, setBoostLoading] = useState(true);
  const [boostIndisponivel, setBoostIndisponivel] = useState(false);
  const [pontosSemana, setPontosSemana] = useState<PontosProps[]>([]);
  const [rankingAnonimo, setRankingAnonimo] = useState<RankAnonimizado[]>(
    [],
  );
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingErro, setRankingErro] = useState(false);
  const { user } = useAuthStore();
  const months = generateLast12Months();

  // Contestações de ranking
  const [contestacoes, setContestacoes] = useState<Contestacao[]>([]);
  const [contestacaoAlvo, setContestacaoAlvo] = useState<PontosProps | null>(
    null,
  );
  const [motivoContestacao, setMotivoContestacao] = useState("");
  const [erroContestacao, setErroContestacao] = useState("");
  const [enviandoContestacao, setEnviandoContestacao] = useState(false);
  const [feedbackContestacao, setFeedbackContestacao] = useState("");

  const carregarContestacoes = async () => {
    try {
      const res = await api.get("/rank/contestacoes", {
        params: { limit: 50 },
      });
      const lista = Array.isArray(res.data?.contestacoes)
        ? res.data.contestacoes
        : Array.isArray(res.data)
          ? res.data
          : [];
      setContestacoes(lista);
    } catch (err) {
      console.error("Erro ao buscar contestações:", err);
    }
  };

  useEffect(() => {
    void carregarContestacoes();
  }, []);

  const abrirContestacao = (ponto: PontosProps) => {
    setContestacaoAlvo(ponto);
    setMotivoContestacao("");
    setErroContestacao("");
  };

  const enviarContestacao = async () => {
    if (!contestacaoAlvo) return;
    setErroContestacao("");
    const motivo = motivoContestacao.trim();
    if (!motivo) {
      setErroContestacao("Descreva o motivo da contestação.");
      return;
    }
    if (motivo.length > 2000) {
      setErroContestacao("O motivo deve ter no máximo 2000 caracteres.");
      return;
    }
    try {
      setEnviandoContestacao(true);
      await api.post("/rank/contestacoes", {
        point_id: contestacaoAlvo.id,
        month: selectedMonth,
        reason: motivo,
      });
      setContestacaoAlvo(null);
      setMotivoContestacao("");
      setFeedbackContestacao(
        "Contestação enviada. Você será avisado após a análise do administrador.",
      );
      carregarContestacoes();
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })
        ?.response?.data?.detail;
      setErroContestacao(detail || "Não foi possível enviar a contestação.");
    } finally {
      setEnviandoContestacao(false);
    }
  };

  const handlePoints = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/rank/points/${selectedMonth}`);
      setPontos(response.data);
    } catch (error) {
      console.error("Erro ao buscar pontos:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handlePoints();
  }, [selectedMonth]);

  useEffect(() => {
    let ativo = true;
    setRankingLoading(true);
    setRankingErro(false);

    const extrairLista = (data: unknown) => {
      const d = data as {
        usuarios?: unknown;
        ranking?: unknown;
        resultados?: unknown;
      } | null;
      if (Array.isArray(data)) return data;
      if (Array.isArray(d?.usuarios)) return d.usuarios;
      if (Array.isArray(d?.ranking)) return d.ranking;
      if (Array.isArray(d?.resultados)) return d.resultados;
      return [];
    };

    // Rota pública com token opcional: usa axios direto para não passar pelo
    // interceptor global, que desloga o usuário em qualquer resposta 401.
    (async () => {
      const token = localStorage.getItem("token");
      const url = `${API_URL.replace(/\/$/, "")}/rank/anonimizado`;
      // Sem local_id: ranking com todas as filiais.
      const params = { month: selectedMonth };
      try {
        let data: unknown;
        try {
          const response = await axios.get(url, {
            params,
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          });
          data = response.data;
        } catch (err) {
          const status = (err as { response?: { status?: number } })?.response
            ?.status;
          if (status !== 401) throw err;
          // Token não aceito pela rota pública: busca sem token.
          const response = await axios.get(url, { params });
          data = response.data;
        }
        if (!ativo) return;
        setRankingAnonimo(extrairLista(data));
      } catch {
        if (!ativo) return;
        setRankingAnonimo([]);
        setRankingErro(true);
      } finally {
        if (ativo) setRankingLoading(false);
      }
    })();

    return () => {
      ativo = false;
    };
  }, [selectedMonth]);

  useEffect(() => {
    let ativo = true;

    async function fetchBoost() {
      if (!user) return;
      setBoostLoading(true);
      setBoostIndisponivel(false);
      try {
        const params: Record<string, number> = {};
        if (user.local != null) params.local_id = user.local;
        const response = await api.get("/rank/boost", { params });
        const eu = (response.data?.usuarios ?? []).find(
          (u: RankBoostUser) => u.user_id === user.id,
        );
        if (!ativo) return;
        setBoostAtual(eu ?? null);
        setBoostIndisponivel(!eu);
      } catch (error) {
        console.error("Erro ao buscar boost:", error);
        if (!ativo) return;
        setBoostAtual(null);
        setBoostIndisponivel(true);
      } finally {
        if (ativo) setBoostLoading(false);
      }
    }

    fetchBoost();
    return () => {
      ativo = false;
    };
  }, [user]);

  useEffect(() => {
    let ativo = true;
    const mesAtual = dayjs().format("YYYY-MM");

    api
      .get(`/rank/points/${mesAtual}`)
      .then((response) => {
        if (ativo) setPontosSemana(response.data);
      })
      .catch(() => {
        if (ativo) setPontosSemana([]);
      });

    return () => {
      ativo = false;
    };
  }, []);

  /* ---------- DADOS DO USUÁRIO ---------- */
  const pontosDoUsuarioNoMes = useMemo(
    () =>
      pontos.filter(
        (p) =>
          p.user_id === user?.id &&
          dayjs(p.time_stamp).isSame(selectedMonth, "month"),
      ),
    [pontos, user?.id, selectedMonth],
  );

  const totalPontosDoMes = useMemo(
    () =>
      pontosDoUsuarioNoMes.reduce((acc, p) => acc + (Number(p.value) || 0), 0),
    [pontosDoUsuarioNoMes],
  );

  const ultimos5 = useMemo(
    () =>
      [...pontos.filter((p) => p.user_id === user?.id)]
        .sort(
          (a, b) =>
            dayjs(b.time_stamp).valueOf() - dayjs(a.time_stamp).valueOf(),
        )
        .slice(0, 5),
    [pontos, user?.id],
  );

  const pontosDoUsuarioHistorico = useMemo(
    () => pontos.filter((p) => p.user_id === user?.id),
    [pontos, user?.id],
  );

  const pontosFiltradosHistorico = useMemo(() => {
    if (filterMonth === "todos") return pontosDoUsuarioHistorico;
    return pontosDoUsuarioHistorico.filter((p) =>
      dayjs(p.time_stamp).isSame(filterMonth, "month"),
    );
  }, [pontosDoUsuarioHistorico, filterMonth]);

  /* ---------- BOOST DA SEMANA ---------- */
  const semanaAtual = useMemo(() => {
    const hoje = dayjs();
    const inicioSemana = hoje
      .subtract((hoje.day() + 6) % 7, "day")
      .startOf("day");
    const pontosDoUsuario = pontosSemana.filter((p) => p.user_id === user?.id);

    return DIAS_SEMANA.map((label, index) => {
      const dia = inicioSemana.add(index, "day");
      const pontosNoDia = pontosDoUsuario.filter((p) =>
        dayjs(p.time_stamp).isSame(dia, "day"),
      );
      const categorias = Array.from(
        new Set(
          pontosNoDia
            .map((p) => CATEGORIA_POR_ACAO[p.name])
            .filter((c): c is string => Boolean(c)),
        ),
      );
      const boostSeguinte = categorias.length >= 3 ? categorias.length * 6 : 0;

      return {
        key: dia.format("YYYY-MM-DD"),
        dia,
        label,
        isToday: dia.isSame(hoje, "day"),
        isFuture: dia.isAfter(hoje, "day"),
        categorias,
        pontosNoDia: pontosNoDia.length,
        boostSeguinte,
      };
    });
  }, [pontosSemana, user?.id]);

  const multiplicadorBoostAtual = boostAtual
    ? (1 + (Number(boostAtual.boost_atraso_atual) || 0) / 100) *
      (1 + (Number(boostAtual.boost_dias_atual) || 0) / 100)
    : 1;

  /* ---------- RANKING GERAL ---------- */
  const ranking = useMemo(
    () =>
      [...rankingAnonimo]
        .map((r) => ({
          posicao: Number(r.posicao) || 0,
          nome: r.nome || "Usuário desconhecido",
          localId: r.local_id ?? null,
          total: Number(r.total) || 0,
          souEu: Boolean(r.sou_eu),
        }))
        // A API numera por filial; aqui a posição é geral, por total.
        .sort((a, b) => b.total - a.total)
        .map((r, i) => ({ ...r, posicao: i + 1 })),
    [rankingAnonimo],
  );

  const maxPoints = Math.max(...ranking.map((r) => r.total), 1);

  const getMedalIcon = (position: number) => {
    if (position === 1) return <FaMedal className="h-5 w-5 text-yellow-500" />;
    if (position === 2) return <FaMedal className="h-5 w-5 text-gray-400" />;
    if (position === 3) return <FaMedal className="h-5 w-5 text-orange-600" />;
    return null;
  };

  /* ---------- SPINNER GLOBAL ---------- */
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Spinner size="xl" />
          <p className="dark:text-white">Carregando informações...</p>
        </div>
      </div>
    );
  }

  /* ---------- CONTEÚDO PRINCIPAL ---------- */
  return (
    <div className="m-1 rounded-2xl py-4 opacity-98 sm:m-3 sm:py-8">
      <div className="mx-auto max-w-7xl rounded-2xl p-2 opacity-98 sm:px-4 dark:bg-gray-800">
        <h1 className="mb-6 text-center text-2xl font-bold text-gray-800 sm:mb-8 sm:text-3xl dark:text-white">
          Sistema de Pontos
        </h1>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* ========== PAINEL DO USUÁRIO ========== */}
          <div className="space-y-6">
            {/* Total de Pontos */}
            <Card className="transform bg-gradient-to-br from-emerald-500 to-teal-600 p-6 text-white shadow-xl transition-all hover:scale-105">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-medium opacity-90">
                    Seus Pontos ({dayjs(selectedMonth).format("MMMM")})
                  </h3>
                  <p className="mt-1 text-5xl font-extrabold tracking-tight">
                    {totalPontosDoMes.toFixed(1)}
                  </p>
                </div>
                <HiTrendingUp className="h-14 w-14 opacity-30" />
              </div>
            </Card>

            {/* Boost Atual */}
            <Card className="overflow-visible p-5 shadow-lg">
              <div className="mb-4 flex items-center gap-2">
                <HiLightningBolt className="h-6 w-6 text-amber-500" />
                <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                  Boost Atual
                </h3>
              </div>

              {boostLoading ? (
                <p className="py-4 text-center text-sm text-gray-500">
                  Carregando boost...
                </p>
              ) : boostAtual ? (
                <div>
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Boost total atual
                      </p>
                      <p className="text-4xl font-extrabold text-amber-500">
                        ×
                        {multiplicadorBoostAtual.toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge color="warning" size="sm">
                        Atraso +{Number(boostAtual.boost_atraso_atual) || 0}%
                      </Badge>
                      <Badge color="success" size="sm">
                        Dias +{Number(boostAtual.boost_dias_atual) || 0}%
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    Vale para os próximos pontos que você ganhar.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {boostIndisponivel && user?.admin
                    ? "Administradores não participam do ranking e não recebem boost."
                    : "Não foi possível carregar o boost atual."}
                </p>
              )}

              <div className="mt-5 border-t border-gray-200 pt-4 dark:border-gray-700">
                <p className="text-sm font-semibold text-gray-800 dark:text-white">
                  Boost da semana
                </p>
                <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
                  Pontue em 3 categorias diferentes no dia para liberar o boost
                  no dia seguinte.
                </p>

                <div className="grid grid-cols-7 gap-2">
                  {semanaAtual.map((item) => {
                    const categoriasTexto = item.categorias
                      .map((c) => NOME_CATEGORIA[c] ?? c)
                      .join(", ");
                    const infoDia = item.isFuture
                      ? "Dia ainda não chegou."
                      : item.pontosNoDia === 0
                        ? "Nenhum ponto neste dia."
                        : `${item.categorias.length} categoria${
                            item.categorias.length === 1 ? "" : "s"
                          } pontuada${
                            item.categorias.length === 1 ? "" : "s"
                          }: ${categoriasTexto || "nenhuma"}. ${
                            item.boostSeguinte > 0
                              ? `Boost de ${item.boostSeguinte}% liberado para o dia seguinte.`
                              : `Faltam ${
                                  3 - item.categorias.length
                                } categoria${
                                  3 - item.categorias.length === 1 ? "" : "s"
                                } para liberar o boost.`
                          }`;

                    return (
                      <div
                        key={item.key}
                        className="flex flex-col items-center gap-1"
                      >
                        <button
                          type="button"
                          title={`${item.dia.format("DD/MM")}: ${infoDia}`}
                          aria-label={`${item.dia.format("DD/MM")}: ${infoDia}`}
                          className={`group relative flex h-9 w-full items-center justify-center rounded-lg border-b-4 text-[10px] font-bold transition-all focus:outline-none ${
                            item.boostSeguinte > 0
                              ? "border-emerald-700 bg-emerald-500 text-white"
                              : item.isToday
                                ? "border-amber-400 bg-gray-100 text-gray-500 ring-2 ring-amber-300 dark:bg-gray-700 dark:text-gray-300"
                                : item.isFuture
                                  ? "border-gray-200 bg-gray-50 text-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-600"
                                  : "border-gray-300 bg-gray-200 text-gray-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-500"
                          }`}
                        >
                          {item.boostSeguinte > 0
                            ? `+${item.boostSeguinte}%`
                            : item.isToday
                              ? "Hoje"
                              : ""}
                          <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-56 -translate-x-1/2 rounded-lg bg-gray-900 p-3 text-left text-xs font-normal text-white shadow-xl group-hover:block group-focus:block">
                            <span className="mb-1 block font-semibold capitalize">
                              {item.dia.format("dddd, DD/MM")}
                            </span>
                            {infoDia}
                          </span>
                        </button>
                        <span
                          className={`text-[11px] ${
                            item.isToday
                              ? "font-bold text-amber-600 dark:text-amber-400"
                              : "text-gray-500 dark:text-gray-400"
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>

            {/* Últimos 5 Pontos */}
            <Card className="p-5 shadow-lg">
              <div className="mb-4 flex items-center gap-2">
                <HiTrophy className="h-6 w-6 text-yellow-500" />
                <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                  Últimos Pontos
                </h3>
              </div>

              {ultimos5.length > 0 ? (
                <div className="space-y-3">
                  {ultimos5.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-lg bg-gray-50 p-3 dark:bg-gray-700"
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-xs font-medium text-gray-600 dark:text-gray-300">
                          {dayjs(p.time_stamp).format("DD MMM")}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800 dark:text-white">
                            {p.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            Produto: {p.product_code}
                          </p>
                        </div>
                      </div>
                      <Badge color="success" size="sm" className="font-bold">
                        +{formatarPontos(p.value)}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-gray-500">
                  Nenhum ponto registrado.
                </p>
              )}
            </Card>
          </div>

          {/* ========== RANKING GERAL ========== */}
          <div className="lg:col-span-2">
            <Card className="p-6 shadow-xl">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HiUser className="h-6 w-6 text-indigo-600" />
                  <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                    Ranking do Mês
                  </h3>
                </div>
                <Select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-48 text-sm"
                >
                  {months.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label.charAt(0).toUpperCase() + m.label.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>

              {rankingLoading ? (
                <div className="flex justify-center py-8">
                  <Spinner size="lg" />
                </div>
              ) : ranking.length > 0 ? (
                <div className="space-y-4">
                  {ranking.map((rank, index) => {
                    const isUser = rank.souEu;
                    const medal = getMedalIcon(rank.posicao);
                    const percentage = (rank.total / maxPoints) * 100;

                    return (
                      <div
                        key={`${rank.localId ?? "x"}-${rank.posicao}-${index}`}
                        className={`flex items-center gap-3 rounded-xl p-3 transition-all ${
                          isUser
                            ? "bg-gradient-to-r from-emerald-50 to-teal-50 ring-2 ring-emerald-400 dark:from-emerald-900 dark:to-teal-900"
                            : "bg-gray-50 dark:bg-gray-700"
                        }`}
                      >
                        <div className="flex flex-1 items-center gap-2">
                          {medal ? (
                            medal
                          ) : (
                            <span className="w-5 text-center text-sm font-bold text-gray-500">
                              #{rank.posicao}
                            </span>
                          )}
                          <img
                            src={avatarPadrao}
                            alt=""
                            className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-gray-200 dark:ring-gray-600"
                          />
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-gray-800 dark:text-white">
                              {isUser ? "Você" : rank.nome}
                            </p>
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-600">
                                <div
                                  className="h-full rounded-full transition-all duration-700"
                                  style={{
                                    width: `${percentage}%`,
                                    backgroundColor: isUser
                                      ? "#10b981"
                                      : "#6366f1",
                                  }}
                                />
                              </div>
                              <span className="text-xs font-bold text-gray-600 dark:text-gray-300">
                                {formatarPontos(rank.total)} pts
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-gray-500">
                  {rankingErro
                    ? "Não foi possível carregar o ranking deste mês."
                    : "Nenhum ponto registrado neste mês."}
                </p>
              )}
            </Card>
          </div>
        </div>

        {/* ========== HISTÓRICO COMPLETO ========== */}
        <div className="mt-8">
          <Card className="p-6 shadow-xl">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <HiClock className="h-6 w-6 text-purple-600" />
                <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                  Histórico Completo de Pontos
                </h3>
              </div>
              <Select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="w-full text-sm sm:w-48"
              >
                <option value="todos">Todos os meses</option>
                {months.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label.charAt(0).toUpperCase() + m.label.slice(1)}
                  </option>
                ))}
              </Select>
            </div>

            {pontosFiltradosHistorico.length > 0 ? (
              <div className="overflow-x-auto">
                <div className="scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-200 dark:scrollbar-thumb-gray-600 dark:scrollbar-track-gray-800 max-h-96 overflow-y-auto">
                  <Table hoverable striped className="min-w-full">
                    <TableHead>
                      <TableHeadCell className="sticky top-0 bg-gray-50 text-xs font-semibold text-gray-600 uppercase dark:bg-gray-800">
                        Data
                      </TableHeadCell>
                      <TableHeadCell className="sticky top-0 bg-gray-50 text-xs font-semibold text-gray-600 uppercase dark:bg-gray-800">
                        Ação
                      </TableHeadCell>
                      <TableHeadCell className="sticky top-0 bg-gray-50 text-xs font-semibold text-gray-600 uppercase dark:bg-gray-800">
                        Produto
                      </TableHeadCell>
                      <TableHeadCell className="sticky top-0 bg-gray-50 text-xs font-semibold text-gray-600 uppercase dark:bg-gray-800">
                        Boost
                      </TableHeadCell>
                      <TableHeadCell className="sticky top-0 bg-gray-50 text-xs font-semibold text-gray-600 uppercase dark:bg-gray-800">
                        Pontos
                      </TableHeadCell>
                      <TableHeadCell className="sticky top-0 bg-gray-50 text-xs font-semibold text-gray-600 uppercase dark:bg-gray-800">
                        Ação
                      </TableHeadCell>
                    </TableHead>
                    <TableBody>
                      {pontosFiltradosHistorico
                        .sort(
                          (a, b) =>
                            dayjs(b.time_stamp).valueOf() -
                            dayjs(a.time_stamp).valueOf(),
                        )
                        .map((p) => {
                          const multiplicadorPonto = getPointBoostMultiplier(p);
                          const boostAtraso = Number(p.boost ?? 0) || 0;
                          const boostDias = Number(p.streak_boost ?? 0) || 0;
                          const temBoost = multiplicadorPonto > 1.0001;
                          const descricaoBoost = temBoost
                            ? `Atraso ${boostAtraso}% + dias seguidos ${boostDias}%`
                            : "Sem boost neste ponto";

                          return (
                            <TableRow key={p.id}>
                              <TableCell className="text-sm">
                                {dayjs(p.time_stamp).format("DD/MM/YYYY HH:mm")}
                              </TableCell>
                              <TableCell className="text-sm font-medium">
                                {p.name}
                              </TableCell>
                              <TableCell className="text-sm">
                                {p.product_code}
                              </TableCell>
                              <TableCell
                                className={`text-sm font-bold whitespace-nowrap ${
                                  temBoost
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-gray-400"
                                }`}
                                title={descricaoBoost}
                              >
                                ×
                                {multiplicadorPonto.toLocaleString("pt-BR", {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  color="success"
                                  size="sm"
                                  className="font-bold"
                                >
                                  +{formatarPontos(p.value)}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Button
                                  size="xs"
                                  color="gray"
                                  onClick={() => abrirContestacao(p)}
                                >
                                  Contestar
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-gray-500">
                Nenhum ponto encontrado para o filtro selecionado.
              </p>
            )}
          </Card>
        </div>

        {/* ========== CONTESTAÇÕES ========== */}
        <div className="mt-8">
          <Card className="p-6 shadow-xl">
            <div className="mb-5 flex items-center gap-2">
              <HiClock className="h-6 w-6 text-amber-600" />
              <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                Minhas contestações de pontos
              </h3>
            </div>
            <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
              Se algum ponto estiver incorreto, use o botão “Contestar” na
              tabela de histórico para pedir uma revisão ao administrador.
            </p>
            {feedbackContestacao && (
              <Alert color="success" className="mb-4">
                {feedbackContestacao}
              </Alert>
            )}
            {contestacoes.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                Você ainda não enviou contestações.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table hoverable striped>
                  <TableHead>
                    <TableRow>
                      <TableHeadCell>Data</TableHeadCell>
                      <TableHeadCell>Mês</TableHeadCell>
                      <TableHeadCell>Ponto</TableHeadCell>
                      <TableHeadCell>Motivo</TableHeadCell>
                      <TableHeadCell>Situação</TableHeadCell>
                      <TableHeadCell>Resposta</TableHeadCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {contestacoes.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="text-sm">
                          {c.created_at
                            ? dayjs(c.created_at).format("DD/MM/YYYY HH:mm")
                            : "—"}
                        </TableCell>
                        <TableCell className="text-sm">
                          {c.month || "—"}
                        </TableCell>
                        <TableCell className="text-sm">
                          {c.point_id ?? "—"}
                        </TableCell>
                        <TableCell className="max-w-[260px] text-left text-sm whitespace-pre-wrap">
                          {c.reason || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            color={
                              c.status === "aceita"
                                ? "success"
                                : c.status === "recusada"
                                  ? "failure"
                                  : "warning"
                            }
                          >
                            {c.status === "aceita"
                              ? "Aceita"
                              : c.status === "recusada"
                                ? "Recusada"
                                : "Pendente"}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[220px] text-left text-sm whitespace-pre-wrap">
                          {c.review_note || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal
        show={contestacaoAlvo !== null}
        onClose={() => {
          if (!enviandoContestacao) setContestacaoAlvo(null);
        }}
      >
        <ModalHeader>Contestar ponto</ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-3">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Ponto #{contestacaoAlvo?.id} · {contestacaoAlvo?.name} · Produto{" "}
              {contestacaoAlvo?.product_code} · +{""}
              {contestacaoAlvo
                ? formatarPontos(contestacaoAlvo.value)
                : "0"}{" "}
              pts
            </p>
            <div>
              <Label htmlFor="motivo-contestacao">
                Descreva o motivo da contestação
              </Label>
              <Textarea
                id="motivo-contestacao"
                className="mt-1"
                rows={4}
                placeholder="Ex.: o ponto foi lançado em duplicidade."
                value={motivoContestacao}
                onChange={(e) => setMotivoContestacao(e.target.value)}
              />
            </div>
            {erroContestacao && (
              <Alert color="failure">{erroContestacao}</Alert>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button
            color="blue"
            onClick={enviarContestacao}
            disabled={enviandoContestacao}
          >
            {enviandoContestacao ? <Spinner size="sm" /> : "Enviar contestação"}
          </Button>
          <Button
            color="gray"
            onClick={() => setContestacaoAlvo(null)}
            disabled={enviandoContestacao}
          >
            Cancelar
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

export default function IndexPoints() {
  return <PointsComponente />;
}
