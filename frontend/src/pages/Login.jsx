import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Truck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  WifiOff,
  ShieldCheck,
  Route,
  BarChart3,
  FileCheck2,
} from "lucide-react";
import { login, registerUser } from "../services/storageService.js";
import { handleEnterNavigation } from "../utils/formatters.js";

export default function Login() {
  const nav = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [create, setCreate] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    const onOffline = () => setOnline(false);
    const onOnline = () => setOnline(true);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(username));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setStatus("");
    if (!isEmailValid) {
      setError("Informe um e-mail válido.");
      return;
    }
    if (String(password || "").length < 6) {
      setError("A senha deve ter ao menos 6 caracteres.");
      return;
    }
    setLoading(true);
    try {
      if (create) {
        if (!online) {
          setError("Sem conexão: criação de conta requer internet.");
          return;
        }
        const res = await registerUser(username, password);
        if (res && res.requiresEmailConfirmation) {
          setStatus("Conta criada! Confirme seu e-mail para ativar o acesso.");
          return;
        }
        await login(username, password);
        nav("/dashboard");
      } else {
        await login(username, password);
        nav("/dashboard");
      }
    } catch (err) {
      setError(err?.message || (create ? "Erro ao criar conta." : "Credenciais inválidas."));
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: Route, title: "Roteirização Inteligente", desc: "Cálculo automático de distância, previsão de chegada e custos estimados." },
    { icon: BarChart3, title: "Indicadores em Tempo Real", desc: "Acompanhe KM rodados, custo/km, ociosidade e tendências mensais." },
    { icon: FileCheck2, title: "Controle de Documentos com IA", desc: "Leitura automática de vencimentos de CRLV e certificados de tacógrafo." },
  ];

  return (
    <div className="min-h-screen gradient-bg flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-slate-900/40 backdrop-blur-xl animate-scale">
        {/* Left Branding Panel */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-10 text-white bg-gradient-to-br from-blue-700/40 via-slate-900/60 to-slate-950/80 border-r border-white/10">
          <div>
            <div className="inline-flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-sky-400 flex items-center justify-center shadow-lg shadow-blue-500/30">
                <Truck className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="font-display font-bold text-xl tracking-tight">PranchaFlow</div>
                <div className="text-xs text-sky-200/80">Gestão Inteligente de Frota</div>
              </div>
            </div>

            <h1 className="font-display text-3xl font-extrabold leading-tight mt-10">
              Controle completo de viagens, pranchas e custos operacionais.
            </h1>
            <p className="text-slate-300 text-sm mt-3 leading-relaxed">
              Centralize operações de transporte pesado, acompanhe manutenção, documentos e produtividade da frota em um só lugar.
            </p>

            <div className="mt-8 space-y-4">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <div key={f.title} className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                    <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-sky-300 flex items-center justify-center shrink-0">
                      <Icon className="w-4.5 h-4.5" size={18} />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{f.title}</div>
                      <div className="text-xs text-slate-300/90 mt-0.5 leading-relaxed">{f.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400 pt-6">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Sincronização segura com suporte a operação offline</span>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 p-7 sm:p-10 flex flex-col justify-center">
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 flex items-center justify-center text-white shadow-md">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-bold text-lg text-slate-900 dark:text-white">PranchaFlow</div>
              <div className="text-xs text-slate-500">Gestão de Frota e Viagens</div>
            </div>
          </div>

          {!online && (
            <div className="mb-5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 px-4 py-3 text-xs flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Modo offline</div>
                <div>Entrar usa os dados locais armazenados; criar conta requer conexão.</div>
              </div>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {create ? "Criar nova conta" : "Bem-vindo de volta"}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {create
                ? "Preencha seus dados para acessar o painel de gestão."
                : "Acesse com seu e-mail e senha corporativos."}
            </p>
          </div>

          <form onSubmit={submit} onKeyDown={handleEnterNavigation} className="mt-7 space-y-4">
            <div>
              <label className="label">E-mail</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  className={`input !pl-10 ${username && !isEmailValid ? "input-error" : ""}`}
                  placeholder="seu@email.com"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label className="label">Senha</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPwd ? "text" : "password"}
                  className={`input !pl-10 !pr-11 ${password && password.length < 6 ? "input-error" : ""}`}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={create ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  title={showPwd ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-1">Mínimo de 6 caracteres</p>
            </div>

            {error && (
              <div className="rounded-xl px-4 py-3 text-sm bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                {error}
              </div>
            )}
            {status && (
              <div className="rounded-xl px-4 py-3 text-sm bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                {status}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full py-3 text-sm mt-2"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/70 border-t-transparent rounded-full animate-spin" />
                  <span>{create ? "Criando conta..." : "Entrando..."}</span>
                </>
              ) : (
                <>
                  <span>{create ? "Criar conta e entrar" : "Entrar no sistema"}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="pt-3 text-center">
              <button
                type="button"
                onClick={() => {
                  setCreate(!create);
                  setError("");
                  setStatus("");
                }}
                className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {create ? "Já possui uma conta? Faça login" : "Não tem conta? Criar acesso"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
