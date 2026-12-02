export const toNumber = (val, fallback = 0) => {
  if (val == null || val === "") return fallback;
  const n = Number(String(val).replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
};

export const formatCurrency = (value) =>
  `R$ ${toNumber(value, 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const formatNumber = (value, maxDecimals = 1) =>
  toNumber(value, 0).toLocaleString("pt-BR", {
    maximumFractionDigits: maxDecimals,
  });

export const formatDurationHours = (hoursVal) => {
  const num = toNumber(hoursVal, 0);
  const h = Math.floor(num);
  const m = Math.round((num - h) * 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
};

export const formatDateBR = (iso) => {
  if (!iso) return "-";
  const clean = String(iso).slice(0, 10);
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) return clean;
  const parts = clean.split("-");
  if (parts.length !== 3) return String(iso);
  const [y, m, d] = parts;
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
};

export const maskDate = (v) => {
  const digits = String(v || "").replace(/\D/g, "").slice(0, 8);
  const p1 = digits.slice(0, 2);
  const p2 = digits.slice(2, 4);
  const p3 = digits.slice(4, 8);
  return [p1, p2, p3].filter(Boolean).join("/");
};

export const normalizeDateBR = (s) => {
  const m2 = String(s || "").match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
  if (m2) return `${m2[1]}/${m2[2]}/${2000 + Number(m2[3])}`;
  const m4 = String(s || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m4) return s;
  return null;
};

export const isValidDateBR = (s) => {
  const full = normalizeDateBR(s);
  if (!full) return false;
  const [d, mo, y] = full.split("/").map(Number);
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
};

export const toIsoDate = (s) => {
  const full = normalizeDateBR(s);
  if (!full) return "";
  const [d, m, y] = full.split("/").map(Number);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

export const fromIsoDate = (iso) => {
  if (!iso) return "";
  const clean = String(iso).slice(0, 10);
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return "";
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
};

export const maskTime = (v) => {
  const d = String(v || "").replace(/\D/g, "").slice(0, 4);
  const h = d.slice(0, 2);
  const m = d.slice(2, 4);
  return [h, m].filter(Boolean).join(":");
};

export const isValidTime = (hhmm) => /^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm || "");

export const maskCPF = (v) => {
  const d = String(v || "").replace(/\D/g, "").slice(0, 11);
  const p1 = d.slice(0, 3);
  const p2 = d.slice(3, 6);
  const p3 = d.slice(6, 9);
  const p4 = d.slice(9, 11);
  return [p1, p2, p3].filter(Boolean).join(".") + (p4 ? `-${p4}` : "");
};

export const maskPlate = (v) =>
  String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);

export const isValidPlateBR = (s) =>
  /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(String(s || "")) ||
  /^[A-Z]{3}[0-9]{4}$/.test(String(s || ""));

export const maskChassis = (v) =>
  String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 17);

export const handleEnterNavigation = (e) => {
  if (e.key !== "Enter" || e.target?.tagName === "TEXTAREA") return;
  if (e.target?.type === "submit") return;
  e.preventDefault();
  const root = e.currentTarget;
  const focusables = Array.from(
    root.querySelectorAll("input, select, textarea, button")
  ).filter((el) => !el.disabled && el.tabIndex !== -1 && el.type !== "hidden");
  const idx = focusables.indexOf(document.activeElement);
  const next = focusables[idx + 1];
  if (next) next.focus();
};
