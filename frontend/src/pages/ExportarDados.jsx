import { useEffect, useMemo, useState } from "react";
import { Share2, Copy, Check, Truck, Container, User, X } from "lucide-react";
import { getCaminhoes, getPranchas, getMotoristas } from "../services/storageService.js";
import { useToast } from "../components/ToastProvider.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import FormField from "../components/ui/FormField.jsx";
import StatusBadge from "../components/ui/StatusBadge.jsx";

export default function ExportarDados() {
  const toast = useToast();
  const [trucks, setTrucks] = useState([]);
  const [pranchas, setPranchas] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [copied, setCopied] = useState(false);

  const [sel, setSel] = useState(() => {
    try {
      const saved = localStorage.getItem("export_sel_draft");
      if (saved) return JSON.parse(saved);
    } catch {}
    return { truckId: "", pranchaId: "", driverId: "" };
  });

  useEffect(() => {
    localStorage.setItem("export_sel_draft", JSON.stringify(sel));
  }, [sel]);

  useEffect(() => {
    getCaminhoes().then((r) => setTrucks(Array.isArray(r) ? r : []));
    getPranchas().then((r) => setPranchas(Array.isArray(r) ? r : []));
    getMotoristas().then((r) => setDrivers(Array.isArray(r) ? r : []));
  }, []);

  const truckInfo = useMemo(() => trucks.find((t) => String(t.id) === String(sel.truckId)) || null, [trucks, sel.truckId]);
  const pranchaInfo = useMemo(
    () => pranchas.find((p) => String(p.id) === String(sel.pranchaId)) || null,
    [pranchas, sel.pranchaId]
  );
  const driverInfo = useMemo(() => drivers.find((d) => String(d.id) === String(sel.driverId)) || null, [drivers, sel.driverId]);

  const formatted = useMemo(() => {
    const parts = [];
    if (truckInfo) {
      parts.push(
        `Caminhão: Frota ${truckInfo.fleet || "-"}, Placa ${truckInfo.plate || "-"}, Modelo ${truckInfo.model || "-"}, Categoria ${truckInfo.category || "-"}, Ano ${truckInfo.year ?? "-"}, Chassi ${truckInfo.chassis || "-"}, Status ${truckInfo.status || "-"}, KM atual ${truckInfo.km_current ?? "-"}`
      );
    }
    if (pranchaInfo) {
      parts.push(
        `Prancha: Frota ${pranchaInfo.asset_number || "-"}, Tipo ${pranchaInfo.type || "-"}, Capacidade ${pranchaInfo.capacity ?? "-"} kg, Ano ${pranchaInfo.year ?? "-"}, Placa ${pranchaInfo.plate || "-"}, Chassi ${pranchaInfo.chassis || "-"}, Status ${pranchaInfo.status || "-"}`
      );
    }
    if (driverInfo) {
      parts.push(
        `Motorista: Nome ${driverInfo.name || "-"}, CPF ${driverInfo.cpf || "-"}, CNH ${driverInfo.cnh_number || "-"}${driverInfo.cnh_category ? ` (Cat. ${driverInfo.cnh_category})` : ""}, Status ${driverInfo.status || "-"}`
      );
    }
    return parts.join("\n");
  }, [truckInfo, pranchaInfo, driverInfo]);

  const copy = async () => {
    const text = formatted.trim();
    if (!text) {
      toast?.show("Selecione ao menos um item para copiar.", "warning");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    toast?.show("Resumo copiado para a área de transferência.", "success");
    setTimeout(() => setCopied(false), 2000);
  };

  const hasSelection = Boolean(sel.truckId || sel.pranchaId || sel.driverId);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Exportar Dados Cadastrais"
        subtitle="Monte e copie rapidamente fichas formatadas de caminhão, reboque e motorista para liberação e portarias"
        icon={Share2}
      />

      <div className="card p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Caminhão">
            <select
              className="select"
              value={sel.truckId}
              onChange={(e) => setSel({ ...sel, truckId: e.target.value })}
            >
              <option value="">Nenhum selecionado</option>
              {trucks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fleet ? `${t.fleet} — ` : ""}
                  {t.plate || t.model || `#${t.id}`}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Prancha / Reboque">
            <select
              className="select"
              value={sel.pranchaId}
              onChange={(e) => setSel({ ...sel, pranchaId: e.target.value })}
            >
              <option value="">Nenhum selecionado</option>
              {pranchas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.asset_number || p.plate || `#${p.id}`}
                  {p.type ? ` (${p.type})` : ""}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Motorista">
            <select
              className="select"
              value={sel.driverId}
              onChange={(e) => setSel({ ...sel, driverId: e.target.value })}
            >
              <option value="">Nenhum selecionado</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary" onClick={copy} disabled={!hasSelection}>
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copiado!" : "Copiar dados formatados"}
          </button>
          {hasSelection && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSel({ truckId: "", pranchaId: "", driverId: "" })}
            >
              <X className="w-4 h-4" /> Limpar seleção
            </button>
          )}
        </div>

        {formatted && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            {formatted}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {truckInfo && (
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-slate-900 dark:text-white">
                <Truck className="w-4 h-4 text-blue-600" /> Caminhão
              </div>
              <StatusBadge status={truckInfo.status} />
            </div>
            <div className="text-sm space-y-1.5 text-slate-600 dark:text-slate-300">
              <div className="flex justify-between"><span>Frota:</span><strong className="text-slate-900 dark:text-white">{truckInfo.fleet || "-"}</strong></div>
              <div className="flex justify-between"><span>Placa:</span><strong className="font-mono text-slate-900 dark:text-white">{truckInfo.plate || "-"}</strong></div>
              <div className="flex justify-between"><span>Modelo:</span><strong>{truckInfo.model || "-"}</strong></div>
              <div className="flex justify-between"><span>Categoria:</span><strong>{truckInfo.category || "-"}</strong></div>
              <div className="flex justify-between"><span>Ano:</span><strong>{truckInfo.year || "-"}</strong></div>
              <div className="flex justify-between"><span>Chassi:</span><strong className="font-mono text-xs">{truckInfo.chassis || "-"}</strong></div>
              <div className="flex justify-between"><span>KM Atual:</span><strong>{truckInfo.km_current ?? "-"}</strong></div>
            </div>
          </div>
        )}

        {pranchaInfo && (
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-slate-900 dark:text-white">
                <Container className="w-4 h-4 text-blue-600" /> Reboque / Prancha
              </div>
              <StatusBadge status={pranchaInfo.status} />
            </div>
            <div className="text-sm space-y-1.5 text-slate-600 dark:text-slate-300">
              <div className="flex justify-between"><span>Frota:</span><strong className="text-slate-900 dark:text-white">{pranchaInfo.asset_number || "-"}</strong></div>
              <div className="flex justify-between"><span>Tipo:</span><strong>{pranchaInfo.type || "-"}</strong></div>
              <div className="flex justify-between"><span>Capacidade:</span><strong>{pranchaInfo.capacity ? `${pranchaInfo.capacity} kg` : "-"}</strong></div>
              <div className="flex justify-between"><span>Ano:</span><strong>{pranchaInfo.year || "-"}</strong></div>
              <div className="flex justify-between"><span>Placa:</span><strong className="font-mono">{pranchaInfo.plate || "-"}</strong></div>
              <div className="flex justify-between"><span>Chassi:</span><strong className="font-mono text-xs">{pranchaInfo.chassis || "-"}</strong></div>
            </div>
          </div>
        )}

        {driverInfo && (
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-slate-900 dark:text-white">
                <User className="w-4 h-4 text-blue-600" /> Motorista
              </div>
              <StatusBadge status={driverInfo.status} />
            </div>
            <div className="text-sm space-y-1.5 text-slate-600 dark:text-slate-300">
              <div className="flex justify-between"><span>Nome:</span><strong className="text-slate-900 dark:text-white">{driverInfo.name || "-"}</strong></div>
              <div className="flex justify-between"><span>CPF:</span><strong>{driverInfo.cpf || "-"}</strong></div>
              <div className="flex justify-between"><span>CNH:</span><strong>{driverInfo.cnh_number || "-"}</strong></div>
              <div className="flex justify-between"><span>Categoria:</span><strong>{driverInfo.cnh_category || "-"}</strong></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
