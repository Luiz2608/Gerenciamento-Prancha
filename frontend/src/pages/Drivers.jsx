import { useEffect, useState, useRef } from "react";
import { Users, Plus, Search, Pencil, Trash2, FileText, CreditCard, Calculator, Save } from "lucide-react";
import { getMotoristas, saveMotorista, updateMotorista, deleteMotorista } from "../services/storageService.js";
import { supabase } from "../services/supabaseClient.js";
import { useToast } from "../components/ToastProvider.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import Modal from "../components/ui/Modal.jsx";
import FormField from "../components/ui/FormField.jsx";
import StatusBadge from "../components/ui/StatusBadge.jsx";
import Pagination from "../components/ui/Pagination.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { DRIVER_STATUSES, CNH_CATEGORIES } from "../utils/constants.js";
import { formatCurrency, maskCPF, handleEnterNavigation } from "../utils/formatters.js";

const INITIAL_DRIVER_FORM = {
  name: "",
  cpf: "",
  cnh_number: "",
  cnh_category: "",
  status: "Ativo",
  salary_base: "",
  charges_percent: "",
  daily_cost: "",
};

export default function Drivers() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);

  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem("drivers_form_draft");
      if (saved) return { ...INITIAL_DRIVER_FORM, ...JSON.parse(saved) };
    } catch {}
    return INITIAL_DRIVER_FORM;
  });

  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    getMotoristas({ page, pageSize, search: searchTerm }).then((r) => {
      if (r?.data) {
        setItems(r.data);
        setTotal(r.total);
      } else {
        setItems(Array.isArray(r) ? r : []);
        setTotal(Array.isArray(r) ? r.length : 0);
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
        .channel("drivers:motoristas")
        .on("postgres_changes", { event: "*", schema: "public", table: "motoristas" }, () => loadRef.current())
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
      localStorage.setItem("drivers_form_draft", JSON.stringify(form));
    }
  }, [form, editing]);

  const recalcDaily = (salaryVal, chargesVal) => {
    const sal = Number(salaryVal);
    if (!sal || sal <= 0) return "";
    const charges = Number(chargesVal || 0);
    return ((sal * (1 + charges / 100)) / 30).toFixed(2);
  };

  const openNew = () => {
    setEditing(null);
    setForm(INITIAL_DRIVER_FORM);
    setShowForm(true);
  };

  const openEdit = (it) => {
    setEditing(it);
    setForm({
      name: it.name || "",
      cpf: it.cpf || "",
      cnh_number: it.cnh_number || "",
      cnh_category: it.cnh_category || "",
      status: it.status || "Ativo",
      salary_base: it.salary_base ? String(it.salary_base) : "",
      charges_percent: it.charges_percent ? String(it.charges_percent) : "",
      daily_cost: it.daily_cost ? String(it.daily_cost) : "",
    });
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast?.show("Informe o nome do motorista.", "error");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateMotorista(editing.id, form);
        toast?.show("Motorista atualizado com sucesso.", "success");
      } else {
        await saveMotorista(form);
        toast?.show("Motorista cadastrado com sucesso.", "success");
      }
      localStorage.removeItem("drivers_form_draft");
      setForm(INITIAL_DRIVER_FORM);
      setEditing(null);
      setShowForm(false);
      load();
    } catch (error) {
      toast?.show("Erro ao salvar motorista: " + (error?.message || "Erro desconhecido"), "error");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmDeleteId) return;
    await deleteMotorista(confirmDeleteId);
    setConfirmDeleteId(null);
    toast?.show("Motorista excluído.", "success");
    load();
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Motoristas"
        subtitle="Cadastro de condutores, documentação CNH e composição de custo diário"
        icon={Users}
        actions={
          <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
            <Plus className="w-4 h-4" /> Novo Motorista
          </button>
        }
      />

      {/* Search Bar */}
      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            className="input !pl-10"
            placeholder="Buscar por nome, CPF ou CNH..."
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
              icon={Users}
              title="Nenhum motorista encontrado"
              description="Adicione um motorista ou altere o termo de busca."
              action={
                <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                  <Plus className="w-4 h-4" /> Novo Motorista
                </button>
              }
            />
          ) : (
            items.map((item) => (
              <div key={item.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">{item.name}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <CreditCard className="w-3.5 h-3.5" /> {item.cpf || "CPF não informado"}
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    CNH: {item.cnh_number || "-"} {item.cnh_category ? `(${item.cnh_category})` : ""}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(item)}
                      className="btn-icon text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/15"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="btn-icon text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          {items.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Nenhum motorista encontrado"
              description="Adicione um motorista ou altere o termo de busca."
              action={
                <button type="button" onClick={openNew} className="btn btn-primary btn-sm">
                  <Plus className="w-4 h-4" /> Novo Motorista
                </button>
              }
            />
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>CNH</th>
                  <th>Categoria</th>
                  <th>Custo Diário</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="font-semibold text-slate-900 dark:text-white">{item.name}</td>
                    <td>{item.cpf || "-"}</td>
                    <td>{item.cnh_number || "-"}</td>
                    <td>
                      {item.cnh_category ? (
                        <span className="badge bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          Cat. {item.cnh_category}
                        </span>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="font-medium">
                      {Number(item.daily_cost) > 0 ? formatCurrency(item.daily_cost) : "-"}
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(item)}
                          className="btn-icon text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/15"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(item.id)}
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
        totalItems={total}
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
        title={editing ? "Editar Motorista" : "Novo Motorista"}
        subtitle="Preencha os dados cadastrais e financeiros do motorista"
        icon={Users}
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
            <button type="submit" form="driver-form" disabled={saving} className="btn btn-primary px-6">
              <Save className="w-4 h-4" />
              {saving ? "Salvando..." : editing ? "Atualizar" : "Cadastrar"}
            </button>
          </>
        }
      >
        <form id="driver-form" onSubmit={submit} onKeyDown={handleEnterNavigation} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Nome Completo" required className="sm:col-span-2">
              <input
                required
                className="input"
                placeholder="Ex: João da Silva"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </FormField>

            <FormField label="CPF" required>
              <input
                required
                className="input"
                placeholder="000.000.000-00"
                maxLength={14}
                value={form.cpf}
                onChange={(e) => setForm({ ...form, cpf: maskCPF(e.target.value) })}
              />
            </FormField>

            <FormField label="Status">
              <select
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {DRIVER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Número da CNH">
              <input
                className="input"
                placeholder="11 dígitos"
                maxLength={11}
                value={form.cnh_number}
                onChange={(e) => setForm({ ...form, cnh_number: e.target.value.replace(/\D/g, "").slice(0, 11) })}
              />
            </FormField>

            <FormField label="Categoria CNH">
              <select
                className="select"
                value={form.cnh_category}
                onChange={(e) => setForm({ ...form, cnh_category: e.target.value })}
              >
                <option value="">Selecione...</option>
                {CNH_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    Categoria {c}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Dados Financeiros (Custo de Mão de Obra)
              </div>
              <button
                type="button"
                className="btn btn-xs btn-secondary"
                onClick={() => {
                  const d = recalcDaily(form.salary_base, form.charges_percent);
                  if (d) setForm((prev) => ({ ...prev, daily_cost: d }));
                }}
              >
                Recalcular Diária
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Salário Base (R$)">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={form.salary_base}
                  onChange={(e) => {
                    const val = e.target.value;
                    const daily = recalcDaily(val, form.charges_percent);
                    setForm({ ...form, salary_base: val, daily_cost: daily || form.daily_cost });
                  }}
                />
              </FormField>

              <FormField label="Encargos (%)" hint="INSS, FGTS, 13º, Férias">
                <input
                  type="number"
                  step="0.1"
                  className="input"
                  placeholder="Ex: 60"
                  value={form.charges_percent}
                  onChange={(e) => {
                    const val = e.target.value;
                    const daily = recalcDaily(form.salary_base, val);
                    setForm({ ...form, charges_percent: val, daily_cost: daily || form.daily_cost });
                  }}
                />
              </FormField>

              <FormField label="Custo Diário (R$)" hint="Usado nas simulações de viagem">
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  placeholder="0.00"
                  value={form.daily_cost}
                  onChange={(e) => setForm({ ...form, daily_cost: e.target.value })}
                />
              </FormField>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDeleteId}
        title="Excluir motorista"
        message="Tem certeza que deseja excluir este motorista? Viagens históricas vinculadas manterão o registro."
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
