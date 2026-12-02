import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Navigation,
  Users,
  Truck,
  Container,
  Wallet,
  FileCheck2,
  Share2,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import useAuth from "../hooks/useAuth.js";
import { useTheme } from "../contexts/ThemeContext.jsx";
import { initLoad } from "../services/storageService.js";

const NAV_GROUPS = [
  {
    label: "Operação",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/viagens", label: "Viagens", icon: Navigation },
      { to: "/motoristas", label: "Motoristas", icon: Users },
    ],
  },
  {
    label: "Frota",
    items: [
      { to: "/frota/caminhoes", label: "Caminhões", icon: Truck },
      { to: "/frota/pranchas", label: "Reboques & Pranchas", icon: Container },
      { to: "/documentos", label: "Documentos & Tacógrafos", icon: FileCheck2 },
    ],
  },
  {
    label: "Financeiro & Gestão",
    items: [
      { to: "/custos", label: "Custos", icon: Wallet },
      { to: "/exportar", label: "Exportar Dados", icon: Share2 },
      { to: "/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
];

const ROUTE_TITLES = {
  "/dashboard": "Visão Geral",
  "/viagens": "Gestão de Viagens",
  "/motoristas": "Motoristas",
  "/frota/caminhoes": "Frota — Caminhões",
  "/frota/pranchas": "Frota — Reboques & Pranchas",
  "/custos": "Controle de Custos",
  "/documentos": "Documentos & Tacógrafos",
  "/exportar": "Exportar Dados",
  "/configuracoes": "Configurações & Backup",
};

export default function MainLayout() {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const loc = useLocation();
  const nav = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [reconnected, setReconnected] = useState(false);
  const [syncError, setSyncError] = useState(null);

  useEffect(() => {
    const onOffline = () => setOnline(false);
    const onOnline = async () => {
      setOnline(true);
      try {
        await initLoad();
        setReconnected(true);
        setTimeout(() => setReconnected(false), 4000);
      } catch (e) {
        setSyncError(e?.message || "Erro ao sincronizar dados");
        setTimeout(() => setSyncError(null), 6000);
      }
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    nav("/");
  };

  const isActive = (path) => loc.pathname === path || loc.pathname.startsWith(`${path}/`);
  const pageTitle =
    Object.entries(ROUTE_TITLES).find(([p]) => isActive(p))?.[1] || "PranchaFlow";

  const displayUser = user?.username || "Usuário";
  const userInitial = String(displayUser).slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-72 bg-slate-900 text-slate-100 flex flex-col border-r border-slate-800/80 transition-transform duration-300 ease-out shrink-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
          <Link
            to="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-sky-400 flex items-center justify-center text-white shadow-lg shadow-blue-500/25">
              <Truck className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display font-bold text-base tracking-tight text-white">
                PranchaFlow
              </div>
              <div className="text-[11px] text-slate-400 font-medium">
                Gestão de Frota & Viagens
              </div>
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Fechar menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                        active
                          ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                          : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                      }`}
                    >
                      <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? "text-white" : "text-slate-400"}`} size={18} />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer / User */}
        <div className="p-3 border-t border-slate-800/80 shrink-0">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-800/60 mb-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{displayUser}</div>
              <div className="text-[11px] text-slate-400 capitalize">
                {user?.role === "admin" ? "Administrador" : "Operador"}
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-rose-600/20 hover:border-rose-500/30 border border-transparent transition-all"
          >
            <LogOut className="w-4 h-4" />
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white truncate">
                {pageTitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Connection pill */}
            <div
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                online
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
              }`}
              title={online ? "Conectado" : "Modo offline — alterações serão sincronizadas"}
            >
              {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{online ? "Online" : "Offline"}</span>
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              title={dark ? "Mudar para modo claro" : "Mudar para modo escuro"}
              aria-label="Alternar tema"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Sync banners */}
        {!online && (
          <div className="bg-amber-500 text-white px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Você está offline. Suas ações serão salvas localmente e sincronizadas ao reconectar.</span>
          </div>
        )}
        {reconnected && (
          <div className="bg-emerald-600 text-white px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2 animate-fade">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Conexão restabelecida e dados sincronizados com sucesso.</span>
          </div>
        )}
        {syncError && (
          <div className="bg-rose-600 text-white px-4 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-2 animate-fade">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Erro de sincronização: {syncError}</span>
          </div>
        )}

        {/* Routed Page */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto animate-fade">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
