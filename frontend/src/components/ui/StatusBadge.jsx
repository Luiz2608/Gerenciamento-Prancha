const VARIANT_STYLES = {
  success:
    "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30",
  info: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20 dark:bg-blue-500/15 dark:text-blue-400 dark:ring-blue-500/30",
  warning:
    "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-400 dark:ring-amber-500/30",
  danger:
    "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-400 dark:ring-rose-500/30",
  neutral:
    "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
};

const DOT_STYLES = {
  success: "bg-emerald-500",
  info: "bg-blue-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  neutral: "bg-slate-400",
};

const STATUS_MAP = {
  Ativo: "success",
  Finalizado: "success",
  Finalizada: "success",
  Regular: "success",
  Válido: "success",
  Aprovado: "success",
  Enviado: "success",
  "Em Andamento": "info",
  "Em andamento": "info",
  Férias: "info",
  Previsto: "warning",
  Manutenção: "warning",
  Atenção: "warning",
  Pendente: "warning",
  Vencido: "danger",
  Inativo: "neutral",
  "Sem validade": "neutral",
};

export default function StatusBadge({ status, variant, dot = true, children }) {
  const resolved = variant || STATUS_MAP[status] || "neutral";
  return (
    <span className={`badge ${VARIANT_STYLES[resolved] || VARIANT_STYLES.neutral}`}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${DOT_STYLES[resolved] || DOT_STYLES.neutral}`} />}
      {children || status || "-"}
    </span>
  );
}
