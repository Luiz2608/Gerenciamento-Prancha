export const UNITS = ["Cambuí", "Vale", "Panorama", "Floresta"];

export const SERVICE_TYPES = [
  "Máquinas Agrícolas",
  "Máquinas de Construção",
  "Equipamentos Industriais",
  "Veículos Pesados",
  "Veículos Leves",
];

export const TRIP_STATUSES = ["Previsto", "Em Andamento", "Finalizado"];

export const TRUCK_CATEGORIES = ["Canavieiro", "Pipa", "Vinhaça", "Caçamba"];

export const TRUCK_STATUSES = ["Ativo", "Manutenção"];

export const DRIVER_STATUSES = ["Ativo", "Inativo", "Férias"];

export const CNH_CATEGORIES = ["B", "C", "D", "E", "AD", "AE"];

export const PRANCHA_TYPES = [
  { label: "Prancha 2 eixos", capacity: 20000, supportsSet: false },
  { label: "Prancha 3 eixos", capacity: 30000, supportsSet: false },
  { label: "Prancha 4 eixos", capacity: 45000, supportsSet: false },
  { label: "Reboque 30 metros", capacity: 37000, supportsSet: true },
  { label: "Reboque 26 metros", capacity: 37000, supportsSet: true },
];

export const PRANCHA_CAPACITY_MAP = PRANCHA_TYPES.reduce((acc, item) => {
  acc[item.label] = item.capacity;
  return acc;
}, {});

export const MONTHS_PT = [
  { value: "01", label: "Janeiro", short: "Jan" },
  { value: "02", label: "Fevereiro", short: "Fev" },
  { value: "03", label: "Março", short: "Mar" },
  { value: "04", label: "Abril", short: "Abr" },
  { value: "05", label: "Maio", short: "Mai" },
  { value: "06", label: "Junho", short: "Jun" },
  { value: "07", label: "Julho", short: "Jul" },
  { value: "08", label: "Agosto", short: "Ago" },
  { value: "09", label: "Setembro", short: "Set" },
  { value: "10", label: "Outubro", short: "Out" },
  { value: "11", label: "Novembro", short: "Nov" },
  { value: "12", label: "Dezembro", short: "Dez" },
];

export const CHART_COLORS = [
  "#2563eb",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
  "#ec4899",
];
