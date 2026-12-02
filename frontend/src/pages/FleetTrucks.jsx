import { useEffect, useState, useRef } from "react";
import { Truck, Plus, Search, Upload, Pencil, Trash2, Save, Calculator } from "lucide-react";
import {
  getCaminhoes,
  saveCaminhao,
  updateCaminhao,
  deleteCaminhao,
  uploadTruckDocument,
  getDocumentosByCaminhao,
} from "../services/storageService.js";
import { supabase } from "../services/supabaseClient.js";
import { useToast } from "../components/ToastProvider.jsx";
import { extractDocumentAI } from "../services/integrationService.js";
import ReviewDialog from "../components/ReviewDialog.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import Modal from "../components/ui/Modal.jsx";
import FormField from "../components/ui/FormField.jsx";
import StatusBadge from "../components/ui/StatusBadge.jsx";
import Pagination from "../components/ui/Pagination.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { TRUCK_CATEGORIES, TRUCK_STATUSES } from "../utils/constants.js";
import {
  maskPlate,
  isValidPlateBR,
  maskChassis,
  formatNumber,
  handleEnterNavigation,
} from "../utils/formatters.js";

const INITIAL_TRUCK_FORM = {
  plate: "",
  model: "",
  year: "",
  chassis: "",
  km_current: "",
  fleet: "",
  category: "Canavieiro",
  status: "Ativo",
  vehicle_value: "",
  residual_value: "",
  useful_life_km: "1000000",
  avg_consumption: "2.5",
  annual_maintenance: "",
  annual_insurance: "",
  annual_taxes: "",
  annual_km: "120000",
};

export default function FleetTrucks() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem("trucks_form_draft");
      if (saved) return { ...INITIAL_TRUCK_FORM, ...JSON.parse(saved) };
    } catch {}
    return INITIAL_TRUCK_FORM;
  });

  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewExtracted, setReviewExtracted] = useState(null);
  const [reviewServerDoc, setReviewServerDoc] = useState(null);
  const [reviewTruck, setReviewTruck] = useState(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);

  const load = () => {
    getCaminhoes({ page, pageSize, search: searchTerm }).then((r) => {
      if (r?.data) {
        setItems(r.data);
        setTotalItems(r.total);
      } else {
        setItems(Array.isArray(r) ? r : []);
        setTotalItems(Array.isArray(r) ? r.length : 0);
      }
    });
  };

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    load();
  }, [page, pageSize, searchTerm]);

  useEffect(() => {
    let channel = null;
    if (supabase) {
      channel = supabase
        .channel("trucks:caminhoes")
        .on("postgres_changes", { event: "*", schema: "public", table: "caminhoes" }, () => loadRef.current())
        .subscribe();
    }
    const interval = setInterval(() => loadRef.current(), 15000);
    return () => {
      if (channel && supabase) supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!editing) {
      localStorage.setItem("trucks_form_draft", JSON.stringify(form));
    }
  }, [form, editing]);

  const openNew = () => {
    setEditing(null);
    setForm(INITIAL_TRUCK_FORM);
    setShowForm(true);
  };

  const openEdit = (it) => {
    setEditing(it);
    setForm({
      ...INITIAL_TRUCK_FORM,
      plate: it.plate || "",
      model: it.model || "",
      year: it.year?.toString() || "",
      chassis: it.chassis || "",
      km_current: it.km_current?.toString() || "",
      fleet: it.fleet || "",
      category: TRUCK_CATEGORIES.includes(it.category) ? it.category : "Canavieiro",
      status: it.status || "Ativo",
      vehicle_value: it.vehicle_value ? String(it.vehicle_value) : "",
      residual_value: it.residual_value ? String(it.residual_value) : "",
      useful_life_km: it.useful_life_km ? String(it.useful_life_km) : "1000000",
      avg_consumption: it.avg_consumption ? String(it.avg_consumption) : "2.5",
      annual_maintenance: it.annual_maintenance ? String(it.annual_maintenance) : "",
      annual_insurance: it.annual_insurance ? String(it.annual_insurance) : "",
      annual_taxes: it.annual_taxes ? String(it.annual_taxes) : "",
      annual_km: it.annual_km ? String(it.annual_km) : "120000",
    });
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const yearNum = form.year ? Number(form.year) : null;
    const nowYear = new Date().getFullYear();

    if (!isValidPlateBR(form.plate)) {
      toast?.show("Informe uma placa válida (Mercosul ou padrão antigo).", "error");
      return;
    }
    if (!form.model.trim()) {
      toast?.show("Informe o modelo do caminhão.", "error");
      return;
    }
    if (!yearNum || yearNum < 1950 || yearNum > nowYear + 2) {
      toast?.show(`Ano inválido (entre 1950 e ${nowYear + 2}).`, "error");
      return;
    }

    const payload = {
      plate: form.plate || null,
      model: form.model.trim(),
      year: yearNum,
      chassis: form.chassis || null,
      km_current: form.km_current !== "" ? Number(form.km_current) : null,
      fleet: form.fleet || null,
      category: form.category || "Canavieiro",
      status: form.status || "Ativo",
      vehicle_value: form.vehicle_value ? Number(form.vehicle_value) : 0,
      residual_value: form.residual_value ? Number(form.residual_value) : 0,
      useful_life_km: form.useful_life_km ? Number(form.useful_life_km) : 1000000,
      avg_consumption: form.avg_consumption ? Number(form.avg_consumption) : 2.5,
      annual_maintenance: form.annual_maintenance ? Number(form.annual_maintenance) : 0,
      annual_insurance: form.annual_insurance ? Number(form.annual_insurance) : 0,
      annual_taxes: form.annual_taxes ? Number(form.annual_taxes) : 0,
      annual_km: form.annual_km ? Number(form.annual_km) : 120000,
    };

    setSaving(true);
    try {
      if (editing) await updateCaminhao(editing.id, payload);
      else await saveCaminhao(payload);
      localStorage.removeItem("trucks_form_draft");
      toast?.show(editing ? "Caminhão atualizado." : "Caminhão cadastrado.", "success");
      setForm(INITIAL_TRUCK_FORM);
      setEditing(null);
      setShowForm(false);
      load();
    } catch (error) {
      toast?.show("Erro ao salvar caminhão: " + (error?.message || "Erro desconhecido"), "error");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmDeleteId) return;
    await deleteCaminhao(confirmDeleteId);
    setConfirmDeleteId(null);
    toast?.show("Caminhão excluído.", "success");
    load();
  };

  const handleUploadFleet = async (truck, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const item = await uploadTruckDocument(truck.id, file, "documento", null);
      setReviewTruck(truck);
      setReviewServerDoc(item);
      try {
        const extracted = await extractDocumentAI(item.url ? { id: item.id } : { file, id: item.id });
        setReviewExtracted(extracted);
        setReviewOpen(true);
      } catch {}
      await getDocumentosByCaminhao(truck.id);
      toast?.show("Documento enviado com sucesso.", "success");
    } catch {
      toast?.show("Falha ao enviar documento.", "error");
    } finally {
      e.target.value = "";
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Frota de Caminhões"
        subtitle="Gerencie placas, categorias, odômetro, documentos e parâmetros de custo fixo"
        icon={Truck}
        actions={
          <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
            <Plus className="w-4 h-4" /> Novo Caminhão
          </button>
        }
      />

      {/* Search Bar */}
      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            className="input !pl-10"
            placeholder="Filtrar por placa, modelo, frota ou categoria..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Table / Mobile Cards */}
      <div className="table-wrapper">
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {items.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="Nenhum caminhão encontrado"
              description="Cadastre o primeiro caminhão da frota ou ajuste sua busca."
              action={
                <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                  <Plus className="w-4 h-4" /> Novo Caminhão
                </button>
              }
            />
          ) : (
            items.map((it) => (
              <div key={it.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">
                      {it.model || "Caminhão"} ({it.year || "-"})
                    </div>
                    <div className="text-xs font-mono text-slate-500 mt-0.5">
                      {it.plate || "Sem placa"} • Frota {it.fleet || "-"}
                    </div>
                  </div>
                  <StatusBadge status={it.status} />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>{it.category || "-"}</span>
                  <span>KM: {it.km_current != null ? formatNumber(it.km_current, 0) : "-"}</span>
                </div>
                <div className="flex justify-end gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="btn-icon text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/15 cursor-pointer" title="Importar documento">
                    <Upload className="w-4 h-4" />
                    <input type="file" className="hidden" onChange={(e) => handleUploadFleet(it, e)} />
                  </label>
                  <button
                    onClick={() => openEdit(it)}
                    className="btn-icon text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/15"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteId(it.id)}
                    className="btn-icon text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          {items.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="Nenhum caminhão encontrado"
              description="Cadastre o primeiro caminhão da frota ou ajuste sua busca."
              action={
                <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                  <Plus className="w-4 h-4" /> Novo Caminhão
                </button>
              }
            />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Placa</th>
                  <th>Modelo</th>
                  <th>Ano</th>
                  <th>Chassi</th>
                  <th>KM Atual</th>
                  <th>Frota</th>
                  <th>Categoria</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="font-semibold text-slate-900 dark:text-white">#{it.id}</td>
                    <td className="font-mono font-semibold">{it.plate || "-"}</td>
                    <td>{it.model || "-"}</td>
                    <td>{it.year ?? "-"}</td>
                    <td className="font-mono text-xs max-w-[140px] truncate" title={it.chassis || ""}>
                      {it.chassis || "-"}
                    </td>
                    <td>{it.km_current != null ? `${formatNumber(it.km_current, 0)} km` : "-"}</td>
                    <td className="font-medium">{it.fleet || "-"}</td>
                    <td>
                      {it.category ? (
                        <span className="badge bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300">
                          {it.category}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <StatusBadge status={it.status} />
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <label
                          className="btn-icon text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/15 cursor-pointer"
                          title="Importar Documento (PDF/IA)"
                        >
                          <Upload className="w-4 h-4" />
                          <input type="file" className="hidden" onChange={(e) => handleUploadFleet(it, e)} />
                        </label>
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
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
      />

      {/* Form Modal */}
      <Modal
        open={showForm}
        onClose={() => {
          setShowForm(false);
          setEditing(null);
        }}
        title={editing ? `Editar Caminhão #${editing.id}` : "Novo Caminhão"}
        subtitle="Dados de identificação e parâmetros financeiros do veículo"
        icon={Truck}
        size="xl"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
            >
              Cancelar
            </button>
            <button type="submit" form="truck-form" disabled={saving} className="btn btn-primary px-6">
              <Save className="w-4 h-4" />
              {saving ? "Salvando..." : editing ? "Salvar Alterações" : "Cadastrar"}
            </button>
          </>
        }
      >
        <form id="truck-form" onSubmit={submit} onKeyDown={handleEnterNavigation} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <FormField
              label="Placa"
              required
              error={form.plate && !isValidPlateBR(form.plate) ? "Formato inválido" : ""}
            >
              <input
                className={`input font-mono uppercase ${form.plate && !isValidPlateBR(form.plate) ? "input-error" : ""}`}
                placeholder="ABC1D23"
                value={form.plate}
                onChange={(e) => setForm({ ...form, plate: maskPlate(e.target.value) })}
              />
            </FormField>

            <FormField label="Modelo" required>
              <input
                className="input"
                placeholder="Ex: Volvo FH 540"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
              />
            </FormField>

            <FormField label="Ano" required>
              <input
                className="input"
                placeholder="Ex: 2023"
                inputMode="numeric"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) })}
              />
            </FormField>

            <FormField label="Número da Frota">
              <input
                className="input"
                placeholder="Ex: 1042"
                maxLength={7}
                value={form.fleet}
                onChange={(e) => setForm({ ...form, fleet: e.target.value.replace(/\D/g, "").slice(0, 7) })}
              />
            </FormField>

            <FormField label="Chassi (17 caracteres)" className="sm:col-span-2">
              <input
                className="input font-mono uppercase"
                placeholder="9BWZZZ377VT004251"
                value={form.chassis}
                onChange={(e) => setForm({ ...form, chassis: maskChassis(e.target.value) })}
              />
            </FormField>

            <FormField label="KM Atual">
              <input
                className="input"
                placeholder="Ex: 150000"
                inputMode="numeric"
                value={form.km_current}
                onChange={(e) => setForm({ ...form, km_current: e.target.value.replace(/\D/g, "") })}
              />
            </FormField>

            <FormField label="Categoria">
              <select
                className="select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {TRUCK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Status">
              <select
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {TRUCK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
              <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Custos Fixos e Parâmetros Operacionais
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <FormField label="Valor do Veículo (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={form.vehicle_value}
                  onChange={(e) => setForm({ ...form, vehicle_value: e.target.value })}
                />
              </FormField>
              <FormField label="Valor Residual (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={form.residual_value}
                  onChange={(e) => setForm({ ...form, residual_value: e.target.value })}
                />
              </FormField>
              <FormField label="Vida Útil (km)">
                <input
                  type="number"
                  className="input"
                  placeholder="1000000"
                  value={form.useful_life_km}
                  onChange={(e) => setForm({ ...form, useful_life_km: e.target.value })}
                />
              </FormField>
              <FormField label="Consumo Médio (km/L)">
                <input
                  type="number"
                  step="0.1"
                  className="input"
                  placeholder="2.5"
                  value={form.avg_consumption}
                  onChange={(e) => setForm({ ...form, avg_consumption: e.target.value })}
                />
              </FormField>
              <FormField label="Manutenção Anual (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={form.annual_maintenance}
                  onChange={(e) => setForm({ ...form, annual_maintenance: e.target.value })}
                />
              </FormField>
              <FormField label="Seguro Anual (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={form.annual_insurance}
                  onChange={(e) => setForm({ ...form, annual_insurance: e.target.value })}
                />
              </FormField>
              <FormField label="Licenças / IPVA (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={form.annual_taxes}
                  onChange={(e) => setForm({ ...form, annual_taxes: e.target.value })}
                />
              </FormField>
              <FormField label="KM Anual Estimado">
                <input
                  type="number"
                  className="input"
                  placeholder="120000"
                  value={form.annual_km}
                  onChange={(e) => setForm({ ...form, annual_km: e.target.value })}
                />
              </FormField>
            </div>
          </div>
        </form>
      </Modal>

      {reviewOpen && (
        <ReviewDialog
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          extracted={reviewExtracted}
          truck={reviewTruck}
          serverDoc={reviewServerDoc}
          onApplied={() => {
            setReviewOpen(false);
            load();
            toast?.show("Dados do documento aplicados.", "success");
          }}
        />
      )}

      <ConfirmDialog
        open={!!confirmDeleteId}
        title="Excluir caminhão"
        message="Confirma a exclusão deste caminhão da frota?"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
