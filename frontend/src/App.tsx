import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard, Car, Zap, BrainCircuit, MapPin, ShieldCheck,
  Receipt, LogOut, Bell, Menu, X, Home,
} from 'lucide-react';
import { apiRequest, createTelemetrySocket, getStoredToken, setStoredToken } from './services/api';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { DashboardOverview } from './components/DashboardOverview';
import { VehiclesModule } from './components/VehiclesModule';
import { ChargingStudio } from './components/ChargingStudio';
import { AiIntelligence } from './components/AiIntelligence';
import { SmartStationMap } from './components/SmartStationMap';
import { AdminDashboard } from './components/AdminDashboard';
import { BillingAndProfile } from './components/BillingAndProfile';
import type { ChargingSession, ChargingStation, NotificationItem, User, Vehicle } from './types';

type NavTab = 'dashboard' | 'vehicles' | 'charging' | 'ai' | 'map' | 'billing' | 'admin';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<'landing' | 'workspace'>('landing');
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [pendingActionTab, setPendingActionTab] = useState<NavTab | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [sessions, setSessions] = useState<ChargingSession[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [preselectedVehicleId, setPreselectedVehicleId] = useState<string | null>(null);

  const loadWorkspaceData = useCallback(async (currentUser: User | null) => {
    if (!currentUser) return;
    const scopeParam = currentUser.role === 'admin' ? '?scope=all' : '';
    try {
      const [vehRes, stRes, sessRes, sumRes, notifRes] = await Promise.all([
        apiRequest<{ vehicles: Vehicle[] }>(`/api/vehicles${scopeParam}`),
        apiRequest<{ stations: ChargingStation[] }>('/api/stations'),
        apiRequest<{ sessions: ChargingSession[] }>(`/api/charging/sessions${scopeParam}`),
        apiRequest<any>(`/api/charging/dashboard-summary${scopeParam}`),
        apiRequest<{ notifications: NotificationItem[] }>('/api/notifications'),
      ]);
      setVehicles(vehRes.vehicles || []);
      setStations(stRes.stations || []);
      setSessions(sessRes.sessions || []);
      setSummary(sumRes);
      setNotifications(notifRes.notifications || []);
    } catch (err) {
      console.error('Failed to sync workspace:', err);
    }
  }, []);

  // Restore existing session on mount
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    apiRequest<{ user: User }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setView('workspace');
        loadWorkspaceData(res.user);
      })
      .catch(() => setStoredToken(null));
  }, [loadWorkspaceData]);

  // Live WebSocket Telemetry Subscription
  useEffect(() => {
    if (!user) return;
    const ws = createTelemetrySocket((evt) => {
      if (evt.event === 'telemetry_tick' && evt.data?.session) {
        const updatedSession = evt.data.session as ChargingSession;
        setSessions((prev) => {
          const exists = prev.some((s) => s.id === updatedSession.id);
          return exists ? prev.map((s) => (s.id === updatedSession.id ? updatedSession : s)) : [updatedSession, ...prev];
        });
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === updatedSession.vehicle_id
              ? { ...v, currentBatteryPct: Number(updatedSession.current_battery_pct) }
              : v
          )
        );
        if (evt.data.telemetry) {
          setSummary((prev: any) =>
            prev
              ? {
                  ...prev,
                  recentTelemetry: [...(prev.recentTelemetry || []).slice(-19), evt.data.telemetry],
                }
              : prev
          );
        }
      } else if (evt.event === 'session_started' || evt.event === 'session_stopped' || evt.event === 'notification') {
        loadWorkspaceData(user);
      }
    });
    return () => ws.close();
  }, [user, loadWorkspaceData]);

  const handleAuthSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    setAuthModal(null);
    setView('workspace');
    if (pendingActionTab) {
      setActiveTab(pendingActionTab);
      setPendingActionTab(null);
    }
    loadWorkspaceData(loggedInUser);
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setView('landing');
  };

  const goToWorkspace = (targetTab: NavTab = 'dashboard') => {
    if (!user) {
      setPendingActionTab(targetTab);
      setAuthModal('login');
      return;
    }
    setActiveTab(targetTab);
    setView('workspace');
  };

  const jumpToCharging = (vehId?: string) => {
    if (vehId) setPreselectedVehicleId(vehId);
    setActiveTab('charging');
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'vehicles', label: 'EV Fleet', icon: Car },
    { id: 'charging', label: 'Charging', icon: Zap },
    { id: 'ai', label: 'AI / ML', icon: BrainCircuit },
    { id: 'map', label: 'Station Map', icon: MapPin },
    { id: 'billing', label: 'Billing & Profile', icon: Receipt },
    ...(user?.role === 'admin' ? [{ id: 'admin' as NavTab, label: 'Admin Panel', icon: ShieldCheck, adminOnly: true }] : []),
  ];

  if (view === 'landing' || !user) {
    return (
      <>
        <LandingPage
          isAuthenticated={!!user}
          onOpenAuth={(mode) => setAuthModal(mode)}
          onExplorePlatform={() => goToWorkspace('dashboard')}
          onRegisterEv={() => {
            if (!user) {
              setPendingActionTab('vehicles');
              setAuthModal('register');
            } else {
              goToWorkspace('vehicles');
            }
          }}
        />
        {authModal && (
          <AuthModal
            initialMode={authModal}
            onClose={() => setAuthModal(null)}
            onSuccess={handleAuthSuccess}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen grid-bg flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-cyan-500/15 bg-[#040916]/90 backdrop-blur-xl sticky top-0 h-screen p-4 justify-between">
        <div>
          <div className="flex items-center gap-2.5 px-2 pb-6 border-b border-slate-800/80">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 flex items-center justify-center">
              <Zap className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="font-display font-bold text-white leading-none">WireCharge AI</div>
              <div className="text-[11px] font-mono text-emerald-400 mt-1">SIMULATED GRID</div>
            </div>
          </div>

          <nav className="mt-5 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-cyan-500/20 to-emerald-500/15 text-cyan-200 border border-cyan-500/35'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-slate-800/80">
          <button
            onClick={() => setView('landing')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-900/60 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Landing Overview
          </button>
          <div className="px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-xs font-semibold text-white truncate">{user.fullName}</div>
            <div className="text-[11px] text-cyan-300 font-mono uppercase">{user.role}</div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-rose-300 hover:bg-rose-500/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Topbar */}
      <header className="lg:hidden sticky top-0 z-40 border-b border-cyan-500/15 bg-[#040916]/90 backdrop-blur-xl px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-cyan-400 to-emerald-400 flex items-center justify-center">
            <Zap className="w-4 h-4 text-slate-950" />
          </div>
          <span className="font-display font-bold text-white text-sm">WireCharge AI</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setActiveTab('billing')} className="relative p-2 text-slate-300 cursor-pointer">
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-emerald-400" />
            )}
          </button>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 text-slate-300 cursor-pointer">
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-14 z-30 bg-[#060f22]/95 border-b border-cyan-500/20 p-4 space-y-2 backdrop-blur-xl">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                  activeTab === item.id ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-rose-300">
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
        {activeTab === 'dashboard' && (
          <DashboardOverview
            summary={summary}
            vehicles={vehicles}
            sessions={sessions}
            onGoToCharging={jumpToCharging}
          />
        )}
        {activeTab === 'vehicles' && (
          <VehiclesModule
            vehicles={vehicles}
            onRefresh={() => loadWorkspaceData(user)}
            onStartChargingForVehicle={jumpToCharging}
          />
        )}
        {activeTab === 'charging' && (
          <ChargingStudio
            vehicles={vehicles}
            stations={stations}
            sessions={sessions}
            preselectedVehicleId={preselectedVehicleId}
            onRefresh={() => loadWorkspaceData(user)}
          />
        )}
        {activeTab === 'ai' && (
          <AiIntelligence
            vehicles={vehicles}
            onSelectStationAndCharge={jumpToCharging}
          />
        )}
        {activeTab === 'map' && (
          <SmartStationMap
            stations={stations}
            vehicles={vehicles}
            onStartCharging={jumpToCharging}
          />
        )}
        {activeTab === 'billing' && (
          <BillingAndProfile
            user={user}
            notifications={notifications}
            onUserUpdated={(u) => setUser(u)}
            onRefreshNotifications={() => loadWorkspaceData(user)}
          />
        )}
        {activeTab === 'admin' && user.role === 'admin' && (
          <AdminDashboard onStationsUpdated={() => loadWorkspaceData(user)} />
        )}
      </main>

      {/* Mobile Bottom Nav (React Native parity) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#040916]/95 border-t border-cyan-500/20 backdrop-blur-xl flex justify-around py-2">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 text-[10px] px-2 py-1 ${
                active ? 'text-cyan-300' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
