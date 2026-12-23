// src/routes.ts
import IndexAvarias from "./pages/avarias";
import IndexConferencias from "./pages/conferencias";
import IndexVencimentos from "./pages/vencimentos";
import IndexProfile from "./pages/profile/index";
import Layout from "./pages/layout";
import Login from "./pages/login/index";
import Tasks from "./pages/tasks";
import AdminTasks from "./pages/admin/tasks";
import AdminAprovacoes from "./pages/admin/aprovacoes";
import AdminAvarias from "./pages/admin/avarias";
import VisualizarVencimentos from "./pages/vencimentos/visualizar";
import IndexPoints from "./pages/rank/index";
import IndexMetas from "./pages/metas";
import { ConferenciaCalendario } from "./pages/metas/conferenciaCalendario";
import { IndicadorAvaria } from "./pages/metas/avariasMetas";
import LogsPagina from "./pages/admin/logs";
import PointsPagina from "./pages/admin/points";
import type { JSX } from "react";
import AdminPoints from "./pages/admin/rank";
import AdminRankBoost from "./pages/admin/rank/boost";
import AdminPointsAnalytics from "./pages/admin/points/analise";
import AdminConferenciaAnalytics from "./pages/admin/conference";
import CreateTargetConference from "./pages/admin/target";
import ReceiptPage from "./pages/recebimento";
import AdminReceipt from "./pages/admin/receipt";
import ChecklistSemana from "./pages/checklist";
import ChecklistAdmin from "./pages/admin/checklist";
import Auditoria from "./pages/auditoria";
import { TaskExportPage, AdminTaskExportPage } from "./pages/taskExport";
import { AdminErpJsonUploadPage } from "./pages/admin/external";
import StockToolsPage from "./pages/stockTools";
import OcorrenciasPage from "./pages/ocorrencias";
import AdminUsersPage from "./pages/admin/users";
import AdminLgpdPage from "./pages/admin/lgpd";
import AdminContestacoesPage from "./pages/admin/contestacoes";
import AdminIncidentesPage from "./pages/admin/incidentes";
export interface AppRoute {
  path: string;
  element: JSX.Element;
  protected?: boolean;
  adminOnly?: boolean;
}

export const routes: AppRoute[] = [
  { path: "/login", element: <Login /> },

  // Rotas protegidas
  {
    path: "/",
    element: <Layout pagina={<IndexVencimentos />} />,
    protected: true,
  },
  {
    path: "/avarias",
    element: <Layout pagina={<IndexAvarias />} />,
    protected: true,
  },
  {
    path: "/ferramentas-estoque",
    element: <Layout pagina={<StockToolsPage />} />,
    protected: true,
  },
  {
    path: "/conferencias",
    element: <Layout pagina={<IndexConferencias />} />,
    protected: true,
  },
  {
    path: "/ocorrencias",
    element: <Layout pagina={<OcorrenciasPage />} />,
    protected: true,
  },
  {
    path: "/vencimentos",
    element: <Layout pagina={<IndexVencimentos />} />,
    protected: true,
  },
  {
    path: "/profile",
    element: <Layout pagina={<IndexProfile />} />,
    protected: true,
  },
  {
    path: "/metas",
    element: <Layout pagina={<IndexMetas />} />,
    protected: true,
  },
  {
    path: "/metas/conferencia",
    element: <Layout pagina={<ConferenciaCalendario />} />,
    protected: true,
  },
  {
    path: "/metas/avarias",
    element: <Layout pagina={<IndicadorAvaria />} />,
    protected: true,
  },
  {
    path: "/tarefas",
    element: <Layout pagina={<Tasks />} />,
    protected: true,
  },
  {
    path: "/tasks",
    element: <Layout pagina={<Tasks />} />,
    protected: true,
  },
  {
    path: "/admin/tasks",
    element: <Layout pagina={<AdminTasks />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/aprovacoes",
    element: <Layout pagina={<AdminAprovacoes />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/avarias",
    element: <Layout pagina={<AdminAvarias />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/erp-json",
    element: <Layout pagina={<AdminErpJsonUploadPage />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/recebimento",
    element: <Layout pagina={<ReceiptPage />} />,
    protected: true,
  },
  {
    path: "/vencimentos/visualizar",
    element: <VisualizarVencimentos />,
    protected: false,
  },
  {
    path: "/pontos",
    element: <Layout pagina={<IndexPoints />} />,
    protected: true,
  },
  {
    path: "/checklist",
    element: <Layout pagina={<ChecklistSemana />} />,
    protected: true,
  },
  {
    path: "/auditoria",
    element: <Layout pagina={<Auditoria />} />,
    protected: true,
  },

  // Rotas admin
  {
    path: "/admin/usuarios",
    element: <Layout pagina={<AdminUsersPage />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/logs",
    element: <Layout pagina={<LogsPagina />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/lgpd",
    element: <Layout pagina={<AdminLgpdPage />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/contestacoes",
    element: <Layout pagina={<AdminContestacoesPage />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/incidentes",
    element: <Layout pagina={<AdminIncidentesPage />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/receipt",
    element: <Layout pagina={<AdminReceipt />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/checklist",
    element: <Layout pagina={<ChecklistAdmin />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/pontos",
    element: <Layout pagina={<PointsPagina />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/rank",
    element: <Layout pagina={<AdminPoints />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/rank/boost",
    element: <Layout pagina={<AdminRankBoost />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/rank/analise",
    element: <Layout pagina={<AdminPointsAnalytics />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/conferencia/analise",
    element: <Layout pagina={<AdminConferenciaAnalytics />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/metas",
    element: <Layout pagina={<CreateTargetConference />} />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/task/export",
    element: <Layout pagina={<TaskExportPage />} />,
    protected: true,
  },
  {
    path: "/task/admin/export",
    element: <Layout pagina={<AdminTaskExportPage />} />,
    protected: true,
    adminOnly: true,
  },

  // Catch-all
  { path: "*", element: <h1>404 - Página não encontrada</h1> },
];
