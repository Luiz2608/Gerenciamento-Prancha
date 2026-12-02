import { useEffect, useState } from "react";
import {
  FileCheck2,
  Upload,
  Search,
  Eye,
  Download,
  Trash2,
  CheckCircle2,
  Save,
  AlertTriangle,
} from "lucide-react";
import {
  getCaminhoes,
  getDocumentosByCaminhao,
  uploadTruckDocument,
  updateTruckDocumentExpiry,
  deleteTruckDocument,
  computeExpiryStatus,
} from "../services/storageService.js";
import { extractDocumentAI } from "../services/integrationService.js";
import { useToast } from "../components/ToastProvider.jsx";
import ReviewDialog from "../components/ReviewDialog.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import Modal from "../components/ui/Modal.jsx";
import StatusBadge from "../components/ui/StatusBadge.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { formatDateBR } from "../utils/formatters.js";

export default function Documents() {
  const toast = useToast();
  const [trucks, setTrucks] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selected, setSelected] = useState(null);
  const [docs, setDocs] = useState([]);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [docStatus, setDocStatus] = useState({});
  const [docEditExpiry, setDocEditExpiry] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState(null);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewExtracted, setReviewExtracted] = useState(null);
  const [reviewServerDoc, setReviewServerDoc] = useState(null);
  const [reviewTruck, setReviewTruck] = useState(null);

  const calculateTruckStatus = (list) => {
    const hasDocumento = list.some((d) => d.type === "documento");
    const hasTacografo = list.some((d) => d.type === "tacografo_certificado");
    const relevantDocs = list.filter((d) => d.type === "documento" || d.type === "tacografo_certificado");
    let overall = "Pendente";

    if (relevantDocs.length > 0) {
      let hasExpired = false;
      let hasExpiring = false;
      let hasValid = false;
      for (const d of relevantDocs) {
        const st = d.expiry_status || computeExpiryStatus(d.expiry_date).status;
        if (st === "expired") hasExpired = true;
        if (st === "expiring") hasExpiring = true;
        if (st === "valid") hasValid = true;
      }
      if (hasExpired) overall = "Vencido";
      else if (hasExpiring) overall = "Atenção";
      else if (hasValid) overall = "Regular";
    }

    return { documento: hasDocumento, tacografo_certificado: hasTacografo, summary: overall };
  };

  const loadTrucks = async () => {
    const res = await getCaminhoes({ page: 1, pageSize: 200 });
    const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
    setTrucks(rows);
    try {
      const statuses = {};
      await Promise.all(
        rows.map(async (t) => {
          const list = await getDocumentosByCaminhao(t.id);
          statuses[t.id] = calculateTruckStatus(list);
        })
      );
      setDocStatus(statuses);
    } catch {}
  };

  useEffect(() => {
    loadTrucks();
  }, []);

  const openDetails = async (truck) => {
    setSelected(truck);
    setLoadingDocs(true);
    const list = await getDocumentosByCaminhao(truck.id);
    setDocs(list);
    setDocEditExpiry({});
    setLoadingDocs(false);
  };

  const handleUpload = async (truckId, e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingKey(`${truckId}-${type}`);
    try {
      const item = await uploadTruckDocument(truckId, file, type, null);
      setReviewTruck(trucks.find((t) => t.id === truckId) || null);
      setReviewServerDoc(item);
      try {
        const extracted = await extractDocumentAI(item.url ? { id: item.id, type } : { file, id: item.id, type });
        setReviewExtracted(extracted);
        setReviewOpen(true);
      } catch {}

      const list = await getDocumentosByCaminhao(truckId);
      if (selected && selected.id === truckId) setDocs(list);
      setDocStatus((prev) => ({ ...prev, [truckId]: calculateTruckStatus(list) }));
      toast?.show(`Upload concluído: ${file.name}`, "success");
    } catch {
      toast?.show("Falha ao enviar documento.", "error");
    } finally {
      setUploadingKey(null);
      e.target.value = "";
    }
  };

  const saveExpiry = async (doc) => {
    const val = Object.prototype.hasOwnProperty.call(docEditExpiry, doc.id)
      ? docEditExpiry[doc.id]
      : doc.expiry_date || "";
    await updateTruckDocumentExpiry(doc.id, val || null);
    const list = await getDocumentosByCaminhao(selected.id);
    setDocs(list);
    setDocStatus((prev) => ({ ...prev, [selected.id]: calculateTruckStatus(list) }));
    toast?.show("Validade atualizada com sucesso.", "success");
  };

  const confirmDelete = async () => {
    if (!confirmDeleteDoc || !selected) return;
    await deleteTruckDocument(confirmDeleteDoc.id);
    setConfirmDeleteDoc(null);
    const list = await getDocumentosByCaminhao(selected.id);
    setDocs(list);
    setDocStatus((prev) => ({ ...prev, [selected.id]: calculateTruckStatus(list) }));
    toast?.show("Documento excluído.", "success");
  };

  const downloadLocalBase64 = (doc) => {
    if (!doc?.base64) return;
    const a = document.createElement("a");
    a.href = doc.base64;
    a.download = doc.filename || doc.name || "documento";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const filteredTrucks = trucks.filter((t) => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      (t.plate || "").toLowerCase().includes(s) ||
      (t.fleet || "").toLowerCase().includes(s) ||
      (t.model || "").toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Documentos & Tacógrafos"
        subtitle="Upload de licenciamentos (CRLV) e certificados de tacógrafo com leitura inteligente de validade"
        icon={FileCheck2}
      />

      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            className="input !pl-10"
            placeholder="Filtrar por placa, frota ou modelo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="table-wrapper">
        <div className="overflow-x-auto">
          {filteredTrucks.length === 0 ? (
            <EmptyState
              icon={FileCheck2}
              title="Nenhum caminhão encontrado"
              description="Cadastre caminhões na aba Frota para gerenciar seus documentos."
            />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Placa</th>
                  <th>Modelo</th>
                  <th>Ano</th>
                  <th>Frota</th>
                  <th>Situação</th>
                  <th>Documento (CRLV)</th>
                  <th>Certificado Tacógrafo</th>
                  <th className="text-right">Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrucks.map((t) => {
                  const st = docStatus[t.id] || { documento: false, tacografo_certificado: false, summary: "Pendente" };
                  return (
                    <tr key={t.id}>
                      <td className="font-semibold text-slate-900 dark:text-white">#{t.id}</td>
                      <td className="font-mono font-semibold">{t.plate || "-"}</td>
                      <td>{t.model || "-"}</td>
                      <td>{t.year ?? "-"}</td>
                      <td className="font-medium">{t.fleet || "-"}</td>
                      <td>
                        <StatusBadge status={st.summary} />
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <label className="btn btn-xs btn-secondary cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            {uploadingKey === `${t.id}-documento` ? "Enviando..." : "Upload"}
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => handleUpload(t.id, e, "documento")}
                            />
                          </label>
                          <StatusBadge
                            status={st.documento ? "Enviado" : "Pendente"}
                            variant={st.documento ? "success" : "neutral"}
                            dot={false}
                          />
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <label className="btn btn-xs btn-secondary cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            {uploadingKey === `${t.id}-tacografo_certificado` ? "Enviando..." : "Upload"}
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => handleUpload(t.id, e, "tacografo_certificado")}
                            />
                          </label>
                          <StatusBadge
                            status={st.tacografo_certificado ? "Enviado" : "Pendente"}
                            variant={st.tacografo_certificado ? "success" : "neutral"}
                            dot={false}
                          />
                        </div>
                      </td>
                      <td className="text-right">
                        <button type="button" className="btn btn-xs btn-primary" onClick={() => openDetails(t)}>
                          <Eye className="w-3.5 h-3.5" /> Ver Detalhes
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

      {/* Details Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Documentos — Frota ${selected.fleet || `#${selected.id}`}` : ""}
        subtitle={selected ? `${selected.plate || "Sem placa"} • ${selected.model || "-"} (${selected.year || "-"})` : ""}
        icon={FileCheck2}
        size="lg"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
            Fechar
          </button>
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-sm">
              <div>
                <div className="text-xs text-slate-500">Placa</div>
                <div className="font-mono font-semibold">{selected.plate || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Frota</div>
                <div className="font-semibold">{selected.fleet || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Chassi</div>
                <div className="font-mono text-xs truncate">{selected.chassis || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Status</div>
                <div className="mt-0.5">
                  <StatusBadge status={selected.status} />
                </div>
              </div>
            </div>

            {!loadingDocs && docs.length > 0 && (() => {
              const expired = docs.filter((d) => (d.expiry_status || computeExpiryStatus(d.expiry_date).status) === "expired").length;
              const expiring = docs.filter((d) => (d.expiry_status || computeExpiryStatus(d.expiry_date).status) === "expiring").length;
              return (
                <div className="flex flex-wrap gap-2">
                  <StatusBadge variant="danger" dot={false}>
                    <AlertTriangle className="w-3.5 h-3.5" /> Vencidos: {expired}
                  </StatusBadge>
                  <StatusBadge variant="warning" dot={false}>
                    Expiram ≤30d: {expiring}
                  </StatusBadge>
                </div>
              );
            })()}

            {loadingDocs ? (
              <div className="py-8 text-center text-sm text-slate-500">Carregando documentos...</div>
            ) : docs.length === 0 ? (
              <EmptyState
                icon={FileCheck2}
                title="Nenhum documento anexado"
                description="Use os botões de Upload na tabela para enviar documentos e certificados."
              />
            ) : (
              <div className="space-y-3">
                {docs.map((d) => {
                  const st = d.expiry_status || computeExpiryStatus(d.expiry_date).status;
                  const badgeVariant =
                    st === "expired" ? "danger" : st === "expiring" ? "warning" : st === "valid" ? "success" : "neutral";
                  const badgeLabel =
                    st === "expired" ? "Vencido" : st === "expiring" ? "Válido (Próx. venc.)" : st === "valid" ? "Válido" : "Sem validade";
                  return (
                    <div
                      key={d.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                            {d.name || d.filename}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Tipo: {d.type === "tacografo_certificado" ? "Certificado de Tacógrafo" : "Documento / Licenciamento"}
                          </div>
                        </div>
                        {d.url ? (
                          <a
                            className="btn btn-xs btn-secondary shrink-0"
                            href={d.url}
                            target="_blank"
                            rel="noreferrer"
                            download={d.filename || d.name || "documento"}
                          >
                            <Download className="w-3.5 h-3.5" /> Baixar
                          </a>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-xs btn-secondary shrink-0"
                            onClick={() => downloadLocalBase64(d)}
                          >
                            <Download className="w-3.5 h-3.5" /> Baixar
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-xs text-slate-500">Validade:</span>
                        <span className="text-xs font-semibold px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                          {d.expiry_date ? formatDateBR(d.expiry_date) : "—"}
                        </span>
                        <StatusBadge variant={badgeVariant} dot={false}>
                          {badgeLabel}
                        </StatusBadge>

                        <div className="flex items-center gap-2 ml-auto">
                          <input
                            type="date"
                            className="input !w-auto !py-1.5 !px-2.5 text-xs"
                            value={
                              Object.prototype.hasOwnProperty.call(docEditExpiry, d.id)
                                ? docEditExpiry[d.id]
                                : d.expiry_date || ""
                            }
                            onChange={(ev) =>
                              setDocEditExpiry((prev) => ({ ...prev, [d.id]: ev.target.value || "" }))
                            }
                          />
                          <button type="button" className="btn btn-xs btn-primary" onClick={() => saveExpiry(d)}>
                            <Save className="w-3.5 h-3.5" /> Salvar
                          </button>
                          <button
                            type="button"
                            className="btn-icon text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                            onClick={() => setConfirmDeleteDoc(d)}
                            title="Excluir documento"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </Modal>

      {reviewOpen && (
        <ReviewDialog
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          extracted={reviewExtracted}
          truck={reviewTruck}
          serverDoc={reviewServerDoc}
          onApplied={async () => {
            if (reviewTruck?.id) {
              const list = await getDocumentosByCaminhao(reviewTruck.id);
              if (selected && selected.id === reviewTruck.id) setDocs(list);
              setDocStatus((prev) => ({ ...prev, [reviewTruck.id]: calculateTruckStatus(list) }));
              loadTrucks();
              toast?.show("Dados revisados e aplicados.", "success");
            }
          }}
        />
      )}

      <ConfirmDialog
        open={!!confirmDeleteDoc}
        title="Excluir documento"
        message={`Deseja excluir o arquivo "${confirmDeleteDoc?.name || confirmDeleteDoc?.filename || ""}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteDoc(null)}
      />
    </div>
  );
}
