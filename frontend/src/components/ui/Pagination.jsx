import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
}) {
  const safeTotalPages = Math.max(1, totalPages || 1);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 px-4 py-3 card">
      <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        Página <span className="font-semibold text-slate-800 dark:text-slate-200">{page}</span> de{" "}
        <span className="font-semibold text-slate-800 dark:text-slate-200">{safeTotalPages}</span>
        {typeof totalItems === "number" && (
          <span className="ml-2 text-slate-400 dark:text-slate-500">
            ({totalItems} {totalItems === 1 ? "registro" : "registros"})
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="w-4 h-4" /> Anterior
        </button>
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Próxima <ChevronRight className="w-4 h-4" />
        </button>
        {onPageSizeChange && (
          <select
            className="select !w-auto !py-1.5 !px-2.5 text-xs"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Itens por página"
          >
            <option value={10}>10 / pág</option>
            <option value={20}>20 / pág</option>
            <option value={50}>50 / pág</option>
          </select>
        )}
      </div>
    </div>
  );
}
