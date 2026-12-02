import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Drivers from "./pages/Drivers.jsx";
import Trips from "./pages/Trips.jsx";
import FleetTrucks from "./pages/FleetTrucks.jsx";
import FleetPranchas from "./pages/FleetPranchas.jsx";
import Costs from "./pages/Costs.jsx";
import MainLayout from "./layouts/MainLayout.jsx";
import ExportarDados from "./pages/ExportarDados.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Documents from "./pages/Documents.jsx";
import Admin from "./pages/Admin.jsx";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/viagens" element={<Trips />} />
            <Route path="/motoristas" element={<Drivers />} />
            <Route path="/frota/caminhoes" element={<FleetTrucks />} />
            <Route path="/frota/pranchas" element={<FleetPranchas />} />
            <Route path="/custos" element={<Costs />} />
            <Route path="/documentos" element={<Documents />} />
            <Route path="/exportar" element={<ExportarDados />} />
            <Route path="/configuracoes" element={<Admin />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </HashRouter>
  );
}
