import { useEffect, useMemo, useRef, useState } from "react";
import {
  Truck,
  MapPin,
  Route,
  Calculator,
  Copy,
  Gauge,
  Wallet,
  Save,
  ChevronDown,
  ChevronUp,
  Navigation,
  Fuel,
  Search,
} from "lucide-react";
import Modal from "../ui/Modal.jsx";
import FormField from "../ui/FormField.jsx";
import RouteViewer from "../RouteViewer.jsx";
import MapModal from "../MapModal.jsx";
import { getRouteData, getDieselPrice, getTollCost } from "../../services/integrationService.js";
import { getCustos, getViagens } from "../../services/storageService.js";
import { UNITS, SERVICE_TYPES, TRIP_STATUSES } from "../../utils/constants.js";
import {
  formatCurrency,
  maskDate,
  isValidDateBR,
  toIsoDate,
  maskTime,
  isValidTime,
  toNumber,
  handleEnterNavigation,
} from "../../utils/formatters.js";
import { calcPredictedArrival, calcTripFinancials } from "../../utils/tripCalculations.js";

export const INITIAL_TRIP_FORM = {
  date: "",
  end_date: "",
  requester: "",
  driver_id: "",
  truck_id: "",
  prancha_id: "",
  origin: "Santa Helena de Goiás",
  origin_coords: "",
  destination: "",
  destination_coords: "",
  location: "",
  service_type: "",
  cargo_qty: "",
  status: "Previsto",
  description: "",
  start_time: "",
  end_time: "",
  km_start: "",
  km_end: "",
  km_trip: "",
  km_per_liter: "",
  noKmStart: false,
  noKmEnd: false,
  fuel_liters: "",
  noFuelLiters: false,
  fuel_price: "",
  noFuelPrice: false,
  tolls: "",
  other_costs: "",
  noOtherCosts: false,
  maintenance_cost: "",
  noMaintenanceCost: false,
  driver_daily: "",
  noDriverDaily: false,
  freight_value: "",
  planned_km: "",
  planned_duration: "",
  planned_fuel_liters: "",
  planned_toll_cost: "",
  planned_driver_cost: "",
  planned_total_cost: "",
  planned_maintenance: "",
  trip_type: "one_way",
};

function NRToggle({ checked, onChange }) {
  return (
    <label
      className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer select-none shrink-0 transition-colors ${
        checked
          ? "bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-500/15 dark:border-rose-500/40 dark:text-rose-300"
          : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400"
      }`}
      title="Marcar como Não Registrado"
    >
      <input
        type="checkbox"
        className="accent-rose-600 w-3.5 h-3.5"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      N/R
    </label>
  );
}

export default function TripFormModal({
  open,
  editing,
  form,
  setForm,
  drivers,
  trucks,
  pranchas,
  savedDestinations,
  onClose,
  onSubmit,
  toast,
}) {
  const [showValidation, setShowValidation] = useState(false);
  const [showKmBox, setShowKmBox] = useState(true);
  const [showCostsBox, setShowCostsBox] = useState(true);
  const [mapModal, setMapModal] = useState({ isOpen: false, target: null, initial: "" });
  const [routePreview, setRoutePreview] = useState(null);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const lastSubmitTime = useRef(0);

  useEffect(() => {
    if (!open) {
      setShowValidation(false);
      setRoutePreview(null);
      setSelectedRoute(null);
    }
  }, [open]);

  // Route preview debounce
  useEffect(() => {
    if (!open) return;
    const originParam = form.origin_coords || form.origin;
    const destParam = form.destination_coords || form.destination;
    const validOrigin = form.origin_coords || (form.origin && form.origin.trim().length > 3);
    const validDest = form.destination_coords || (form.destination && form.destination.trim().length > 3);

    if (!validOrigin || !validDest) {
      setRoutePreview(null);
      return;
    }

    const timer = setTimeout(() => {
      getRouteData(originParam, destParam)
        .then((data) => {
          if (data) {
            const enriched = { ...data, _origin: form.origin, _destination: form.destination };
            setRoutePreview(enriched);
            setSelectedRoute(enriched);
          }
        })
        .catch(() => {});
    }, 1000);

    return () => clearTimeout(timer);
  }, [open, form.origin, form.destination, form.origin_coords, form.destination_coords]);

  const handleRouteSelect = (route) => {
    if (!route) return;
    const enriched = { ...route, _origin: form.origin, _destination: form.destination };
    setSelectedRoute(enriched);
    const multiplier = form.trip_type === "round_trip" ? 2 : 1;
    const totalKm = (Number(route.distanceKm || 0) * multiplier).toFixed(1);
    const totalMins = Number(route.durationMinutes || 0) * multiplier;
    setForm((prev) => ({
      ...prev,
      planned_km: String(totalKm),
      planned_duration: `${Math.floor(totalMins / 60)}h ${Math.round(totalMins % 60)}m`,
    }));
  };

  useEffect(() => {
    if (selectedRoute && open) {
      handleRouteSelect(selectedRoute);
    }
  }, [form.trip_type]);

  const selectedTruck = useMemo(
    () => trucks.find((t) => String(t.id) === String(form.truck_id)),
    [trucks, form.truck_id]
  );
  const selectedDriver = useMemo(
    () => drivers.find((d) => String(d.id) === String(form.driver_id)),
    [drivers, form.driver_id]
  );

  const financials = useMemo(
    () => calcTripFinancials(form, selectedTruck, selectedDriver),
    [form, selectedTruck, selectedDriver]
  );

  const predictedArrival = useMemo(
    () => calcPredictedArrival(form, selectedRoute, routePreview),
    [form.date, form.start_time, form.trip_type, form.planned_duration, selectedRoute, routePreview]
  );

  const getErrors = () => {
    const errs = {};
    if (!form.date) errs.date = "Obrigatório";
    else if (!isValidDateBR(form.date)) errs.date = "Data inválida";
    if (!form.requester) errs.requester = "Obrigatório";
    if (!form.driver_id) errs.driver_id = "Obrigatório";
    if (!form.truck_id) errs.truck_id = "Obrigatório";
    if (!form.prancha_id) errs.prancha_id = "Obrigatório";
    if (!form.origin) errs.origin = "Obrigatório";
    if (!form.destination) errs.destination = "Obrigatório";
    if (!form.location) errs.location = "Obrigatório";
    if (!form.service_type) errs.service_type = "Obrigatório";
    if (!form.status) errs.status = "Obrigatório";
    if (!form.start_time) errs.start_time = "Obrigatório";
    else if (!isValidTime(form.start_time)) errs.start_time = "Hora inválida";
    if (form.end_time && !isValidTime(form.end_time)) errs.end_time = "Hora inválida";
    if (form.end_date && !isValidDateBR(form.end_date)) errs.end_date = "Data inválida";
    if (!form.noKmStart && form.km_start === "") errs.km_start = "Obrigatório";
    if (!form.noKmEnd && form.km_end === "") errs.km_end = "Obrigatório";
    if (form.km_trip === "") errs.km_trip = "Obrigatório";
    else if (toNumber(form.km_trip, -1) < 0) errs.km_trip = "Não pode ser negativo";

    if (!errs.km_start && !errs.km_end && !form.noKmStart && !form.noKmEnd && form.km_start !== "" && form.km_end !== "") {
      if (toNumber(form.km_end) < toNumber(form.km_start)) {
        errs.km_end = "Menor que KM inicial";
      }
    }
    return errs;
  };

  const errs = showValidation ? getErrors() : {};

  const simulateCosts = async () => {
    if (!form.origin || !form.destination) {
      toast?.show("Informe Origem e Destino para simular.", "warning");
      return;
    }
    setSimulating(true);
    try {
      const route =
        selectedRoute && selectedRoute._origin === form.origin && selectedRoute._destination === form.destination
          ? selectedRoute
          : await getRouteData(form.origin_coords || form.origin, form.destination_coords || form.destination);

      const multiplier = form.trip_type === "round_trip" ? 2 : 1;
      const km = Number(route.distanceKm || 0) * multiplier;
      const durationHours = (Number(route.durationMinutes || 0) / 60) * multiplier;

      let dieselPrice = 6.15;
      try {
        const diesel = await getDieselPrice("SP");
        if (diesel?.price) dieselPrice = Number(diesel.price);
      } catch {}

      let totalTolls = 0;
      try {
        const tolls = await getTollCost(form.origin, form.destination, 6);
        if (tolls?.cost) totalTolls = Number(tolls.cost) * multiplier;
      } catch {}

      const avgConsumption = selectedTruck ? toNumber(selectedTruck.avg_consumption, 2.0) || 2.0 : 2.0;
      const fuelLiters = km / avgConsumption;
      const fuelCost = fuelLiters * dieselPrice;

      const dailyCost = selectedDriver ? toNumber(selectedDriver.daily_cost, 0) : 0;
      const days = Math.max(1, Math.ceil((durationHours * 1.2) / 8));
      const driverCost = dailyCost * days;

      const maintenancePerKm = selectedTruck && toNumber(selectedTruck.maintenance_per_km) > 0
        ? toNumber(selectedTruck.maintenance_per_km)
        : 1.5;
      const maintenanceCost = km * maintenancePerKm;
      const total = fuelCost + totalTolls + driverCost + maintenanceCost;

      setForm((prev) => ({
        ...prev,
        planned_km: km.toFixed(1),
        planned_duration: `${Math.floor(durationHours)}h ${Math.round((durationHours % 1) * 60)}m`,
        planned_fuel_liters: fuelLiters.toFixed(1),
        planned_toll_cost: totalTolls.toFixed(2),
        planned_driver_cost: driverCost.toFixed(2),
        planned_maintenance: maintenanceCost.toFixed(2),
        planned_total_cost: total.toFixed(2),
        km_trip: prev.km_trip || km.toFixed(1),
        tolls: prev.tolls || totalTolls.toFixed(2),
        fuel_price: prev.fuel_price || dieselPrice.toFixed(2),
        driver_daily: prev.driver_daily || driverCost.toFixed(2),
        maintenance_cost: prev.maintenance_cost || maintenanceCost.toFixed(2),
      }));
      toast?.show(`Simulação concluída: ${formatCurrency(total)}`, "success");
    } catch (e) {
      toast?.show("Erro na simulação: " + (e?.message || "falha desconhecida"), "error");
    } finally {
      setSimulating(false);
    }
  };

  const applyPlanningToReal = () => {
    if (!(Number(form.planned_total_cost) > 0)) {
      toast?.show("Simule os custos primeiro para aplicar.", "warning");
      return;
    }
    setForm((prev) => ({
      ...prev,
      fuel_liters: prev.planned_fuel_liters || prev.fuel_liters,
      noFuelLiters: false,
      tolls: prev.planned_toll_cost || prev.tolls,
      maintenance_cost: prev.planned_maintenance || prev.maintenance_cost,
      noMaintenanceCost: false,
      driver_daily: prev.planned_driver_cost || prev.driver_daily,
      noDriverDaily: false,
    }));
    setShowCostsBox(true);
    toast?.show("Valores planejados aplicados aos custos reais.", "success");
  };

  const autoFillKmByRoute = async () => {
    if (!form.origin || !form.destination) {
      toast?.show("Informe Origem e Destino para calcular KM.", "warning");
      return;
    }
    try {
      const route =
        selectedRoute && selectedRoute._origin === form.origin && selectedRoute._destination === form.destination
          ? selectedRoute
          : await getRouteData(form.origin_coords || form.origin, form.destination_coords || form.destination);
      const multiplier = form.trip_type === "round_trip" ? 2 : 1;
      const km = (Number(route.distanceKm || 0) * multiplier).toFixed(1);
      const kmStartNum = toNumber(form.km_start, NaN);
      const newEnd = Number.isFinite(kmStartNum) && form.km_start !== "" ? String(Math.round(kmStartNum + Number(km))) : form.km_end;
      setForm((prev) => ({ ...prev, km_trip: String(km), km_end: newEnd }));
      toast?.show(`KM preenchido pela rota: ${km} km`, "success");
    } catch {
      toast?.show("Não foi possível obter a distância da rota.", "error");
    }
  };

  const fetchFuelPrice = async () => {
    try {
      const custos = await getCustos({ page: 1, pageSize: 100 });
      const lastCusto = (custos.data || []).find((c) => Number(c.valorLitro || 0) > 0);
      if (lastCusto) {
        setForm((prev) => ({ ...prev, fuel_price: Number(lastCusto.valorLitro).toFixed(2), noFuelPrice: false }));
        toast?.show("Preço preenchido com o último custo registrado.", "info");
        return;
      }
      const tripsRes = await getViagens({ page: 1, pageSize: 200 });
      const lastTrip = (tripsRes.data || []).find((t) => Number(t.fuel_price || 0) > 0);
      if (lastTrip) {
        setForm((prev) => ({ ...prev, fuel_price: Number(lastTrip.fuel_price).toFixed(2), noFuelPrice: false }));
        toast?.show("Preço preenchido com a última viagem.", "info");
        return;
      }
      const diesel = await getDieselPrice("SP");
      setForm((prev) => ({ ...prev, fuel_price: Number(diesel.price || 6.15).toFixed(2), noFuelPrice: false }));
      toast?.show(`Preço de referência aplicado (${formatCurrency(diesel.price || 6.15)})`, "info");
    } catch {
      toast?.show("Não foi possível obter o preço do diesel.", "error");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setShowValidation(true);
    const currentErrors = getErrors();
    if (Object.keys(currentErrors).length > 0) {
      toast?.show("Revise os campos obrigatórios destacados.", "error");
      return;
    }

    const now = Date.now();
    if (now - lastSubmitTime.current < 2000) {
      toast?.show("Aguarde um instante antes de enviar novamente.", "warning");
      return;
    }
    lastSubmitTime.current = now;

    const payload = {
      ...form,
      date: toIsoDate(form.date),
      end_date: isValidDateBR(form.end_date) ? toIsoDate(form.end_date) : toIsoDate(form.date),
      driver_id: Number(form.driver_id),
      truck_id: form.truck_id ? Number(form.truck_id) : null,
      prancha_id: form.prancha_id ? Number(form.prancha_id) : null,
      km_start: form.noKmStart ? null : form.km_start !== "" ? toNumber(form.km_start) : null,
      km_end: form.noKmEnd ? null : form.km_end !== "" ? toNumber(form.km_end) : null,
      fuel_liters: form.noFuelLiters ? 0 : toNumber(form.fuel_liters, 0),
      fuel_price: form.noFuelPrice ? 0 : toNumber(form.fuel_price, 0),
      tolls: toNumber(form.tolls, 0),
      other_costs: form.noOtherCosts ? 0 : toNumber(form.other_costs, 0),
      maintenance_cost: form.noMaintenanceCost ? 0 : toNumber(form.maintenance_cost, 0),
      driver_daily: form.noDriverDaily ? 0 : toNumber(form.driver_daily, 0),
      freight_value: toNumber(form.freight_value, 0),
      planned_km: toNumber(form.planned_km, 0),
      planned_fuel_liters: toNumber(form.planned_fuel_liters, 0),
      planned_toll_cost: toNumber(form.planned_toll_cost, 0),
      planned_driver_cost: toNumber(form.planned_driver_cost, 0),
      planned_maintenance: toNumber(form.planned_maintenance, 0),
      planned_total_cost: toNumber(form.planned_total_cost, 0),
    };

    if (form.km_trip !== "" && form.km_per_liter !== "" && !form.noFuelLiters) {
      const perL = toNumber(form.km_per_liter, 0);
      if (perL > 0) {
        payload.fuel_liters = Number((toNumber(form.km_trip) / perL).toFixed(2));
      }
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={editing ? `Editar Viagem #${editing.id}` : "Nova Viagem"}
        subtitle="1) Dados básicos • 2) Rota e planejamento • 3) Odômetro e custos"
        icon={Truck}
        size="2xl"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              form="trip-form"
              disabled={submitting}
              className="btn btn-primary px-6"
            >
              <Save className="w-4 h-4" />
              {submitting ? "Salvando..." : editing ? "Salvar Alterações" : "Salvar Viagem"}
            </button>
          </>
        }
      >
        <form id="trip-form" onSubmit={handleSubmit} onKeyDown={handleEnterNavigation} className="space-y-6">
          {/* Section 1: Basic Data */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-4">
            <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-800 dark:text-slate-100">
              <Navigation className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Dados da Viagem
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <FormField label="Data de Saída" required error={errs.date}>
                <input
                  className={`input ${errs.date ? "input-error" : ""}`}
                  placeholder="DD/MM/AAAA"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: maskDate(e.target.value) })}
                />
              </FormField>

              <FormField label="Solicitante" required error={errs.requester}>
                <input
                  className={`input ${errs.requester ? "input-error" : ""}`}
                  placeholder="Nome do solicitante"
                  value={form.requester}
                  onChange={(e) => setForm({ ...form, requester: e.target.value })}
                />
              </FormField>

              <FormField label="Motorista" required error={errs.driver_id}>
                <select
                  className={`select ${errs.driver_id ? "input-error" : ""}`}
                  value={form.driver_id}
                  onChange={(e) => setForm({ ...form, driver_id: e.target.value })}
                >
                  <option value="">Selecione...</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Caminhão (Frota)" required error={errs.truck_id}>
                <select
                  className={`select ${errs.truck_id ? "input-error" : ""}`}
                  value={form.truck_id}
                  onChange={(e) => {
                    const val = e.target.value;
                    const tr = trucks.find((t) => String(t.id) === String(val));
                    setForm({
                      ...form,
                      truck_id: val,
                      km_start: tr && tr.km_current != null ? String(tr.km_current).slice(0, 10) : form.km_start,
                    });
                  }}
                >
                  <option value="">Selecione...</option>
                  {trucks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fleet ? `${t.fleet} — ` : ""}
                      {t.plate || t.model || `#${t.id}`}
                      {t.category ? ` (${t.category})` : ""}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Prancha / Reboque" required error={errs.prancha_id}>
                <select
                  className={`select ${errs.prancha_id ? "input-error" : ""}`}
                  value={form.prancha_id}
                  onChange={(e) => setForm({ ...form, prancha_id: e.target.value })}
                >
                  <option value="">Selecione...</option>
                  {pranchas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.asset_number || p.plate || `Reboque #${p.id}`}
                      {p.is_set && p.asset_number2 ? ` / ${p.asset_number2}` : ""}
                      {p.type ? ` (${p.type})` : ""}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Unidade" required error={errs.location}>
                <select
                  className={`select ${errs.location ? "input-error" : ""}`}
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                >
                  <option value="">Selecione...</option>
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Tipo de Serviço" required error={errs.service_type}>
                <select
                  className={`select ${errs.service_type ? "input-error" : ""}`}
                  value={form.service_type}
                  onChange={(e) => setForm({ ...form, service_type: e.target.value })}
                >
                  <option value="">Selecione...</option>
                  {SERVICE_TYPES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Status" required error={errs.status}>
                <select
                  className={`select ${errs.status ? "input-error" : ""}`}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {TRIP_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Descrição / Carga" className="sm:col-span-2 lg:col-span-4">
                <input
                  className="input"
                  placeholder="Ex: Transporte de colhedora, equipamento industrial, observações..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </FormField>
            </div>
          </div>

          {/* Section 2: Route & Schedule */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-800 dark:text-slate-100">
                <Route className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Trajeto e Horários
              </div>

              <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, trip_type: "one_way" })}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    form.trip_type === "one_way"
                      ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Somente Ida
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, trip_type: "round_trip" })}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    form.trip_type === "round_trip"
                      ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Ida e Volta (×2)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <FormField label="Origem" required error={errs.origin} className="lg:col-span-2">
                <div className="flex gap-2">
                  <input
                    className={`input flex-1 ${errs.origin ? "input-error" : ""}`}
                    placeholder="Cidade ou endereço de saída"
                    value={form.origin}
                    onChange={(e) => setForm({ ...form, origin: e.target.value, origin_coords: "" })}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary px-3"
                    onClick={() => setMapModal({ isOpen: true, target: "origin", initial: form.origin })}
                    title="Selecionar Origem no Mapa"
                  >
                    <MapPin className="w-4 h-4" />
                  </button>
                </div>
              </FormField>

              <FormField label="Destino" required error={errs.destination} className="lg:col-span-3">
                <div className="flex gap-2">
                  <input
                    list="saved-destinations"
                    className={`input flex-1 ${errs.destination ? "input-error" : ""}`}
                    placeholder="Cidade, fazenda ou endereço de destino"
                    value={form.destination}
                    onChange={(e) => setForm({ ...form, destination: e.target.value, destination_coords: "" })}
                  />
                  <datalist id="saved-destinations">
                    {savedDestinations.map((d) => (
                      <option key={d.id} value={d.name} />
                    ))}
                  </datalist>
                  <button
                    type="button"
                    className="btn btn-secondary px-3"
                    onClick={() => setMapModal({ isOpen: true, target: "destination", initial: form.destination })}
                    title="Selecionar Destino no Mapa"
                  >
                    <MapPin className="w-4 h-4" />
                  </button>
                </div>
              </FormField>

              <FormField label="Hora Saída" required error={errs.start_time}>
                <input
                  className={`input ${errs.start_time ? "input-error" : ""}`}
                  placeholder="HH:MM"
                  value={form.start_time}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      start_time: maskTime(e.target.value),
                      end_date: !form.end_date && isValidDateBR(form.date) ? form.date : form.end_date,
                    })
                  }
                />
              </FormField>

              <FormField label="Data Retorno" error={errs.end_date}>
                <input
                  className={`input ${errs.end_date ? "input-error" : ""}`}
                  placeholder="DD/MM/AAAA"
                  value={form.end_date}
                  onChange={(e) => setForm({ ...form, end_date: maskDate(e.target.value) })}
                />
              </FormField>

              <FormField label="Hora Retorno" error={errs.end_time}>
                <input
                  className={`input ${errs.end_time ? "input-error" : ""}`}
                  placeholder="HH:MM"
                  value={form.end_time}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      end_time: maskTime(e.target.value),
                      end_date: !form.end_date && isValidDateBR(form.date) ? form.date : form.end_date,
                    })
                  }
                />
              </FormField>
            </div>

            {routePreview && (
              <div className="pt-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2 flex items-center gap-2">
                  <Route className="w-3.5 h-3.5 text-blue-600" />
                  Rota sugerida (trecho): {selectedRoute?.distanceKm || routePreview.distanceKm} km •{" "}
                  {Math.floor((selectedRoute?.durationMinutes || routePreview.durationMinutes) / 60)}h{" "}
                  {Math.round((selectedRoute?.durationMinutes || routePreview.durationMinutes) % 60)}m
                </div>
                <div className="h-56 w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 relative z-0">
                  <RouteViewer routeData={routePreview} inline onRouteSelect={handleRouteSelect} />
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Planning & Simulation */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-slate-800 dark:text-slate-100">
                <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Planejamento e Estimativa
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={simulateCosts}
                  disabled={simulating}
                  className="btn btn-sm btn-primary"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  {simulating ? "Simulando..." : "Simular Custos"}
                </button>
                {Number(form.planned_total_cost) > 0 && (
                  <button
                    type="button"
                    onClick={applyPlanningToReal}
                    className="btn btn-sm btn-secondary"
                  >
                    <Copy className="w-3.5 h-3.5" /> Aplicar ao Real
                  </button>
                )}
              </div>
            </div>

            {(Number(form.planned_total_cost) > 0 || selectedRoute || routePreview) && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Distância Estimada
                    </div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                      {form.planned_km ||
                        (
                          Number(selectedRoute?.distanceKm || routePreview?.distanceKm || 0) *
                          (form.trip_type === "round_trip" ? 2 : 1)
                        ).toFixed(1)}{" "}
                      km
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{form.planned_duration || "-"}</div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Chegada Prevista (+20%)
                    </div>
                    <div className="text-lg font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                      {predictedArrival ? predictedArrival.time : "--:--"}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {predictedArrival ? predictedArrival.date : "Informe data e hora de saída"}
                    </div>
                  </div>

                  {Number(form.planned_total_cost) > 0 && (
                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Custo Total Estimado
                      </div>
                      <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {formatCurrency(form.planned_total_cost)}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Diesel + Pedágio + Manut. + Diária
                      </div>
                    </div>
                  )}
                </div>

                {Number(form.planned_total_cost) > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-xs">
                    <div>
                      <span className="text-slate-400">Diesel Est.</span>
                      <div className="font-bold text-sm text-slate-800 dark:text-slate-100 mt-0.5">
                        {form.planned_fuel_liters} L
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400">Pedágio Est.</span>
                      <div className="font-bold text-sm text-slate-800 dark:text-slate-100 mt-0.5">
                        {formatCurrency(form.planned_toll_cost)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400">Manutenção Est.</span>
                      <div className="font-bold text-sm text-slate-800 dark:text-slate-100 mt-0.5">
                        {formatCurrency(form.planned_maintenance)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400">Motorista Est.</span>
                      <div className="font-bold text-sm text-slate-800 dark:text-slate-100 mt-0.5">
                        {formatCurrency(form.planned_driver_cost)}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 4: Odometer & Consumption */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-4">
            <button
              type="button"
              onClick={() => setShowKmBox(!showKmBox)}
              className="w-full flex items-center justify-between font-display font-bold text-sm text-slate-800 dark:text-slate-100"
            >
              <span className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Quilometragem e Consumo
              </span>
              {showKmBox ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showKmBox && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                <FormField label="KM Inicial" required={!form.noKmStart} error={errs.km_start}>
                  <div className="flex gap-2">
                    <input
                      className={`input flex-1 ${errs.km_start ? "input-error" : ""}`}
                      placeholder="Ex: 120450"
                      inputMode="decimal"
                      maxLength={10}
                      disabled={form.noKmStart}
                      value={form.km_start}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10);
                        const kmEndNum = toNumber(form.km_end, NaN);
                        const kmStartNum = toNumber(val, NaN);
                        const autoTrip =
                          form.km_end !== "" && Number.isFinite(kmEndNum) && Number.isFinite(kmStartNum)
                            ? String(Math.max(0, kmEndNum - kmStartNum))
                            : form.km_trip;
                        setForm({ ...form, km_start: val, km_trip: autoTrip });
                      }}
                    />
                    <NRToggle
                      checked={form.noKmStart}
                      onChange={(checked) =>
                        setForm({ ...form, noKmStart: checked, km_start: checked ? "" : form.km_start })
                      }
                    />
                  </div>
                </FormField>

                <FormField label="KM Final" required={!form.noKmEnd} error={errs.km_end}>
                  <div className="flex gap-2">
                    <input
                      className={`input flex-1 ${errs.km_end ? "input-error" : ""}`}
                      placeholder="Ex: 120700"
                      inputMode="decimal"
                      maxLength={10}
                      disabled={form.noKmEnd}
                      value={form.km_end}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10);
                        const kmStartNum = toNumber(form.km_start, NaN);
                        const kmEndNum = toNumber(val, NaN);
                        const autoTrip =
                          form.km_start !== "" && val !== "" && Number.isFinite(kmStartNum) && Number.isFinite(kmEndNum)
                            ? String(Math.max(0, kmEndNum - kmStartNum))
                            : form.km_trip;
                        setForm({ ...form, km_end: val, km_trip: autoTrip });
                      }}
                    />
                    <NRToggle
                      checked={form.noKmEnd}
                      onChange={(checked) =>
                        setForm({ ...form, noKmEnd: checked, km_end: checked ? "" : form.km_end })
                      }
                    />
                  </div>
                </FormField>

                <FormField label="KM Rodado (Viagem)" required error={errs.km_trip}>
                  <input
                    className={`input ${errs.km_trip ? "input-error" : ""}`}
                    placeholder="Ex: 250"
                    inputMode="decimal"
                    maxLength={10}
                    value={form.km_trip}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10);
                      const kmStartNum = toNumber(form.km_start, NaN);
                      const vNum = toNumber(val, NaN);
                      const newEnd =
                        form.km_start !== "" && Number.isFinite(kmStartNum) && Number.isFinite(vNum)
                          ? String(Math.round(kmStartNum + vNum))
                          : form.km_end;
                      const perLNum = toNumber(form.km_per_liter, 0);
                      const autoLiters =
                        perLNum > 0 && Number.isFinite(vNum) && vNum >= 0
                          ? String((vNum / perLNum).toFixed(2))
                          : form.fuel_liters;
                      setForm({ ...form, km_trip: val, km_end: newEnd, fuel_liters: autoLiters });
                    }}
                  />
                  <button
                    type="button"
                    onClick={autoFillKmByRoute}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline self-start mt-1.5 inline-flex items-center gap-1"
                  >
                    <Navigation className="w-3 h-3" /> Preencher pela rota
                  </button>
                </FormField>

                <FormField label="Consumo Médio (km/L)" hint="Calcula litros automaticamente">
                  <input
                    className="input"
                    placeholder="Ex: 2.5"
                    inputMode="decimal"
                    value={form.km_per_liter}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9.,]/g, "");
                      const kmTripNum = toNumber(form.km_trip, 0);
                      const perLNum = toNumber(raw, 0);
                      const autoLiters =
                        perLNum > 0 && kmTripNum > 0 ? String((kmTripNum / perLNum).toFixed(2)) : form.fuel_liters;
                      setForm({ ...form, km_per_liter: raw, fuel_liters: autoLiters });
                    }}
                  />
                </FormField>
              </div>
            )}
          </div>

          {/* Section 5: Realized Costs & Financial Summary */}
          <div className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-4">
            <button
              type="button"
              onClick={() => setShowCostsBox(!showCostsBox)}
              className="w-full flex items-center justify-between font-display font-bold text-sm text-slate-800 dark:text-slate-100"
            >
              <span className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Execução / Custos Reais e Frete
              </span>
              {showCostsBox ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showCostsBox && (
              <div className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <FormField label="Combustível (Litros)">
                    <div className="flex gap-2">
                      <input
                        className="input flex-1"
                        placeholder="0.0"
                        inputMode="decimal"
                        disabled={form.noFuelLiters}
                        value={form.fuel_liters}
                        onChange={(e) => setForm({ ...form, fuel_liters: e.target.value })}
                      />
                      <NRToggle
                        checked={form.noFuelLiters}
                        onChange={(c) => setForm({ ...form, noFuelLiters: c, fuel_liters: c ? "" : form.fuel_liters })}
                      />
                    </div>
                  </FormField>

                  <FormField label="Preço Diesel (R$/L)">
                    <div className="flex gap-2">
                      <input
                        className="input flex-1"
                        placeholder="0.00"
                        inputMode="decimal"
                        disabled={form.noFuelPrice}
                        value={form.fuel_price}
                        onChange={(e) => setForm({ ...form, fuel_price: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={fetchFuelPrice}
                        className="btn btn-secondary px-2.5"
                        title="Buscar preço de referência"
                      >
                        <Fuel className="w-4 h-4" />
                      </button>
                      <NRToggle
                        checked={form.noFuelPrice}
                        onChange={(c) => setForm({ ...form, noFuelPrice: c, fuel_price: c ? "" : form.fuel_price })}
                      />
                    </div>
                  </FormField>

                  <FormField label="Pedágios (R$)">
                    <input
                      className="input"
                      placeholder="0.00"
                      inputMode="decimal"
                      value={form.tolls}
                      onChange={(e) => setForm({ ...form, tolls: e.target.value })}
                    />
                  </FormField>

                  <FormField label="Manutenção (R$)">
                    <div className="flex gap-2">
                      <input
                        className="input flex-1"
                        placeholder="0.00"
                        inputMode="decimal"
                        disabled={form.noMaintenanceCost}
                        value={form.maintenance_cost}
                        onChange={(e) => setForm({ ...form, maintenance_cost: e.target.value })}
                      />
                      <NRToggle
                        checked={form.noMaintenanceCost}
                        onChange={(c) =>
                          setForm({ ...form, noMaintenanceCost: c, maintenance_cost: c ? "" : form.maintenance_cost })
                        }
                      />
                    </div>
                  </FormField>

                  <FormField label="Diária Motorista (R$)">
                    <div className="flex gap-2">
                      <input
                        className="input flex-1"
                        placeholder="0.00"
                        inputMode="decimal"
                        disabled={form.noDriverDaily}
                        value={form.driver_daily}
                        onChange={(e) => setForm({ ...form, driver_daily: e.target.value })}
                      />
                      <NRToggle
                        checked={form.noDriverDaily}
                        onChange={(c) =>
                          setForm({ ...form, noDriverDaily: c, driver_daily: c ? "" : form.driver_daily })
                        }
                      />
                    </div>
                  </FormField>

                  <FormField label="Outros Custos (R$)">
                    <div className="flex gap-2">
                      <input
                        className="input flex-1"
                        placeholder="0.00"
                        inputMode="decimal"
                        disabled={form.noOtherCosts}
                        value={form.other_costs}
                        onChange={(e) => setForm({ ...form, other_costs: e.target.value })}
                      />
                      <NRToggle
                        checked={form.noOtherCosts}
                        onChange={(c) =>
                          setForm({ ...form, noOtherCosts: c, other_costs: c ? "" : form.other_costs })
                        }
                      />
                    </div>
                  </FormField>

                  <FormField label="Valor do Frete / Receita (R$)" hint="Opcional para cálculo de margem">
                    <input
                      className="input"
                      placeholder="0.00"
                      inputMode="decimal"
                      value={form.freight_value}
                      onChange={(e) => setForm({ ...form, freight_value: e.target.value })}
                    />
                  </FormField>
                </div>

                {financials && (financials.totalCost > 0 || financials.revenue > 0) && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                    <div>
                      <div className="text-[11px] uppercase font-semibold text-slate-400">Custos Variáveis</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {formatCurrency(financials.totalVariable)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase font-semibold text-slate-400">Custos Fixos Est.</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {formatCurrency(financials.totalFixed)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase font-semibold text-slate-400">Custo Total / KM</div>
                      <div className="text-sm font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                        {formatCurrency(financials.costPerKm)}/km
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase font-semibold text-slate-400">
                        {financials.revenue > 0 ? "Resultado / Margem" : "Custo Global"}
                      </div>
                      <div
                        className={`text-sm font-bold mt-0.5 ${
                          financials.revenue > 0
                            ? financials.profit >= 0
                              ? "text-emerald-600"
                              : "text-rose-600"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {financials.revenue > 0
                          ? `${formatCurrency(financials.profit)} (${financials.margin.toFixed(1)}%)`
                          : formatCurrency(financials.totalCost)}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </form>
      </Modal>

      <MapModal
        isOpen={mapModal.isOpen}
        onClose={() => setMapModal({ ...mapModal, isOpen: false })}
        initialAddress={mapModal.initial}
        onSelect={(addr) => {
          if (mapModal.target) {
            if (typeof addr === "object" && addr !== null) {
              setForm((prev) => ({
                ...prev,
                [mapModal.target]: addr.address,
                [`${mapModal.target}_coords`]: `${addr.lat},${addr.lon}`,
              }));
            } else {
              setForm((prev) => ({ ...prev, [mapModal.target]: addr }));
            }
          }
          setMapModal({ isOpen: false, target: null, initial: "" });
        }}
      />
    </>
  );
}
