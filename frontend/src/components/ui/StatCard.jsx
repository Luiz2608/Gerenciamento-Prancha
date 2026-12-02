import { TrendingUp, TrendingDown } from "lucide-react";

const TONES = {
  blue: {
    icon: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
    ring: "border-l-blue-500",
  },
  sky: {
    icon: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
    ring: "border-l-sky-500",
  },
  emerald: {
    icon: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    ring: "border-l-emerald-500",
  },
  amber: {
    icon: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    ring: "border-l-amber-500",
  },
  rose: {
    icon: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
    ring: "border-l-rose-500",
  },
  indigo: {
    icon: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
    ring: "border-l-indigo-500",
  },
  violet: {
    icon: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
    ring: "border-l-violet-500",
  },
  orange: {
    icon: "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400",
    ring: "border-l-orange-500",
  },
};

export default function StatCard({
  label,
  value,
  subvalue,
  icon: Icon,
  tone = "blue",
  trend,
  invertTrend = false,
}) {
  const palette = TONES[tone] || TONES.blue;
  const hasTrend = typeof trend === "number" && Number.isFinite(trend);
  const isPositive = invertTrend ? trend <= 0 : trend >= 0;

  return (
    <div className={`card card-hover p-5 border-l-4 ${palette.ring}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {value}
            </span>
            {subvalue && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {subvalue}
              </span>
            )}
          </div>
        </div>
        {Icon && (
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${palette.icon}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {hasTrend && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">vs. mês anterior</span>
          <span
            className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full ${
              isPositive
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400"
            }`}
          >
            {trend >= 0 ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5" />
            )}
            {Math.abs(trend).toFixed(1)}%
          </span>
        </div>
      )}
    </div>
  );
}
