import { useEffect, useState } from "react";
import { Printer, MapPin, Navigation, Gauge, Wallet, FileText } from "lucide-react";
import Modal from "../ui/Modal.jsx";
import StatusBadge from "../ui/StatusBadge.jsx";
import RouteViewer from "../RouteViewer.jsx";
import { getRouteData } from "../../services/integrationService.js";
import { formatCurrency, formatDateBR } from "../../utils/formatters.js";
import { calcTripDurationText, calcTripTotalCost } from "../../utils/tripCalculations.js";
import { printTripReport } from "../../utils/tripPrintReport.js";

export default function TripDetailsModal({ trip, drivers, trucks, pranchas, onClose }) {
  const [routeData, setRouteData] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);

  useEffect(() => {
    if (!trip) return;
    let cancelled = false;
    setRouteData(null);
    const origin = trip.origin || trip.location || "Santa Helena de Goiás";
    const destination = trip.destination;
    if (origin && destination) {
      setRouteLoading(true);
      getRouteData(origin, destination)
        .then((data) => {
          if (!cancelled && data?.geometry) setRouteData(data);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setRouteLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [trip]);

  if (!trip) return null;

  const driver = drivers.find((d) => String(d.id) === String(trip.driver_id));
  const truck = trucks.find((t) => String(t.id) === String(trip.truck_id));
  const prancha = pranchas.find((p) => String(p.id) === String(trip.prancha_id));
  const fuelTotal = Number(trip.fuel_liters || 0) * Number(trip.fuel_price || 0);
  const totalCost = trip.total_cost != null ? Number(trip.total_cost) : calcTripTotalCost(trip);

  const InfoItem = ({ label, value, highlight }) => (
    <div>
      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
      <div
        className={`text-sm font-semibold mt-0.5 ${
          highlight ? "text-blue-600 dark:text-blue-400" : "text-slate-900 dark:text-slate-100"
        }`}
      >
        {value || "-"}
      </div>
    </div>
  );

  return (
    <Modal
      open={!!trip}
      onClose={onClose}
      title={`Viagem #${trip.id}`}
      subtitle={`${trip.origin || trip.location || "Origem"} → ${trip.destination || "Destino"}`}
      icon={Navigation}
      size="xl"
      footer={
        <>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => printTripReport(trip, { drivers, trucks, pranchas })}
          >
            <Printer className="w-4 h-4" /> Imprimir Relatório
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Fechar
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Status & Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
          <div className="flex items-center gap-3">
            <StatusBadge status={trip.status} />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {trip.trip_type === "round_trip" ? "Ida e Volta" : "Somente Ida"}
            </span>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div>
              <span className="text-xs text-slate-500 mr-1.5">Duração:</span>
              <span className="font-bold text-blue-600 dark:text-blue-400">
                {calcTripDurationText(trip.date, trip.start_time, trip.end_date, trip.end_time)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 mr-1.5">Custo Total:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(totalCost)}
              </span>
            </div>
          </div>
        </div>

        {/* General Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          <InfoItem label="Saída" value={`${formatDateBR(trip.date)} ${trip.start_time || ""}`} />
          <InfoItem label="Retorno" value={`${formatDateBR(trip.end_date)} ${trip.end_time || ""}`} />
          <InfoItem label="Solicitante" value={trip.requester} />
          <InfoItem label="Unidade" value={trip.location} />
          <InfoItem label="Motorista" value={driver?.name || trip.driver_id} />
          <InfoItem
            label="Caminhão"
            value={
              truck
                ? `${truck.fleet || truck.plate || truck.id}${truck.category ? ` (${truck.category})` : ""}`
                : trip.truck_id
            }
          />
          <InfoItem
            label="Prancha / Reboque"
            value={prancha ? `${prancha.asset_number || prancha.plate || prancha.id}` : trip.prancha_id}
          />
          <InfoItem label="Tipo de Serviço" value={trip.service_type} />
          <InfoItem label="Origem" value={trip.origin} />
          <InfoItem label="Destino" value={trip.destination} highlight />
        </div>

        {/* Route Map (Non-blocking!) */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-800 dark:text-slate-200 mb-3">
            <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Mapa da Rota
          </div>
          <div className="h-60 w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 relative">
            <RouteViewer routeData={routeData} inline isLoading={routeLoading} />
          </div>
        </div>

        {/* Odometer */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-800 dark:text-slate-200 mb-3">
            <Gauge className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Quilometragem
          </div>
          <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <InfoItem label="KM Inicial" value={trip.km_start != null ? trip.km_start : "N/R"} />
            <InfoItem label="KM Final" value={trip.km_end != null ? trip.km_end : "N/R"} />
            <InfoItem label="KM Percorrido" value={`${trip.km_rodado || 0} km`} highlight />
          </div>
        </div>

        {/* Planned vs Real Reconciliation */}
        {Number(trip.planned_total_cost) > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-200 mb-3">
              Conciliação: Planejado vs. Real
            </h3>
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Planejado</th>
                    <th>Real</th>
                    <th>Diferença</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="font-medium">Distância</td>
                    <td>{trip.planned_km} km</td>
                    <td>{trip.km_rodado || 0} km</td>
                    <td
                      className={`font-semibold ${
                        Number(trip.km_rodado || 0) > Number(trip.planned_km || 0)
                          ? "text-rose-600"
                          : "text-emerald-600"
                      }`}
                    >
                      {(Number(trip.km_rodado || 0) - Number(trip.planned_km || 0)).toFixed(1)} km
                    </td>
                  </tr>
                  <tr>
                    <td className="font-medium">Diesel</td>
                    <td>{trip.planned_fuel_liters} L</td>
                    <td>{trip.fuel_liters || 0} L</td>
                    <td
                      className={`font-semibold ${
                        Number(trip.fuel_liters || 0) > Number(trip.planned_fuel_liters || 0)
                          ? "text-rose-600"
                          : "text-emerald-600"
                      }`}
                    >
                      {(Number(trip.fuel_liters || 0) - Number(trip.planned_fuel_liters || 0)).toFixed(1)} L
                    </td>
                  </tr>
                  <tr>
                    <td className="font-medium">Custo Total</td>
                    <td>{formatCurrency(trip.planned_total_cost)}</td>
                    <td>{formatCurrency(totalCost)}</td>
                    <td
                      className={`font-semibold ${
                        totalCost > Number(trip.planned_total_cost || 0) ? "text-rose-600" : "text-emerald-600"
                      }`}
                    >
                      {formatCurrency(totalCost - Number(trip.planned_total_cost || 0))}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Realized Costs */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-800 dark:text-slate-200 mb-3">
            <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Custos Realizados
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500">Combustível</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">{formatCurrency(fuelTotal)}</div>
              <div className="text-[11px] text-slate-400">
                {trip.fuel_liters || 0} L × {formatCurrency(trip.fuel_price || 0)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500">Pedágios</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(trip.tolls || 0)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500">Manutenção</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(trip.maintenance_cost || 0)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500">Diária Motorista</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(trip.driver_daily || 0)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500">Outros Custos</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(trip.other_costs || 0)}
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        {trip.description && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-800 dark:text-slate-200 mb-2">
              <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Observações
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
              {trip.description}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
