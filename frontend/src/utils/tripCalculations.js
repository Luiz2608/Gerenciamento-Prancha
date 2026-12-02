import { normalizeDateBR, toNumber } from "./formatters.js";

export function calcTripTotalCost(trip) {
  if (!trip) return 0;
  const fuel = toNumber(trip.fuel_liters) * toNumber(trip.fuel_price);
  const tolls = toNumber(trip.tolls);
  const maintenance = toNumber(trip.maintenance_cost);
  const driverDaily = toNumber(trip.driver_daily);
  const other = toNumber(trip.other_costs);
  return fuel + tolls + maintenance + driverDaily + other;
}

export function calcTripDurationText(d1, t1, d2, t2) {
  if (!d1 || !t1 || !t2) return "-";
  const finalD2 = d2 || d1;

  const parseDate = (d, t) => {
    if (!d || !t) return null;
    const datePart = String(d).includes("T") ? String(d).split("T")[0] : String(d);
    let dateObj = null;
    if (datePart.includes("-")) {
      const [y, m, day] = datePart.split("-").map(Number);
      dateObj = new Date(y, m - 1, day);
    } else if (datePart.includes("/")) {
      const full = normalizeDateBR(datePart);
      if (!full) return null;
      const [day, m, y] = full.split("/").map(Number);
      dateObj = new Date(y, m - 1, day);
    } else {
      return null;
    }
    const [h, min] = String(t).split(":").map(Number);
    dateObj.setHours(h || 0, min || 0, 0, 0);
    return dateObj;
  };

  const start = parseDate(d1, t1);
  const end = parseDate(finalD2, t2);
  if (!start || !end) return "-";

  // Handle overnight single-day trip when end_date wasn't explicitly changed
  if ((!d2 || d2 === d1) && end < start) {
    end.setDate(end.getDate() + 1);
  }

  const diffMs = end - start;
  if (diffMs < 0) return "-";
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
}

export function calcPredictedArrival(form, selectedRoute, routePreview) {
  if (!form?.date || !form?.start_time) return null;
  const full = normalizeDateBR(form.date);
  if (!full) return null;
  const [day, month, year] = full.split("/").map(Number);
  const timeParts = String(form.start_time).split(":");
  if (timeParts.length !== 2) return null;
  const [hour, minute] = timeParts.map(Number);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;

  const start = new Date(year, month - 1, day, hour, minute);
  const multiplier = form.trip_type === "round_trip" ? 2 : 1;

  let durationMins = 0;
  if (selectedRoute?.durationMinutes) {
    durationMins = Number(selectedRoute.durationMinutes) * multiplier;
  } else if (routePreview?.durationMinutes) {
    durationMins = Number(routePreview.durationMinutes) * multiplier;
  } else if (form.planned_duration) {
    const hMatch = String(form.planned_duration).match(/(\d+)h/);
    const mMatch = String(form.planned_duration).match(/(\d+)m/);
    if (hMatch) durationMins += parseInt(hMatch[1], 10) * 60;
    if (mMatch) durationMins += parseInt(mMatch[1], 10);
  }

  if (durationMins <= 0) return null;

  const safetyMargin = 1.2;
  const arrival = new Date(start.getTime() + durationMins * safetyMargin * 60000);
  const arrDay = String(arrival.getDate()).padStart(2, "0");
  const arrMonth = String(arrival.getMonth() + 1).padStart(2, "0");
  const arrYear = arrival.getFullYear();
  const arrHour = String(arrival.getHours()).padStart(2, "0");
  const arrMin = String(arrival.getMinutes()).padStart(2, "0");
  return {
    full: `${arrDay}/${arrMonth}/${arrYear} ${arrHour}:${arrMin}`,
    date: `${arrDay}/${arrMonth}/${arrYear}`,
    time: `${arrHour}:${arrMin}`,
  };
}

export function calcTripFinancials(form, truck, driver) {
  if (!truck || !driver) return null;

  const dist = toNumber(form.km_trip);
  const revenue = toNumber(form.freight_value);

  const fuelCost = toNumber(form.fuel_liters) * toNumber(form.fuel_price);
  const tolls = toNumber(form.tolls);
  const other = toNumber(form.other_costs);
  const maintenanceVariable = toNumber(form.maintenance_cost);
  const driverVariable = toNumber(form.driver_daily);

  const truckValue = toNumber(truck.vehicle_value);
  const residual = toNumber(truck.residual_value);
  const usefulLife = toNumber(truck.useful_life_km, 1000000) || 1000000;
  const depreciationPerKm = Math.max(0, (truckValue - residual) / usefulLife);

  const annualFixed =
    toNumber(truck.annual_insurance) +
    toNumber(truck.annual_taxes) +
    toNumber(truck.annual_maintenance);
  const annualKm = toNumber(truck.annual_km, 120000) || 120000;
  const fixedPerKm = annualFixed / annualKm;
  const truckFixedCost = (depreciationPerKm + fixedPerKm) * dist;

  let days = 1;
  if (form.date && form.end_date) {
    const startNorm = normalizeDateBR(form.date);
    const endNorm = normalizeDateBR(form.end_date);
    if (startNorm && endNorm) {
      const [sd, sm, sy] = startNorm.split("/").map(Number);
      const [ed, em, ey] = endNorm.split("/").map(Number);
      const diffDays = Math.round((new Date(ey, em - 1, ed) - new Date(sy, sm - 1, sd)) / 86400000) + 1;
      if (diffDays > 0) days = diffDays;
    }
  }

  const driverDailySalary = toNumber(driver.daily_cost);
  const driverFixedCost = driverDailySalary * days;

  const totalVariable = fuelCost + tolls + other + maintenanceVariable + driverVariable;
  const totalFixed = truckFixedCost + driverFixedCost;
  const totalCost = totalVariable + totalFixed;
  const profit = revenue - totalCost;
  const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
  const costPerKm = dist > 0 ? totalCost / dist : 0;

  return {
    revenue,
    totalVariable,
    totalFixed,
    totalCost,
    profit,
    margin,
    costPerKm,
    days,
    details: {
      fuel: fuelCost,
      tolls,
      driver: driverVariable + driverFixedCost,
      truck: truckFixedCost + maintenanceVariable,
      other,
    },
  };
}
