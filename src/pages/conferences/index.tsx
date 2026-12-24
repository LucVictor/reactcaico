// index.tsx
import { useEffect, useState } from "react";
import { useAuthStore } from "../../store/authStore";
import { CadastrarConferencia } from "./create";
import {
  Button,
  Modal,
  ModalBody,
  ModalHeader,
  Card,
  Badge,
  Spinner,
} from "flowbite-react";
import TabelaDinamica from "./table";
import api from "../../api";
import GraficoConferenciasDia from "./chart";
import dayjs from "dayjs";

export interface ProdutoConferidoProps {
  id: number;
  product_name: string;
  product_code: string;
  quantity_real: number;
  quantity_system: number;
  diference: number;
  cost_total: number;
  created_date: string;
  created_by?: string;
  user_id?: number | null;
  date_: string;
}

export default function TableComponent() {
  const [produtosConferidos, setProdutosConferidos] = useState<
    ProdutoConferidoProps[]
  >([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const user = useAuthStore((state) => state.user);

  const pertenceAoUsuario = (d: ProdutoConferidoProps) => {
    if (d.user_id !== undefined && d.user_id !== null) {
      return d.user_id === user?.id;
    }
    if (d.created_by) return d.created_by === user?.name;
    return !user?.admin;
  };

  const totalProdutosConferidosDia = () => {
    const hojeFormatado = dayjs().format("YYYY-MM-DD");
    return [...produtosConferidos].filter(
      (d) => d.date_.split("T")[0] === hojeFormatado && pertenceAoUsuario(d),
    ).length;
  };

  const produtosConferidosHoje = totalProdutosConferidosDia();

  async function fetchAll() {
    setIsLoading(true);
    try {
      const conferidos = await api.get("/conference/");

      setProdutosConferidos(
        (Array.isArray(conferidos.data) ? conferidos.data : []).filter(
          (d: ProdutoConferidoProps) => pertenceAoUsuario(d),
        ),
      );
    } catch (err) {
      console.error(err);
      setProdutosConferidos([]);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchAll();
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Spinner size="xl" aria-label="Loading..." />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-6 p-2 opacity-95 sm:p-5">
      {/* Cards de informações */}
      <div className="flex w-full flex-col items-center gap-6 md:flex-row md:justify-center">
        <Card className="w-full max-w-sm text-center">
          <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            Informações Gerais
          </h2>
          <p className="mt-2 flex flex-col gap-2 font-normal text-gray-700 dark:text-gray-400">
            <Badge className="m-auto w-fit">
              Total de produtos conferidos hoje: {produtosConferidosHoje}
            </Badge>
            <Badge className="m-auto w-fit">
              Total de produtos conferidos no mês: {produtosConferidos.length}
            </Badge>
          </p>
        </Card>

        <Card className="h-96 w-full max-w-2xl">
          {/* Card maior para o gráfico */}
          <GraficoConferenciasDia produtosConferidos={produtosConferidos} />
        </Card>
      </div>

      {/* Botão Cadastrar centralizado */}
      <div className="flex w-full max-w-6xl justify-end">
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-gray-700 p-3 text-white dark:bg-gray-700">
          <h3 className="mb-2 w-full text-center">Opções:</h3>
          <div className="m-auto w-fit">
            <BotaoCadastrar onAtualizar={fetchAll} />
          </div>
        </div>
      </div>

      {/* Tabela centralizada e maior */}
      <Card className="w-full max-w-6xl overflow-x-auto">
        <h2 className="text-center text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          Listagem:
        </h2>
        <TabelaDinamica
          produtos={[...produtosConferidos]}
          onAtualizar={fetchAll}
        />
      </Card>
    </div>
  );
}

interface BotaoCadastrarProps {
  onAtualizar: () => void;
}

export function BotaoCadastrar({ onAtualizar }: BotaoCadastrarProps) {
  const [openModal, setOpenModal] = useState(false);

  const handleClose = () => {
    setOpenModal(false);
    onAtualizar();
  };

  return (
    <div className="flex justify-center">
      <Button color="green" size="sm" onClick={() => setOpenModal(true)}>
        Cadastrar
      </Button>

      <Modal
        show={openModal}
        onClose={handleClose}
        size="7xl" // 🧩 modal bem grande
        className="overflow-y-auto" // 🔥 rolagem e responsividade
      >
        <ModalHeader>Cadastrar Conferência</ModalHeader>
        <ModalBody className="p-4 dark:bg-gray-800">
          <CadastrarConferencia onSucesso={handleClose} />
        </ModalBody>
      </Modal>
    </div>
  );
}
