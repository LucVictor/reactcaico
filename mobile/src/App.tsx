import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { sessionManager, remainingSeconds, isExpired, type Session } from './session'
import { NavProvider, Routes, useNav, type RouteName } from './nav'
import { localRepository } from './api/repositories'
import type { LocalItem } from './api/models'
import { AlertDialog, ProfileAvatar, Spinner, Icon, fullPhotoUrl } from './ui/components'
import WarningBar from './ui/WarningBar'
import { prettyShortDuration } from './core/format'
import { PORTAL_STORAGE_KEY, PORTAL_URL } from './config'
import LoginScreen from './screens/LoginScreen'
import LookupScreen from './screens/LookupScreen'
import { ShelfLifeListScreen, ShelfLifeFormScreen } from './screens/ShelfLifeScreens'
import { DamagedListScreen, DamagedFormScreen } from './screens/DamagedScreens'
import { ConferenceListScreen, ConferenceFormScreen } from './screens/ConferenceScreens'
import TargetScreen from './screens/TargetScreen'
import ScannerScreen from './screens/ScannerScreen'
import { TaskListScreen, TaskNewScreen, TaskDetailScreen, TaskAdminListScreen } from './screens/TaskScreens'
import { ReceiptHomeScreen, ReceiptFormScreen } from './screens/ReceiptScreens'
import { StockOccurrenceListScreen, StockOccurrenceFormScreen, StockOccurrenceDetailScreen } from './screens/StockOccurrenceScreens'
import ProfileScreen from './screens/ProfileScreen'
import MailboxScreen from './screens/MessageScreens'
import AssistantScreen from './screens/AssistantScreen'
import RankScreen from './screens/RankScreen'
import ChecklistScreen from './screens/ChecklistScreen'
import StockToolsScreen from './screens/StockToolsScreen'
import AuditScreen from './screens/AuditScreen'
import TaskExportScreen from './screens/TaskExportScreen'
import PublicExpirationsScreen from './screens/PublicExpirationsScreen'

// ---------- Locais (filiais) compartilhados entre as telas ----------

interface LocalsValue {
  locals: LocalItem[]
  localName: (id: number) => string
  reloadLocals: () => void
}

const LocalsContext = createContext<LocalsValue>({
  locals: [],
  localName: (id) => `Filial ${id}`,
  reloadLocals: () => {},
})

export function useLocals(): LocalsValue {
  return useContext(LocalsContext)
}

// ---------- Aviso de expiração da sessão ----------

const EXPIRY_WARNING_SECONDS = 5 * 60

function SessionExpiryNotice({ session }: { session: Session }) {
  const [remaining, setRemaining] = useState(() => remainingSeconds(session))
  const [acknowledged, setAcknowledged] = useState(false)

  useEffect(() => {
    setAcknowledged(false)
    setRemaining(remainingSeconds(session))
    const timer = window.setInterval(() => {
      const r = remainingSeconds(session)
      setRemaining(r)
      if (r <= 0) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [session.exp])

  if (acknowledged || remaining < 1 || remaining > EXPIRY_WARNING_SECONDS) return null

  return (
    <AlertDialog
      title="Sessão quase expirando"
      message={
        `Em ${prettyShortDuration(remaining)} sua sessão será encerrada e você precisará entrar de novo. ` +
        'Pode terminar de preencher a tela: o rascunho fica guardado no aparelho mesmo após o logout.'
      }
      confirmText="Continuar trabalhando"
      dismissText="Sair agora"
      onConfirm={() => setAcknowledged(true)}
      onDismiss={() => sessionManager.logout()}
    />
  )
}

// ---------- Menu lateral + estrutura principal ----------

const TABS: { route: RouteName; label: string; icon: string }[] = [
  { route: Routes.LOOKUP, label: 'Verificação', icon: 'qr_code_scanner' },
  { route: Routes.SHELF_LIST, label: 'Vencimentos', icon: 'event_note' },
  { route: Routes.DAMAGED_LIST, label: 'Avarias', icon: 'warning_amber' },
  { route: Routes.CONFERENCE_LIST, label: 'Conferência', icon: 'fact_check' },
  { route: Routes.CONFERENCE_TARGET, label: 'Meta', icon: 'speed' },
  { route: Routes.TASK_LIST, label: 'Tarefas', icon: 'task_alt' },
]

const TITLES: Partial<Record<RouteName, string>> = {
  [Routes.SHELF_NEW]: 'Novo vencimento',
  [Routes.DAMAGED_NEW]: 'Nova avaria',
  [Routes.CONFERENCE_NEW]: 'Nova conferência',
  [Routes.TASK_NEW]: 'Nova tarefa',
  [Routes.TASK_DETAIL]: 'Tarefa',
  [Routes.TASK_ADMIN_LIST]: 'Acompanhamento',
  [Routes.RECEIPT_HOME]: 'Recebimento',
  [Routes.RECEIPT_NEW_ITEM]: 'Receber produto',
  [Routes.STOCK_OCCURRENCE_LIST]: 'Ocorrências de estoque',
  [Routes.STOCK_OCCURRENCE_NEW]: 'Nova ocorrência',
  [Routes.STOCK_OCCURRENCE_DETAIL]: 'Ocorrência',
  [Routes.SCANNER]: 'Escanear código de barras',
  [Routes.PROFILE]: 'Meu perfil',
  [Routes.MESSAGES]: 'Mensagens',
  [Routes.ASSISTANT]: 'Assistente',
  [Routes.RANK]: 'Pontos e ranking',
  [Routes.CHECKLIST]: 'Checklist semanal',
  [Routes.STOCK_TOOLS]: 'Ferramentas de estoque',
  [Routes.AUDIT]: 'Auditoria de produto',
  [Routes.TASK_EXPORT]: 'Exportar tarefas',
  [Routes.PUBLIC_EXPIRATIONS]: 'Vencimentos públicos',
}

const BACK_ROUTES: RouteName[] = [
  Routes.SHELF_NEW, Routes.DAMAGED_NEW, Routes.CONFERENCE_NEW, Routes.TASK_NEW, Routes.TASK_DETAIL,
  Routes.TASK_ADMIN_LIST, Routes.RECEIPT_NEW_ITEM, Routes.STOCK_OCCURRENCE_NEW,
  Routes.STOCK_OCCURRENCE_DETAIL, Routes.SCANNER,
]

function isTabSelected(route: RouteName, tabRoute: RouteName): boolean {
  if (route === Routes.DAMAGED_NEW && tabRoute === Routes.DAMAGED_LIST) return true
  if ((route === Routes.TASK_NEW || route === Routes.TASK_DETAIL || route === Routes.TASK_ADMIN_LIST) && tabRoute === Routes.TASK_LIST) return true
  return tabRoute === route
}

function MainScaffold({ session }: { session: Session }) {
  const { current, push, pop, resetTo } = useNav()
  const route = current.name
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [updateDialog, setUpdateDialog] = useState(false)
  const [locals, setLocals] = useState<LocalItem[]>([])

  const reloadLocals = useCallback(() => {
    localRepository.list().then((r) => { if (r.ok) setLocals(r.data) })
  }, [])

  useEffect(() => { reloadLocals() }, [reloadLocals])

  // Voltar do sistema (botão físico do Android) fecha o menu lateral primeiro.
  useEffect(() => {
    if (!drawerOpen) return
    try { history.pushState({ drawer: true }, '', window.location.hash) } catch { /* ignore */ }
    const onPop = () => setDrawerOpen(false)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [drawerOpen])

  const localName = useCallback((id: number) => {
    return locals.find((l) => l.id === id)?.name ?? `Filial ${id}`
  }, [locals])

  const localsValue = useMemo<LocalsValue>(() => ({ locals, localName, reloadLocals }), [locals, localName, reloadLocals])

  const selectedIndex = TABS.findIndex((t) => isTabSelected(route, t.route))
  const title = TITLES[route] ?? (selectedIndex >= 0 ? TABS[selectedIndex].label : 'Recebimento')
  const showBottomBar = route !== Routes.SCANNER
  const canGoBack = BACK_ROUTES.includes(route)

  const navigateToTab = (target: RouteName) => {
    push(target)
  }

  const goBack = () => {
    pop()
  }

  const isAdmin = session.admin === 1

  const forceUpdate = () => {
    setDrawerOpen(false)
    setUpdateDialog(true)
  }

  const doReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
    } catch { /* ignore */ }
    window.location.reload()
  }

  const screen = (() => {
    switch (route) {
      case Routes.LOOKUP: return <LookupScreen session={session} />
      case Routes.SHELF_LIST: return <ShelfLifeListScreen session={session} />
      case Routes.SHELF_NEW: return <ShelfLifeFormScreen session={session} />
      case Routes.DAMAGED_LIST: return <DamagedListScreen session={session} />
      case Routes.DAMAGED_NEW: return <DamagedFormScreen session={session} />
      case Routes.CONFERENCE_LIST: return <ConferenceListScreen session={session} />
      case Routes.CONFERENCE_NEW: return <ConferenceFormScreen session={session} />
      case Routes.CONFERENCE_TARGET: return <TargetScreen />
      case Routes.TASK_LIST: return <TaskListScreen session={session} />
      case Routes.TASK_NEW: return <TaskNewScreen session={session} />
      case Routes.TASK_DETAIL: return <TaskDetailScreen session={session} taskId={Number(current.params?.taskId ?? -1)} />
      case Routes.TASK_ADMIN_LIST: return <TaskAdminListScreen />
      case Routes.RECEIPT_HOME: return <ReceiptHomeScreen session={session} />
      case Routes.RECEIPT_NEW_ITEM: return <ReceiptFormScreen session={session} />
      case Routes.STOCK_OCCURRENCE_LIST: return <StockOccurrenceListScreen session={session} />
      case Routes.STOCK_OCCURRENCE_NEW: return <StockOccurrenceFormScreen session={session} />
      case Routes.STOCK_OCCURRENCE_DETAIL: return <StockOccurrenceDetailScreen occurrenceId={Number(current.params?.occurrenceId ?? -1)} />
      case Routes.SCANNER: return <ScannerScreen />
      case Routes.PROFILE: return <ProfileScreen session={session} localName={localName(session.local)} />
      case Routes.MESSAGES: return <MailboxScreen />
      case Routes.ASSISTANT: return <AssistantScreen />
      case Routes.RANK: return <RankScreen session={session} localName={localName} />
      case Routes.CHECKLIST: return <ChecklistScreen session={session} />
      case Routes.STOCK_TOOLS: return <StockToolsScreen />
      case Routes.AUDIT: return <AuditScreen />
      case Routes.TASK_EXPORT: return <TaskExportScreen />
      case Routes.PUBLIC_EXPIRATIONS: return <PublicExpirationsScreen />
      default: return null
    }
  })()

  return (
    <LocalsContext.Provider value={localsValue}>
      <div className="app-root">
        <header className="topbar">
          {canGoBack ? (
            <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
              <Icon name="arrow_back" />
            </button>
          ) : (
            <button type="button" className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label="Abrir menu">
              <Icon name="menu" />
            </button>
          )}
          <div className="topbar-title">{title}</div>
          <button type="button" className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label="Abrir perfil" style={{ width: 48, height: 48 }}>
            <ProfileAvatar session={session} size={32} />
          </button>
        </header>

        <WarningBar />

        <main className="screen" key={route} style={route === Routes.SCANNER ? { paddingBottom: 0, overflow: 'hidden' } : undefined}>
          {screen}
        </main>

        {showBottomBar && (
          <nav className="bottom-nav">
            {TABS.map((tab, index) => {
              const active = selectedIndex >= 0 && index === selectedIndex
              return (
                <button
                  type="button"
                  key={tab.route}
                  className={`bottom-nav-item${active ? ' active' : ''}`}
                  onClick={() => navigateToTab(tab.route)}
                >
                  <span className="nav-icon"><Icon name={tab.icon} filled={active} /></span>
                  <span className="nav-label">{tab.label}</span>
                </button>
              )
            })}
          </nav>
        )}

        {drawerOpen && (
          <div className="drawer-root">
            <div className="drawer-scrim" onClick={() => setDrawerOpen(false)} />
            <aside className="drawer">
              <div style={{ padding: 16 }}>
                <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo Caicó Distribuidora" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' }} />
                <div className="spacer-12" />
                <ProfileAvatar session={session} size={72} />
                <div className="spacer-12" />
                <div className="t-title-large semibold">{session.name}</div>
                <div className="t-body-small muted">{session.email}</div>
                <div className="spacer-4" />
                <div className="t-label-medium primary-text">
                  {isAdmin ? `${localName(session.local)} • Administrador` : localName(session.local)}
                </div>
              </div>
              <div className="drawer-sep" />
              {TABS.map((tab) => (
                <button
                  type="button"
                  key={tab.route}
                  className={`drawer-item${isTabSelected(route, tab.route) ? ' active' : ''}`}
                  onClick={() => { setDrawerOpen(false); navigateToTab(tab.route) }}
                >
                  <Icon name={tab.icon} filled={isTabSelected(route, tab.route)} />
                  <span>{tab.label}</span>
                </button>
              ))}
              <button
                type="button"
                className={`drawer-item${route === Routes.RECEIPT_HOME || route === Routes.RECEIPT_NEW_ITEM ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.RECEIPT_HOME) }}
              >
                <Icon name="local_shipping" />
                <span>Recebimento</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.STOCK_OCCURRENCE_LIST || route === Routes.STOCK_OCCURRENCE_NEW || route === Routes.STOCK_OCCURRENCE_DETAIL ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.STOCK_OCCURRENCE_LIST) }}
              >
                <Icon name="report" />
                <span>Ocorrências de estoque</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.CHECKLIST ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.CHECKLIST) }}
              >
                <Icon name="checklist" />
                <span>Checklist semanal</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.TASK_EXPORT ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.TASK_EXPORT) }}
              >
                <Icon name="download" />
                <span>Exportar tarefas</span>
              </button>
              <div className="drawer-sep" />
              <button
                type="button"
                className={`drawer-item${route === Routes.STOCK_TOOLS ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.STOCK_TOOLS) }}
              >
                <Icon name="inventory_2" />
                <span>Ferramentas de estoque</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.AUDIT ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.AUDIT) }}
              >
                <Icon name="manage_search" />
                <span>Auditoria de produto</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.RANK ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.RANK) }}
              >
                <Icon name="emoji_events" />
                <span>Pontos e ranking</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.ASSISTANT ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.ASSISTANT) }}
              >
                <Icon name="smart_toy" />
                <span>Assistente</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.MESSAGES ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.MESSAGES) }}
              >
                <Icon name="mail" />
                <span>Mensagens</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.PUBLIC_EXPIRATIONS ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.PUBLIC_EXPIRATIONS) }}
              >
                <Icon name="public" />
                <span>Vencimentos públicos</span>
              </button>
              <button
                type="button"
                className={`drawer-item${route === Routes.PROFILE ? ' active' : ''}`}
                onClick={() => { setDrawerOpen(false); navigateToTab(Routes.PROFILE) }}
              >
                <Icon name="person" />
                <span>Meu perfil</span>
              </button>
              <div className="drawer-sep" />
              <button
                type="button"
                className="drawer-item"
                onClick={() => {
                  try { localStorage.removeItem(PORTAL_STORAGE_KEY) } catch { /* ignore */ }
                  window.location.href = PORTAL_URL
                }}
              >
                <Icon name="swap_horiz" />
                <span>Trocar de versão</span>
              </button>
              <button type="button" className="drawer-item" onClick={forceUpdate}>
                <Icon name="system_update_alt" />
                <span>Forçar atualização</span>
              </button>
              <button type="button" className="drawer-item" onClick={() => { setDrawerOpen(false); sessionManager.logout() }}>
                <Icon name="logout" />
                <span>Sair</span>
              </button>
              <div style={{ flex: 1 }} />
              <div className="t-label-small outline-text" style={{ padding: 16 }}>Ferramentas de Estoque<br />Caicó Distribuidora</div>
              <div className="t-label-small semibold muted" style={{ padding: '0 16px' }}>Programado por Lucas Victor</div>
              <div className="spacer-4" />
              <div className="t-label-small outline-text" style={{ padding: '0 16px 12px' }}>github.com/LucVictor</div>
            </aside>
          </div>
        )}

        {updateDialog && (
          <AlertDialog
            title="Forçar atualização"
            message="A página será recarregada para buscar a versão mais recente do sistema. Confirme antes de continuar."
            confirmText="Atualizar"
            dismissText="Cancelar"
            onConfirm={() => { setUpdateDialog(false); doReload() }}
            onDismiss={() => setUpdateDialog(false)}
          />
        )}
      </div>
    </LocalsContext.Provider>
  )
}

// ---------- Raiz ----------

function AuthedShell({ session }: { session: Session }) {
  return (
    <NavProvider initial={Routes.LOOKUP} key={session.token}>
      <SessionExpiryNotice session={session} />
      <AuthedRoutes session={session} />
    </NavProvider>
  )
}

function AuthedRoutes({ session }: { session: Session }) {
  // O MainScaffold só é montado quando a sessão existe; usa a navegação do provider.
  return <MainScaffold session={session} />
}

function GuestRoutes() {
  const { current, pop } = useNav()
  if (current.name === Routes.PUBLIC_EXPIRATIONS) {
    return (
      <div className="app-root">
        <header className="topbar">
          <button type="button" className="icon-btn" onClick={pop} aria-label="Voltar">
            <Icon name="arrow_back" />
          </button>
          <div className="topbar-title">Vencimentos públicos</div>
        </header>
        <main className="screen">
          <PublicExpirationsScreen />
        </main>
      </div>
    )
  }
  return <LoginScreen />
}

export default function App() {
  const [state, setState] = useState(sessionManager.state)

  useEffect(() => sessionManager.subscribe(setState), [])

  if (state.status === 'loading') {
    return (
      <div style={{ height: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spinner />
      </div>
    )
  }

  if (state.status === 'guest') {
    return (
      <NavProvider initial={Routes.LOGIN}>
        <GuestRoutes />
      </NavProvider>
    )
  }

  return <AuthedShell session={state.session} />
}

export { fullPhotoUrl, isExpired }
