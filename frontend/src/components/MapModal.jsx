import { useEffect, useRef, useState } from "react";
import { Map, Maximize2, Minimize2, X, Search, Crosshair, MapPin, CheckCircle2, Edit3 } from "lucide-react";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

export default function MapModal({ isOpen, onClose, onSelect, initialAddress }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const [query, setQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showNicknameDialog, setShowNicknameDialog] = useState(false);
  const [nicknameValue, setNicknameValue] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    if (!mapInstanceRef.current && mapRef.current) {
      const L = window.L;
      if (!L) return;

      const map = L.map(mapRef.current).setView([-17.8136, -50.5969], 13);
      L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
      }).addTo(map);

      map.on("click", async (e) => {
        const { lat, lng } = e.latlng;
        updateMarker(lat, lng);
        setSelectedLocation({ lat, lon: lng, display_name: null });
        reverseGeocode(lat, lng);
      });

      mapInstanceRef.current = map;
    }

    setTimeout(() => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    }, 100);

    if (initialAddress && initialAddress.length > 3) {
      setQuery(initialAddress);
      searchLocation(initialAddress);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    const L = window.L;
    if (L) {
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: markerIcon2x,
        iconUrl: markerIcon,
        shadowUrl: markerShadow,
      });
    }
  }, []);

  const formatAddress = (address) => {
    if (!address) return "";
    const parts = [
      address.road || address.street,
      address.house_number,
      address.suburb || address.neighborhood,
      address.city || address.town || address.village || address.municipality,
      address.state,
    ];
    return parts.filter(Boolean).join(", ");
  };

  const updateMarker = (lat, lng) => {
    const L = window.L;
    if (!mapInstanceRef.current || !L) return;
    const defaultIcon = L.icon({
      iconUrl: markerIcon,
      iconRetinaUrl: markerIcon2x,
      shadowUrl: markerShadow,
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41],
    });
    if (markerRef.current) markerRef.current.remove();
    markerRef.current = L.marker([lat, lng], { icon: defaultIcon, draggable: true }).addTo(mapInstanceRef.current);
    markerRef.current.on("dragend", (event) => {
      const position = event.target.getLatLng();
      mapInstanceRef.current.panTo(position);
      reverseGeocode(position.lat, position.lng);
    });
    mapInstanceRef.current.panTo([lat, lng]);
  };

  const searchLocation = async (q, isRetry = false) => {
    if (!q) return;
    setLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&q=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (data && data.length > 0) {
        const first = data[0];
        const lat = parseFloat(first.lat);
        const lon = parseFloat(first.lon);
        updateMarker(lat, lon);
        const shortName = formatAddress(first.address) || first.display_name;
        setSelectedLocation({ lat, lon, display_name: shortName, full: first });
      } else if (!isRetry && q.includes(",")) {
        const parts = q.split(",");
        const fallbackQuery = parts.slice(1).join(",").trim();
        if (fallbackQuery.length > 3) {
          await searchLocation(fallbackQuery, true);
          return;
        }
      }
    } catch (e) {
      console.error("Geocoding error", e);
    } finally {
      if (!isRetry) setLoading(false);
    }
  };

  const reverseGeocode = async (lat, lon) => {
    setLoading(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
      const data = await res.json();
      if (data) {
        const shortName = formatAddress(data.address) || data.display_name;
        setSelectedLocation({ lat, lon, display_name: shortName, full: data });
      }
    } catch (e) {
      console.error("Reverse geocoding error", e);
    } finally {
      setLoading(false);
    }
  };

  const finalizeSelection = (nameOverride) => {
    let finalName = nameOverride;
    if (!finalName || finalName.trim() === "") {
      finalName = `Localização (${selectedLocation.lat.toFixed(5)}, ${selectedLocation.lon.toFixed(5)})`;
    }
    onSelect({ address: finalName, lat: selectedLocation.lat, lon: selectedLocation.lon });
    setShowNicknameDialog(false);
    onClose();
  };

  const handleConfirm = () => {
    if (!selectedLocation) {
      onClose();
      return;
    }
    const finalName = selectedLocation.display_name;
    const addr = selectedLocation.full?.address || {};
    const isSpecific =
      addr.road || addr.street || addr.house_number || addr.amenity || addr.building || addr.leisure || addr.tourism || addr.shop;
    const isGenericName =
      !finalName || (typeof finalName === "string" && (finalName.includes("Unnamed") || finalName.match(/^Localização \(-?\d/)));
    if (!isSpecific || isGenericName) {
      setNicknameValue(finalName && !finalName.match(/^Localização \(-?\d/) ? finalName : "");
      setShowNicknameDialog(true);
      return;
    }
    finalizeSelection(finalName);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        updateMarker(latitude, longitude);
        reverseGeocode(latitude, longitude);
        setLoading(false);
      },
      () => setLoading(false)
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm animate-fade ${
        isFullscreen ? "p-0" : "p-4"
      }`}
    >
      <div
        className={`bg-white dark:bg-slate-900 shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800 overflow-hidden transition-all duration-200 relative ${
          isFullscreen ? "w-screen h-screen rounded-none" : "w-full max-w-6xl h-[88vh] rounded-2xl"
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Map className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Selecionar Localização
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Busque um endereço ou clique diretamente no mapa
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(!isFullscreen);
                setTimeout(() => mapInstanceRef.current?.invalidateSize(), 250);
              }}
              className="btn-icon text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              title={isFullscreen ? "Sair da Tela Cheia" : "Tela Cheia"}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-icon text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/40 flex gap-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              className="input !pl-10"
              placeholder="Digite o endereço (Rua, Cidade, Estado...)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchLocation(query)}
            />
          </div>
          <button type="button" className="btn btn-primary" onClick={() => searchLocation(query)} disabled={loading}>
            {loading ? "Buscando..." : "Buscar"}
          </button>
          <button
            type="button"
            className="btn btn-secondary px-3"
            onClick={handleLocateMe}
            title="Minha Localização"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>

        {/* Map */}
        <div className="flex-1 relative bg-slate-100 dark:bg-slate-950">
          <div ref={mapRef} className="absolute inset-0 z-0" />
          {loading && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white dark:bg-slate-900 px-4 py-2 rounded-full shadow-lg z-[400] flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
              <span className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              Buscando localização...
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-3">
          <div className="flex-1 w-full">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Endereço Selecionado
            </div>
            <div className="text-xs sm:text-sm p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="truncate font-medium">
                {selectedLocation?.display_name || "Nenhum local selecionado. Clique no mapa ou busque acima."}
              </span>
            </div>
          </div>
          <div className="flex gap-2 w-full sm:w-auto shrink-0">
            <button type="button" className="btn btn-secondary flex-1 sm:flex-none" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-success flex-1 sm:flex-none px-6"
              onClick={handleConfirm}
              disabled={!selectedLocation}
            >
              <CheckCircle2 className="w-4 h-4" /> Confirmar
            </button>
          </div>
        </div>

        {/* Nickname Dialog */}
        {showNicknameDialog && (
          <div className="absolute inset-0 z-[1000] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 space-y-4 animate-scale">
              <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900 dark:text-white">
                <Edit3 className="w-4 h-4 text-blue-600" />
                Nomear Localização
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Este ponto não possui endereço específico. Dê um nome para facilitar a identificação (ex: Fazenda Santa Maria):
              </p>
              <input
                autoFocus
                className="input"
                value={nicknameValue}
                onChange={(e) => setNicknameValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && finalizeSelection(nicknameValue)}
                placeholder="Digite um nome..."
              />
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => finalizeSelection(null)}>
                  Usar Coordenadas
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => finalizeSelection(nicknameValue)}
                >
                  Salvar Nome
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
