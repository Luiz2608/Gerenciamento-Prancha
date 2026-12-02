import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import fs from "fs";
import multer from "multer";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");
import { extractDocument } from "./ai.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const app = express();
app.use(cors());
app.use(express.json());

// Log database config (masked)
console.log("Initializing database connection...");
if (!process.env.DATABASE_URL) {
  console.error("CRITICAL: DATABASE_URL environment variable is not set!");
} else {
  // Mask password for safety
  const masked = process.env.DATABASE_URL.replace(/:([^:@]+)@/, ":****@");
  console.log(`Connecting to database: ${masked}`);
}

const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  // Add SSL for production databases (Supabase/Render often require it)
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false }
});

app.get("/", (req, res) => {
  res.json({ ok: true, name: "Viagens da Prancha API", health: "/api/health" });
});

try {
  await pool.query(`
CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'user'
);
CREATE TABLE IF NOT EXISTS motoristas (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  cpf TEXT,
  cnh_number TEXT,
  cnh_category TEXT,
  salary_base REAL DEFAULT 0,
  charges_percent REAL DEFAULT 0,
  daily_cost REAL DEFAULT 0,
  status TEXT DEFAULT 'Ativo'
);
CREATE TABLE IF NOT EXISTS caminhoes (
  id SERIAL PRIMARY KEY,
  plate TEXT,
  model TEXT,
  year INTEGER,
  chassis TEXT,
  km_current INTEGER,
  fleet TEXT,
  category TEXT,
  vehicle_value REAL DEFAULT 0,
  residual_value REAL DEFAULT 0,
  useful_life_km INTEGER DEFAULT 1000000,
  avg_consumption REAL DEFAULT 2.5,
  annual_maintenance REAL DEFAULT 0,
  annual_insurance REAL DEFAULT 0,
  annual_taxes REAL DEFAULT 0,
  annual_km INTEGER DEFAULT 120000,
  status TEXT DEFAULT 'Ativo'
);
CREATE TABLE IF NOT EXISTS pranchas (
  id SERIAL PRIMARY KEY,
  asset_number TEXT,
  type TEXT,
  capacity INTEGER,
  year INTEGER,
  plate TEXT,
  chassis TEXT,
  fleet TEXT,
  conjunto TEXT,
  is_set BOOLEAN DEFAULT FALSE,
  asset_number2 TEXT,
  plate2 TEXT,
  chassis2 TEXT,
  status TEXT DEFAULT 'Ativo'
);
CREATE TABLE IF NOT EXISTS viagens (
  id SERIAL PRIMARY KEY,
  date TEXT NOT NULL,
  end_date TEXT,
  driver_id INTEGER NOT NULL,
  truck_id INTEGER,
  prancha_id INTEGER,
  origin TEXT,
  destination TEXT,
  location TEXT,
  service_type TEXT,
  cargo_qty TEXT,
  trip_type TEXT DEFAULT 'one_way',
  description TEXT,
  start_time TEXT,
  end_time TEXT,
  km_start REAL,
  km_end REAL,
  fuel_liters REAL DEFAULT 0,
  fuel_price REAL DEFAULT 0,
  tolls REAL DEFAULT 0,
  other_costs REAL DEFAULT 0,
  maintenance_cost REAL DEFAULT 0,
  driver_daily REAL DEFAULT 0,
  freight_value REAL DEFAULT 0,
  planned_km REAL DEFAULT 0,
  planned_duration TEXT,
  planned_fuel_liters REAL DEFAULT 0,
  planned_toll_cost REAL DEFAULT 0,
  planned_driver_cost REAL DEFAULT 0,
  planned_maintenance REAL DEFAULT 0,
  planned_total_cost REAL DEFAULT 0,
  requester TEXT,
  status TEXT
);
CREATE TABLE IF NOT EXISTS login_logs (
  id SERIAL PRIMARY KEY,
  user_id TEXT,
  email TEXT,
  at TIMESTAMP DEFAULT NOW(),
  device TEXT,
  ip TEXT,
  client_id TEXT
);
CREATE TABLE IF NOT EXISTS truck_documents (
  id SERIAL PRIMARY KEY,
  truck_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime TEXT,
  size INTEGER,
  uploaded_at TIMESTAMP DEFAULT NOW(),
  expiry_date TEXT
);
`);

  // Safe idempotent column migrations for existing databases
  const migrations = [
    "ALTER TABLE motoristas ADD COLUMN IF NOT EXISTS cnh_number TEXT",
    "ALTER TABLE motoristas ADD COLUMN IF NOT EXISTS salary_base REAL DEFAULT 0",
    "ALTER TABLE motoristas ADD COLUMN IF NOT EXISTS charges_percent REAL DEFAULT 0",
    "ALTER TABLE motoristas ADD COLUMN IF NOT EXISTS daily_cost REAL DEFAULT 0",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS category TEXT",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS vehicle_value REAL DEFAULT 0",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS residual_value REAL DEFAULT 0",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS useful_life_km INTEGER DEFAULT 1000000",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS avg_consumption REAL DEFAULT 2.5",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS annual_maintenance REAL DEFAULT 0",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS annual_insurance REAL DEFAULT 0",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS annual_taxes REAL DEFAULT 0",
    "ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS annual_km INTEGER DEFAULT 120000",
    "ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS plate TEXT",
    "ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS chassis TEXT",
    "ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS fleet TEXT",
    "ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS conjunto TEXT",
    "ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS is_set BOOLEAN DEFAULT FALSE",
    "ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS asset_number2 TEXT",
    "ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS plate2 TEXT",
    "ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS chassis2 TEXT",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS end_date TEXT",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS origin TEXT",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS location TEXT",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS cargo_qty TEXT",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS trip_type TEXT DEFAULT 'one_way'",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS tolls REAL DEFAULT 0",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS freight_value REAL DEFAULT 0",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_km REAL DEFAULT 0",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_duration TEXT",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_fuel_liters REAL DEFAULT 0",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_toll_cost REAL DEFAULT 0",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_driver_cost REAL DEFAULT 0",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_maintenance REAL DEFAULT 0",
    "ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_total_cost REAL DEFAULT 0"
  ];
  for (const sql of migrations) {
    try { await pool.query(sql); } catch (e) { console.error("Migration warning:", e.message); }
  }
} catch (e) {
  console.error("FATAL: Failed to initialize database schema", e);
  // Don't crash immediately, but subsequent queries will fail
}

const computeKm = (a, b) => (a == null || b == null ? 0 : Math.max(0, Number(b) - Number(a)));
const computeHours = (date, s, e, endDate) => {
  if (!date || !s || !e) return 0;
  const parseDt = (dStr, tStr) => {
    const [y, m, d] = String(dStr).split("-").map(Number);
    const [h, min] = String(tStr).split(":").map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, h || 0, min || 0);
  };
  const start = parseDt(date, s);
  const end = parseDt(endDate || date, e);
  if (!start || !end) return 0;
  if ((!endDate || endDate === date) && end < start) end.setDate(end.getDate() + 1);
  const diffMin = Math.max(0, Math.round((end - start) / 60000));
  return Math.round((diffMin / 60) * 100) / 100;
};
const computeStatus = (end_time, km_end) => (!end_time || end_time === "" || km_end == null || km_end === "" ? "Em Andamento" : "Finalizado");
const computeTotalCost = (t) =>
  Number(t.fuel_liters || 0) * Number(t.fuel_price || 0) +
  Number(t.tolls || 0) +
  Number(t.other_costs || 0) +
  Number(t.maintenance_cost || 0) +
  Number(t.driver_daily || 0);

app.post("/api/usuarios/register", async (req, res) => {
  const { username, password, role = "user" } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "Usuário e senha são obrigatórios" });
  try {
    const hash = bcrypt.hashSync(String(password), 10);
    const r = await pool.query("INSERT INTO usuarios (username, password_hash, role) VALUES ($1, $2, $3) RETURNING id, username, role", [username, hash, role]);
    res.json(r.rows[0]);
  } catch (e) {
    res.status(400).json({ error: "Usuário já existe" });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ error: "Credenciais inválidas" });
    const r = await pool.query("SELECT * FROM usuarios WHERE username = $1", [username]);
    const user = r.rows[0];
    if (!user) return res.status(401).json({ error: "Credenciais inválidas" });
    const ok = bcrypt.compareSync(String(password), user.password_hash);
    if (!ok) return res.status(401).json({ error: "Credenciais inválidas" });
    try {
      const ua = String(req.headers["user-agent"] || "").toLowerCase();
      const device = /mobi|android|iphone|ipad|ipod/.test(ua) ? "mobile" : "desktop";
      const ip = req.headers["x-forwarded-for"]?.toString().split(",")[0] || req.socket?.remoteAddress || null;
      const clientId = req.headers["x-client-id"] || null;
      await pool.query("INSERT INTO login_logs (user_id, email, device, ip, client_id) VALUES ($1,$2,$3,$4,$5)", [String(user.id), String(user.username), device, ip, clientId ? String(clientId) : null]);
    } catch {}
    res.json({ token: "local-token", user: { id: user.id, username: user.username, role: user.role || "user" } });
  } catch (e) {
    console.error("Login error", e);
    res.status(500).json({ error: "Erro ao autenticar" });
  }
});

app.get("/api/motoristas", async (req, res) => {
  try {
    const r = await pool.query("SELECT * FROM motoristas ORDER BY id DESC");
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post("/api/motoristas", async (req, res) => {
  try {
    const { name, cpf = null, cnh_number = null, cnh_category = null, salary_base = 0, charges_percent = 0, daily_cost = 0, status = "Ativo" } = req.body || {};
    if (!name) return res.status(400).json({ error: "Nome é obrigatório" });
    const r = await pool.query(
      "INSERT INTO motoristas (name, cpf, cnh_number, cnh_category, salary_base, charges_percent, daily_cost, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *",
      [name, cpf, cnh_number, cnh_category, Number(salary_base || 0), Number(charges_percent || 0), Number(daily_cost || 0), status]
    );
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put("/api/motoristas/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, cpf = null, cnh_number = null, cnh_category = null, salary_base = 0, charges_percent = 0, daily_cost = 0, status = "Ativo" } = req.body || {};
    const r = await pool.query(
      "UPDATE motoristas SET name=$1, cpf=$2, cnh_number=$3, cnh_category=$4, salary_base=$5, charges_percent=$6, daily_cost=$7, status=$8 WHERE id=$9 RETURNING *",
      [name, cpf, cnh_number, cnh_category, Number(salary_base || 0), Number(charges_percent || 0), Number(daily_cost || 0), status, id]
    );
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete("/api/motoristas/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query("DELETE FROM motoristas WHERE id=$1", [id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Caminhões
app.get("/api/caminhoes", async (req, res) => {
  try {
    const r = await pool.query("SELECT * FROM caminhoes ORDER BY id DESC");
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post("/api/caminhoes", async (req, res) => {
  try {
    const {
      plate = null, model = null, year = null, chassis = null, km_current = null, fleet = null, category = null, status = "Ativo",
      vehicle_value = 0, residual_value = 0, useful_life_km = 1000000, avg_consumption = 2.5,
      annual_maintenance = 0, annual_insurance = 0, annual_taxes = 0, annual_km = 120000
    } = req.body || {};
    const r = await pool.query(
      `INSERT INTO caminhoes (plate, model, year, chassis, km_current, fleet, category, status, vehicle_value, residual_value, useful_life_km, avg_consumption, annual_maintenance, annual_insurance, annual_taxes, annual_km)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [plate, model, year != null ? Number(year) : null, chassis, km_current != null ? Number(km_current) : null, fleet, category, status,
       Number(vehicle_value || 0), Number(residual_value || 0), Number(useful_life_km || 1000000), Number(avg_consumption || 2.5),
       Number(annual_maintenance || 0), Number(annual_insurance || 0), Number(annual_taxes || 0), Number(annual_km || 120000)]
    );
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put("/api/caminhoes/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const {
      plate = null, model = null, year = null, chassis = null, km_current = null, fleet = null, category = null, status = "Ativo",
      vehicle_value = 0, residual_value = 0, useful_life_km = 1000000, avg_consumption = 2.5,
      annual_maintenance = 0, annual_insurance = 0, annual_taxes = 0, annual_km = 120000
    } = req.body || {};
    const r = await pool.query(
      `UPDATE caminhoes SET plate=$1, model=$2, year=$3, chassis=$4, km_current=$5, fleet=$6, category=$7, status=$8,
       vehicle_value=$9, residual_value=$10, useful_life_km=$11, avg_consumption=$12, annual_maintenance=$13, annual_insurance=$14, annual_taxes=$15, annual_km=$16
       WHERE id=$17 RETURNING *`,
      [plate, model, year != null ? Number(year) : null, chassis, km_current != null ? Number(km_current) : null, fleet, category, status,
       Number(vehicle_value || 0), Number(residual_value || 0), Number(useful_life_km || 1000000), Number(avg_consumption || 2.5),
       Number(annual_maintenance || 0), Number(annual_insurance || 0), Number(annual_taxes || 0), Number(annual_km || 120000), id]
    );
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete("/api/caminhoes/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query("DELETE FROM caminhoes WHERE id=$1", [id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Pranchas
app.get("/api/pranchas", async (req, res) => {
  try {
    const r = await pool.query("SELECT * FROM pranchas ORDER BY id DESC");
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post("/api/pranchas", async (req, res) => {
  try {
    const {
      asset_number = null, type = null, capacity = null, year = null, plate = null, chassis = null,
      fleet = null, conjunto = null, is_set = false, asset_number2 = null, plate2 = null, chassis2 = null, status = "Ativo"
    } = req.body || {};
    const r = await pool.query(
      `INSERT INTO pranchas (asset_number, type, capacity, year, plate, chassis, fleet, conjunto, is_set, asset_number2, plate2, chassis2, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [asset_number, type, capacity != null ? Number(capacity) : null, year != null ? Number(year) : null, plate, chassis, fleet, conjunto, Boolean(is_set), asset_number2, plate2, chassis2, status]
    );
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put("/api/pranchas/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const {
      asset_number = null, type = null, capacity = null, year = null, plate = null, chassis = null,
      fleet = null, conjunto = null, is_set = false, asset_number2 = null, plate2 = null, chassis2 = null, status = "Ativo"
    } = req.body || {};
    const r = await pool.query(
      `UPDATE pranchas SET asset_number=$1, type=$2, capacity=$3, year=$4, plate=$5, chassis=$6, fleet=$7, conjunto=$8, is_set=$9, asset_number2=$10, plate2=$11, chassis2=$12, status=$13
       WHERE id=$14 RETURNING *`,
      [asset_number, type, capacity != null ? Number(capacity) : null, year != null ? Number(year) : null, plate, chassis, fleet, conjunto, Boolean(is_set), asset_number2, plate2, chassis2, status, id]
    );
    res.json(r.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete("/api/pranchas/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query("DELETE FROM pranchas WHERE id=$1", [id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get("/api/viagens", async (req, res) => {
  try {
    const { startDate, endDate, driverId, destination, status, truckId, pranchaId, plate, location, id } = req.query;
    const r = await pool.query("SELECT * FROM viagens ORDER BY date DESC, id DESC");
    let rows = r.rows;
    if (id) rows = rows.filter((t) => String(t.id).includes(String(id)));
    if (startDate) rows = rows.filter((t) => t.date >= startDate);
    if (endDate) rows = rows.filter((t) => t.date <= endDate);
    if (driverId) rows = rows.filter((t) => t.driver_id === Number(driverId));
    if (destination) rows = rows.filter((t) => String(t.destination || "").toLowerCase().includes(String(destination).toLowerCase()));
    if (status) rows = rows.filter((t) => t.status === status);
    if (location) rows = rows.filter((t) => t.location === location);
    if (truckId) rows = rows.filter((t) => t.truck_id === Number(truckId));
    if (pranchaId) rows = rows.filter((t) => t.prancha_id === Number(pranchaId));
    if (plate) {
      const trq = await pool.query("SELECT id, plate FROM caminhoes");
      const trucks = trq.rows;
      rows = rows.filter((t) => {
        const tr = trucks.find((x) => x.id === t.truck_id);
        return tr && String(tr.plate || "").toLowerCase().includes(String(plate).toLowerCase());
      });
    }
    rows = rows.map((t) => ({
      ...t,
      km_rodado: computeKm(t.km_start, t.km_end),
      horas: computeHours(t.date, t.start_time, t.end_time, t.end_date),
      total_cost: computeTotalCost(t)
    }));
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.get("/api/viagens/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const r = await pool.query("SELECT * FROM viagens WHERE id=$1", [id]);
    const t = r.rows[0];
    if (!t) return res.status(404).json({ error: "Not found" });
    res.json({ ...t, km_rodado: computeKm(t.km_start, t.km_end), horas: computeHours(t.date, t.start_time, t.end_time, t.end_date), total_cost: computeTotalCost(t) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.post("/api/viagens", async (req, res) => {
  try {
    const d = req.body || {};
    const status = d.status || computeStatus(d.end_time, d.km_end);
    const r = await pool.query(
      `INSERT INTO viagens (
        date, end_date, driver_id, truck_id, prancha_id, origin, destination, location, service_type, cargo_qty, trip_type,
        description, start_time, end_time, km_start, km_end, fuel_liters, fuel_price, tolls, other_costs, maintenance_cost,
        driver_daily, freight_value, planned_km, planned_duration, planned_fuel_liters, planned_toll_cost, planned_driver_cost,
        planned_maintenance, planned_total_cost, requester, status
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32
      ) RETURNING *`,
      [
        d.date, d.end_date || d.date, Number(d.driver_id), d.truck_id != null ? Number(d.truck_id) : null, d.prancha_id != null ? Number(d.prancha_id) : null,
        d.origin || null, d.destination || null, d.location || null, d.service_type || null, d.cargo_qty || null, d.trip_type || "one_way",
        d.description || null, d.start_time || null, d.end_time || null,
        d.km_start != null ? Number(d.km_start) : null, d.km_end != null ? Number(d.km_end) : null,
        Number(d.fuel_liters || 0), Number(d.fuel_price || 0), Number(d.tolls || 0), Number(d.other_costs || 0), Number(d.maintenance_cost || 0),
        Number(d.driver_daily || 0), Number(d.freight_value || 0), Number(d.planned_km || 0), d.planned_duration || null,
        Number(d.planned_fuel_liters || 0), Number(d.planned_toll_cost || 0), Number(d.planned_driver_cost || 0),
        Number(d.planned_maintenance || 0), Number(d.planned_total_cost || 0), d.requester || null, status
      ]
    );
    const t = r.rows[0];
    if (t.truck_id != null && t.km_end != null) await pool.query("UPDATE caminhoes SET km_current=$1 WHERE id=$2", [Number(t.km_end), Number(t.truck_id)]);
    res.json({ ...t, km_rodado: computeKm(t.km_start, t.km_end), horas: computeHours(t.date, t.start_time, t.end_time, t.end_date), total_cost: computeTotalCost(t) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.put("/api/viagens/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const d = req.body || {};
    const status = d.status || computeStatus(d.end_time, d.km_end);
    const r = await pool.query(
      `UPDATE viagens SET
        date=$1, end_date=$2, driver_id=$3, truck_id=$4, prancha_id=$5, origin=$6, destination=$7, location=$8, service_type=$9, cargo_qty=$10, trip_type=$11,
        description=$12, start_time=$13, end_time=$14, km_start=$15, km_end=$16, fuel_liters=$17, fuel_price=$18, tolls=$19, other_costs=$20, maintenance_cost=$21,
        driver_daily=$22, freight_value=$23, planned_km=$24, planned_duration=$25, planned_fuel_liters=$26, planned_toll_cost=$27, planned_driver_cost=$28,
        planned_maintenance=$29, planned_total_cost=$30, requester=$31, status=$32
       WHERE id=$33 RETURNING *`,
      [
        d.date, d.end_date || d.date, Number(d.driver_id), d.truck_id != null ? Number(d.truck_id) : null, d.prancha_id != null ? Number(d.prancha_id) : null,
        d.origin || null, d.destination || null, d.location || null, d.service_type || null, d.cargo_qty || null, d.trip_type || "one_way",
        d.description || null, d.start_time || null, d.end_time || null,
        d.km_start != null ? Number(d.km_start) : null, d.km_end != null ? Number(d.km_end) : null,
        Number(d.fuel_liters || 0), Number(d.fuel_price || 0), Number(d.tolls || 0), Number(d.other_costs || 0), Number(d.maintenance_cost || 0),
        Number(d.driver_daily || 0), Number(d.freight_value || 0), Number(d.planned_km || 0), d.planned_duration || null,
        Number(d.planned_fuel_liters || 0), Number(d.planned_toll_cost || 0), Number(d.planned_driver_cost || 0),
        Number(d.planned_maintenance || 0), Number(d.planned_total_cost || 0), d.requester || null, status, id
      ]
    );
    const t = r.rows[0];
    if (!t) return res.status(404).json({ error: "Not found" });
    if (t.truck_id != null && t.km_end != null) await pool.query("UPDATE caminhoes SET km_current=$1 WHERE id=$2", [Number(t.km_end), Number(t.truck_id)]);
    res.json({ ...t, km_rodado: computeKm(t.km_start, t.km_end), horas: computeHours(t.date, t.start_time, t.end_time, t.end_date), total_cost: computeTotalCost(t) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});
app.delete("/api/viagens/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query("DELETE FROM viagens WHERE id=$1", [id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get("/api/health", (req, res) => res.json({ ok: true }));

// Configure uploads directory
const uploadsRoot = path.join(__dirname, "uploads");
try { fs.mkdirSync(uploadsRoot, { recursive: true }); } catch {}
app.use("/uploads", express.static(uploadsRoot));

// Multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const truckId = String(req.body.truck_id || req.query.truck_id || "unknown");
    const dest = path.join(uploadsRoot, "trucks", truckId);
    try { fs.mkdirSync(dest, { recursive: true }); } catch {}
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const ts = Date.now();
    const safe = String(file.originalname || "arquivo").replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${ts}-${safe}`);
  }
});
const upload = multer({ storage });

// Helpers for expiry handling
function parseDateFromText(text) {
  if (!text) return null;
  const s = String(text);
  // Accept optional spaces and various separators (slash, hyphen, en/em dash, dot)
  const m1 = s.match(/(20\d{2})\s*[-_\/\.\u2013\u2014]\s*(0[1-9]|1[0-2])\s*[-_\/\.\u2013\u2014]\s*(0[1-9]|[12]\d|3[01])/);
  if (m1) return `${m1[1]}-${m1[2]}-${m1[3]}`;
  const m2 = s.match(/(0[1-9]|[12]\d|3[01])\s*[-_\/\.\u2013\u2014]\s*(0[1-9]|1[0-2])\s*[-_\/\.\u2013\u2014]\s*(20\d{2})/);
  if (m2) return `${m2[3]}-${m2[2]}-${m2[1]}`;
  // Try formats like "16 de janeiro de 2025"
  const months = { janeiro: '01', fevereiro: '02', marco: '03', março: '03', abril: '04', maio: '05', junho: '06', julho: '07', agosto: '08', setembro: '09', outubro: '10', novembro: '11', dezembro: '12' };
  const norm = normalizeText(s);
  const m3 = norm.match(/(0?[1-9]|[12]\d|3[01])\s*de\s*(janeiro|fevereiro|marco|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s*de\s*(20\d{2})/);
  if (m3) { const dd = String(m3[1]).padStart(2, '0'); const mm = months[m3[2]]; const yy = m3[3]; return `${yy}-${mm}-${dd}`; }
  return null;
}
function normalizeText(str) {
  try { return String(str).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch { return String(str).toLowerCase(); }
}
function parseValidityDate(text) {
  if (!text) return null;
  const s = normalizeText(text);
  const dateFrom = (m) => {
    if (!m) return null;
    const d = String(m).match(/(0?[1-9]|[12]\d|3[01])\s*[\/-]\s*(0[1-9]|1[0-2])\s*[\/-]\s*(20\d{2})/);
    if (!d) return null;
    const dd = String(d[1]).padStart(2, '0');
    const mm = d[2];
    const yy = d[3];
    return `${yy}-${mm}-${dd}`;
  };
  const tries = [
    /com\s*validade\s*ate\s*((?:0?[1-9]|[12]\d|3[01])\s*[\/-]\s*(?:0[1-9]|1[0-2])\s*[\/-]\s*20\d{2})/,
    /validade\s*ate\s*((?:0?[1-9]|[12]\d|3[01])\s*[\/-]\s*(?:0[1-9]|1[0-2])\s*[\/-]\s*20\d{2})/,
    /vencimento\s*(?:em|ate)?\s*((?:0?[1-9]|[12]\d|3[01])\s*[\/-]\s*(?:0[1-9]|1[0-2])\s*[\/-]\s*20\d{2})/,
    /valido\s*ate\s*((?:0?[1-9]|[12]\d|3[01])\s*[\/-]\s*(?:0[1-9]|1[0-2])\s*[\/-]\s*20\d{2})/,
    /ate\s*((?:0?[1-9]|[12]\d|3[01])\s*[\/-]\s*(?:0[1-9]|1[0-2])\s*[\/-]\s*20\d{2})/
  ];
  for (const rg of tries) {
    const m = s.match(rg);
    const d = dateFrom(m?.[1] || "");
    if (d) return d;
  }
  return null;
}
function parseIssueDate(text) {
  if (!text) return null;
  const s = normalizeText(text);
  // Matches "emitido em 20/08/2026", "emitido em: 20/08/2026", "emitido em 20 / 08 / 2026"
  const m = s.match(/emitido\s*em\s*[:\.]?\s*((?:0?[1-9]|[12]\d|3[01])\s*[\/-]\s*(0[1-9]|1[0-2])\s*[\/-]\s*(20\d{2}))/);
  if (m && m[1]) {
    const d = String(m[1]).match(/(0?[1-9]|[12]\d|3[01])\s*[\/-]\s*(0[1-9]|1[0-2])\s*[\/-]\s*(20\d{2})/);
    if (d) { const dd = String(d[1]).padStart(2, '0'); return `${d[3]}-${d[2]}-${dd}`; }
  }
  return null;
}
function parseExerciseYear(text) {
  if (!text) return null;
  const s = normalizeText(text);
  // Look for "exercicio" followed by a year
  const m = s.match(/exercicio[^0-9]*?(20\d{2})/);
  if (m) return Number(m[1]);
  // Fallback: first standalone 20xx year present
  const m2 = s.match(/\b(20\d{2})\b/);
  if (m2) return Number(m2[1]);
  return null;
}
function endOfExerciseValidity(year) {
  const y = Number(year);
  if (!y || y < 1900) return null;
  return `${y + 1}-10-31`;
}
function addDays(baseDateStr, days) {
  try {
    const [y, m, d] = String(baseDateStr).split("-").map(Number);
    const dt = new Date(y, (m - 1), d);
    dt.setDate(dt.getDate() + Number(days));
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  } catch {
    return null;
  }
}
function computeExpiry({ type, filename, uploadedAt }) {
  const uploadedDate = uploadedAt ? new Date(uploadedAt) : new Date();
  const upY = uploadedDate.getFullYear();
  const upM = String(uploadedDate.getMonth() + 1).padStart(2, "0");
  const upD = String(uploadedDate.getDate()).padStart(2, "0");
  const fallbackOneYear = `${upY + 1}-${upM}-${upD}`;
  const parsed = parseDateFromText(filename);
  if (parsed) return parsed;
  if (String(type) === "documento") {
    const yr = parseExerciseYear(filename);
    if (yr) {
      const end = endOfExerciseValidity(yr);
      if (end) return end;
    }
  }
  if (String(type) === "tacografo_certificado") return fallbackOneYear;
  return null;
}
function computeExpiryStatus(expiryDate) {
  if (!expiryDate) return { status: "unknown", days: null };
  try {
    const [y, m, d] = String(expiryDate).split("-").map(Number);
    const exp = new Date(y, (m - 1), d);
    const now = new Date();
    const diffMs = exp.getTime() - now.getTime();
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (days < 0) return { status: "expired", days };
    if (days <= 30) return { status: "expiring", days };
    return { status: "valid", days };
  } catch {
    return { status: "unknown", days: null };
  }
}

app.post("/api/documentos/upload", upload.single("file"), async (req, res) => {
  try {
    const truck_id = Number(req.body.truck_id);
    const type = String(req.body.type || "documento");
    let expiry_date = req.body.expiry_date || null;
    if (!truck_id || !req.file) return res.status(400).json({ error: "truck_id e arquivo são obrigatórios" });
    const filename = req.file.filename;
    const mime = (req.file.mimetype || "").toLowerCase();
    const size = req.file.size || null;
    const r = await pool.query(
      "INSERT INTO truck_documents (truck_id, type, filename, mime, size, expiry_date) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
      [truck_id, type, filename, mime, size, expiry_date]
    );
    const row = r.rows[0];
    const url = `/uploads/trucks/${truck_id}/${filename}`;
    // Auto-infer expiry if not provided
    if (!row.expiry_date) {
      const filePath = path.join(uploadsRoot, "trucks", String(truck_id), filename);
      let inferred = computeExpiry({ type, filename, uploadedAt: new Date() });
      try {
        const data = await pdfParse(fs.readFileSync(filePath));
        const text = data?.text || "";
        const byValidity = parseValidityDate(text);
        const exYear = parseExerciseYear(text);
        const exEnd = exYear ? endOfExerciseValidity(exYear) : null;
        inferred = byValidity || (String(type) === "documento" ? (exEnd || inferred) : inferred);
      } catch {}
      if (inferred) {
        const u = await pool.query("UPDATE truck_documents SET expiry_date=$1 WHERE id=$2 RETURNING *", [inferred, row.id]);
        const updated = u.rows[0] || row;
        const statusObj = computeExpiryStatus(updated.expiry_date);
        return res.json({ ...updated, url, expiry_status: statusObj.status, days_to_expiry: statusObj.days });
      }
    }
    const { status, days } = computeExpiryStatus(row.expiry_date);
    res.json({ ...row, url, expiry_status: status, days_to_expiry: days });
  } catch (e) {
    console.error("Upload error", e);
    res.status(500).json({ error: "Falha no upload" });
  }
});

// List documents by truck
app.get("/api/caminhoes/:id/documentos", async (req, res) => {
  const truck_id = Number(req.params.id);
  const r = await pool.query("SELECT * FROM truck_documents WHERE truck_id=$1 ORDER BY uploaded_at DESC", [truck_id]);
  const rows = r.rows.map((row) => {
    const url = `/uploads/trucks/${truck_id}/${row.filename}`;
    const { status, days } = computeExpiryStatus(row.expiry_date);
    return { ...row, url, expiry_status: status, days_to_expiry: days };
  });
  res.json(rows);
});

// Update document (expiry_date only)
app.put("/api/documentos/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { expiry_date } = req.body || {};
    const r0 = await pool.query("SELECT * FROM truck_documents WHERE id=$1", [id]);
    const before = r0.rows[0];
    if (!before) return res.status(404).json({ error: "Not found" });
    const r = await pool.query("UPDATE truck_documents SET expiry_date=$1 WHERE id=$2 RETURNING *", [expiry_date || null, id]);
    const row = r.rows[0];
    const url = `/uploads/trucks/${row.truck_id}/${row.filename}`;
    res.json({ ...row, url });
  } catch (e) {
    console.error("Update document error", e);
    res.status(500).json({ error: "Falha ao atualizar documento" });
  }
});

// Delete document
app.delete("/api/documentos/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const r0 = await pool.query("SELECT * FROM truck_documents WHERE id=$1", [id]);
    const row = r0.rows[0];
    if (!row) return res.status(404).json({ error: "Not found" });
    const filePath = path.join(uploadsRoot, "trucks", String(row.truck_id), row.filename);
    try { fs.unlinkSync(filePath); } catch {}
    await pool.query("DELETE FROM truck_documents WHERE id=$1", [id]);
    res.json({ ok: true });
  } catch (e) {
    console.error("Delete document error", e);
    res.status(500).json({ error: "Falha ao excluir documento" });
  }
});

// AI extraction endpoint
app.post("/api/ai/extract-document", upload.single('file'), async (req, res) => {
  try {
    const { id, filePath: directPath } = req.body || {};
    let filePath = directPath || null;
    let mime = null;
    let type = req.body.type || null;

    // 1. If file uploaded in this request (Stateless mode)
    if (req.file) {
      filePath = req.file.path;
      mime = req.file.mimetype;
    } 
    // 2. If id provided (Stateful mode - existing file)
    else if (id && !filePath) {
      const r0 = await pool.query("SELECT * FROM truck_documents WHERE id=$1", [Number(id)]);
      const row = r0.rows[0];
      if (!row) return res.status(404).json({ error: "Documento não encontrado" });
      filePath = path.join(uploadsRoot, "trucks", String(row.truck_id), row.filename);
      mime = row.mime || null;
      type = type || row.type || null;
    }

    if (!filePath) return res.status(400).json({ error: "Informe arquivo (upload), id do documento ou filePath" });
    
    const out = await extractDocument({ filePath, mime, type });
    
    // Cleanup temp file if it was a stateless upload
    if (req.file) {
      try { fs.unlinkSync(filePath); } catch {}
    }

    res.json(out);
  } catch (e) {
    console.error("AI extract error", e);
    res.status(500).json({ error: "Falha na extração inteligente" });
  }
});

// Serve frontend static files
app.use(express.static(path.join(__dirname, "../frontend/dist")));

// Handle SPA routing - return index.html for any unknown route
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/dist/index.html"));
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});
