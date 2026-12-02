import { useEffect, useMemo, useState, useRef } from "react";
import {
  Wallet,
  Fuel,
  Wrench,
  Coins,
  Download,
  FileText,
  Eye,
  Plus,
  BarChart3,
  List,
  Receipt,
  CheckCircle2,
  Trash2,
  Calculator,
  X,
  Paperclip,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from "recharts";
import { useToast } from "../components/ToastProvider.jsx";
import { useTheme } from "../contexts/ThemeContext.jsx";
import {
  getMotoristas,
  getCaminhoes,
  getPranchas,
  getViagens,
  getCustos,
  saveCusto,
  updateCusto,
  deleteCusto,
  approveCusto,
} from "../services/storageService.js";
import useAuth from "../hooks/useAuth.js";
import PageHeader from "../components/ui/PageHeader.jsx";
import StatCard from "../components/ui/StatCard.jsx";
import Modal from "../components/ui/Modal.jsx";
import FormField from "../components/ui/FormField.jsx";
import StatusBadge from "../components/ui/StatusBadge.jsx";
import Pagination from "../components/ui/Pagination.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { UNITS, SERVICE_TYPES, CHART_COLORS } from "../utils/constants.js";
import {
  formatCurrency,
  formatDateBR,
  maskDate,
  isValidDateBR,
  toIsoDate,
  handleEnterNavigation,
} from "../utils/formatters.js";
import { calcTripTotalCost } from "../utils/tripCalculations.js";

const INITIAL_COST_FORM = {
  viagemId: "",
  dataRegistro: "",
  categoria: "Veículos Pesados",
  consumoLitros: "",
  valorLitro: "",
  noFuel: false,
  diariaMotorista: "",
  noDaily: false,
  pedagios: "",
  noToll: false,
  manutencao: "",
  noMaint: false,
  kmRodado: "",
  tempoHoras: "",
  outrosCustos: [],
  observacoes: "",
  anexos: [],
};

export default function Costs() {
  const toast = useToast();
  const { user } = useAuth();
  const { dark } = useTheme();
  const labelColor = dark ? "#94a3b8" : "#64748b";
  const gridColor = dark ? "#1e293b" : "#e2e8f0";
  const tooltipStyle = {
    backgroundColor: dark ? "#0f172a" : "#ffffff",
    borderColor: dark ? "#334155" : "#e2e8f0",
    color: dark ? "#f8fafc" : "#0f172a",
    borderRadius: "12px",
    fontSize: "12px",
  };

  const [tab, setTab] = useState("viagens"); // viagens | lancamentos | novo | relatorios
  const [drivers, setDrivers] = useState([]);
  const [trucks, setTrucks] = useState([]);
  const [pranchas, setPranchas] = useState([]);
  const [trips, setTrips] = useState([]);
  const [custos, setCustos] = useState([]);

  const [filters, setFilters] = useState({
    startDate: "",
    endDate: "",
    caminhaoId: "",
    pranchaId: "",
    driverId: "",
    location: "",
    search: "",
    minCusto: "",
    maxCusto: "",
    page: 1,
    pageSize: 20,
  });

  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem("costs_form_draft");
      if (saved) return { ...INITIAL_COST_FORM, ...JSON.parse(saved) };
    } catch {}
    return INITIAL_COST_FORM;
  });

  const [addingOther, setAddingOther] = useState({ descricao: "", valor: "" });
  const [viewing, setViewing] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [calc, setCalc] = useState(null);
  const [confirmDeleteCostId, setConfirmDeleteCostId] = useState(null);
  const lastSubmitTime = useRef(0);

  useEffect(() => {
    if (!editingId) {
      localStorage.setItem("costs_form_draft", JSON.stringify(form));
    }
  }, [form, editingId]);

  const loadRefs = async () => {
    const [d, t, p, vRes, cRes] = await Promise.all([
      getMotoristas(),
      getCaminhoes(),
      getPranchas(),
      getViagens({ page: 1, pageSize: 20000 }),
      getCustos({ page: 1, pageSize: 20000 }),
    ]);
    setDrivers(Array.isArray(d) ? d : []);
    setTrucks(Array.isArray(t) ? t : []);
    setPranchas(Array.isArray(p) ? p : []);
    setTrips(Array.isArray(vRes?.data) ? vRes.data : []);
    setCustos(Array.isArray(cRes?.data) ? cRes.data : Array.isArray(cRes) ? cRes : []);
  };

  useEffect(() => {
    loadRefs();
  }, []);

  const filteredTrips = useMemo(() => {
    const minVal = filters.minCusto !== "" ? Number(filters.minCusto) : null;
    const maxVal = filters.maxCusto !== "" ? Number(filters.maxCusto) : null;
    const startIso = filters.startDate && isValidDateBR(filters.startDate) ? toIsoDate(filters.startDate) : "";
    const endIso = filters.endDate && isValidDateBR(filters.endDate) ? toIsoDate(filters.endDate) : "";

    return trips
      .map((t) => ({ ...t, totalCost: calcTripTotalCost(t) }))
      .filter((t) => {
        if (startIso && t.date < startIso) return false;
        if (endIso && t.date > endIso) return false;
        if (filters.caminhaoId && String(t.truck_id) !== String(filters.caminhaoId)) return false;
        if (filters.pranchaId && String(t.prancha_id) !== String(filters.pranchaId)) return false;
        if (filters.driverId && String(t.driver_id) !== String(filters.driverId)) return false;
        if (filters.location && t.location !== filters.location) return false;
        if (minVal != null && !Number.isNaN(minVal) && t.totalCost < minVal) return false;
        if (maxVal != null && !Number.isNaN(maxVal) && t.totalCost > maxVal) return false;
        if (filters.search) {
          const s = filters.search.toLowerCase();
          const match =
            (t.description || "").toLowerCase().includes(s) ||
            (t.destination || "").toLowerCase().includes(s) ||
            String(t.id).includes(s);
          if (!match) return false;
        }
        return true;
      });
  }, [trips, filters]);

  const summary = useMemo(() => {
    const total = filteredTrips.reduce((a, t) => a + t.totalCost, 0);
    const fuel = filteredTrips.reduce((a, t) => a + Number(t.fuel_liters || 0) * Number(t.fuel_price || 0), 0);
    const maintenance = filteredTrips.reduce((a, t) => a + Number(t.maintenance_cost || 0), 0);
    const tolls = filteredTrips.reduce((a, t) => a + Number(t.tolls || 0), 0);
    const other = filteredTrips.reduce((a, t) => a + Number(t.other_costs || 0) + Number(t.driver_daily || 0), 0);
    return { total, fuel, maintenance, tolls, other };
  }, [filteredTrips]);

  const relatoriosData = useMemo(() => {
    const rows = filteredTrips.map((t) => {
      const fuel = Number(t.fuel_liters || 0) * Number(t.fuel_price || 0);
      const maint = Number(t.maintenance_cost || 0);
      const driver = Number(t.driver_daily || 0);
      const tolls = Number(t.tolls || 0);
      const other = Number(t.other_costs || 0);
      return {
        ...t,
        custoTotal: t.totalCost,
        custoCombustivel: fuel,
        manutencao: maint,
        diariaMotorista: driver,
        pedagios: tolls,
        outros: other,
        kmRodado: Number(t.km_rodado || 0),
        dataRegistro: t.date || "",
        caminhaoId: t.truck_id,
      };
    });

    const totalPeriodo = rows.reduce((a, c) => a + c.custoTotal, 0);
    const kmTotal = rows.reduce((a, c) => a + c.kmRodado, 0);
    const horasTotal = rows.reduce((a, c) => a + Number(c.horas || 0), 0);
    const mediaKm = kmTotal ? totalPeriodo / kmTotal : 0;
    const mediaHora = horasTotal ? totalPeriodo / horasTotal : 0;

    const mesesMap = new Map();
    rows.forEach((c) => {
      const m = String(c.dataRegistro).slice(0, 7);
      if (!m) return;
      const cur = mesesMap.get(m) || { month: m, total: 0, km: 0 };
      cur.total += c.custoTotal;
      cur.km += c.kmRodado;
      mesesMap.set(m, cur);
    });
    const meses = Array.from(mesesMap.values()).sort((a, b) => a.month.localeCompare(b.month));

    const dist = [
      { name: "Combustível", value: rows.reduce((a, c) => a + c.custoCombustivel, 0) },
      { name: "Manutenção", value: rows.reduce((a, c) => a + c.manutencao, 0) },
      { name: "Pedágios", value: rows.reduce((a, c) => a + c.pedagios, 0) },
      { name: "Diárias", value: rows.reduce((a, c) => a + c.diariaMotorista, 0) },
      { name: "Outros", value: rows.reduce((a, c) => a + c.outros, 0) },
    ].filter((d) => d.value > 0);

    const porCaminhao = trucks
      .map((t) => ({
        truck: t.fleet || t.plate || t.model || `#${t.id}`,
        total: rows.filter((c) => String(c.caminhaoId || "") === String(t.id)).reduce((a, c) => a + c.custoTotal, 0),
      }))
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    return { totalPeriodo, mediaKm, mediaHora, count: rows.length, meses, dist, porCaminhao };
  }, [filteredTrips, trucks]);

  const handleTripLink = (id) => {
    const t = trips.find((x) => String(x.id) === String(id));
    setForm((prev) => ({
      ...prev,
      viagemId: id,
      kmRodado: t ? String(t.km_rodado || 0) : prev.kmRodado,
      tempoHoras: t ? String(t.horas || 0) : prev.tempoHoras,
    }));
  };

  const addOther = () => {
    if (!addingOther.descricao || !addingOther.valor) {
      toast?.show("Informe descrição e valor.", "error");
      return;
    }
    const v = Number(addingOther.valor);
    if (Number.isNaN(v) || v < 0) {
      toast?.show("Valor inválido.", "error");
      return;
    }
    setForm({ ...form, outrosCustos: [...(form.outrosCustos || []), { descricao: addingOther.descricao, valor: v }] });
    setAddingOther({ descricao: "", valor: "" });
  };

  const removeOther = (idx) => {
    setForm({ ...form, outrosCustos: (form.outrosCustos || []).filter((_, i) => i !== idx) });
  };

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    const items = await Promise.all(
      files.map(
        (f) =>
          new Promise((res) => {
            const r = new FileReader();
            r.onload = () => res({ nome: f.name, base64: String(r.result).split(",")[1] });
            r.readAsDataURL(f);
          })
      )
    );
    setForm({ ...form, anexos: [...(form.anexos || []), ...items] });
  };

  const submitCost = async (e) => {
    e.preventDefault();
    if (!form.viagemId) {
      toast?.show("Vincule uma viagem ao lançamento.", "error");
      return;
    }
    if (!form.dataRegistro || !isValidDateBR(form.dataRegistro)) {
      toast?.show("Informe uma data de registro válida (DD/MM/AAAA).", "error");
      return;
    }

    const now = Date.now();
    if (now - lastSubmitTime.current < 2000) {
      toast?.show("Aguarde um momento antes de enviar novamente.", "warning");
      return;
    }
    lastSubmitTime.current = now;

    const linkedTrip = trips.find((t) => String(t.id) === String(form.viagemId));
    const payload = {
      viagemId: form.viagemId,
      dataRegistro: toIsoDate(form.dataRegistro),
      caminhaoId: linkedTrip?.truck_id != null ? String(linkedTrip.truck_id) : null,
      pranchaId: linkedTrip?.prancha_id != null ? String(linkedTrip.prancha_id) : null,
      categoria: form.categoria || "Veículos Pesados",
      consumoLitros: form.noFuel ? 0 : Number(form.consumoLitros || 0),
      valorLitro: form.noFuel ? 0 : Number(form.valorLitro || 0),
      kmRodado: Number(form.kmRodado || 0),
      tempoHoras: Number(form.tempoHoras || 0),
      diariaMotorista: form.noDaily ? 0 : Number(form.diariaMotorista || 0),
      pedagios: form.noToll ? 0 : Number(form.pedagios || 0),
      manutencao: form.noMaint ? 0 : Number(form.manutencao || 0),
      outrosCustos: form.outrosCustos || [],
      observacoes: form.observacoes || "",
    };

    try {
      if (editingId) {
        await updateCusto(editingId, payload);
        toast?.show("Lançamento atualizado.", "success");
      } else {
        await saveCusto({ ...payload, anexos: form.anexos || [] });
        toast?.show("Lançamento de custo salvo.", "success");
      }
      localStorage.removeItem("costs_form_draft");
      setForm(INITIAL_COST_FORM);
      setEditingId(null);
      setCalc(null);
      await loadRefs();
      setTab("lancamentos");
    } catch {
      toast?.show("Erro ao salvar custo.", "error");
    }
  };

  const handleApprove = async (id) => {
    try {
      await approveCusto(id, user);
      toast?.show("Custo aprovado.", "success");
      loadRefs();
    } catch {
      toast?.show("Apenas administradores podem aprovar lançamentos.", "error");
    }
  };

  const confirmDeleteCost = async () => {
    if (!confirmDeleteCostId) return;
    await deleteCusto(confirmDeleteCostId);
    setConfirmDeleteCostId(null);
    toast?.show("Lançamento excluído.", "success");
    loadRefs();
  };

  const exportCsvAction = () => {
    const header = ["Data", "Viagem", "Motorista", "Caminhão", "Prancha", "Unidade", "Combustível", "Pedágios", "Manutenção", "Outros/Diárias", "Total"];
    const lines = filteredTrips.map((t) => {
      const fuel = (Number(t.fuel_liters || 0) * Number(t.fuel_price || 0)).toFixed(2);
      const tolls = Number(t.tolls || 0).toFixed(2);
      const maint = Number(t.maintenance_cost || 0).toFixed(2);
      const other = (Number(t.other_costs || 0) + Number(t.driver_daily || 0)).toFixed(2);
      return [
        t.date,
        t.id,
        drivers.find((d) => String(d.id) === String(t.driver_id))?.name || t.driver_id || "",
        trucks.find((x) => String(x.id) === String(t.truck_id))?.plate || t.truck_id || "",
        pranchas.find((p) => String(p.id) === String(t.prancha_id))?.asset_number || t.prancha_id || "",
        t.location || "",
        fuel,
        tolls,
        maint,
        other,
        t.totalCost.toFixed(2),
      ].join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "custos_viagens.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast?.show("CSV exportado.", "success");
  };

  const exportPdfAction = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Relatório de Custos de Viagens", 105, 15, { align: "center" });
    doc.setFontSize(10);
    let y = 26;
    filteredTrips.forEach((t) => {
      const line = `${formatDateBR(t.date)} | Viagem #${t.id} | ${t.location || "-"} | Total: ${formatCurrency(t.totalCost)}`;
      doc.text(line, 12, y);
      y += 6;
      if (y > 280) {
        doc.addPage();
        y = 15;
      }
    });
    const blob = doc.output("blob");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "custos_viagens.pdf";
    a.click();
    URL.revokeObjectURL(url);
    toast?.show("PDF exportado.", "success");
  };

  const totalTripPages = Math.max(1, Math.ceil(filteredTrips.length / filters.pageSize));
  const pagedTrips = filteredTrips.slice((filters.page - 1) * filters.pageSize, filters.page * filters.pageSize);
  const hasFilters = Boolean(
    filters.startDate ||
      filters.endDate ||
      filters.caminhaoId ||
      filters.pranchaId ||
      filters.driverId ||
      filters.location ||
      filters.search ||
      filters.minCusto ||
      filters.maxCusto
  );

  const tabs = [
    { id: "viagens", label: "Custos por Viagem", icon: List, count: filteredTrips.length },
    { id: "lancamentos", label: "Lançamentos Avulsos", icon: Receipt, count: custos.length },
    { id: "novo", label: "Novo Lançamento", icon: Plus },
    { id: "relatorios", label: "Relatórios", icon: BarChart3 },
  ];

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Controle de Custos"
        subtitle="Análise financeira por viagem, lançamentos detalhados e relatórios gerenciais"
        icon={Wallet}
        actions={
          tab === "viagens" && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={exportCsvAction}>
                <Download className="w-4 h-4" /> CSV
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={exportPdfAction}>
                <FileText className="w-4 h-4" /> PDF
              </button>
            </>
          )
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.id === "novo") setEditingId(null);
                setTab(t.id);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                active
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {typeof t.count === "number" && (
                <span
                  className={`text-xs px-1.5 py-0.5 rounded-full ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Custos por Viagem */}
      {tab === "viagens" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Custo Total" value={formatCurrency(summary.total)} icon={Wallet} tone="blue" />
            <StatCard
              label="Combustível"
              value={formatCurrency(summary.fuel)}
              subvalue={summary.total > 0 ? `${((summary.fuel / summary.total) * 100).toFixed(1)}%` : "0%"}
              icon={Fuel}
              tone="amber"
            />
            <StatCard
              label="Manutenção"
              value={formatCurrency(summary.maintenance)}
              subvalue={summary.total > 0 ? `${((summary.maintenance / summary.total) * 100).toFixed(1)}%` : "0%"}
              icon={Wrench}
              tone="rose"
            />
            <StatCard
              label="Pedágios / Diárias / Outros"
              value={formatCurrency(summary.tolls + summary.other)}
              subvalue={
                summary.total > 0 ? `${(((summary.tolls + summary.other) / summary.total) * 100).toFixed(1)}%` : "0%"
              }
              icon={Coins}
              tone="emerald"
            />
          </div>

          {/* Filters */}
          <div className="card p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                className={`input ${filters.startDate && !isValidDateBR(filters.startDate) ? "input-error" : ""}`}
                placeholder="Início (DD/MM/AAAA)"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: maskDate(e.target.value), page: 1 })}
              />
              <input
                className={`input ${filters.endDate && !isValidDateBR(filters.endDate) ? "input-error" : ""}`}
                placeholder="Fim (DD/MM/AAAA)"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: maskDate(e.target.value), page: 1 })}
              />
              <select
                className="select"
                value={filters.caminhaoId}
                onChange={(e) => setFilters({ ...filters, caminhaoId: e.target.value, page: 1 })}
              >
                <option value="">Todos os Caminhões</option>
                {trucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fleet ? `${t.fleet} — ` : ""}
                    {t.plate || t.model || `#${t.id}`}
                  </option>
                ))}
              </select>
              <select
                className="select"
                value={filters.pranchaId}
                onChange={(e) => setFilters({ ...filters, pranchaId: e.target.value, page: 1 })}
              >
                <option value="">Todas as Pranchas</option>
                {pranchas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.asset_number || p.plate || `#${p.id}`}
                  </option>
                ))}
              </select>
              <select
                className="select"
                value={filters.driverId}
                onChange={(e) => setFilters({ ...filters, driverId: e.target.value, page: 1 })}
              >
                <option value="">Todos os Motoristas</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select
                className="select"
                value={filters.location}
                onChange={(e) => setFilters({ ...filters, location: e.target.value, page: 1 })}
              >
                <option value="">Todas as Unidades</option>
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <input
                className="input"
                placeholder="Buscar destino ou observação..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value, page: 1 })}
              />
              <input
                className="input"
                type="number"
                placeholder="Custo mín. (R$)"
                value={filters.minCusto}
                onChange={(e) => setFilters({ ...filters, minCusto: e.target.value, page: 1 })}
              />
              <input
                className="input"
                type="number"
                placeholder="Custo máx. (R$)"
                value={filters.maxCusto}
                onChange={(e) => setFilters({ ...filters, maxCusto: e.target.value, page: 1 })}
              />
              {hasFilters && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setFilters({
                      startDate: "",
                      endDate: "",
                      caminhaoId: "",
                      pranchaId: "",
                      driverId: "",
                      location: "",
                      search: "",
                      minCusto: "",
                      maxCusto: "",
                      page: 1,
                      pageSize: filters.pageSize,
                    })
                  }
                >
                  <X className="w-4 h-4" /> Limpar filtros
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          <div className="table-wrapper">
            <div className="overflow-x-auto">
              {pagedTrips.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="Nenhum custo encontrado"
                  description="Tente alterar os filtros ou cadastre viagens com valores."
                />
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Viagem</th>
                      <th>Motorista</th>
                      <th>Caminhão</th>
                      <th>Combustível</th>
                      <th>Pedágios</th>
                      <th>Manutenção</th>
                      <th>Outros / Diárias</th>
                      <th>Total</th>
                      <th className="text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedTrips.map((t) => {
                      const fuel = Number(t.fuel_liters || 0) * Number(t.fuel_price || 0);
                      const tolls = Number(t.tolls || 0);
                      const maint = Number(t.maintenance_cost || 0);
                      const other = Number(t.other_costs || 0) + Number(t.driver_daily || 0);
                      return (
                        <tr key={t.id}>
                          <td className="whitespace-nowrap">{formatDateBR(t.date)}</td>
                          <td className="font-semibold text-slate-900 dark:text-white">#{t.id}</td>
                          <td>{drivers.find((d) => String(d.id) === String(t.driver_id))?.name || t.driver_id || "-"}</td>
                          <td>{trucks.find((x) => String(x.id) === String(t.truck_id))?.plate || t.truck_id || "-"}</td>
                          <td>{formatCurrency(fuel)}</td>
                          <td>{formatCurrency(tolls)}</td>
                          <td>{formatCurrency(maint)}</td>
                          <td>{formatCurrency(other)}</td>
                          <td className="font-bold text-slate-900 dark:text-white">{formatCurrency(t.totalCost)}</td>
                          <td className="text-right">
                            <button
                              onClick={() => setViewing(t)}
                              className="btn-icon text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/15"
                              title="Detalhes"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <Pagination
            page={filters.page}
            totalPages={totalTripPages}
            totalItems={filteredTrips.length}
            pageSize={filters.pageSize}
            onPageChange={(p) => setFilters({ ...filters, page: p })}
            onPageSizeChange={(s) => setFilters({ ...filters, pageSize: s, page: 1 })}
          />
        </div>
      )}

      {/* TAB 2: Lançamentos Avulsos */}
      {tab === "lancamentos" && (
        <div className="table-wrapper">
          <div className="overflow-x-auto">
            {custos.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="Nenhum lançamento avulso registrado"
                description="Use a aba Novo Lançamento para registrar despesas adicionais e anexos."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setTab("novo")}>
                    <Plus className="w-4 h-4" /> Novo Lançamento
                  </button>
                }
              />
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Viagem</th>
                    <th>Categoria</th>
                    <th>Combustível</th>
                    <th>Pedágios</th>
                    <th>Manutenção</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th className="text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {custos.map((c) => (
                    <tr key={c.id}>
                      <td>{formatDateBR(c.dataRegistro)}</td>
                      <td className="font-semibold">#{c.viagemId || "-"}</td>
                      <td>{c.categoria || "-"}</td>
                      <td>{formatCurrency(c.custoCombustivel || 0)}</td>
                      <td>{formatCurrency(c.pedagios || 0)}</td>
                      <td>{formatCurrency(c.manutencao || 0)}</td>
                      <td className="font-bold">{formatCurrency(c.custoTotal || 0)}</td>
                      <td>
                        <StatusBadge status={c.aprovado ? "Aprovado" : "Pendente"} />
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1">
                          {!c.aprovado && (
                            <button
                              onClick={() => handleApprove(c.id)}
                              className="btn-icon text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
                              title="Aprovar custo"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => setConfirmDeleteCostId(c.id)}
                            className="btn-icon text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Novo Lançamento */}
      {tab === "novo" && (
        <div className="card p-6 space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {editingId ? "Editar Lançamento de Custo" : "Novo Lançamento de Custo"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Vincule despesas extras, comprovantes e pedágios a uma viagem
            </p>
          </div>

          <form onSubmit={submitCost} onKeyDown={handleEnterNavigation} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <FormField label="Viagem Vinculada" required>
                <select
                  className="select"
                  value={form.viagemId}
                  onChange={(e) => handleTripLink(e.target.value)}
                >
                  <option value="">Selecione a viagem...</option>
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.id} — {formatDateBR(t.date)} ({t.destination || "Sem destino"})
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Data do Registro" required>
                <input
                  className={`input ${form.dataRegistro && !isValidDateBR(form.dataRegistro) ? "input-error" : ""}`}
                  placeholder="DD/MM/AAAA"
                  value={form.dataRegistro}
                  onChange={(e) => setForm({ ...form, dataRegistro: maskDate(e.target.value) })}
                />
              </FormField>

              <FormField label="Categoria">
                <select
                  className="select"
                  value={form.categoria}
                  onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                >
                  {SERVICE_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Consumo (Litros)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  disabled={form.noFuel}
                  placeholder="0.0"
                  value={form.consumoLitros}
                  onChange={(e) => setForm({ ...form, consumoLitros: e.target.value })}
                />
              </FormField>

              <FormField label="Valor por Litro (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  disabled={form.noFuel}
                  placeholder="0.00"
                  value={form.valorLitro}
                  onChange={(e) => setForm({ ...form, valorLitro: e.target.value })}
                />
              </FormField>

              <FormField label="Diária Motorista (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  disabled={form.noDaily}
                  placeholder="0.00"
                  value={form.diariaMotorista}
                  onChange={(e) => setForm({ ...form, diariaMotorista: e.target.value })}
                />
              </FormField>

              <FormField label="Pedágios (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  disabled={form.noToll}
                  placeholder="0.00"
                  value={form.pedagios}
                  onChange={(e) => setForm({ ...form, pedagios: e.target.value })}
                />
              </FormField>

              <FormField label="Manutenção (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  disabled={form.noMaint}
                  placeholder="0.00"
                  value={form.manutencao}
                  onChange={(e) => setForm({ ...form, manutencao: e.target.value })}
                />
              </FormField>

              <FormField label="KM Rodado">
                <input
                  type="number"
                  className="input"
                  placeholder="0"
                  value={form.kmRodado}
                  onChange={(e) => setForm({ ...form, kmRodado: e.target.value })}
                />
              </FormField>
            </div>

            {/* Other itemized costs */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Outros Custos</div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  className="input flex-1"
                  placeholder="Descrição (ex: Borracharia, Alimentação)"
                  value={addingOther.descricao}
                  onChange={(e) => setAddingOther({ ...addingOther, descricao: e.target.value })}
                />
                <input
                  type="number"
                  step="0.01"
                  className="input sm:w-40"
                  placeholder="Valor (R$)"
                  value={addingOther.valor}
                  onChange={(e) => setAddingOther({ ...addingOther, valor: e.target.value })}
                />
                <button type="button" className="btn btn-secondary" onClick={addOther}>
                  <Plus className="w-4 h-4" /> Adicionar
                </button>
              </div>
              {(form.outrosCustos || []).length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-700 pt-1">
                  {form.outrosCustos.map((o, idx) => (
                    <div key={idx} className="flex items-center justify-between py-2 text-sm">
                      <span>{o.descricao}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold">{formatCurrency(o.valor)}</span>
                        <button
                          type="button"
                          onClick={() => removeOther(idx)}
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <FormField label="Observações">
                <textarea
                  rows={3}
                  className="input"
                  placeholder="Detalhes adicionais..."
                  value={form.observacoes}
                  onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                />
              </FormField>

              <FormField label="Comprovantes / Anexos">
                <label className="flex items-center justify-center gap-2 px-4 py-6 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 cursor-pointer text-sm text-slate-500 transition-colors">
                  <Paperclip className="w-4 h-4" />
                  <span>
                    {(form.anexos || []).length > 0
                      ? `${form.anexos.length} arquivo(s) selecionado(s)`
                      : "Clique para anexar notas ou comprovantes"}
                  </span>
                  <input type="file" multiple className="hidden" onChange={handleFiles} />
                </label>
              </FormField>
            </div>

            {calc && (
              <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/30 grid grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Combustível</div>
                  <div className="font-bold text-slate-900 dark:text-white">{formatCurrency(calc.custoCombustivel)}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Subtotal</div>
                  <div className="font-bold text-blue-600 dark:text-blue-400">{formatCurrency(calc.subtotal)}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Custo / KM</div>
                  <div className="font-bold text-slate-900 dark:text-white">{formatCurrency(calc.porKm)}/km</div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const custoCombustivel =
                    Number(form.noFuel ? 0 : form.consumoLitros || 0) * Number(form.noFuel ? 0 : form.valorLitro || 0);
                  const outros = (form.outrosCustos || []).reduce((a, it) => a + Number(it.valor || 0), 0);
                  const subtotal =
                    custoCombustivel +
                    Number(form.noDaily ? 0 : form.diariaMotorista || 0) +
                    Number(form.noToll ? 0 : form.pedagios || 0) +
                    Number(form.noMaint ? 0 : form.manutencao || 0) +
                    outros;
                  const km = Number(form.kmRodado || 0);
                  setCalc({ custoCombustivel, subtotal, porKm: km > 0 ? subtotal / km : 0 });
                }}
              >
                <Calculator className="w-4 h-4" /> Pré-calcular
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setForm(INITIAL_COST_FORM);
                  setEditingId(null);
                  setCalc(null);
                  localStorage.removeItem("costs_form_draft");
                  setTab("viagens");
                }}
              >
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary px-6">
                {editingId ? "Salvar Alterações" : "Cadastrar Lançamento"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: Relatórios */}
      {tab === "relatorios" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total no Período" value={formatCurrency(relatoriosData.totalPeriodo)} icon={Wallet} tone="blue" />
            <StatCard label="Média Custo / KM" value={formatCurrency(relatoriosData.mediaKm)} subvalue="/km" icon={Fuel} tone="indigo" />
            <StatCard label="Média Custo / Hora" value={formatCurrency(relatoriosData.mediaHora)} subvalue="/h" icon={Coins} tone="amber" />
            <StatCard label="Viagens Analisadas" value={relatoriosData.count} icon={BarChart3} tone="emerald" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card p-5">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-4">
                Custo Total por Mês
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={relatoriosData.meses}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: labelColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: labelColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(v), "Total"]} />
                    <Bar dataKey="total" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-4">
                Custo Médio por KM
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={relatoriosData.meses.map((m) => ({ month: m.month, value: m.km ? m.total / m.km : 0 }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: labelColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: labelColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(v), "R$/km"]} />
                    <Line type="monotone" dataKey="value" stroke="#0ea5e9" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-4">
                Distribuição de Custos
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={relatoriosData.dist} dataKey="value" nameKey="name" innerRadius={48} outerRadius={84} paddingAngle={3}>
                      {relatoriosData.dist.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v)} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-4">
              Custo por Caminhão (Top 10)
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={relatoriosData.porCaminhao}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="truck" tick={{ fill: labelColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: labelColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatCurrency(v), "Total"]} />
                  <Bar dataKey="total" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      <Modal
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing ? `Custos da Viagem #${viewing.id}` : ""}
        subtitle={viewing ? `${formatDateBR(viewing.date)} • ${viewing.destination || "Sem destino"}` : ""}
        icon={Wallet}
        size="md"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setViewing(null)}>
            Fechar
          </button>
        }
      >
        {viewing && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-500">Motorista</div>
                <div className="font-semibold">
                  {drivers.find((d) => String(d.id) === String(viewing.driver_id))?.name || viewing.driver_id || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Caminhão</div>
                <div className="font-semibold">
                  {trucks.find((t) => String(t.id) === String(viewing.truck_id))?.plate || viewing.truck_id || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Prancha</div>
                <div className="font-semibold">
                  {pranchas.find((p) => String(p.id) === String(viewing.prancha_id))?.asset_number || viewing.prancha_id || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">KM Rodado</div>
                <div className="font-semibold">{viewing.km_rodado || 0} km</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500">Combustível</div>
                <div className="font-bold">
                  {formatCurrency(Number(viewing.fuel_liters || 0) * Number(viewing.fuel_price || 0))}
                </div>
                <div className="text-[11px] text-slate-400">
                  {viewing.fuel_liters || 0} L × {formatCurrency(viewing.fuel_price || 0)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500">Pedágios</div>
                <div className="font-bold">{formatCurrency(viewing.tolls || 0)}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500">Manutenção</div>
                <div className="font-bold">{formatCurrency(viewing.maintenance_cost || 0)}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <div className="text-xs text-slate-500">Diária + Outros</div>
                <div className="font-bold">
                  {formatCurrency(Number(viewing.driver_daily || 0) + Number(viewing.other_costs || 0))}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between">
              <span className="font-bold text-emerald-800 dark:text-emerald-300">Custo Total</span>
              <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                {formatCurrency(viewing.totalCost || 0)}
              </span>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirmDeleteCostId}
        title="Excluir lançamento"
        message="Tem certeza que deseja excluir este lançamento de custo?"
        onConfirm={confirmDeleteCost}
        onCancel={() => setConfirmDeleteCostId(null)}
      />
    </div>
  );
}
