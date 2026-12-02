import { useEffect, useState } from "react";
import { FileSearch, AlertTriangle, Check } from "lucide-react";
import {
  computeExpiryStatus,
  saveCaminhao,
  updateCaminhao,
  updateTruckDocumentExpiry,
} from "../services/storageService.js";
import Modal from "./ui/Modal.jsx";
import FormField from "./ui/FormField.jsx";
import StatusBadge from "./ui/StatusBadge.jsx";

export default function ReviewDialog({ open, onClose, extracted, truck, serverDoc, onApplied }) {
  const [fields, setFields] = useState({
    plate: "",
    chassis: "",
    year: "",
    doc_type: "documento",
    issue_date: "",
    expiry_date: "",
  });
  const [fleet, setFleet] = useState("");
  const [applyTruck, setApplyTruck] = useState(true);
  const [applyDocs, setApplyDocs] = useState(true);
  const [warning, setWarning] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFields({
      plate: extracted?.plate || truck?.plate || "",
      chassis: extracted?.chassis || truck?.chassis || "",
      year: extracted?.year?.toString() || truck?.year?.toString() || "",
      doc_type: extracted?.doc_type || serverDoc?.type || "documento",
      issue_date: extracted?.issue_date || "",
      expiry_date: extracted?.expiry_date || serverDoc?.expiry_date || "",
    });
    setFleet(truck?.fleet || "");
  }, [open, extracted, truck, serverDoc]);

  useEffect(() => {
    const mismatches = [];
    if (truck?.plate && fields.plate && String(truck.plate).toUpperCase() !== String(fields.plate).toUpperCase()) {
      mismatches.push("Placa extraída diferente da placa cadastrada");
    }
    if (truck?.chassis && fields.chassis && String(truck.chassis).toUpperCase() !== String(fields.chassis).toUpperCase()) {
      mismatches.push("Chassi extraído diferente do chassi cadastrado");
    }
    setWarning(mismatches.length > 0 ? mismatches.join(" • ") : null);
  }, [fields, truck]);

  const handleConfirm = async () => {
    setSaving(true);
    try {
      let updatedTruck = null;
      if (applyTruck) {
        const payload = {
          ...(truck || {}),
          plate: fields.plate || truck?.plate || null,
          model: truck?.model || null,
          year: fields.year ? Number(fields.year) : truck?.year != null ? Number(truck.year) : null,
          chassis: fields.chassis || truck?.chassis || null,
          km_current: truck?.km_current != null ? Number(truck.km_current) : null,
          fleet: fleet || truck?.fleet || null,
          category: truck?.category || null,
          status: truck?.status || "Ativo",
        };
        if (truck?.id) updatedTruck = await updateCaminhao(truck.id, payload);
        else updatedTruck = await saveCaminhao(payload);
      }
      if (applyDocs && serverDoc?.id) {
        await updateTruckDocumentExpiry(serverDoc.id, fields.expiry_date || null);
      }
      onApplied?.({ truck: updatedTruck, expiry_date: fields.expiry_date || null });
      onClose?.();
    } catch (e) {
      onApplied?.({ error: e?.message || String(e) });
    } finally {
      setSaving(false);
    }
  };

  const expiryMeta = computeExpiryStatus(fields.expiry_date);
  const badgeVariant =
    expiryMeta.status === "expired"
      ? "danger"
      : expiryMeta.status === "expiring"
      ? "warning"
      : expiryMeta.status === "valid"
      ? "success"
      : "neutral";
  const badgeText =
    expiryMeta.status === "expired"
      ? "Vencido"
      : expiryMeta.status === "expiring"
      ? "Válido (Atenção)"
      : expiryMeta.status === "valid"
      ? "Válido"
      : "Sem validade";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Revisão Inteligente de Documento"
      subtitle={extracted?.notes || "Confira os campos extraídos antes de aplicar"}
      icon={FileSearch}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary px-6" disabled={saving} onClick={handleConfirm}>
            <Check className="w-4 h-4" /> {saving ? "Aplicando..." : "Confirmar e Aplicar"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {warning && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{warning}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Placa">
            <input
              className="input font-mono uppercase"
              value={fields.plate}
              onChange={(e) => setFields({ ...fields, plate: e.target.value.toUpperCase() })}
            />
          </FormField>

          <FormField label="Chassi">
            <input
              className="input font-mono uppercase"
              value={fields.chassis}
              onChange={(e) => setFields({ ...fields, chassis: e.target.value.toUpperCase() })}
            />
          </FormField>

          <FormField label="Ano">
            <input
              className="input"
              value={fields.year}
              onChange={(e) => setFields({ ...fields, year: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) })}
            />
          </FormField>

          <FormField label="Tipo de Documento">
            <select
              className="select"
              value={fields.doc_type}
              onChange={(e) => setFields({ ...fields, doc_type: e.target.value })}
            >
              <option value="documento">Licenciamento / Documento</option>
              <option value="tacografo_certificado">Certificado Tacógrafo</option>
              <option value="seguro">Seguro</option>
              <option value="inspecao">Inspeção</option>
            </select>
          </FormField>

          <FormField label="Emitido em">
            <input
              type="date"
              className="input"
              value={fields.issue_date || ""}
              onChange={(e) => setFields({ ...fields, issue_date: e.target.value || "" })}
            />
          </FormField>

          <FormField label="Validade">
            <div className="flex items-center gap-2">
              <input
                type="date"
                className="input flex-1"
                value={fields.expiry_date || ""}
                onChange={(e) => setFields({ ...fields, expiry_date: e.target.value || "" })}
              />
              <StatusBadge variant={badgeVariant} dot={false}>
                {badgeText}
              </StatusBadge>
            </div>
          </FormField>

          <FormField label="Frota Vinculada" className="sm:col-span-2">
            <input
              className="input"
              value={fleet}
              onChange={(e) => setFleet(e.target.value.replace(/\D/g, "").slice(0, 7))}
              placeholder="Número da frota (opcional)"
            />
          </FormField>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="accent-blue-600 w-4 h-4"
              checked={applyTruck}
              onChange={(e) => setApplyTruck(e.target.checked)}
            />
            <span>Atualizar cadastro do caminhão</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="accent-blue-600 w-4 h-4"
              checked={applyDocs}
              onChange={(e) => setApplyDocs(e.target.checked)}
            />
            <span>Atualizar validade do documento</span>
          </label>
        </div>
      </div>
    </Modal>
  );
}
