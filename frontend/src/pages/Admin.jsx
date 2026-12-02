import { useEffect, useState } from "react";
import { Settings, MapPin, Wrench, Download, Plus, Trash2 } from "lucide-react";
import {
  getDestinos,
  saveDestino,
  deleteDestino,
  getTiposServico,
  saveTipoServico,
  deleteTipoServico,
  backupBlob,
} from "../services/storageService.js";
import { useToast } from "../components/ToastProvider.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";

export default function Admin() {
  const toast = useToast();
  const [dest, setDest] = useState([]);
  const [svc, setSvc] = useState([]);
  const [dname, setDname] = useState("");
  const [sname, setSname] = useState("");

  const load = () => {
    getDestinos().then((r) => setDest(Array.isArray(r) ? r : []));
    getTiposServico().then((r) => setSvc(Array.isArray(r) ? r : []));
  };

  useEffect(() => {
    load();
  }, []);

  const addDest = async (e) => {
    e.preventDefault();
    if (!dname.trim()) return;
    await saveDestino(dname.trim());
    setDname("");
    toast?.show("Destino favorito adicionado.", "success");
    load();
  };

  const delDest = async (id) => {
    await deleteDestino(id);
    toast?.show("Destino removido.", "info");
    load();
  };

  const addSvc = async (e) => {
    e.preventDefault();
    if (!sname.trim()) return;
    await saveTipoServico(sname.trim());
    setSname("");
    toast?.show("Tipo de serviço adicionado.", "success");
    load();
  };

  const delSvc = async (id) => {
    await deleteTipoServico(id);
    toast?.show("Tipo de serviço removido.", "info");
    load();
  };

  const backup = async () => {
    const blob = await backupBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pranchaflow_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast?.show("Backup JSON gerado com sucesso.", "success");
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Configurações & Backup"
        subtitle="Gerencie destinos favoritos para preenchimento rápido, tipos de serviço e exportação de segurança"
        icon={Settings}
        actions={
          <button type="button" className="btn btn-primary btn-sm" onClick={backup}>
            <Download className="w-4 h-4" /> Baixar Backup JSON
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Favorite Destinations */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900 dark:text-white">
            <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Destinos Favoritos
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Estes destinos aparecem como sugestões automáticas ao cadastrar viagens.
          </p>

          <form onSubmit={addDest} className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="Ex: Usina Cambuí, Fazenda Boa Vista..."
              value={dname}
              onChange={(e) => setDname(e.target.value)}
            />
            <button type="submit" className="btn btn-primary shrink-0">
              <Plus className="w-4 h-4" /> Adicionar
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {dest.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">Nenhum destino cadastrado</div>
            ) : (
              dest.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-slate-700 dark:text-slate-200">{d.name}</span>
                  <button
                    type="button"
                    onClick={() => delDest(d.id)}
                    className="btn-icon text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                    title="Remover"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Service Types */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900 dark:text-white">
            <Wrench className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Tipos de Serviço
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Catálogo auxiliar de serviços cadastrados no banco local.
          </p>

          <form onSubmit={addSvc} className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="Ex: Transporte de Escavadeira..."
              value={sname}
              onChange={(e) => setSname(e.target.value)}
            />
            <button type="submit" className="btn btn-primary shrink-0">
              <Plus className="w-4 h-4" /> Adicionar
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {svc.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">Nenhum tipo de serviço cadastrado</div>
            ) : (
              svc.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-slate-700 dark:text-slate-200">{s.name}</span>
                  <button
                    type="button"
                    onClick={() => delSvc(s.id)}
                    className="btn-icon text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                    title="Remover"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
