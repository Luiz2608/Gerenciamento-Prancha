import { useEffect, useRef, useState } from "react";
import { Map, Route, X } from "lucide-react";

export default function RouteViewer({
  isOpen,
  onClose,
  routeData,
  inline = false,
  onRouteSelect,
  isLoading = false,
}) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const routeLayersRef = useRef([]);
  const [activeRouteIndex, setActiveRouteIndex] = useState(0);

  useEffect(() => {
    setActiveRouteIndex(0);
  }, [routeData]);

  useEffect(() => {
    if ((!isOpen && !inline) || !mapRef.current) return;
    if (mapInstanceRef.current) return;

    const L = window.L;
    if (!L) return;

    try {
      const map = L.map(mapRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([-17.8136, -50.5969], 13);

      L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(map);

      mapInstanceRef.current = map;

      const forceResize = () => {
        if (map && map._container) map.invalidateSize();
      };

      [50, 200, 500].forEach((ms) => setTimeout(forceResize, ms));
      const resizeObserver = new ResizeObserver(forceResize);
      resizeObserver.observe(mapRef.current);
      map._resizeObserver = resizeObserver;
    } catch (err) {
      console.error("Error initializing map:", err);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current._resizeObserver?.disconnect();
        try {
          mapInstanceRef.current.remove();
        } catch {}
        mapInstanceRef.current = null;
        routeLayersRef.current = [];
      }
    };
  }, [isOpen, inline]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !routeData) return;

    const L = window.L;
    if (routeLayersRef.current.length) {
      routeLayersRef.current.forEach((l) => {
        try {
          map.removeLayer(l);
        } catch {}
      });
      routeLayersRef.current = [];
    }

    const routes = routeData.alternatives || [routeData];
    routes.forEach((route, index) => {
      if (!route.geometry) return;
      const isActive = index === activeRouteIndex;
      try {
        const layer = L.geoJSON(route.geometry, {
          style: {
            color: isActive ? "#2563eb" : "#94a3b8",
            weight: isActive ? 5 : 4,
            opacity: isActive ? 0.85 : 0.45,
          },
        }).addTo(map);

        if (isActive) {
          layer.bringToFront();
          setTimeout(() => {
            try {
              if (map && map._container) {
                map.fitBounds(layer.getBounds(), { padding: [24, 24] });
                map.invalidateSize();
              }
            } catch {}
          }, 100);
        }

        layer.on("click", () => handleRouteClick(index, route));
        routeLayersRef.current.push(layer);
      } catch (e) {
        console.error("Error drawing route layer:", e);
      }
    });

    if (routeData.waypoints) {
      routeData.waypoints.forEach((wp, i) => {
        const [lon, lat] = wp.location;
        try {
          const m = L.marker([lat, lon])
            .bindPopup(i === 0 ? "Origem" : "Destino")
            .addTo(map);
          routeLayersRef.current.push(m);
        } catch {}
      });
    }

    setTimeout(() => map?.invalidateSize(), 60);
  }, [routeData, activeRouteIndex, isOpen, inline]);

  const handleRouteClick = (index, route) => {
    setActiveRouteIndex(index);
    onRouteSelect?.(route);
  };

  if (!isOpen && !inline) return null;

  const routes = routeData?.alternatives || (routeData ? [routeData] : []);
  const activeRoute = routes[activeRouteIndex] || routeData;

  const Controls = () => (
    <div className="absolute top-2.5 right-2.5 z-[400] flex flex-col gap-1.5 max-w-[200px]">
      {routes.length > 1 &&
        routes.map((r, idx) => (
          <button
            type="button"
            key={idx}
            onClick={(e) => {
              e.stopPropagation();
              handleRouteClick(idx, r);
            }}
            className={`text-xs px-2.5 py-2 rounded-xl shadow-md text-left transition-all border ${
              activeRouteIndex === idx
                ? "bg-blue-600 text-white border-blue-500"
                : "bg-white/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
            }`}
          >
            <div className="font-bold truncate">{r.summary || `Rota ${idx + 1}`}</div>
            <div className="opacity-90">
              {r.distanceKm} km • {Math.floor(r.durationMinutes / 60)}h {r.durationMinutes % 60}m
            </div>
          </button>
        ))}
    </div>
  );

  const MapBody = (
    <div className="w-full h-full relative bg-slate-100 dark:bg-slate-950">
      <div ref={mapRef} className="absolute inset-0 z-0" />
      <Controls />
      {isLoading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-2.5">
            <div className="w-8 h-8 border-[3px] border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-slate-500 dark:text-slate-300 text-xs font-medium">Carregando rota no mapa...</span>
          </div>
        </div>
      )}
      {!activeRoute?.geometry && !isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100/85 dark:bg-slate-900/85 backdrop-blur-xs">
          <div className="text-center p-4">
            <Map className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Mapa indisponível para esta rota
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              A distância e duração podem ser informadas manualmente
            </p>
          </div>
        </div>
      )}
    </div>
  );

  if (inline) return MapBody;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 animate-fade">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-5xl flex flex-col h-[80vh] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 flex items-center justify-center">
              <Route className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Rota Calculada</h3>
              <div className="text-xs text-slate-500 flex gap-3 mt-0.5">
                <span>
                  Distância: <strong>{activeRoute?.distanceKm} km</strong>
                </span>
                <span>
                  Duração Est.:{" "}
                  <strong>
                    {Math.floor((activeRoute?.durationMinutes || 0) / 60)}h {(activeRoute?.durationMinutes || 0) % 60}m
                  </strong>
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 relative">{MapBody}</div>
      </div>
    </div>
  );
}
