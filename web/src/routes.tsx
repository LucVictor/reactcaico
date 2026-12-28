// src/routes.ts
import { Navigate } from "react-router-dom";
import IndexAvarias from "./pages/damages";
import IndexConferencias from "./pages/conferences";
import IndexVencimentos from "./pages/expirations";
import IndexProfile from "./pages/profile/index";
import Login from "./pages/login/index";
import Tasks from "./pages/tasks";
import AdminTasks from "./pages/admin/tasks";
import AdminAprovacoes from "./pages/admin/approvals";
import AdminAvarias from "./pages/admin/damages";
import VisualizarVencimentos from "./pages/expirations/view";
import IndexPoints from "./pages/rank/index";
import IndexMetas from "./pages/targets";
import { ConferenciaCalendario } from "./pages/targets/ConferenceCalendar";
import { IndicadorAvaria } from "./pages/targets/DamageTargets";
import LogsPagina from "./pages/admin/logs";
import PointsPagina from "./pages/admin/points";
import type { JSX } from "react";
import AdminPoints from "./pages/admin/rank";
import AdminRankBoost from "./pages/admin/rank/boost";
import AdminPointsAnalytics from "./pages/admin/points/analytics";
import AdminConferenciaAnalytics from "./pages/admin/conference";
import CreateTargetConference from "./pages/admin/target";
import ReceiptPage from "./pages/receipt";
import AdminReceipt from "./pages/admin/receipt";
import ChecklistSemana from "./pages/checklist";
import ChecklistAdmin from "./pages/admin/checklist";
import Auditoria from "./pages/audit";
import { TaskExportPage, AdminTaskExportPage } from "./pages/taskExport";
import { AdminErpJsonUploadPage } from "./pages/admin/external";
import StockToolsPage from "./pages/stockTools";
import OcorrenciasPage from "./pages/occurrences";
import AdminUsersPage from "./pages/admin/users";
import AdminLgpdPage from "./pages/admin/lgpd";
import AdminContestacoesPage from "./pages/admin/contests";
import AdminIncidentesPage from "./pages/admin/incidents";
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
    element: <IndexVencimentos />,
    protected: true,
  },
  {
    path: "/avarias",
    element: <IndexAvarias />,
    protected: true,
  },
  {
    path: "/ferramentas-estoque",
    element: <StockToolsPage />,
    protected: true,
  },
  {
    path: "/conferencias",
    element: <IndexConferencias />,
    protected: true,
  },
  {
    path: "/ocorrencias",
    element: <OcorrenciasPage />,
    protected: true,
  },
  {
    path: "/vencimentos",
    element: <IndexVencimentos />,
    protected: true,
  },
  {
    path: "/profile",
    element: <IndexProfile />,
    protected: true,
  },
  {
    path: "/metas",
    element: <IndexMetas />,
    protected: true,
  },
  {
    path: "/metas/conferencia",
    element: <ConferenciaCalendario />,
    protected: true,
  },
  {
    path: "/metas/avarias",
    element: <IndicadorAvaria />,
    protected: true,
  },
  {
    path: "/tarefas",
    element: <Navigate to="/tasks" replace />,
  },
  {
    path: "/tasks",
    element: <Tasks />,
    protected: true,
  },
  {
    path: "/admin/tasks",
    element: <AdminTasks />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/aprovacoes",
    element: <AdminAprovacoes />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/avarias",
    element: <AdminAvarias />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/erp-json",
    element: <AdminErpJsonUploadPage />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/recebimento",
    element: <ReceiptPage />,
    protected: true,
  },
  {
    path: "/vencimentos/visualizar",
    element: <VisualizarVencimentos />,
    protected: false,
  },
  {
    path: "/pontos",
    element: <IndexPoints />,
    protected: true,
  },
  {
    path: "/checklist",
    element: <ChecklistSemana />,
    protected: true,
  },
  {
    path: "/auditoria",
    element: <Auditoria />,
    protected: true,
  },

  // Rotas admin
  {
    path: "/admin/usuarios",
    element: <AdminUsersPage />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/logs",
    element: <LogsPagina />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/lgpd",
    element: <AdminLgpdPage />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/contestacoes",
    element: <AdminContestacoesPage />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/incidentes",
    element: <AdminIncidentesPage />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/receipt",
    element: <AdminReceipt />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/checklist",
    element: <ChecklistAdmin />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/pontos",
    element: <PointsPagina />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/rank",
    element: <AdminPoints />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/rank/boost",
    element: <AdminRankBoost />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/rank/analise",
    element: <AdminPointsAnalytics />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/conferencia/analise",
    element: <AdminConferenciaAnalytics />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/admin/metas",
    element: <CreateTargetConference />,
    protected: true,
    adminOnly: true,
  },
  {
    path: "/task/export",
    element: <TaskExportPage />,
    protected: true,
  },
  {
    path: "/task/admin/export",
    element: <AdminTaskExportPage />,
    protected: true,
    adminOnly: true,
  },

  // Catch-all
  { path: "*", element: <h1>404 - Página não encontrada</h1> },
];
