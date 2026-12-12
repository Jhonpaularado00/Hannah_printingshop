import { useCallback, useEffect, useMemo, useState } from 'react';
import { QrCode } from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { DashboardView } from './components/DashboardView';
import { FilePreviewModal } from './components/FilePreviewModal';
import { LandingPage } from './components/LandingPage';
import { LiveQueueView } from './components/LiveQueueView';
import { LoginPage } from './components/LoginPage';
import { MobileAccessModal } from './components/MobileAccessModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PrintRequestForm } from './components/PrintRequestForm';
import { ReportsAnalyticsView } from './components/ReportsAnalyticsView';
import { StaffConsoleView } from './components/StaffConsoleView';
import type {
  AuthSession,
  BootstrapPayload,
  PrintingRequest,
  PrintingService,
  UploadedFile,
  User,
} from './types';
import { readApiJson } from './utils/api';

type ActiveView =
  | 'DASHBOARD'
  | 'NEW_REQUEST'
  | 'LIVE_QUEUE'
  | 'STAFF_DESK'
  | 'REPORTS'
  | 'ADMIN';
type PublicPage = 'LANDING' | 'LOGIN';

const TOKEN_STORAGE_KEY = 'hps_session_token';
const LOGO_URL = '/assets/aistudio/913886386_1293191609634206_6408442170834510884_n_8323c2a7.jpg';

function defaultViewForRole(role: User['role']): ActiveView {
  if (role === 'CUSTOMER') return 'NEW_REQUEST';
  return 'DASHBOARD';
}

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [publicPage, setPublicPage] = useState<PublicPage>('LANDING');

  const [activeView, setActiveView] = useState<ActiveView>('DASHBOARD');
  const [services, setServices] = useState<PrintingService[]>([]);
  const [requests, setRequests] = useState<PrintingRequest[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [queueSearchCode, setQueueSearchCode] = useState<string>('');
  const [previewFile, setPreviewFile] = useState<UploadedFile | null>(null);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  // Restore session on initial mount
  useEffect(() => {
    const savedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!savedToken) {
      setCheckingAuth(false);
      return;
    }

    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${savedToken}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Invalid session');
        const data = await readApiJson<{ user: User }>(res);
        setSession({ token: savedToken, user: data.user });
        setActiveView(defaultViewForRole(data.user.role));
      })
      .catch(() => {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Unable to load shop data.');
      const data = await readApiJson<BootstrapPayload>(res);
      setServices(data.services);
      setRequests(data.requests);
      setUsers(data.users);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to shop server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = () => {
      socket = new WebSocket(wsUrl);
      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.bootstrap) {
            setServices(parsed.bootstrap.services);
            setRequests(parsed.bootstrap.requests);
            setUsers(parsed.bootstrap.users);
          }
        } catch {
          // ignore malformed messages
        }
      };
      socket.onclose = () => {
        reconnectTimer = window.setTimeout(connect, 2500);
      };
    };

    connect();
    return () => {
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [fetchBootstrap]);

  const activeQueueCount = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.status === 'SUBMITTED' ||
          r.status === 'UNDER_REVIEW' ||
          r.status === 'QUEUED' ||
          r.status === 'PROCESSING'
      ).length,
    [requests]
  );

  function handleLoginSuccess(nextSession: AuthSession) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, nextSession.token);
    setSession(nextSession);
    setActiveView(defaultViewForRole(nextSession.user.role));
    setLoading(false);
  }

  async function handleLogout() {
    if (session?.token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.token}` },
        });
      } catch {
        // ignore network error during logout
      }
    }
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    setSession(null);
    setPublicPage('LANDING');
    setQueueSearchCode('');
  }

  function handleNavigateToQueue(queueCode?: string) {
    setQueueSearchCode(queueCode || '');
    setActiveView('LIVE_QUEUE');
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Verifying session...
      </div>
    );
  }

  if (!session) {
    return (
      <>
        {publicPage === 'LOGIN' ? (
          <LoginPage
            onLoginSuccess={handleLoginSuccess}
            onBackToLanding={() => setPublicPage('LANDING')}
          />
        ) : (
          <LandingPage
            services={services}
            requests={requests}
            onSignInClick={() => setPublicPage('LOGIN')}
            onOpenMobileClick={() => setMobileModalOpen(true)}
          />
        )}
        <MobileAccessModal
          open={mobileModalOpen}
          onClose={() => setMobileModalOpen(false)}
        />
        <OfflineIndicator />
      </>
    );
  }

  const { user, token } = session;
  const isCustomer = user.role === 'CUSTOMER';
  const isStaff = user.role === 'STAFF';
  const isAdmin = user.role === 'ADMIN';

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-slate-50 text-slate-900">
      {/* Responsive Top Bar: 2-tier on mobile (< md) so tabs never get squeezed, 3-zone single row on desktop */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col px-4 md:flex-row md:items-center md:justify-between md:gap-6 md:py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-3 py-3 md:py-0">
            {/* Brand wordmark with logo */}
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                setActiveView(defaultViewForRole(user.role));
              }}
              className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg whitespace-nowrap shrink-0"
            >
              <img
                src={LOGO_URL}
                alt="Hannah Enterprises logo"
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full border border-slate-200 object-cover shrink-0"
              />
              <span>Hannah Printing Shop</span>
            </a>

            {/* Mobile-only compact action controls */}
            <div className="flex items-center gap-2 md:hidden shrink-0">
              <button
                type="button"
                onClick={() => setMobileModalOpen(true)}
                aria-label="Open on mobile"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span className="hidden xs:inline">Mobile</span>
              </button>
              <PWAInstallButton />
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
              >
                Sign Out
              </button>
            </div>
          </div>

          {/* Role-based nav links */}
          <nav className="flex items-center gap-5 overflow-x-auto border-t border-slate-100 py-2 text-sm font-medium text-slate-600 md:border-t-0 md:py-0 sm:gap-7">
            {(isStaff || isAdmin) && (
              <button
                type="button"
                onClick={() => setActiveView('DASHBOARD')}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'DASHBOARD'
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                Dashboard
              </button>
            )}

            {isCustomer && (
              <button
                type="button"
                onClick={() => setActiveView('NEW_REQUEST')}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'NEW_REQUEST'
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                New Request
              </button>
            )}

            {(isStaff || isAdmin) && (
              <button
                type="button"
                onClick={() => setActiveView('STAFF_DESK')}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'STAFF_DESK'
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {isAdmin ? 'Queue Monitor' : 'Staff Desk'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveView('LIVE_QUEUE')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'LIVE_QUEUE'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Live Queue
            </button>

            {(isStaff || isAdmin) && (
              <button
                type="button"
                onClick={() => setActiveView('REPORTS')}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'REPORTS'
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                Reports &amp; Analytics
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveView('ADMIN')}
                className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'ADMIN'
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Desktop actions */}
          <div className="hidden items-center gap-2.5 md:flex shrink-0">
            <button
              type="button"
              onClick={() => setMobileModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <QrCode className="h-3.5 w-3.5" />
              Mobile
            </button>
            <PWAInstallButton />
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Subtle Signed-In Context Bar */}
      <div className="border-b border-slate-200 bg-slate-100/70">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 text-xs text-slate-600 sm:px-6">
          <span className="min-w-0 truncate">
            Signed in as <strong className="font-semibold text-slate-900">{user.name}</strong> ·{' '}
            {user.email}
          </span>
          <span className="font-medium text-slate-700 shrink-0">
            Role:{' '}
            {isAdmin
              ? 'Administrator (Monitor Only)'
              : isStaff
              ? 'Shop Staff (Process & Print)'
              : 'Customer'}
          </span>
        </div>
      </div>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {loading ? (
          <div className="space-y-4">
            <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
            <div className="h-96 w-full animate-pulse rounded-xl bg-slate-200" />
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
            <p className="font-semibold">Unable to load printing shop workspace</p>
            <p className="mt-1">{loadError}</p>
            <button
              type="button"
              onClick={fetchBootstrap}
              className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800"
            >
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            {activeView === 'DASHBOARD' && (isStaff || isAdmin) && (
              <DashboardView
                user={user}
                requests={requests}
                services={services}
                users={users}
                onNavigate={(view) => setActiveView(view)}
                onInspectTicket={(code) => handleNavigateToQueue(code)}
                onPreviewFile={(file) => setPreviewFile(file)}
              />
            )}

            {activeView === 'NEW_REQUEST' && isCustomer && (
              <PrintRequestForm
                services={services}
                activeQueueCount={activeQueueCount}
                currentUser={user}
                authToken={token}
                onRequestCreated={() => fetchBootstrap()}
                onNavigateToQueue={handleNavigateToQueue}
                onPreviewFile={(file) => setPreviewFile(file)}
              />
            )}

            {activeView === 'LIVE_QUEUE' && (
              <LiveQueueView
                requests={requests}
                initialSearchCode={queueSearchCode}
                canSubmitRequest={isCustomer}
                currentUser={user}
                authToken={token}
                onRefresh={() => fetchBootstrap()}
                onPreviewFile={(file) => setPreviewFile(file)}
                onGoToNewRequest={() => setActiveView('NEW_REQUEST')}
              />
            )}

            {activeView === 'STAFF_DESK' && (isStaff || isAdmin) && (
              <StaffConsoleView
                requests={requests}
                authToken={token}
                currentUserName={user.name}
                readOnly={isAdmin}
                onPreviewFile={(file) => setPreviewFile(file)}
                onRefresh={fetchBootstrap}
              />
            )}

            {activeView === 'REPORTS' && (isStaff || isAdmin) && (
              <ReportsAnalyticsView
                requests={requests}
                services={services}
                users={users}
              />
            )}

            {activeView === 'ADMIN' && isAdmin && (
              <AdminPanelView
                services={services}
                users={users}
                requests={requests}
                authToken={token}
                currentUserId={user.userId}
                onRefresh={fetchBootstrap}
              />
            )}
          </>
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
          <span>Hannah Enterprises · Hannah Printing Shop · Bulan, Sorsogon</span>
          <span>Pay cash at shop counter upon pickup · Online payment not included</span>
        </div>
      </footer>

      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
      <MobileAccessModal
        open={mobileModalOpen}
        onClose={() => setMobileModalOpen(false)}
      />
      <OfflineIndicator />
    </div>
  );
}
