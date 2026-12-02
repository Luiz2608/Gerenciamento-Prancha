import { formatCurrency, formatDateBR } from "./formatters.js";
import { calcTripDurationText, calcTripTotalCost } from "./tripCalculations.js";

const escHtml = (val) =>
  String(val ?? "-")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function printTripReport(trip, { drivers = [], trucks = [], pranchas = [] }) {
  if (!trip) return;

  const driver = drivers.find((d) => String(d.id) === String(trip.driver_id));
  const truck = trucks.find((t) => String(t.id) === String(trip.truck_id));
  const prancha = pranchas.find((p) => String(p.id) === String(trip.prancha_id));

  const driverName = driver?.name || trip.driver_id || "-";
  const fuelTotal = Number(trip.fuel_liters || 0) * Number(trip.fuel_price || 0);
  const totalCost = trip.total_cost != null ? Number(trip.total_cost) : calcTripTotalCost(trip);
  const duration = calcTripDurationText(trip.date, trip.start_time, trip.end_date, trip.end_time);

  const printWindow = window.open("", "_blank");
  if (!printWindow) return;

  printWindow.document.write(`
    <!doctype html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Relatório de Viagem #${escHtml(trip.id)}</title>
        <style>
          body { font-family: 'Inter', 'Segoe UI', sans-serif; margin: 36px; color: #0f172a; line-height: 1.5; font-size: 13px; }
          .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2563eb; padding-bottom: 14px; margin-bottom: 24px; }
          .header h1 { margin: 0; font-size: 20px; color: #0f172a; }
          .header .meta { text-align: right; color: #64748b; font-size: 12px; }
          .section { margin-bottom: 18px; background: #f8fafc; padding: 16px; border-radius: 10px; border: 1px solid #e2e8f0; }
          .section-title { font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 12px; color: #1e40af; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
          .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px 20px; }
          .row { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px dotted #cbd5e1; padding-bottom: 4px; }
          .label { font-weight: 600; color: #475569; }
          .value { color: #0f172a; text-align: right; }
          .total-box { background: #ecfdf5; border: 1px solid #86efac; padding: 12px 16px; border-radius: 8px; margin-top: 12px; display: flex; justify-content: space-between; align-items: center; }
          .total-label { font-weight: 700; color: #166534; font-size: 14px; }
          .total-value { font-weight: 800; color: #15803d; font-size: 18px; }
          .signatures { margin-top: 54px; display: flex; justify-content: space-around; page-break-inside: avoid; }
          .sig-box { text-align: center; width: 38%; }
          .sig-line { border-top: 1px solid #334155; margin-bottom: 8px; }
          @media print {
            body { margin: 0; padding: 16px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .section { break-inside: avoid; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1>Relatório Detalhado de Viagem #${escHtml(trip.id)}</h1>
            <div style="color:#475569;font-size:12px;margin-top:4px;">PranchaFlow — Gestão de Frota e Viagens</div>
          </div>
          <div class="meta">
            <div>Gerado em ${escHtml(new Date().toLocaleString("pt-BR"))}</div>
            <div>Status: <strong>${escHtml(trip.status)}</strong></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Informações Gerais</div>
          <div class="grid">
            <div class="row"><span class="label">Saída:</span><span class="value">${escHtml(formatDateBR(trip.date))} ${escHtml(trip.start_time || "")}</span></div>
            <div class="row"><span class="label">Retorno:</span><span class="value">${escHtml(formatDateBR(trip.end_date))} ${escHtml(trip.end_time || "")}</span></div>
            <div class="row"><span class="label">Duração:</span><span class="value">${escHtml(duration)}</span></div>
            <div class="row"><span class="label">Solicitante:</span><span class="value">${escHtml(trip.requester)}</span></div>
            <div class="row"><span class="label">Unidade:</span><span class="value">${escHtml(trip.location)}</span></div>
            <div class="row"><span class="label">Tipo de Serviço:</span><span class="value">${escHtml(trip.service_type)}</span></div>
            <div class="row"><span class="label">Origem:</span><span class="value">${escHtml(trip.origin)}</span></div>
            <div class="row"><span class="label">Destino:</span><span class="value">${escHtml(trip.destination)}</span></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Motorista & Conjunto</div>
          <div class="grid">
            <div class="row"><span class="label">Motorista:</span><span class="value">${escHtml(driverName)}</span></div>
            <div class="row"><span class="label">CPF:</span><span class="value">${escHtml(driver?.cpf)}</span></div>
            <div class="row"><span class="label">CNH:</span><span class="value">${escHtml(driver?.cnh_number)} ${driver?.cnh_category ? `(Cat. ${escHtml(driver.cnh_category)})` : ""}</span></div>
            <div class="row"><span class="label">Caminhão:</span><span class="value">${escHtml(truck?.fleet || "-")} • ${escHtml(truck?.plate || "-")} (${escHtml(truck?.model || "-")})</span></div>
            <div class="row"><span class="label">Categoria Caminhão:</span><span class="value">${escHtml(truck?.category)}</span></div>
            <div class="row"><span class="label">Prancha / Reboque:</span><span class="value">${escHtml(prancha?.asset_number || "-")} • ${escHtml(prancha?.plate || "-")} (${escHtml(prancha?.type || "-")})</span></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Quilometragem</div>
          <div class="grid">
            <div class="row"><span class="label">KM Inicial:</span><span class="value">${trip.km_start != null ? escHtml(trip.km_start) : "N/R"}</span></div>
            <div class="row"><span class="label">KM Final:</span><span class="value">${trip.km_end != null ? escHtml(trip.km_end) : "N/R"}</span></div>
            <div class="row"><span class="label">KM Total Percorrido:</span><span class="value"><strong>${escHtml(trip.km_rodado || 0)} km</strong></span></div>
            <div class="row"><span class="label">Trajeto:</span><span class="value">${trip.trip_type === "round_trip" ? "Ida e Volta" : "Somente Ida"}</span></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Detalhamento de Custos</div>
          <div class="grid">
            <div class="row"><span class="label">Combustível (${escHtml(trip.fuel_liters || 0)} L):</span><span class="value">${escHtml(formatCurrency(fuelTotal))}</span></div>
            <div class="row"><span class="label">Pedágios:</span><span class="value">${escHtml(formatCurrency(trip.tolls || 0))}</span></div>
            <div class="row"><span class="label">Manutenção:</span><span class="value">${escHtml(formatCurrency(trip.maintenance_cost || 0))}</span></div>
            <div class="row"><span class="label">Diária Motorista:</span><span class="value">${escHtml(formatCurrency(trip.driver_daily || 0))}</span></div>
            <div class="row"><span class="label">Outros Custos:</span><span class="value">${escHtml(formatCurrency(trip.other_costs || 0))}</span></div>
            ${Number(trip.freight_value) > 0 ? `<div class="row"><span class="label">Valor do Frete:</span><span class="value">${escHtml(formatCurrency(trip.freight_value))}</span></div>` : ""}
          </div>
          <div class="total-box">
            <span class="total-label">Custo Total da Viagem</span>
            <span class="total-value">${escHtml(formatCurrency(totalCost))}</span>
          </div>
        </div>

        ${
          trip.description
            ? `<div class="section">
                <div class="section-title">Observações</div>
                <div style="white-space:pre-wrap;">${escHtml(trip.description)}</div>
              </div>`
            : ""
        }

        <div class="signatures">
          <div class="sig-box">
            <div class="sig-line"></div>
            <div style="font-weight:600;">${escHtml(driverName)}</div>
            <div style="font-size:11px;color:#64748b;">Motorista</div>
          </div>
          <div class="sig-box">
            <div class="sig-line"></div>
            <div style="font-weight:600;">Responsável / Gestor</div>
            <div style="font-size:11px;color:#64748b;">Assinatura</div>
          </div>
        </div>
        <script>window.onload = function() { window.print(); };</script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
