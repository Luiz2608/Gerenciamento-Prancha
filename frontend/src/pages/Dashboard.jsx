import { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  Navigation,
  Wallet,
  TrendingDown,
  Clock,
  CheckCircle2,
  AlertCircle,
  Truck,
  Gauge,
  Award,
  MapPin,
  RefreshCw,
  Calendar,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  LabelList,
  CartesianGrid,
} from "recharts";
import { dashboard } from "../services/storageService.js";
import { supabase } from "../services/supabaseClient.js";
import { useTheme } from "../contexts/ThemeContext.jsx";
import { MONTHS_PT, UNITS } from "../utils/constants.js";
import { formatCurrency, formatNumber, formatDurationHours } from "../utils/formatters.js";
import PageHeader from "../components/ui/PageHeader.jsx";
import StatCard from "../components/ui/StatCard.jsx";

export default function Dashboard() {
  const now = new Date();
  const { dark } = useTheme();
  const labelColor = dark ? "#94a3b8" : "#64748b";
  const valueLabelColor = dark ? "#e2e8f0" : "#334155";
  const gridColor = dark ? "#1e293b" : "#e2e8f0";
  const tooltipStyle = {
    backgroundColor: dark ? "#0f172a" : "#ffffff",
    borderColor: dark ? "#334155" : "#e2e8f0",
    color: dark ? "#f8fafc" : "#0f172a",
    borderRadius: "12px",
    boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.15)",
    fontSize: "12px",
  };

  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState(() => {
    try {
      const saved = localStorage.getItem("dashboard_period_draft");
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      month: String(now.getMonth() + 1).padStart(2, "0"),
      year: now.getFullYear(),
      location: "",
    };
  });

  useEffect(() => {
    localStorage.setItem("dashboard_period_draft", JSON.stringify(period));
  }, [period]);

  const refresh = async (p = period, showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const r = await dashboard({
        month: Number(p.month),
        year: Number(p.year || now.getFullYear()),
        location: p.location,
      });
      setData(r);
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  };

  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    refresh(period);
  }, []);

  useEffect(() => {
    let channels = [];
    if (supabase) {
      const tables = ["viagens", "motoristas", "caminhoes", "pranchas"];
      channels = tables.map((table) =>
        supabase
          .channel(`dashboard:${table}`)
          .on("postgres_changes", { event: "*", schema: "public", table }, () => {
            refreshRef.current();
          })
          .subscribe()
      );
    }
    const interval = setInterval(() => refreshRef.current(), 15000);
    return () => {
      if (supabase && channels.length) {
        channels.forEach((ch) => supabase.removeChannel(ch));
      }
      clearInterval(interval);
    };
  }, []);

  if (!data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 w-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Painel Operacional"
        subtitle="Indicadores de desempenho, custos e disponibilidade da frota"
        icon={LayoutDashboard}
        actions={
          <button
            type="button"
            onClick={() => refresh(period, true)}
            className="btn btn-secondary btn-sm"
            disabled={refreshing}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Filtros
          </div>
          <select
            className="select !w-auto min-w-[140px]"
            value={period.month}
            onChange={(e) => {
              const p = { ...period, month: e.target.value };
              setPeriod(p);
              refresh(p);
            }}
          >
            {MONTHS_PT.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <input
            className="input !w-24 text-center font-semibold"
            inputMode="numeric"
            value={period.year}
            onChange={(e) => {
              const y = e.target.value.replace(/[^0-9]/g, "").slice(0, 4);
              setPeriod({ ...period, year: y });
            }}
            onBlur={() => {
              const y = Number(period.year || now.getFullYear());
              const p = { ...period, year: y };
              setPeriod(p);
              refresh(p);
            }}
            aria-label="Ano"
          />

          <select
            className="select !w-auto min-w-[170px]"
            value={period.location}
            onChange={(e) => {
              const p = { ...period, location: e.target.value };
              setPeriod(p);
              refresh(p);
            }}
          >
            <option value="">Todas as Unidades</option>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          {data.topDriver && (
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Destaque:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{data.topDriver}</span>
            </div>
          )}
          {data.topDestination && (
            <div className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-blue-500" />
              <span>Principal destino:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                {data.topDestination}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Viagens no Mês"
          value={data.totalTrips}
          subvalue={`${formatNumber(data.totalKm, 0)} km`}
          icon={Navigation}
          tone="blue"
          trend={data.trends?.trips}
        />
        <StatCard
          label="Total Gasto"
          value={formatCurrency(data.totalCostsMonth || 0)}
          icon={Wallet}
          tone="rose"
          trend={data.trends?.costs}
          invertTrend
        />
        <StatCard
          label="Custo por KM"
          value={formatCurrency(data.costPerKm || 0)}
          subvalue="/km"
          icon={TrendingDown}
          tone="indigo"
        />
        <StatCard
          label="Horas Trabalhadas"
          value={data.totalHours}
          icon={Clock}
          tone="emerald"
        />
        <StatCard
          label="Serviços Concluídos"
          value={data.totalCompleted}
          subvalue={data.totalTrips ? `de ${data.totalTrips}` : ""}
          icon={CheckCircle2}
          tone="sky"
        />
        <StatCard
          label="Viagens Pendentes"
          value={data.pendingTrips || 0}
          icon={AlertCircle}
          tone="amber"
        />
        <StatCard
          label="Caminhões Disponíveis"
          value={data.trucksAvailable || 0}
          subvalue={`/ ${data.totalTrucks || 0} total`}
          icon={Truck}
          tone="violet"
        />
        <StatCard
          label="Ociosidade da Frota"
          value={`${Number(data.idlePercentage || 0).toFixed(1)}%`}
          icon={Gauge}
          tone="orange"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Quilometragem por Mês
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total de KM percorridos em {period.year}
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.kmByMonth} margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: labelColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  width={56}
                  tick={{ fill: labelColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${formatNumber(v, 0)} km`, "KM Rodados"]} />
                <Bar name="KM Rodados" dataKey="km" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  <LabelList
                    dataKey="km"
                    position="top"
                    fill={valueLabelColor}
                    fontSize={11}
                    formatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v > 0 ? v : "")}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Custos por Mês
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Evolução de despesas operacionais em {period.year}
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.costsByMonth} margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: labelColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  width={62}
                  tick={{ fill: labelColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`)}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(v), "Custo Total"]} />
                <Bar name="Custo Total" dataKey="total" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  <LabelList
                    dataKey="total"
                    position="top"
                    fill={valueLabelColor}
                    fontSize={11}
                    formatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v > 0 ? Math.round(v) : "")}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-5">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Horas Trabalhadas por Mês
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Carga horária acumulada da frota em {period.year}
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.hoursByMonth} margin={{ top: 18, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="hoursGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: labelColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  width={54}
                  tick={{ fill: labelColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}h`}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatDurationHours(v), "Horas"]} />
                <Area
                  type="monotone"
                  dataKey="hours"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  fill="url(#hoursGrad)"
                  dot={{ r: 3.5, fill: "#0ea5e9" }}
                  activeDot={{ r: 6 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-5">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Viagens por Motorista
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ranking no período selecionado
            </p>
          </div>
          <div className="h-72">
            {data.tripsByDriver.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Nenhuma viagem registrada neste período
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.tripsByDriver} margin={{ top: 18, right: 16, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: labelColor, fontSize: 11 }}
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    height={64}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => {
                      if (!v) return "";
                      const parts = v.split(" ");
                      return parts.length >= 2 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : v.slice(0, 12);
                    }}
                  />
                  <YAxis width={40} tick={{ fill: labelColor, fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [v, "Viagens"]} />
                  <Bar name="Viagens" dataKey="value" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={38}>
                    <LabelList dataKey="value" position="top" fill={valueLabelColor} fontSize={11} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="mb-5">
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Custos por Tipo de Serviço
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribuição financeira por categoria de carga no mês selecionado
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.costsByCategory} margin={{ top: 18, right: 20, left: 0, bottom: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: labelColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  width={68}
                  tick={{ fill: labelColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`)}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(v), "Custo"]} />
                <Bar name="Custo" dataKey="value" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  <LabelList
                    dataKey="value"
                    position="top"
                    fill={valueLabelColor}
                    fontSize={11}
                    formatter={(v) => (v > 0 ? formatCurrency(v) : "")}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
