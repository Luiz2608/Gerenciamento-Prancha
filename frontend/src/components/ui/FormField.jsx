export default function FormField({ label, required, error, hint, className = "", children }) {
  return (
    <div className={`flex flex-col ${className}`}>
      {label && (
        <label className="label">
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error && <span className="text-rose-500 text-xs mt-1 font-medium">{error}</span>}
      {!error && hint && (
        <span className="text-slate-400 dark:text-slate-500 text-xs mt-1">{hint}</span>
      )}
    </div>
  );
}
