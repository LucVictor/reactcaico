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
} from "flowbite-react";
import api from "../../../api";
import { getApiError } from "../../recebimento/types";

interface AdminUser {
  id: number;
  name: string;
  username: string;
  email: string;
  local: number;
  admin: boolean | number;
  active?: boolean;
  deactivated_at?: string | null;
}

interface LocalOption {
  id: number;
  name: string;
}

const PAGE_SIZE = 50;

function validarSenha(senha: string, username: string): string | null {
  if (senha.length < 12) return "A senha deve ter pelo menos 12 caracteres.";
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
    return "A senha deve ter pelo menos uma letra e um número.";
  }
  if (username && senha.toLowerCase().includes(username.trim().toLowerCase())) {
    return "A senha não pode conter o nome de usuário.";
  }
  return null;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [locals, setLocals] = useState<LocalOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [feedback, setFeedback] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  // Filtros
  const [filtroUsername, setFiltroUsername] = useState("");
  const [filtroNome, setFiltroNome] = useState("");
  const [filtroLocal, setFiltroLocal] = useState("");
  const [filtroSituacao, setFiltroSituacao] = useState("");

  // Cadastro
  const [openNovo, setOpenNovo] = useState(false);
  const [novoUsername, setNovoUsername] = useState("");
  const [novoNome, setNovoNome] = useState("");
  const [novoEmail, setNovoEmail] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [novoLocal, setNovoLocal] = useState("");
  const [novoAdmin, setNovoAdmin] = useState(false);
  const [erroNovo, setErroNovo] = useState("");
  const [salvandoNovo, setSalvandoNovo] = useState(false);

  // Ativação/desativação
  const [alvo, setAlvo] = useState<AdminUser | null>(null);
  const [acao, setAcao] = useState<"deactivate" | "activate" | null>(null);
  const [processando, setProcessando] = useState(false);

  const filtrosAtuais = useCallback(
    () => ({
      username: filtroUsername.trim() || undefined,
      name: filtroNome.trim() || undefined,
      local: filtroLocal || undefined,
      active:
        filtroSituacao === "ativos"
          ? true
          : filtroSituacao === "inativos"
            ? false
            : undefined,
    }),
    [filtroUsername, filtroNome, filtroLocal, filtroSituacao],
  );

  const fetchUsers = useCallback(
    async (targetPage = 1) => {
      setErro("");
      try {
        setLoading(true);
        const filtros = filtrosAtuais();
        const res = await api.get<AdminUser[]>("/admin/users", {
          params: {
            ...filtros,
            limit: PAGE_SIZE,
            offset: (targetPage - 1) * PAGE_SIZE,
          },
        });
        const lista = Array.isArray(res.data) ? res.data : [];
        setUsers(lista);
        setHasMore(lista.length === PAGE_SIZE);
        setPage(targetPage);
      } catch (err) {
        setErro(getApiError(err, "Não foi possível carregar os usuários."));
      } finally {
        setLoading(false);
      }
    },
    [filtrosAtuais],
  );

  useEffect(() => {
    api
      .get<LocalOption[]>("/local/")
      .then((res) => setLocals(Array.isArray(res.data) ? res.data : []))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    fetchUsers(1);
  }, [fetchUsers]);

  const nomeLocal = (id: number) => {
    const local = locals.find((l) => l.id === id);
    return local ? `${local.id} - ${local.name}` : String(id);
  };

  const abrirNovo = () => {
    setNovoUsername("");
    setNovoNome("");
    setNovoEmail("");
    setNovaSenha("");
    setNovoLocal("");
    setNovoAdmin(false);
    setErroNovo("");
    setOpenNovo(true);
  };

  const criarUsuario = async () => {
    setErroNovo("");
    if (!novoUsername.trim() || !novoNome.trim() || !novoEmail.trim()) {
      setErroNovo("Preencha usuário, nome e e-mail.");
      return;
    }
    if (!novoLocal) {
      setErroNovo("Selecione a filial.");
      return;
    }
    const problema = validarSenha(novaSenha, novoUsername);
    if (problema) {
      setErroNovo(problema);
      return;
    }

    setSalvandoNovo(true);
    try {
      await api.post("/auth/register", {
        username: novoUsername.trim(),
        password: novaSenha,
        local: Number(novoLocal),
        name: novoNome.trim(),
        email: novoEmail.trim(),
        admin: novoAdmin,
      });
      setOpenNovo(false);
      setFeedback(`Usuário ${novoUsername.trim()} cadastrado com sucesso.`);
      fetchUsers(page);
    } catch (err) {
      setErroNovo(getApiError(err, "Não foi possível cadastrar o usuário."));
    } finally {
      setSalvandoNovo(false);
    }
  };

  const confirmarAcao = async () => {
    if (!alvo || !acao) return;
    setProcessando(true);
    setErro("");
    try {
      const res = await api.patch(`/admin/users/${alvo.id}/${acao}`);
      if (acao === "deactivate") {
        const revogadas = Number(res.data?.sessions_revoked ?? 0);
        setFeedback(
          `Usuário ${alvo.username} desativado.` +
            (revogadas > 0 ? ` ${revogadas} sessão(ões) encerrada(s).` : ""),
        );
      } else {
        setFeedback(`Usuário ${alvo.username} reativado.`);
      }
      setAlvo(null);
      setAcao(null);
      fetchUsers(page);
    } catch (err) {
      setErro(getApiError(err, "Não foi possível concluir a ação."));
      setAlvo(null);
      setAcao(null);
    } finally {
      setProcessando(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4 rounded-2xl p-2 sm:p-6 dark:bg-gray-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Usuários</h1>
          <p className="text-sm text-gray-300">
            Cadastre usuários, desative contas e reative acessos.
          </p>
        </div>
        <Button color="green" onClick={abrirNovo}>
          Novo usuário
        </Button>
      </div>

      {feedback && <Alert color="success">{feedback}</Alert>}
      {erro && <Alert color="failure">{erro}</Alert>}

      <Card className="shadow-md">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="f-user">Usuário</Label>
            <TextInput
              id="f-user"
              className="mt-1"
              placeholder="username"
              value={filtroUsername}
              onChange={(e) => setFiltroUsername(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="f-nome">Nome</Label>
            <TextInput
              id="f-nome"
              className="mt-1"
              placeholder="Trecho do nome"
              value={filtroNome}
              onChange={(e) => setFiltroNome(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="f-local">Filial</Label>
            <Select
              id="f-local"
              className="mt-1"
              value={filtroLocal}
              onChange={(e) => setFiltroLocal(e.target.value)}
            >
              <option value="">Todas</option>
              {locals.map((local) => (
                <option key={local.id} value={local.id}>
                  {local.id} - {local.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="f-situacao">Situação</Label>
            <Select
              id="f-situacao"
              className="mt-1"
              value={filtroSituacao}
              onChange={(e) => setFiltroSituacao(e.target.value)}
            >
              <option value="">Todos</option>
              <option value="ativos">Ativos</option>
              <option value="inativos">Inativos</option>
            </Select>
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <Button size="sm" onClick={() => fetchUsers(1)} disabled={loading}>
            Filtrar
          </Button>
        </div>
      </Card>

      <Card className="shadow-md">
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner size="xl" />
          </div>
        ) : users.length === 0 ? (
          <p className="py-6 text-center text-gray-500 dark:text-gray-300">
            Nenhum usuário encontrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table hoverable className="text-center">
              <TableHead>
                <TableRow>
                  <TableHeadCell>Nome</TableHeadCell>
                  <TableHeadCell>Usuário</TableHeadCell>
                  <TableHeadCell>E-mail</TableHeadCell>
                  <TableHeadCell>Filial</TableHeadCell>
                  <TableHeadCell>Perfil</TableHeadCell>
                  <TableHeadCell>Situação</TableHeadCell>
                  <TableHeadCell>Ações</TableHeadCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((u) => {
                  const ativo = u.active !== false;
                  return (
                    <TableRow key={u.id}>
                      <TableCell>{u.name}</TableCell>
                      <TableCell>{u.username}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell>{nomeLocal(u.local)}</TableCell>
                      <TableCell>
                        {u.admin ? (
                          <Badge color="purple">Administrador</Badge>
                        ) : (
                          <Badge color="gray">Usuário</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-center gap-1">
                          <Badge color={ativo ? "success" : "failure"}>
                            {ativo ? "Ativo" : "Inativo"}
                          </Badge>
                          {!ativo && u.deactivated_at && (
                            <span className="text-xs text-gray-500">
                              {new Date(u.deactivated_at).toLocaleDateString(
                                "pt-BR",
                              )}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="xs"
                          color={ativo ? "failure" : "success"}
                          onClick={() => {
                            setAlvo(u);
                            setAcao(ativo ? "deactivate" : "activate");
                          }}
                        >
                          {ativo ? "Desativar" : "Reativar"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm text-gray-500 dark:text-gray-300">
            Página {page} · {users.length} usuário(s)
          </span>
          <div className="flex gap-2">
            <Button
              size="xs"
              color="gray"
              disabled={loading || page <= 1}
              onClick={() => fetchUsers(page - 1)}
            >
              Anterior
            </Button>
            <Button
              size="xs"
              color="gray"
              disabled={loading || !hasMore}
              onClick={() => fetchUsers(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      </Card>

      {/* Modal novo usuário */}
      <Modal show={openNovo} onClose={() => setOpenNovo(false)}>
        <ModalHeader>Novo usuário</ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-3">
            <div>
              <Label htmlFor="novo-username">Usuário</Label>
              <TextInput
                id="novo-username"
                className="mt-1"
                value={novoUsername}
                onChange={(e) => setNovoUsername(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="novo-nome">Nome</Label>
              <TextInput
                id="novo-nome"
                className="mt-1"
                value={novoNome}
                onChange={(e) => setNovoNome(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="novo-email">E-mail</Label>
              <TextInput
                id="novo-email"
                type="email"
                className="mt-1"
                value={novoEmail}
                onChange={(e) => setNovoEmail(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="novo-local">Filial</Label>
              <Select
                id="novo-local"
                className="mt-1"
                value={novoLocal}
                onChange={(e) => setNovoLocal(e.target.value)}
              >
                <option value="">Selecione</option>
                {locals.map((local) => (
                  <option key={local.id} value={local.id}>
                    {local.id} - {local.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="nova-senha">Senha</Label>
              <TextInput
                id="nova-senha"
                type="password"
                className="mt-1"
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
              />
              <p className="mt-1 text-xs text-gray-500">
                Mínimo de 12 caracteres, com pelo menos uma letra e um número.
                Não pode conter o nome de usuário nem ser uma senha comum.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="novo-admin"
                checked={novoAdmin}
                onChange={(e) => setNovoAdmin(e.target.checked)}
              />
              <Label htmlFor="novo-admin">Administrador</Label>
            </div>
            {erroNovo && <Alert color="failure">{erroNovo}</Alert>}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button color="green" onClick={criarUsuario} disabled={salvandoNovo}>
            {salvandoNovo ? <Spinner size="sm" /> : "Cadastrar"}
          </Button>
          <Button color="gray" onClick={() => setOpenNovo(false)}>
            Cancelar
          </Button>
        </ModalFooter>
      </Modal>

      {/* Modal desativar/reativar */}
      <Modal
        show={alvo !== null}
        onClose={() => {
          if (!processando) {
            setAlvo(null);
            setAcao(null);
          }
        }}
      >
        <ModalHeader>
          {acao === "deactivate" ? "Desativar usuário" : "Reativar usuário"}
        </ModalHeader>
        <ModalBody>
          {acao === "deactivate" ? (
            <p className="text-gray-700 dark:text-gray-300">
              Deseja desativar <b>{alvo?.name}</b> ({alvo?.username})? Todas as
              sessões do usuário serão encerradas e ele não conseguirá entrar
              enquanto estiver desativado.
            </p>
          ) : (
            <p className="text-gray-700 dark:text-gray-300">
              Deseja reativar <b>{alvo?.name}</b> ({alvo?.username})? O usuário
              poderá entrar novamente.
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          <Button
            color={acao === "deactivate" ? "failure" : "success"}
            onClick={confirmarAcao}
            disabled={processando}
          >
            {processando ? (
              <Spinner size="sm" />
            ) : acao === "deactivate" ? (
              "Desativar"
            ) : (
              "Reativar"
            )}
          </Button>
          <Button
            color="gray"
            onClick={() => {
              setAlvo(null);
              setAcao(null);
            }}
            disabled={processando}
          >
            Cancelar
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
