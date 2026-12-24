import { useEffect, useState } from "react";
import { AxiosError } from "axios";
import {
  Badge,
  Button,
  Card,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Pagination,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadCell,
  TableRow,
  TextInput,
} from "flowbite-react";
import api from "../../api";
import { useAuthStore } from "../../store/authStore";
import { useLocalStock } from "../../store/localStockStore";
import TaskExportButtons from "../../components/TaskExportButtons";
import {
  ApprovalBadge,
  RejectionNote,
  type ApprovalInfo,
} from "../../components/Approval";
import {
  describeValueGuardError,
  getValueGuardError,
  isHighValueAlert,
  useHighValueConfirmation,
} from "../../components/HighValueAlert";

interface TaskProps extends ApprovalInfo {
  id: number;
  user_id: number;
  user_name: string;
  quantity: number;
  completed: boolean;
  branch_code: number;
  created_date: string;
}

interface TaskItemProps {
  id: number;
  task_id: number;
  product_external_id: number;
  code: string | null;
  product_name: string;
  quantity_system: number | null;
  quantity_real: number | null;
  difference: number | null;
  cost_total: number | null;
  created_date: string;
}

const toNumber = (value: number | string | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
};

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof AxiosError) {
    const data = err.response?.data as
      | { detail?: string; message?: string }
      | undefined;
    const detail = data?.detail ?? data?.message;
    if (detail) return String(detail);
  }
  return fallback;
}

export default function Tasks() {
  const user = useAuthStore((state) => state.user);
  const { localId } = useLocalStock();

  const [tasks, setTasks] = useState<TaskProps[]>([]);
  const [loading, setLoading] = useState(true);

  const [openCreate, setOpenCreate] = useState(false);
  const [newQuantity, setNewQuantity] = useState<number>(0);
  const [newDays, setNewDays] = useState<number>(30);
  const [createLoading, setCreateLoading] = useState(false);
  const [createMessage, setCreateMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const [selectedTask, setSelectedTask] = useState<TaskProps | null>(null);
  const [items, setItems] = useState<TaskItemProps[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const { request: confirmarValorAlto, modal: modalValorAlto } =
    useHighValueConfirmation();

  const [pagina, setPagina] = useState(1);
  const itensPorPagina = 5;
  const indiceInicial = (pagina - 1) * itensPorPagina;
  const indiceFinal = indiceInicial + itensPorPagina;
  const tasksPagina = tasks.slice(indiceInicial, indiceFinal);
  const totalPaginas = Math.max(1, Math.ceil(tasks.length / itensPorPagina));

  const branchCode = localId || user?.local || 0;

  async function fetchTasks() {
    try {
      setLoading(true);
      const res = await api.get("/task/");
      setTasks(res.data);
    } catch (err) {
      console.error("Erro ao listar tasks:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchTasks();
  }, []);

  async function fetchItems(taskId: number) {
    setItemsLoading(true);
    try {
      const res = await api.get(`/task/items/${taskId}`);
      const data = res.data as TaskItemProps[];
      setItems(
        data.map((i) => ({
          ...i,
          quantity_system: toNumber(i.quantity_system),
          quantity_real: toNumber(i.quantity_real),
        })),
      );
    } catch (err) {
      console.error("Erro ao buscar itens:", err);
    } finally {
      setItemsLoading(false);
    }
  }

  const handleOpenTask = async (task: TaskProps) => {
    setSelectedTask(task);
    setSaveMessage(null);
    await fetchItems(task.id);
  };

  const handleCloseTask = () => {
    setSelectedTask(null);
    setItems([]);
    setSaveMessage(null);
  };

  const handleChangeItem = (
    id: number,
    field: keyof TaskItemProps,
    value: number | boolean,
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  };

  const handleCreateTask = async () => {
    setCreateMessage(null);
    if (newQuantity <= 0) {
      setCreateMessage({
        type: "error",
        text: "Informe uma quantidade válida (maior que zero).",
      });
      return;
    }
    if (!branchCode) {
      setCreateMessage({
        type: "error",
        text: "Local de estoque não identificado. Recarregue a página.",
      });
      return;
    }
    if (!newDays || newDays < 1) {
      setCreateMessage({
        type: "error",
        text: "Informe a janela de dias (maior ou igual a 1).",
      });
      return;
    }

    setCreateLoading(true);
    try {
      const res = await api.post("/task/", {
        quantity: newQuantity,
        branch_code: branchCode,
        days: newDays,
      });
      setCreateMessage({
        type: "success",
        text: `Tarefa #${res.data.task.id} criada com ${res.data.items.length} produto(s) para conferir.`,
      });
      setNewQuantity(0);
      setNewDays(30);
      fetchTasks();
      setTimeout(() => setOpenCreate(false), 1500);
    } catch (err) {
      setCreateMessage({
        type: "error",
        text: getErrorMessage(err, "Erro ao criar tarefa. Tente novamente."),
      });
    } finally {
      setCreateLoading(false);
    }
  };

  const handleSave = async () => {
    if (!selectedTask) return;
    setSaveMessage(null);

    const missing = items.filter(
      (item) => item.quantity_system === null || item.quantity_real === null,
    );

    if (missing.length > 0) {
      setSaveMessage({
        type: "error",
        text: `Preencha as quantidades (Sistema e Real) de todos os ${items.length} item(ns). ${missing.length} ainda pendente(s).`,
      });
      return;
    }

    const payload = items.map((item) => ({
      id: item.id,
      quantity_system: item.quantity_system ?? 0,
      quantity_real: item.quantity_real ?? 0,
    }));

    // No PUT /task/items/ a confirmação vai na query string.
    const enviar = async (confirmado: boolean) => {
      await api.put(
        confirmado ? "/task/items/?confirm_high_value=true" : "/task/items/",
        payload,
      );
      setSaveMessage({
        type: "success",
        text: "Itens enviados com sucesso!",
      });
      handleCloseTask();
      fetchTasks();
    };

    setSaveLoading(true);
    try {
      await enviar(false);
    } catch (err) {
      const guardError = getValueGuardError(err);

      if (!isHighValueAlert(guardError)) {
        console.error("Erro ao salvar itens:", err);
        setSaveMessage({
          type: "error",
          text: guardError
            ? describeValueGuardError(guardError)
            : getErrorMessage(err, "Erro ao salvar as alterações."),
        });
        return;
      }

      // 422 HIGH_VALUE_ALERT: pede confirmação explícita e reenvia.
      setSaveLoading(false);
      const decisao = await confirmarValorAlto(
        guardError,
        `Tarefa #${selectedTask.id}`,
      );

      if (!decisao.confirmed) {
        setSaveMessage({
          type: "error",
          text: "Envio cancelado. Revise as quantidades e envie novamente.",
        });
        return;
      }

      setSaveLoading(true);
      try {
        await enviar(true);
      } catch (err2) {
        const guardError2 = getValueGuardError(err2);
        setSaveMessage({
          type: "error",
          text: guardError2
            ? describeValueGuardError(guardError2)
            : getErrorMessage(err2, "Erro ao salvar as alterações."),
        });
      }
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-2 sm:p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Tarefas de Conferência
          </h1>
          <p className="text-sm text-gray-300">
            Gere uma lista de produtos e envie a conferência realizada.
          </p>
        </div>
        <Button onClick={() => setOpenCreate(true)}>Nova Tarefa</Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner aria-label="Carregando dados..." size="xl" />
        </div>
      ) : tasks.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-gray-500 dark:text-gray-300">
            Nenhuma tarefa encontrada. Clique em "Nova Tarefa" para gerar.
          </p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tasksPagina.map((task) => (
              <Card key={task.id} className="shadow-md">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-lg font-bold text-gray-800 dark:text-white">
                      Tarefa #{task.id}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(task.created_date).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge color={task.completed ? "success" : "warning"}>
                      {task.completed ? "Concluída" : "Pendente"}
                    </Badge>
                    <ApprovalBadge status={task.approval_status} />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    Quantidade: <b>{task.quantity}</b>
                  </span>
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    Filial: <b>{task.branch_code}</b>
                  </span>
                </div>
                <RejectionNote item={task} className="mt-2" />
                <div className="mt-4">
                  <Button
                    size="xs"
                    onClick={() => handleOpenTask(task)}
                    className="w-full"
                  >
                    {task.completed ? "Ver Itens" : "Conferir Itens"}
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <div className="mt-6 flex justify-center">
            <Pagination
              currentPage={pagina}
              totalPages={totalPaginas}
              onPageChange={setPagina}
              showIcons
            />
          </div>
        </>
      )}

      {/* Modal: Nova Tarefa */}
      <Modal show={openCreate} onClose={() => setOpenCreate(false)}>
        <ModalHeader>Nova Tarefa de Conferência</ModalHeader>
        <ModalBody>
          <div className="flex flex-col gap-4">
            <p className="text-sm text-gray-500">
              Serão sorteados <b>{newQuantity || 0}</b> produtos pendentes de
              conferência na filial <b>{branchCode || "—"}</b>, sem verificação
              nos últimos <b>{newDays || 0}</b> dia(s).
            </p>
            <Label htmlFor="quantidade-nova">Quantidade de itens</Label>
            <TextInput
              id="quantidade-nova"
              type="number"
              min={1}
              value={newQuantity || ""}
              onChange={(e) => setNewQuantity(Number(e.target.value))}
            />
            <Label htmlFor="dias-nova">Dias sem verificação</Label>
            <TextInput
              id="dias-nova"
              type="number"
              min={1}
              value={newDays || ""}
              onChange={(e) => setNewDays(Number(e.target.value))}
            />
            <p className="text-xs text-gray-500">
              Produtos conferidos nessa filial dentro desse período não serão
              sorteados. Padrão: 30 dias.
            </p>
            {createMessage && (
              <p
                className={`text-sm ${
                  createMessage.type === "error"
                    ? "text-red-600"
                    : "text-green-600"
                }`}
              >
                {createMessage.text}
              </p>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button onClick={handleCreateTask} disabled={createLoading}>
            {createLoading ? <Spinner size="sm" /> : "Gerar"}
          </Button>
          <Button color="gray" onClick={() => setOpenCreate(false)}>
            Cancelar
          </Button>
        </ModalFooter>
      </Modal>

      {/* Modal: Itens da task */}
      <Modal show={selectedTask !== null} onClose={handleCloseTask} size="5xl">
        <ModalHeader>
          Itens da Tarefa #{selectedTask?.id}{" "}
          {selectedTask?.completed ? "(Concluída)" : "(Em andamento)"}
        </ModalHeader>
        <ModalBody>
          {itemsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Spinner aria-label="Carregando itens..." size="xl" />
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-gray-500 dark:text-gray-300">
                  {items.length} item(ns) • Exporte em Excel, PDF ou imprima em
                  folha A4.
                </p>
                {selectedTask && (
                  <TaskExportButtons
                    items={items}
                    meta={{
                      id: selectedTask.id,
                      userName: selectedTask.user_name,
                      branchCode: selectedTask.branch_code,
                      createdDate: selectedTask.created_date,
                      completed: selectedTask.completed,
                    }}
                    disabled={itemsLoading}
                  />
                )}
              </div>
              <div className="overflow-x-auto">
                <Table hoverable className="min-w-[560px] text-center">
                  <TableHead>
                    <TableRow>
                      <TableHeadCell>Código</TableHeadCell>
                      <TableHeadCell>Produto</TableHeadCell>
                      <TableHeadCell>Qtd Sistema</TableHeadCell>
                      <TableHeadCell>Qtd Real</TableHeadCell>
                      <TableHeadCell>Diferença</TableHeadCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow
                        key={item.id}
                        className="bg-white dark:bg-gray-800"
                      >
                        <TableCell>{item.code || "—"}</TableCell>
                        <TableCell>{item.product_name}</TableCell>
                        <TableCell>
                          {selectedTask?.completed ? (
                            (item.quantity_system ?? "—")
                          ) : (
                            <TextInput
                              type="number"
                              value={item.quantity_system ?? ""}
                              onChange={(e) =>
                                handleChangeItem(
                                  item.id,
                                  "quantity_system",
                                  Number(e.target.value),
                                )
                              }
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          {selectedTask?.completed ? (
                            (item.quantity_real ?? "—")
                          ) : (
                            <TextInput
                              type="number"
                              value={item.quantity_real ?? ""}
                              onChange={(e) =>
                                handleChangeItem(
                                  item.id,
                                  "quantity_real",
                                  Number(e.target.value),
                                )
                              }
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          {item.difference !== null &&
                          item.difference !== undefined
                            ? (Number(item.difference) || 0).toLocaleString(
                                "pt-BR",
                              )
                            : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          {saveMessage && (
            <p
              className={`mt-4 text-sm ${
                saveMessage.type === "error" ? "text-red-600" : "text-green-600"
              }`}
            >
              {saveMessage.text}
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          {!selectedTask?.completed && (
            <Button onClick={handleSave} disabled={saveLoading}>
              {saveLoading ? <Spinner size="sm" /> : "Enviar Conferência"}
            </Button>
          )}
          <Button color="gray" onClick={handleCloseTask}>
            Fechar
          </Button>
        </ModalFooter>
      </Modal>

      {modalValorAlto}
    </div>
  );
}
