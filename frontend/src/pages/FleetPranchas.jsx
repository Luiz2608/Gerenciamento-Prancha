import { useEffect, useState, useRef } from "react";
import { Container, Plus, Search, Pencil, Trash2, Save, Layers } from "lucide-react";
import { getPranchas, savePrancha, updatePrancha, deletePrancha } from "../services/storageService.js";
import { supabase } from "../services/supabaseClient.js";
import { useToast } from "../components/ToastProvider.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import Modal from "../components/ui/Modal.jsx";
import FormField from "../components/ui/FormField.jsx";
import StatusBadge from "../components/ui/StatusBadge.jsx";
import Pagination from "../components/ui/Pagination.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { PRANCHA_TYPES, PRANCHA_CAPACITY_MAP, TRUCK_STATUSES } from "../utils/constants.js";
import { maskPlate, maskChassis, formatNumber, handleEnterNavigation } from "../utils/formatters.js";

const INITIAL_PRANCHA_FORM = {
  asset_number: "",
  type: "",
  capacity: "",
  year: "",
  plate: "",
  chassis: "",
  status: "Ativo",
  fleet: "",
  conjunto: "",
  is_set: false,
  asset_number2: "",
  plate2: "",
  chassis2: "",
};

export default function FleetPranchas() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem("pranchas_form_draft");
      if (saved) return { ...INITIAL_PRANCHA_FORM, ...JSON.parse(saved) };
    } catch {}
    return INITIAL_PRANCHA_FORM;
  });

  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);

  const load = () => {
    getPranchas({ page, pageSize, search: searchTerm }).then((r) => {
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
        .channel("pranchas:pranchas")
        .on("postgres_changes", { event: "*", schema: "public", table: "pranchas" }, () => loadRef.current())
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
      localStorage.setItem("pranchas_form_draft", JSON.stringify(form));
    }
  }, [form, editing]);

  const supportsSet = form.type === "Reboque 30 metros" || form.type === "Reboque 26 metros";

  const openNew = () => {
    setEditing(null);
    setForm(INITIAL_PRANCHA_FORM);
    setShowForm(true);
  };

  const openEdit = (it) => {
    setEditing(it);
    setForm({
      ...INITIAL_PRANCHA_FORM,
      asset_number: it.asset_number || "",
      type: it.type || "",
      capacity: it.capacity?.toString() || "",
      year: it.year?.toString() || "",
      plate: it.plate || "",
      chassis: it.chassis || "",
      status: it.status || "Ativo",
      fleet: it.fleet || "",
      conjunto: it.conjunto || "",
      is_set: Boolean(it.is_set),
      asset_number2: it.asset_number2 || "",
      plate2: it.plate2 || "",
      chassis2: it.chassis2 || "",
    });
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.asset_number || !form.type || !form.year) {
      const field = !form.asset_number ? "Frota / Nº Ativo" : !form.type ? "Tipo" : "Ano";
      toast?.show(`Campo obrigatório: ${field}.`, "error");
      return;
    }

    const payload = {
      asset_number: form.asset_number || null,
      type: form.type || null,
      capacity: form.capacity ? Number(form.capacity) : null,
      year: form.year ? Number(form.year) : null,
      plate: form.plate || null,
      chassis: form.chassis || null,
      status: form.status || "Ativo",
      fleet: form.fleet || null,
      conjunto: supportsSet ? form.conjunto || null : null,
      is_set: supportsSet ? Boolean(form.is_set) : false,
      asset_number2: supportsSet && form.is_set ? form.asset_number2 || null : null,
      plate2: supportsSet && form.is_set ? form.plate2 || null : null,
      chassis2: supportsSet && form.is_set ? form.chassis2 || null : null,
    };

    setSaving(true);
    try {
      if (editing) await updatePrancha(editing.id, payload);
      else await savePrancha(payload);
      localStorage.removeItem("pranchas_form_draft");
      setForm(INITIAL_PRANCHA_FORM);
      setEditing(null);
      setShowForm(false);
      toast?.show(editing ? "Reboque atualizado." : "Reboque cadastrado.", "success");
      load();
    } catch (error) {
      toast?.show("Erro ao salvar reboque: " + (error?.message || "Erro desconhecido"), "error");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmDeleteId) return;
    await deletePrancha(confirmDeleteId);
    setConfirmDeleteId(null);
    toast?.show("Reboque excluído.", "success");
    load();
  };

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Reboques & Pranchas"
        subtitle="Gerencie pranchas, reboques simples e conjuntos duplos com capacidade de carga"
        icon={Container}
        actions={
          <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
            <Plus className="w-4 h-4" /> Novo Reboque
          </button>
        }
      />

      {/* Search Bar */}
      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            className="input !pl-10"
            placeholder="Filtrar por frota, placa, conjunto ou tipo..."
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
              icon={Container}
              title="Nenhum reboque encontrado"
              description="Cadastre uma prancha ou reboque para começar."
              action={
                <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                  <Plus className="w-4 h-4" /> Novo Reboque
                </button>
              }
            />
          ) : (
            items.map((it) => (
              <div key={it.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">
                      {it.asset_number || "Reboque"}
                      {it.is_set && it.asset_number2 && (
                        <span className="text-xs font-normal text-slate-500 ml-1.5">/ {it.asset_number2}</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {it.type || "-"} • {it.year || "-"}
                    </div>
                  </div>
                  <StatusBadge status={it.status} />
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Placa: {it.plate || "-"}</span>
                  {it.is_set && it.plate2 && <span>Placa 2: {it.plate2}</span>}
                  {it.conjunto && <span>Conjunto: {it.conjunto}</span>}
                </div>
                <div className="flex justify-end gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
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
              icon={Container}
              title="Nenhum reboque encontrado"
              description="Cadastre uma prancha ou reboque para começar."
              action={
                <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                  <Plus className="w-4 h-4" /> Novo Reboque
                </button>
              }
            />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Frota / Ativo</th>
                  <th>Conjunto</th>
                  <th>Tipo</th>
                  <th>Ano</th>
                  <th>Capacidade</th>
                  <th>Placa</th>
                  <th>Chassi</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="font-semibold text-slate-900 dark:text-white">#{it.id}</td>
                    <td>
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{it.asset_number || "-"}</div>
                      {it.is_set && it.asset_number2 && (
                        <div className="text-xs text-slate-500">{it.asset_number2}</div>
                      )}
                    </td>
                    <td>{it.conjunto || "-"}</td>
                    <td>{it.type || "-"}</td>
                    <td>{it.year ?? "-"}</td>
                    <td>{it.capacity != null ? `${formatNumber(it.capacity, 0)} kg` : "-"}</td>
                    <td className="font-mono">
                      <div>{it.plate || "-"}</div>
                      {it.is_set && it.plate2 && <div className="text-xs text-slate-500">{it.plate2}</div>}
                    </td>
                    <td className="font-mono text-xs">
                      <div className="max-w-[130px] truncate" title={it.chassis || ""}>
                        {it.chassis || "-"}
                      </div>
                      {it.is_set && it.chassis2 && (
                        <div className="text-slate-500 max-w-[130px] truncate" title={it.chassis2}>
                          {it.chassis2}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={it.status} />
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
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
        title={editing ? `Editar Reboque #${editing.id}` : "Novo Reboque / Prancha"}
        subtitle="Informe o tipo, capacidade e identificação dos reboques"
        icon={Container}
        size="lg"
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
            <button type="submit" form="prancha-form" disabled={saving} className="btn btn-primary px-6">
              <Save className="w-4 h-4" />
              {saving ? "Salvando..." : editing ? "Salvar Alterações" : "Cadastrar"}
            </button>
          </>
        }
      >
        <form id="prancha-form" onSubmit={submit} onKeyDown={handleEnterNavigation} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <FormField label="Tipo de Reboque" required className="sm:col-span-2">
              <select
                className="select"
                value={form.type}
                onChange={(e) => {
                  const tp = e.target.value;
                  setForm({
                    ...form,
                    type: tp,
                    capacity: PRANCHA_CAPACITY_MAP[tp] ? String(PRANCHA_CAPACITY_MAP[tp]) : "",
                  });
                }}
              >
                <option value="">Selecione...</option>
                {PRANCHA_TYPES.map((t) => (
                  <option key={t.label} value={t.label}>
                    {t.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Capacidade (kg)">
              <input className="input" value={form.capacity} readOnly placeholder="Automática" />
            </FormField>

            <FormField label="Ano" required>
              <input
                className="input"
                placeholder="Ex: 2022"
                inputMode="numeric"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) })}
              />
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

            {supportsSet && (
              <FormField label="Conjunto" className="sm:col-span-3">
                <div className="flex items-center gap-2">
                  <input
                    className="input flex-1"
                    placeholder="Identificação do conjunto"
                    value={form.conjunto}
                    disabled={form.conjunto === "N/A"}
                    onChange={(e) => setForm({ ...form, conjunto: e.target.value })}
                  />
                  <label className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      className="accent-blue-600 w-4 h-4"
                      checked={form.conjunto === "N/A"}
                      onChange={(e) => setForm({ ...form, conjunto: e.target.checked ? "N/A" : "" })}
                    />
                    Não se aplica
                  </label>
                </div>
              </FormField>
            )}
          </div>

          {supportsSet && (
            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-blue-200/70 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/10 cursor-pointer">
              <input
                type="checkbox"
                className="accent-blue-600 w-4 h-4"
                checked={form.is_set}
                onChange={(e) => setForm({ ...form, is_set: e.target.checked })}
              />
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Faz parte de um conjunto duplo (Reboque 1 + Reboque 2)
              </div>
            </label>
          )}

          <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {supportsSet && form.is_set ? "Reboque 1" : "Identificação do Reboque"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Frota / Nº Ativo" required>
                <input
                  className="input"
                  placeholder="Ex: PR-01"
                  value={form.asset_number}
                  onChange={(e) => setForm({ ...form, asset_number: e.target.value })}
                />
              </FormField>
              <FormField label="Placa">
                <input
                  className="input font-mono uppercase"
                  placeholder="ABC1D23"
                  value={form.plate}
                  onChange={(e) => setForm({ ...form, plate: maskPlate(e.target.value) })}
                />
              </FormField>
              <FormField label="Chassi">
                <input
                  className="input font-mono uppercase"
                  placeholder="17 caracteres"
                  value={form.chassis}
                  onChange={(e) => setForm({ ...form, chassis: maskChassis(e.target.value) })}
                />
              </FormField>
            </div>
          </div>

          {supportsSet && form.is_set && (
            <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Reboque 2
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField label="Frota / Nº Ativo 2">
                  <input
                    className="input"
                    placeholder="Ex: PR-02"
                    value={form.asset_number2}
                    onChange={(e) => setForm({ ...form, asset_number2: e.target.value })}
                  />
                </FormField>
                <FormField label="Placa 2">
                  <input
                    className="input font-mono uppercase"
                    placeholder="ABC1D23"
                    value={form.plate2}
                    onChange={(e) => setForm({ ...form, plate2: maskPlate(e.target.value) })}
                  />
                </FormField>
                <FormField label="Chassi 2">
                  <input
                    className="input font-mono uppercase"
                    placeholder="17 caracteres"
                    value={form.chassis2}
                    onChange={(e) => setForm({ ...form, chassis2: maskChassis(e.target.value) })}
                  />
                </FormField>
              </div>
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDeleteId}
        title="Excluir reboque"
        message="Tem certeza que deseja excluir este reboque/prancha?"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
