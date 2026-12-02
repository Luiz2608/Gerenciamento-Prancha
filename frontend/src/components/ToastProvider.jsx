import { createContext, useContext, useMemo, useState } from "react";
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react";

const ToastCtx = createContext(null);

const STYLES = {
  success: {
    wrap: "bg-emerald-600 text-white border-emerald-500/40",
    Icon: CheckCircle2,
  },
  error: {
    wrap: "bg-red-600 text-white border-red-500/40",
    Icon: AlertCircle,
  },
  warning: {
    wrap: "bg-amber-500 text-white border-amber-400/40",
    Icon: AlertTriangle,
  },
  info: {
    wrap: "bg-slate-900 text-white border-slate-700/60 dark:bg-slate-800",
    Icon: Info,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = (id) => setToasts((t) => t.filter((x) => x.id !== id));

  const api = useMemo(
    () => ({
      show(msg, type = "info", ms = 3500) {
        const id = Math.random().toString(36).slice(2);
        setToasts((t) => [...t.slice(-4), { id, msg, type }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ms);
      },
    }),
    []
  );

  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none">
        {toasts.map((t) => {
          const cfg = STYLES[t.type] || STYLES.info;
          const Icon = cfg.Icon;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl shadow-xl border animate-scale ${cfg.wrap}`}
            >
              <Icon className="w-5 h-5 shrink-0 mt-0.5" />
              <span className="text-sm font-medium leading-snug flex-1">{t.msg}</span>
              <button
                onClick={() => dismiss(t.id)}
                className="opacity-70 hover:opacity-100 transition-opacity p-0.5"
                aria-label="Fechar notificação"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
