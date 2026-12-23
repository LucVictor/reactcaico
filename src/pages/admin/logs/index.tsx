import React, { useEffect, useState } from "react";
import {
  Card,
  Table,
  Button,
  Spinner,
  Modal,
  ModalHeader,
  ModalBody,
  TableHeadCell,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
  Label,
  Select,
  TextInput,
} from "flowbite-react";
import api from "../../../api";
import { getApiError } from "../../recebimento/types";

interface Log {
  id: number;
  action: string;
  description: string;
  user_id: number;
  time_stamp: string;
}

interface ActiveUser {
  id: number;
  name: string;
  username: string;
  ip: string;
  login_time: string;
  expires_at: string;
}

interface LoginHistory {
  id: number;
  user_id: number;
  username: string;
  ip_address: string;
  success: boolean;
  message: string;
  created_at: string;
}

interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  profile_photo: string | null;
  local: number;
  admin: boolean | number;
  active?: boolean;
  deactivated_at?: string | null;
}

const PAGE_SIZE = 50;

const LogsPage: React.FC = () => {
  const [logs, setLogs] = useState<Log[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState<string[]>([]);
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistory[]>([]);
  const [openLoginModal, setOpenLoginModal] = useState(false);
  const [openActiveModal, setOpenActiveModal] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [erro, setErro] = useState("");

  // Filtros: inicializados para hoje (YYYY-MM-DD)
  const currentDay = new Date().toISOString().slice(0, 10);
  const [selectedUser, setSelectedUser] = useState<string>("");
  const [date1, setDate1] = useState<string>(currentDay);
  const [date2, setDate2] = useState<string>(currentDay);

  useEffect(() => {
    // No mount: busca users, active users e logs do dia atual
    const fetchAll = async () => {
      await Promise.all([
        fetchUsers(),
        fetchActiveUsers(),
        fetchLogs({ date1, date2 }, 1),
      ]);
    };
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchLogs = async (
    params?: {
      user?: string;
      date1?: string;
      date2?: string;
    },
    targetPage = 1,
  ) => {
    setErro("");
    try {
      setLoading(true);
      const queryParams = new URLSearchParams();
      if (params?.user) queryParams.append("user", params.user);
      if (params?.date1 && params?.date2) {
        queryParams.append("date1", params.date1);
        queryParams.append("date2", params.date2);
      }
      queryParams.append("limit", String(PAGE_SIZE));
      queryParams.append("offset", String((targetPage - 1) * PAGE_SIZE));

      const res = await api.get(`/logs/?${queryParams.toString()}`);
      const resData: Log[] = Array.isArray(res.data) ? res.data : [];
      setLogs([...resData].sort((a: Log, b: Log) => b.id - a.id));
      setHasMore(resData.length === PAGE_SIZE);
      setPage(targetPage);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      if (status === 404) {
        // Nenhum log no filtro/página.
        setLogs([]);
        setHasMore(false);
        setPage(targetPage);
      } else {
        console.error("Erro ao buscar logs:", err);
        setErro(getApiError(err, "Não foi possível carregar os logs."));
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get("/admin/users", { params: { limit: 500 } });
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Erro ao buscar usuários:", err);
    }
  };

  const fetchActiveUsers = async () => {
    try {
      const res = await api.get("/admin/logged-users", {
        params: { limit: 500 },
      });
      setActiveUsers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Erro ao buscar usuários ativos:", err);
    }
  };

  const fetchLoginHistory = async () => {
    try {
      const res = await api.get("/admin/login-history", {
        params: { limit: 200 },
      });
      setLoginHistory(Array.isArray(res.data) ? res.data : []);
      setOpenLoginModal(true);
    } catch (err) {
      console.error("Erro ao buscar histórico de logins:", err);
    }
  };

  const filtrosAtuais = () => ({
    user: selectedUser || undefined,
    date1: date1 || undefined,
    date2: date2 || undefined,
  });

  const handleFilter = () => {
    if (date1 && !date2) {
      setErro("Informe as duas datas juntas (data inicial e data final).");
      return;
    }
    if (!date1 && date2) {
      setErro("Informe as duas datas juntas (data inicial e data final).");
      return;
    }
    if (date1 && date2 && date1 > date2) {
      setErro("A data inicial não pode ser maior que a data final.");
      return;
    }
    fetchLogs(filtrosAtuais(), 1);
  };

  const getUserName = (user_id: number) => {
    const user = users.find((u) => u.id === user_id);
    return user ? `${user.name} (${user.username})` : `Usuário #${user_id}`;
  };

  const analyzeLogs = () => {
    const suspicious: string[] = [];

    const grouped = logs.reduce(
      (acc, log) => {
        const match = log.description.match(/(\d+)/);
        if (match) {
          const code = parseInt(match[0]);
          acc[code] = acc[code] || [];
          acc[code].push(log);
        }
        return acc;
      },
      {} as Record<number, Log[]>,
    );

    for (const [code, entries] of Object.entries(grouped)) {
      if (entries.length > 3) {
        suspicious.push(
          `⚠️ Produto com código ${code} possui ${entries.length} ações no período.`,
        );
      }

      const sorted = entries.sort(
        (a, b) =>
          new Date(a.time_stamp).getTime() - new Date(b.time_stamp).getTime(),
      );

      for (let i = 1; i < sorted.length; i++) {
        const diff =
          new Date(sorted[i].time_stamp).getTime() -
          new Date(sorted[i - 1].time_stamp).getTime();
        if (diff < 60000) {
          suspicious.push(
            `⚠️ Ações seguidas para código ${code} — intervalo menor que 1 minuto.`,
          );
        }
      }
    }

    const repeatedActions = logs.filter((log) =>
      /(Cadastrar|Excluir)/i.test(log.action),
    );
    if (repeatedActions.length > 5) {
      suspicious.push(
        `⚠️ ${repeatedActions.length} ações de "Cadastrar" ou "Excluir" detectadas recentemente.`,
      );
    }

    setAnalysis(
      suspicious.length
        ? suspicious
        : ["✅ Nenhum comportamento suspeito encontrado."],
    );
  };

  return (
    <div className="min-h-screen p-2 sm:p-8">
      {/* Filtros */}
      <Card className="mb-6 border border-gray-200 shadow-sm">
        <h1 className="mb-6 text-center text-3xl font-bold text-white">
          📜 Logs de Servidor
        </h1>
        <h2 className="mb-3 text-lg font-semibold text-white">Filtros</h2>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-4">
          <div>
            <Label htmlFor="user">Usuário</Label>
            <Select
              id="user"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
            >
              <option value="">Todos</option>
              {users.map((user) => (
                <option key={user.id} value={user.id.toString()}>
                  {user.name} ({user.username})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="date1">Data inicial</Label>
            <TextInput
              id="date1"
              type="date"
              value={date1}
              onChange={(e) => setDate1(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="date2">Data final</Label>
            <TextInput
              id="date2"
              type="date"
              value={date2}
              onChange={(e) => setDate2(e.target.value)}
            />
          </div>

          <div>
            <Button onClick={handleFilter} className="w-full">
              🔎 Filtrar
            </Button>
          </div>
        </div>
        <div className="mt-6 mb-6 flex flex-wrap gap-4">
          <Button onClick={analyzeLogs}>🔍 Análise Antifraude</Button>

          {/* Botão Usuários Ativos (novo) */}
          <Button
            onClick={async () => {
              await fetchActiveUsers();
              setOpenActiveModal(true);
            }}
          >
            👥 Usuários Ativos
          </Button>

          <Button onClick={fetchLoginHistory} color="gray">
            🕓 Histórico de Logins
          </Button>
        </div>
      </Card>

      {erro && (
        <Card className="mb-6 border border-red-300 bg-red-50 shadow-md">
          <p className="text-sm text-red-700">{erro}</p>
        </Card>
      )}

      {analysis.length > 0 && (
        <Card className="mb-6 border border-yellow-300 bg-yellow-50 shadow-md">
          <h2 className="mb-2 text-lg font-semibold text-yellow-800">
            Resultado da Análise
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-yellow-700">
            {analysis.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </Card>
      )}

      {/* Logs */}
      <Card className="shadow-md">
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner size="xl" />
          </div>
        ) : logs.length === 0 ? (
          <p className="py-5 text-center text-gray-500">
            Nenhum log encontrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table hoverable>
              <TableHead>
                <TableRow>
                  <TableHeadCell>Ação</TableHeadCell>
                  <TableHeadCell>Descrição</TableHeadCell>
                  <TableHeadCell>Usuário</TableHeadCell>
                  <TableHeadCell>Data</TableHeadCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-medium">{log.action}</TableCell>
                    <TableCell>{log.description}</TableCell>
                    <TableCell>{getUserName(log.user_id)}</TableCell>
                    <TableCell>
                      {new Date(log.time_stamp).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-gray-500 dark:text-gray-300">
            Página {page} · {logs.length} registro(s)
          </span>
          <div className="flex gap-2">
            <Button
              size="xs"
              color="gray"
              disabled={loading || page <= 1}
              onClick={() => fetchLogs(filtrosAtuais(), page - 1)}
            >
              Anterior
            </Button>
            <Button
              size="xs"
              color="gray"
              disabled={loading || !hasMore}
              onClick={() => fetchLogs(filtrosAtuais(), page + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      </Card>

      {/* Modal de Histórico de Logins */}
      <Modal show={openLoginModal} onClose={() => setOpenLoginModal(false)}>
        <ModalHeader>🕓 Histórico de Logins</ModalHeader>
        <ModalBody>
          {loginHistory.length === 0 ? (
            <p className="text-gray-500">Nenhum histórico encontrado.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table hoverable>
                <thead>
                  <tr>
                    <th>Usuário</th>
                    <th>IP</th>
                    <th>Mensagem</th>
                    <th>Data</th>
                  </tr>
                </thead>
                <tbody>
                  {loginHistory.map((item) => (
                    <tr key={item.id}>
                      <td>{item.username}</td>
                      <td>{item.ip_address}</td>
                      <td
                        className={
                          item.success ? "text-green-600" : "text-red-600"
                        }
                      >
                        {item.message}
                      </td>
                      <td>{new Date(item.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </ModalBody>
      </Modal>

      {/* Modal Usuários Ativos (aberto pelo botão) */}
      <Modal show={openActiveModal} onClose={() => setOpenActiveModal(false)}>
        <ModalHeader>👥 Usuários Ativos</ModalHeader>
        <ModalBody>
          {activeUsers.length === 0 ? (
            <p className="text-gray-500">Nenhum usuário ativo no momento.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table hoverable>
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Usuário</th>
                    <th>IP</th>
                    <th>Login</th>
                    <th>Expira</th>
                  </tr>
                </thead>
                <tbody>
                  {activeUsers.map((user) => (
                    <tr key={user.id}>
                      <td>{user.name}</td>
                      <td>{user.username}</td>
                      <td>{user.ip}</td>
                      <td>{new Date(user.login_time).toLocaleString()}</td>
                      <td>{new Date(user.expires_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </ModalBody>
      </Modal>
    </div>
  );
};

export default LogsPage;
