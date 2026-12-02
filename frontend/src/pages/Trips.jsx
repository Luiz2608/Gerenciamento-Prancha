import { useEffect, useState, useRef, useMemo } from "react";
import { useLocation } from "react-router-dom";
import {
  Navigation,
  Plus,
  Download,
  FileText,
  Eye,
  Pencil,
  Trash2,
  Search,
  User,
  Truck,
  ArrowUpDown,
  X,
} from "lucide-react";
import {
  getMotoristas,
  getViagens,
  getViagem,
  saveViagem,
  updateViagem,
  deleteViagem,
  getCaminhoes,
  getPranchas,
  getDestinos,
  exportCsv,
  exportPdf,
} from "../services/storageService.js";
import { supabase } from "../services/supabaseClient.js";
import { useToast } from "../components/ToastProvider.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import StatusBadge from "../components/ui/StatusBadge.jsx";
import Pagination from "../components/ui/Pagination.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import TripFormModal, { INITIAL_TRIP_FORM } from "../components/trips/TripFormModal.jsx";
import TripDetailsModal from "../components/trips/TripDetailsModal.jsx";
import { UNITS, TRIP_STATUSES } from "../utils/constants.js";
import { formatCurrency, formatDateBR, fromIsoDate } from "../utils/formatters.js";
import { calcTripDurationText } from "../utils/tripCalculations.js";

export default function Trips() {
  const toast = useToast();
  const location = useLocation();

  const [drivers, setDrivers] = useState([]);
  const [allTrucks, setAllTrucks] = useState([]);
  const [allPranchas, setAllPranchas] = useState([]);
  const [savedDestinations, setSavedDestinations] = useState([]);
  const [items, setItems] = useState([]);
  const [totalItems, setTotalItems] = useState(0);

  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem("trips_form_draft");
      if (saved) return { ...INITIAL_TRIP_FORM, ...JSON.parse(saved) };
    } catch {}
    return INITIAL_TRIP_FORM;
  });

  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: "date", direction: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filtersRef = useRef({ statusFilter, locationFilter, searchFilter });
  filtersRef.current = { statusFilter, locationFilter, searchFilter };

  const loadRefs = async () => {
    const [d, t, p, dest] = await Promise.all([
      getMotoristas(),
      getCaminhoes(),
      getPranchas(),
      getDestinos(),
    ]);
    setDrivers(Array.isArray(d) ? d : []);
    setAllTrucks(Array.isArray(t) ? t : []);
    setAllPranchas(Array.isArray(p) ? p : []);
    setSavedDestinations(Array.isArray(dest) ? dest : []);
  };

  const loadTrips = async (p = page, ps = pageSize) => {
    const { statusFilter: st, locationFilter: loc, searchFilter: q } = filtersRef.current;
    const opts = { page: p, pageSize: ps };
    if (st) opts.status = st;
    if (loc) opts.location = loc;
    if (q) opts.destination = q;
    const r = await getViagens(opts);
    if (r && Array.isArray(r.data)) {
      setItems(r.data);
      setTotalItems(r.total || r.data.length);
    } else if (Array.isArray(r)) {
      setItems(r);
      setTotalItems(r.length);
    }
  };

  const loadTripsRef = useRef(loadTrips);
  loadTripsRef.current = loadTrips;

  useEffect(() => {
    loadRefs();
    loadTrips(1, pageSize);

    let channels = [];
    if (supabase) {
      channels = [
        supabase.channel("trips:viagens").on("postgres_changes", { event: "*", schema: "public", table: "viagens" }, () => loadTripsRef.current()).subscribe(),
        supabase.channel("trips:motoristas").on("postgres_changes", { event: "*", schema: "public", table: "motoristas" }, () => loadRefs()).subscribe(),
        supabase.channel("trips:caminhoes").on("postgres_changes", { event: "*", schema: "public", table: "caminhoes" }, () => loadRefs()).subscribe(),
        supabase.channel("trips:pranchas").on("postgres_changes", { event: "*", schema: "public", table: "pranchas" }, () => loadRefs()).subscribe(),
      ];
    }
    const interval = setInterval(() => loadTripsRef.current(), 15000);
    return () => {
      if (supabase && channels.length) channels.forEach((ch) => supabase.removeChannel(ch));
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    loadTrips(page, pageSize);
  }, [page, pageSize, statusFilter, locationFilter, searchFilter]);

  useEffect(() => {
    if (!editing) {
      localStorage.setItem("trips_form_draft", JSON.stringify(form));
    }
  }, [form, editing]);

  const mapTripToForm = (it) => ({
    ...INITIAL_TRIP_FORM,
    date: it.date ? fromIsoDate(it.date) : "",
    end_date: it.end_date ? fromIsoDate(it.end_date) : "",
    requester: it.requester || "",
    driver_id: it.driver_id != null ? String(it.driver_id) : "",
    truck_id: it.truck_id != null ? String(it.truck_id) : "",
    prancha_id: it.prancha_id != null ? String(it.prancha_id) : "",
    origin: it.origin || "Santa Helena de Goiás",
    origin_coords: it.origin_coords || "",
    destination: it.destination || "",
    destination_coords: it.destination_coords || "",
    location: it.location || "",
    service_type: it.service_type || "",
    cargo_qty: it.cargo_qty || "",
    trip_type: it.trip_type || "one_way",
    status: it.status || "Previsto",
    description: it.description || "",
    start_time: it.start_time || "",
    end_time: it.end_time || "",
    km_start: it.km_start != null ? String(it.km_start) : "",
    km_end: it.km_end != null ? String(it.km_end) : "",
    km_trip:
      it.km_rodado != null
        ? String(it.km_rodado)
        : it.km_start != null && it.km_end != null
        ? String(Math.max(0, Number(it.km_end) - Number(it.km_start)))
        : "",
    noKmStart: it.km_start === null,
    noKmEnd: it.km_end === null,
    fuel_liters: it.fuel_liters ? String(it.fuel_liters) : "",
    noFuelLiters: !it.fuel_liters,
    fuel_price: it.fuel_price ? String(it.fuel_price) : "",
    noFuelPrice: !it.fuel_price,
    tolls: it.tolls ? String(it.tolls) : "",
    other_costs: it.other_costs ? String(it.other_costs) : "",
    noOtherCosts: !it.other_costs,
    maintenance_cost: it.maintenance_cost ? String(it.maintenance_cost) : "",
    noMaintenanceCost: !it.maintenance_cost,
    driver_daily: it.driver_daily ? String(it.driver_daily) : "",
    noDriverDaily: !it.driver_daily,
    freight_value: it.freight_value ? String(it.freight_value) : "",
    planned_km: it.planned_km ? String(it.planned_km) : "",
    planned_duration: it.planned_duration || "",
    planned_fuel_liters: it.planned_fuel_liters ? String(it.planned_fuel_liters) : "",
    planned_toll_cost: it.planned_toll_cost ? String(it.planned_toll_cost) : "",
    planned_driver_cost: it.planned_driver_cost ? String(it.planned_driver_cost) : "",
    planned_total_cost: it.planned_total_cost ? String(it.planned_total_cost) : "",
    planned_maintenance: it.planned_maintenance ? String(it.planned_maintenance) : "",
  });

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("editId");
    if (id) {
      getViagem(id).then((it) => {
        if (it) {
          setEditing(it);
          setForm(mapTripToForm(it));
          setShowForm(true);
        }
      });
    }
  }, [location.search]);

  // Keep active vehicles for selection, plus currently edited vehicle if inactive
  const selectableTrucks = useMemo(() => {
    const active = allTrucks.filter((t) => t.status === "Ativo");
    if (editing?.truck_id && !active.some((t) => String(t.id) === String(editing.truck_id))) {
      const curr = allTrucks.find((t) => String(t.id) === String(editing.truck_id));
      if (curr) return [curr, ...active];
    }
    return active;
  }, [allTrucks, editing]);

  const selectablePranchas = useMemo(() => {
    const active = allPranchas.filter((p) => p.status === "Ativo");
    if (editing?.prancha_id && !active.some((p) => String(p.id) === String(editing.prancha_id))) {
      const curr = allPranchas.find((p) => String(p.id) === String(editing.prancha_id));
      if (curr) return [curr, ...active];
    }
    return active;
  }, [allPranchas, editing]);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const sortedItems = useMemo(() => {
    const list = [...items];
    if (!sortConfig.key) return list;
    list.sort((a, b) => {
      const valA = a[sortConfig.key] ?? "";
      const valB = b[sortConfig.key] ?? "";
      if (sortConfig.key === "id" || sortConfig.key === "total_cost") {
        return sortConfig.direction === "asc" ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
      }
      const cmp = String(valA).localeCompare(String(valB));
      return sortConfig.direction === "asc" ? cmp : -cmp;
    });
    return list;
  }, [items, sortConfig]);

  const handleSubmit = async (payload) => {
    try {
      if (editing) {
        await updateViagem(editing.id, payload);
        toast?.show("Viagem atualizada com sucesso.", "success");
      } else {
        if (payload.truck_id && payload.km_start != null) {
          const { data: activeTrips } = await getViagens({ truckId: payload.truck_id, status: "Em Andamento" });
          if (activeTrips?.length > 0) {
            const lastTrip = activeTrips[0];
            if (lastTrip.km_start != null && payload.km_start < Number(lastTrip.km_start)) {
              toast?.show(
                `KM inicial (${payload.km_start}) menor que o KM inicial da viagem pendente (${lastTrip.km_start}).`,
                "error"
              );
              return;
            }
            await updateViagem(lastTrip.id, {
              ...lastTrip,
              km_end: payload.km_start,
              status: "Finalizado",
              end_date: payload.date,
            });
            toast?.show("Viagem anterior finalizada automaticamente.", "info");
          }
        }
        await saveViagem(payload);
        toast?.show("Viagem cadastrada com sucesso.", "success");
      }

      localStorage.removeItem("trips_form_draft");
      setForm(INITIAL_TRIP_FORM);
      setEditing(null);
      setShowForm(false);
      loadTrips(1, pageSize);
      setPage(1);
    } catch (error) {
      toast?.show(`Erro ao salvar: ${error?.message || "Erro desconhecido"}`, "error");
    }
  };

  const openEdit = (it) => {
    setEditing(it);
    setForm(mapTripToForm(it));
    setShowForm(true);
  };

  const openNew = () => {
    localStorage.removeItem("trips_form_draft");
    setEditing(null);
    setForm(INITIAL_TRIP_FORM);
    setShowForm(true);
  };

  const confirmDelete = async () => {
    if (!confirmDeleteId) return;
    await deleteViagem(confirmDeleteId);
    setConfirmDeleteId(null);
    toast?.show("Viagem excluída.", "success");
    loadTrips(page, pageSize);
  };

  const handleExportCsv = async () => {
    const blob = await exportCsv({ status: statusFilter, location: locationFilter, destination: searchFilter });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "viagens.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast?.show("CSV exportado com sucesso.", "success");
  };

  const handleExportPdf = async () => {
    const blob = await exportPdf({ status: statusFilter, location: locationFilter, destination: searchFilter });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "viagens.pdf";
    a.click();
    URL.revokeObjectURL(url);
    toast?.show("PDF exportado com sucesso.", "success");
  };

  const driverName = (id) => drivers.find((d) => String(d.id) === String(id))?.name || id || "-";
  const truckLabel = (id) => {
    const t = allTrucks.find((x) => String(x.id) === String(id));
    return t ? t.fleet || t.plate || `#${t.id}` : id || "-";
  };
  const pranchaLabel = (id) => {
    const p = allPranchas.find((x) => String(x.id) === String(id));
    return p ? p.asset_number || p.plate || `#${p.id}` : id || "-";
  };

  const hasFilters = Boolean(statusFilter || locationFilter || searchFilter);
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Gestão de Viagens"
        subtitle="Acompanhe trajetos, horários, quilometragem e custos por operação"
        icon={Navigation}
        actions={
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
              <Download className="w-4 h-4" /> CSV
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportPdf}>
              <FileText className="w-4 h-4" /> PDF
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
              <Plus className="w-4 h-4" /> Nova Viagem
            </button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            className="input !pl-10"
            placeholder="Buscar por destino..."
            value={searchFilter}
            onChange={(e) => {
              setSearchFilter(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <select
          className="select md:w-48"
          value={locationFilter}
          onChange={(e) => {
            setLocationFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todas as Unidades</option>
          {UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          className="select md:w-48"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todos os Status</option>
          {TRIP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setSearchFilter("");
              setLocationFilter("");
              setStatusFilter("");
              setPage(1);
            }}
          >
            <X className="w-4 h-4" /> Limpar
          </button>
        )}
      </div>

      {/* Table / Mobile Cards */}
      <div className="table-wrapper">
        {/* Mobile List */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {sortedItems.length === 0 ? (
            <EmptyState
              icon={Navigation}
              title="Nenhuma viagem encontrada"
              description="Cadastre uma nova viagem ou ajuste os filtros selecionados."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
                  <Plus className="w-4 h-4" /> Nova Viagem
                </button>
              }
            />
          ) : (
            sortedItems.map((it) => (
              <div key={it.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">
                      #{it.id} • {formatDateBR(it.date)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {it.destination || "Sem destino"} •{" "}
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        {calcTripDurationText(it.date, it.start_time, it.end_date, it.end_time)}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={it.status} />
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400" /> {driverName(it.driver_id)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-slate-400" /> {truckLabel(it.truck_id)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {formatCurrency(it.total_cost ?? 0)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setViewing(it)}
                      className="btn-icon text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/15"
                      title="Detalhes"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEdit(it)}
                      className="btn-icon text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/15"
                      title="Editar"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(it.id)}
                      className="btn-icon text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                      title="Excluir"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          {sortedItems.length === 0 ? (
            <EmptyState
              icon={Navigation}
              title="Nenhuma viagem encontrada"
              description="Cadastre uma nova viagem ou ajuste os filtros selecionados."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
                  <Plus className="w-4 h-4" /> Nova Viagem
                </button>
              }
            />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th className="cursor-pointer select-none" onClick={() => handleSort("id")}>
                    <span className="inline-flex items-center gap-1">
                      ID <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </span>
                  </th>
                  <th className="cursor-pointer select-none" onClick={() => handleSort("date")}>
                    <span className="inline-flex items-center gap-1">
                      Data <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </span>
                  </th>
                  <th>Motorista</th>
                  <th>Caminhão</th>
                  <th>Prancha</th>
                  <th>Unidade</th>
                  <th>Destino</th>
                  <th>Duração</th>
                  <th>Status</th>
                  <th className="cursor-pointer select-none" onClick={() => handleSort("total_cost")}>
                    <span className="inline-flex items-center gap-1">
                      Custo <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </span>
                  </th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((it) => (
                  <tr key={it.id}>
                    <td className="font-semibold text-slate-900 dark:text-white">#{it.id}</td>
                    <td className="whitespace-nowrap">{formatDateBR(it.date)}</td>
                    <td className="font-medium">{driverName(it.driver_id)}</td>
                    <td>{truckLabel(it.truck_id)}</td>
                    <td>{pranchaLabel(it.prancha_id)}</td>
                    <td>{it.location || "-"}</td>
                    <td className="max-w-[200px] truncate" title={it.destination || ""}>
                      {it.destination || "-"}
                    </td>
                    <td className="whitespace-nowrap font-medium text-blue-600 dark:text-blue-400">
                      {calcTripDurationText(it.date, it.start_time, it.end_date, it.end_time)}
                    </td>
                    <td>
                      <StatusBadge status={it.status} />
                    </td>
                    <td className="font-semibold whitespace-nowrap">{formatCurrency(it.total_cost ?? 0)}</td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setViewing(it)}
                          className="btn-icon text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/15"
                          title="Ver detalhes"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(it)}
                          className="btn-icon text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/15"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(it.id)}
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

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={totalItems}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />

      <TripFormModal
        open={showForm}
        editing={editing}
        form={form}
        setForm={setForm}
        drivers={drivers}
        trucks={selectableTrucks}
        pranchas={selectablePranchas}
        savedDestinations={savedDestinations}
        onClose={() => {
          setShowForm(false);
          setEditing(null);
        }}
        onSubmit={handleSubmit}
        toast={toast}
      />

      <TripDetailsModal
        trip={viewing}
        drivers={drivers}
        trucks={allTrucks}
        pranchas={allPranchas}
        onClose={() => setViewing(null)}
      />

      <ConfirmDialog
        open={!!confirmDeleteId}
        title="Excluir viagem"
        message={`Deseja realmente excluir a viagem #${confirmDeleteId}? Esta ação não pode ser desfeita.`}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
