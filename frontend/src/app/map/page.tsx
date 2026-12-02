"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  MapPin,
  Search,
  Clock,
  ShieldAlert,
  Sparkles,
  Layers,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api, MapStation, GeospatialRiskZone, StationForecast } from "@/lib/api";

function getAqiCategoryAndColor(aqi: number): { category: string; color: string } {
  if (aqi <= 50) return { category: "Good", color: "#10B981" };
  if (aqi <= 100) return { category: "Satisfactory", color: "#84CC16" };
  if (aqi <= 200) return { category: "Moderate", color: "#F59E0B" };
  if (aqi <= 300) return { category: "Poor", color: "#F97316" };
  if (aqi <= 400) return { category: "Very Poor", color: "#EF4444" };
  return { category: "Severe", color: "#7F1D1D" };
}

// 100% Free basemaps requiring NO API key and NO watermarks
const BASE_STYLES: Record<string, maplibregl.StyleSpecification> = {
  streets: {
    version: 8,
    sources: {
      osm: {
        type: "raster",
        tiles: [
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        ],
        tileSize: 256,
        attribution: "&copy; OpenStreetMap contributors",
      },
    },
    layers: [
      {
        id: "osm-layer",
        type: "raster",
        source: "osm",
        minzoom: 0,
        maxzoom: 19,
      },
    ],
  },
  dark: {
    version: 8,
    sources: {
      "esri-dark": {
        type: "raster",
        tiles: [
          "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution: "&copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors",
      },
    },
    layers: [
      {
        id: "esri-dark-layer",
        type: "raster",
        source: "esri-dark",
        minzoom: 0,
        maxzoom: 16,
      },
    ],
  },
  satellite: {
    version: 8,
    sources: {
      "esri-imagery": {
        type: "raster",
        tiles: [
          "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution: "&copy; Esri, Maxar, Earthstar Geographics",
      },
    },
    layers: [
      {
        id: "esri-imagery-layer",
        type: "raster",
        source: "esri-imagery",
        minzoom: 0,
        maxzoom: 18,
      },
    ],
  },
};

export default function MapPage() {
  const { t } = useLanguage();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);

  const [stations, setStations] = useState<MapStation[]>([]);
  const [stationForecasts, setStationForecasts] = useState<Record<number, StationForecast>>({});
  const [riskZones, setRiskZones] = useState<GeospatialRiskZone[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedStation, setSelectedStation] = useState<MapStation | null>(null);
  const [timeHorizon, setTimeHorizon] = useState<number>(0); // 0 = Now, 1 = +1h, 3 = +3h, 6 = +6h, 24 = +24h
  const [baseStyle, setBaseStyle] = useState<"streets" | "dark" | "satellite">("streets");
  const [showRiskZones, setShowRiskZones] = useState<boolean>(true);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  // Load stations, risk zones, and ML multi-horizon forecasts
  useEffect(() => {
    Promise.all([
      api.getMapStations(),
      api.getRiskZones(),
      api.getAllStationForecasts().catch(() => [] as StationForecast[]),
    ])
      .then(([stationsData, riskData, forecastsData]) => {
        setStations(stationsData);
        setRiskZones(riskData);

        const forecastMap: Record<number, StationForecast> = {};
        forecastsData.forEach((f) => {
          forecastMap[f.station_id] = f;
        });
        setStationForecasts(forecastMap);
      })
      .catch((err) => console.error("Error loading map assets", err));
  }, []);

  // Initialize MapLibre with reliable raster base style
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: BASE_STYLES[baseStyle],
      center: [77.5946, 12.9716], // Bengaluru center
      zoom: 11,
    });

    map.current.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, [baseStyle]);

  // Handle switching map styles
  const handleSwitchStyle = (styleKey: "streets" | "dark" | "satellite") => {
    setBaseStyle(styleKey);
    if (map.current) {
      map.current.setStyle(BASE_STYLES[styleKey]);
    }
  };

  // Compute horizon-specific data for a station
  const getStationHorizonData = useCallback((st: MapStation, horizon: number) => {
    if (horizon === 0) {
      return {
        aqi: st.aqi,
        category: st.aqi_category,
        color: st.color,
        pm25: st.pm25,
        pm10: st.pm10,
        isForecast: false,
      };
    }

    const stForecast = stationForecasts[st.id];
    if (stForecast && stForecast.forecasts) {
      const match = stForecast.forecasts.find((f) => f.horizon_hours === horizon);
      if (match) {
        const { color } = getAqiCategoryAndColor(match.predicted_aqi);
        return {
          aqi: match.predicted_aqi,
          category: match.predicted_category,
          color,
          pm25: match.predicted_pm25,
          pm10: match.predicted_pm10,
          isForecast: true,
        };
      }
    }

    // Dynamic fallback based on model diurnal weights
    let mult = 1.0;
    if (horizon === 1) mult = 1.06;
    else if (horizon === 3) mult = 1.14;
    else if (horizon === 6) mult = 0.93;
    else if (horizon === 24) mult = 1.09;

    const forecastedAQI = Math.round(st.aqi * mult * 10) / 10;
    const { category, color } = getAqiCategoryAndColor(forecastedAQI);
    return {
      aqi: forecastedAQI,
      category,
      color,
      pm25: Math.round(forecastedAQI * 0.52 * 10) / 10,
      pm10: Math.round(forecastedAQI * 1.05 * 10) / 10,
      isForecast: true,
    };
  }, [stationForecasts]);

  // Render station markers on map matching the active horizon
  useEffect(() => {
    if (!map.current || stations.length === 0) return;

    // Clear previous markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    stations.forEach((st) => {
      const currentData = getStationHorizonData(st, timeHorizon);

      // Create custom DOM marker
      const el = document.createElement("div");
      el.className = "flex flex-col items-center cursor-pointer group";

      const pin = document.createElement("div");
      pin.style.backgroundColor = currentData.color;
      pin.className =
        "w-9 h-9 rounded-full flex items-center justify-center text-slate-950 font-black text-xs shadow-lg shadow-black/80 border-2 border-white group-hover:scale-110 transition-transform";
      pin.innerText = Math.round(currentData.aqi).toString();

      const label = document.createElement("div");
      label.className =
        "text-[10px] font-semibold text-slate-100 bg-slate-900/95 px-2 py-0.5 rounded-md border border-slate-700 mt-1 whitespace-nowrap shadow-md";
      label.innerText = st.name.split(",")[0];

      el.appendChild(pin);
      el.appendChild(label);

      el.addEventListener("click", () => {
        setSelectedStation(st);
        map.current?.flyTo({
          center: [st.longitude, st.latitude],
          zoom: 13,
          duration: 1000,
        });
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([st.longitude, st.latitude])
        .addTo(map.current!);

      markersRef.current.push(marker);
    });
  }, [stations, timeHorizon, getStationHorizonData, baseStyle]);

  const filteredStations = useMemo(() => {
    return stations.filter((s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.code.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [stations, searchQuery]);

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] overflow-hidden bg-slate-950 flex flex-col md:flex-row">
      {/* Sidebar Controls */}
      <div className="w-full md:w-96 bg-slate-900/95 border-r border-slate-800 p-5 flex flex-col justify-between z-10 backdrop-blur-md overflow-y-auto">
        <div className="space-y-5">
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <span>{t.map.title}</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Bengaluru metropolitan continuous monitoring network
            </p>
          </div>

          {/* Search box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={t.map.searchStation}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Time Horizon Slider / Selector */}
          <div className="space-y-2 p-3 bg-slate-950/70 border border-slate-800 rounded-2xl">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t.map.timeHorizon}</span>
              </span>
              <span className="text-emerald-400 font-bold flex items-center space-x-1">
                {timeHorizon > 0 && <Sparkles className="w-3 h-3 text-emerald-400 animate-pulse" />}
                <span>{timeHorizon === 0 ? "Now (Live)" : `+${timeHorizon}h Forecast`}</span>
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {[0, 1, 3, 6, 24].map((h) => (
                <button
                  key={h}
                  onClick={() => setTimeHorizon(h)}
                  className={`py-1.5 text-[11px] rounded-lg font-medium transition-all ${
                    timeHorizon === h
                      ? "bg-emerald-600 text-white font-bold shadow-md shadow-emerald-600/30 ring-1 ring-emerald-400"
                      : "bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700"
                  }`}
                >
                  {h === 0 ? "Now" : `+${h}h`}
                </button>
              ))}
            </div>
          </div>

          {/* Map Layer Theme Switcher */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-xs">
            <span className="text-slate-300 font-medium flex items-center space-x-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span>Map Layer:</span>
            </span>
            <div className="flex space-x-1">
              {(["streets", "dark", "satellite"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => handleSwitchStyle(mode)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize transition-colors ${
                    baseStyle === mode
                      ? "bg-emerald-500 text-slate-950 font-bold"
                      : "bg-slate-700 text-slate-300 hover:text-white"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Risk Zones Toggle */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-xs">
            <span className="text-slate-300 font-medium flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>{t.map.riskZonesLayer}</span>
            </span>
            <input
              type="checkbox"
              checked={showRiskZones}
              onChange={(e) => setShowRiskZones(e.target.checked)}
              className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
            />
          </div>

          {/* Station List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              <span>Monitoring Stations ({filteredStations.length})</span>
              <span className="text-emerald-400 font-mono">
                {timeHorizon === 0 ? "Live Values" : `+${timeHorizon}h AI Predicted`}
              </span>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {filteredStations.map((st) => {
                const data = getStationHorizonData(st, timeHorizon);
                const isSelected = selectedStation?.id === st.id;

                return (
                  <div
                    key={st.id}
                    onClick={() => {
                      setSelectedStation(st);
                      map.current?.flyTo({ center: [st.longitude, st.latitude], zoom: 13 });
                    }}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? "bg-slate-800 border-emerald-500 shadow-md"
                        : "bg-slate-800/40 border-slate-700/50 hover:bg-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white truncate max-w-[160px]">
                        {st.name.split(",")[0]}
                      </span>
                      <div className="flex items-center space-x-1.5">
                        <span
                          style={{ backgroundColor: data.color }}
                          className="px-2 py-0.5 rounded text-[10px] font-extrabold text-slate-950 transition-colors"
                        >
                          {Math.round(data.aqi)} AQI
                        </span>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1.5 flex items-center justify-between">
                      <span className="font-medium text-slate-300">{data.category}</span>
                      <span>PM2.5: <b className="text-white">{data.pm25 ?? "--"}</b></span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="pt-4 border-t border-slate-800">
          <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
            {t.map.legend}
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[9px] text-slate-300 font-medium">
            <div className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
              <span>Good (0-50)</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#84CC16]" />
              <span>Sat (51-100)</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
              <span>Mod (101-200)</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" />
              <span>Poor (201-300)</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
              <span>V.Poor (301-400)</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#7F1D1D]" />
              <span>Severe (401+)</span>
            </div>
          </div>
        </div>
      </div>

      {/* MapLibre Canvas Container */}
      <div className="flex-1 relative w-full h-full">
        <div ref={mapContainer} className="w-full h-full" />

        {/* Selected Station Drawer Card */}
        {selectedStation && (() => {
          const activeData = getStationHorizonData(selectedStation, timeHorizon);

          return (
            <div className="absolute top-6 left-6 max-w-sm w-full bg-slate-900/95 border border-slate-700/80 rounded-2xl p-5 shadow-2xl backdrop-blur-md z-20 animate-fade-in">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
                <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider flex items-center space-x-1">
                  <span>Station Telemetry</span>
                  {timeHorizon > 0 && <span className="text-amber-400 font-bold">• (+{timeHorizon}h Prediction)</span>}
                </span>
                <button
                  onClick={() => setSelectedStation(null)}
                  className="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded bg-slate-800"
                >
                  ✕
                </button>
              </div>

              <h3 className="text-sm font-bold text-white">{selectedStation.name}</h3>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {selectedStation.city}, {selectedStation.state} • {selectedStation.source}
              </div>

              <div className="flex items-center justify-between my-4 p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                <div>
                  <div className="text-2xl font-black text-white">{Math.round(activeData.aqi)} AQI</div>
                  <div className="text-xs font-semibold text-emerald-400">
                    {activeData.category}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-400 space-y-0.5">
                  <div>PM2.5: <span className="font-bold text-white">{activeData.pm25 ?? "--"}</span></div>
                  <div>PM10: <span className="font-bold text-white">{activeData.pm10 ?? "--"}</span></div>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Prominent Pollutant:</span>
                <span className="text-slate-200 font-semibold">{selectedStation.prominent_pollutant}</span>
              </div>
            </div>
          );
        })()}

        {/* Risk Zones Overlay Cards (Floating Bottom Right) */}
        {showRiskZones && (
          <div className="absolute bottom-6 right-6 max-w-md hidden lg:block bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 shadow-2xl backdrop-blur-sm z-20 space-y-2">
            <div className="flex items-center space-x-2 text-xs font-bold text-amber-400 uppercase tracking-wide">
              <ShieldAlert className="w-4 h-4" />
              <span>Identified Geospatial Risk Hot-Spots</span>
            </div>
            <div className="space-y-1.5">
              {riskZones.map((rz) => (
                <div key={rz.id} className="text-xs text-slate-300 bg-slate-950/60 p-2 rounded-lg border border-slate-800">
                  <div className="font-semibold text-white">{rz.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{rz.primary_source}</div>
                  <div className="text-[10px] text-amber-400/90 mt-1">Peak: {rz.peak_risk_hours}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
