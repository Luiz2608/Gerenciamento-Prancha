-- Script completo de migração para Supabase / PostgreSQL
-- Pode ser executado de forma idempotente no SQL Editor do Supabase.

-- Motoristas
ALTER TABLE motoristas ADD COLUMN IF NOT EXISTS cnh_number text;
ALTER TABLE motoristas ADD COLUMN IF NOT EXISTS salary_base numeric DEFAULT 0;
ALTER TABLE motoristas ADD COLUMN IF NOT EXISTS charges_percent numeric DEFAULT 0;
ALTER TABLE motoristas ADD COLUMN IF NOT EXISTS daily_cost numeric DEFAULT 0;

-- Caminhões
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS vehicle_value numeric DEFAULT 0;
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS residual_value numeric DEFAULT 0;
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS useful_life_km numeric DEFAULT 1000000;
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS avg_consumption numeric DEFAULT 2.5;
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS annual_maintenance numeric DEFAULT 0;
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS annual_insurance numeric DEFAULT 0;
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS annual_taxes numeric DEFAULT 0;
ALTER TABLE caminhoes ADD COLUMN IF NOT EXISTS annual_km numeric DEFAULT 120000;

-- Pranchas / Reboques
ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS plate text;
ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS chassis text;
ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS fleet text;
ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS conjunto text;
ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS is_set boolean DEFAULT false;
ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS asset_number2 text;
ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS plate2 text;
ALTER TABLE pranchas ADD COLUMN IF NOT EXISTS chassis2 text;

-- Viagens (Custos e Detalhes)
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS end_date text;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS tolls numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS freight_value numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS other_costs numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS maintenance_cost numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS driver_daily numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS cargo_qty text;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS trip_type text DEFAULT 'one_way';
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS origin text;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS requester text;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS service_type text;

-- Viagens (Planejamento)
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_km numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_duration text;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_fuel_liters numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_toll_cost numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_driver_cost numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_maintenance numeric DEFAULT 0;
ALTER TABLE viagens ADD COLUMN IF NOT EXISTS planned_total_cost numeric DEFAULT 0;
