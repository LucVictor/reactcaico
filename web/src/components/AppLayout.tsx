import { ReactNode, useEffect, useMemo, useState } from "react";
import caicoLogo from "../static/logo.png";
import { useAuthStore } from "../store/authStore";
import { useLocalStock } from "../store/localStockStore";
import Mailbox from "./Mailbox";

import { useProtectedUrl } from "./ProtectedImage";
import {
  Button,
  ButtonGroup,
  Dropdown,
  DropdownHeader,
  Avatar,
  DropdownItem,
  DropdownDivider,
} from "flowbite-react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import "../pages/styles.css";
import avatar from "../static/user.png";
import WarningBar from "./WarningBar";
import { ThemeLogo } from "../theme/ThemeLogo";
import { ThemeMenuItems } from "../theme/ThemeMenuItems";
import { HolidayBadge } from "../theme/HolidayBadge";
import { BoxAssistant } from "./BoxAssistant";
import {
  fetchAssistantTips,
  getTipProducts,
  type AssistantTip,
} from "../services/assistant";
import { useAssistantStore } from "../store/assistantStore";

interface AppLayoutProps {
  children: ReactNode;
}

interface Local {
  id: number;
  name: string;
}

interface Message {
  id: number;
  read: boolean;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logoutUser = useAuthStore((s) => s.logout);
  const logoutAllUser = useAuthStore((s) => s.logoutAll);
  const { localName, setLocalStock } = useLocalStock();
  const avatarUrl = useProtectedUrl(user?.profile_photo);

  const assistantEnabled = useAssistantStore((state) => state.enabled);
  const chatOpen = useAssistantStore((state) => state.chatOpen);
  const toggleAssistant = useAssistantStore((state) => state.toggleEnabled);
  const dismissedProducts = useAssistantStore(
    (state) => state.dismissedProducts,
  );
  const dismissProduct = useAssistantStore((state) => state.dismissProduct);
  const openChat = useAssistantStore((state) => state.openChat);
  const closeChat = useAssistantStore((state) => state.closeChat);

  const [locais, setLocais] = useState<Local[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [assistantTips, setAssistantTips] = useState<AssistantTip[]>([]);
  const [acknowledgedTipIds, setAcknowledgedTipIds] = useState<string[]>([]);

  const logout = async () => {
    await logoutUser();
    navigate("/login");
  };

  const logoutAll = async () => {
    await logoutAllUser();
    navigate("/login");
  };

  const changeVersion = () => {
    try {
      localStorage.removeItem("caico:portal:versao");
    } catch {
      // Armazenamento indisponível: segue para o portal.
    }
    window.location.href =
      import.meta.env.VITE_PORTAL_URL ||
      import.meta.env.BASE_URL.replace(/web\/$/, "") ||
      "/";
  };

  // Carrega locais
  useEffect(() => {
    async function fetchLocais() {
      try {
        const response = await api.get("/local/");
        setLocais(response.data);
      } catch (err) {
        console.error("Erro ao buscar locais:", err);
      }
    }
    fetchLocais();
  }, []);

  // Sincroniza local do usuário
  useEffect(() => {
    if (user && locais.length > 0) {
      const localDoUsuario = locais.find((l) => l.id === user.local);
      if (localDoUsuario) {
        setLocalStock(localDoUsuario.id, localDoUsuario.name);
      }
    }
  }, [user, locais, setLocalStock]);

  // Carrega contador de mensagens não lidas
  useEffect(() => {
    async function fetchMensagens() {
      try {
        const res = await api.get("/message/mailbox");

        const msgs: Message[] = Array.isArray(res.data)
          ? res.data
          : (res.data?.messages ?? []);

        const unread = msgs.filter((m) => !m.read).length;
        setUnreadCount(unread);
      } catch (e) {
        console.error("Erro ao buscar mensagens:", e);
      }
    }

    fetchMensagens();
  }, []);

  // Loads contextual tips from the backend while the assistant is enabled.
  useEffect(() => {
    if (!assistantEnabled) return;

    let cancelled = false;
    fetchAssistantTips()
      .then((response) => {
        if (!cancelled) setAssistantTips(response.dicas);
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Erro ao carregar dicas do assistente:", error);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [assistantEnabled, user?.id]);

  const branchNames = useMemo<Record<number, string>>(
    () =>
      Object.fromEntries(
        locais.map((local) => [local.id, local.name]),
      ) as Record<number, string>,
    [locais],
  );

  const visibleTips = useMemo(
    () =>
      assistantTips.filter((tip) => {
        if (acknowledgedTipIds.includes(tip.id)) return false;
        if (tip.id === "vencimentos_outra_filial") {
          return getTipProducts(tip).some(
            (product) => !dismissedProducts.includes(product.codigo),
          );
        }
        return true;
      }),
    [assistantTips, acknowledgedTipIds, dismissedProducts],
  );

  const currentTip = visibleTips[0] ?? null;
  const currentProducts = currentTip
    ? getTipProducts(currentTip).filter(
        (product) => !dismissedProducts.includes(product.codigo),
      )
    : [];

  const handleAcknowledgeTip = () => {
    if (!currentTip) return;
    setAcknowledgedTipIds((ids) =>
      ids.includes(currentTip.id) ? ids : [...ids, currentTip.id],
    );
  };

  const handleDismissProduct = (productCode: string) => {
    dismissProduct(productCode);
    if (!currentTip) return;
    const remaining = getTipProducts(currentTip).filter(
      (product) =>
        product.codigo !== productCode &&
        !dismissedProducts.includes(product.codigo),
    );
    if (remaining.length === 0) {
      setAcknowledgedTipIds((ids) =>
        ids.includes(currentTip.id) ? ids : [...ids, currentTip.id],
      );
    }
  };

  const navItems = [
    { label: "Vencimentos", path: "/vencimentos" },
    { label: "Avarias", path: "/avarias" },
    { label: "Ferramentas", path: "/ferramentas-estoque" },
    { label: "Conferências", path: "/conferencias" },
    { label: "Ocorrências", path: "/ocorrencias" },
    { label: "Recebimentos", path: "/recebimento" },
    { label: "Metas", path: "/metas" },
    { label: "Pontos", path: "/pontos" },
    { label: "Checklist", path: "/checklist" },
    { label: "Tarefas", path: "/tasks" },
  ];

  return (
    <div className="dark relative min-h-screen flex-col">
      <WarningBar />
      <div className="background-animado"></div>
      <div className="top-bar relative z-20 flex h-16 items-center justify-between gap-2 p-2">
        {/* LOGO */}
        <div className="flex shrink-0 items-center gap-3">
          <ThemeLogo src={caicoLogo} width={52} />
          <HolidayBadge className="theme-holiday-badge--header" />
        </div>

        {/* NAV */}
        <div className="flex min-w-0 items-center gap-2">
          {/* Navegação completa (tablet/desktop) */}
          <div className="hidden xl:block">
            <ButtonGroup>
              {navItems.map((item) => (
                <Button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  color="alternative"
                >
                  {item.label}
                </Button>
              ))}
            </ButtonGroup>
          </div>

          {/* Menu compacto para celular */}
          <div className="xl:hidden">
            <Dropdown
              inline
              label="Menu"
              className="max-h-[70vh] overflow-y-auto"
            >
              {navItems.map((item) => (
                <DropdownItem
                  key={item.path}
                  onClick={() => navigate(item.path)}
                >
                  {item.label}
                </DropdownItem>
              ))}
            </Dropdown>
          </div>

          {/* DROPDOWN DO AVATAR */}
          <Dropdown
            arrowIcon={false}
            inline
            className="dropdown-fix"
            label={
              <div className="relative inline-block">
                <Avatar
                  alt="User profile"
                  img={avatarUrl ?? avatar}
                  className="relative z-10 ring-2 ring-red-500"
                  rounded
                />
              </div>
            }
          >
            <DropdownHeader>
              <span className="block text-sm">
                {user ? user.name : "Carregando..."}
              </span>
            </DropdownHeader>

            <DropdownItem disabled>Local de estoque: {localName}</DropdownItem>

            {/* BOTÃO MENSAGENS */}
            <DropdownItem onClick={() => setMessagesOpen(true)}>
              <div className="relative">
                <span>Mensagens</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-6 rounded-full bg-red-500 px-2 text-xs text-white">
                    {unreadCount}
                  </span>
                )}
              </div>
            </DropdownItem>

            <DropdownItem onClick={toggleAssistant}>
              {assistantEnabled ? "Desativar ajudante" : "Ativar ajudante"}
            </DropdownItem>

            <DropdownItem onClick={() => navigate("/profile")}>
              Perfil
            </DropdownItem>

            {user?.admin && (
              <>
                <DropdownItem onClick={() => navigate("/admin/usuarios")}>
                  Adm: Usuários
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/Logs")}>
                  Adm: Logs
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/lgpd")}>
                  Adm: LGPD e Segurança
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/contestacoes")}>
                  Adm: Contestações
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/incidentes")}>
                  Adm: Incidentes
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/receipt")}>
                  Adm: Recebimentos
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/checklist")}>
                  Adm: Checklist
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/pontos")}>
                  Adm: Pontos
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/rank")}>
                  Adm: Rank
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/rank/boost")}>
                  Adm: Verificação de Boosts
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/rank/analise")}>
                  Adm: Rank Analise
                </DropdownItem>
                <DropdownItem
                  onClick={() => navigate("/admin/conferencia/analise")}
                >
                  Adm: Conferência Analise
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/metas")}>
                  Adm: Conferência Meta
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/tasks")}>
                  Adm: Tarefas
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/aprovacoes")}>
                  Adm: Aprovações
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/avarias")}>
                  Adm: Relatório de Avarias
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/admin/erp-json")}>
                  Adm: ERP JSON
                </DropdownItem>
                <DropdownItem onClick={() => navigate("/task/admin/export")}>
                  Adm: Exportação
                </DropdownItem>
              </>
            )}

            <ThemeMenuItems />

            <DropdownItem onClick={changeVersion}>
              Trocar de versão
            </DropdownItem>

            <DropdownDivider />

            <DropdownItem onClick={logoutAll}>
              Sair de todos os aparelhos
            </DropdownItem>
            <DropdownItem onClick={logout}>Sair 🔴</DropdownItem>
          </Dropdown>
        </div>
      </div>

      {/* CAIXA DE MENSAGENS */}
      <Mailbox open={messagesOpen} onClose={() => setMessagesOpen(false)} />

      {/* ASSISTENTE DE ESTOQUE */}
      {assistantEnabled && (
        <BoxAssistant
          tip={currentTip}
          products={currentProducts}
          branchNames={branchNames}
          chatOpen={chatOpen}
          onAcknowledge={handleAcknowledgeTip}
          onDismissProduct={handleDismissProduct}
          onOpenChat={openChat}
          onCloseChat={closeChat}
        />
      )}

      {/* CONTEÚDO DA PÁGINA */}
      <div className="relative z-10 p-2 sm:p-4">{children}</div>
    </div>
  );
}
