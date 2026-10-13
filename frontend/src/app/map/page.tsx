"use client";

import React, { useState, useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  MapPin,
  Search,
  Layers,
  Clock,
  Compass,
  Navigation,
  Info,
  ShieldAlert,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api, MapStation, GeospatialRiskZone } from "@/lib/api";

export default function MapPage() {
  const { t } = useLanguage();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);

  const [stations, setStations] = useState<MapStation[]>([]);
  const [riskZones, setRiskZones] = useState<GeospatialRiskZone[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedStation, setSelectedStation] = useState<MapStation | null>(null);
  const [timeHorizon, setTimeHorizon] = useState<number>(0); // 0 = Now, 1 = +1h, 3 = +3h, 6 = +6h, 24 = +24h
  const [showRiskZones, setShowRiskZones] = useState<boolean>(true);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  // Load data
  useEffect(() => {
    Promise.all([api.getMapStations(), api.getRiskZones()])
      .then(([stationsData, riskData]) => {
        setStations(stationsData);
        setRiskZones(riskData);
      })
      .catch((err) => console.error("Error loading map assets", err));
  }, []);

  // Initialize MapLibre
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    // Use a clean free open vector style (CartoDB Dark Matter)
    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
      center: [77.5946, 12.9716], // Bengaluru center
      zoom: 11,
      attributionControl: false,
    });

    map.current.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");

    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Render station markers
  useEffect(() => {
    if (!map.current || stations.length === 0) return;

    // Clear previous markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    stations.forEach((st) => {
      // Simulate forecast shift for visualization if horizon > 0
      let displayAQI = st.aqi;
      if (timeHorizon === 1) displayAQI = Math.round(st.aqi * 1.05);
      else if (timeHorizon === 3) displayAQI = Math.round(st.aqi * 1.12);
      else if (timeHorizon === 6) displayAQI = Math.round(st.aqi * 0.94);
      else if (timeHorizon === 24) displayAQI = Math.round(st.aqi * 1.08);

      // Create custom DOM marker
      const el = document.createElement("div");
      el.className = "flex flex-col items-center cursor-pointer group";

      const pin = document.createElement("div");
      pin.style.backgroundColor = st.color;
      pin.className =
        "w-9 h-9 rounded-full flex items-center justify-center text-slate-950 font-black text-xs shadow-lg shadow-black/60 border-2 border-white/80 group-hover:scale-110 transition-transform";
      pin.innerText = displayAQI.toString();

      const label = document.createElement("div");
      label.className =
        "text-[10px] font-semibold text-slate-200 bg-slate-900/90 px-1.5 py-0.5 rounded border border-slate-700 mt-1 whitespace-nowrap shadow";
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
  }, [stations, timeHorizon]);

  const filteredStations = stations.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="flex items-center space-x-1">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t.map.timeHorizon}</span>
              </span>
              <span className="text-emerald-400 font-bold">
                {timeHorizon === 0 ? "Now" : `+${timeHorizon} Hours Ahead`}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 1, 3, 6, 24].map((h) => (
                <button
                  key={h}
                  onClick={() => setTimeHorizon(h)}
                  className={`py-1.5 text-[11px] rounded-lg font-medium transition-colors ${
                    timeHorizon === h
                      ? "bg-emerald-600 text-white font-bold shadow"
                      : "bg-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {h === 0 ? "Now" : `+${h}h`}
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
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Monitoring Stations ({filteredStations.length})
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {filteredStations.map((st) => (
                <div
                  key={st.id}
                  onClick={() => {
                    setSelectedStation(st);
                    map.current?.flyTo({ center: [st.longitude, st.latitude], zoom: 13 });
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                    selectedStation?.id === st.id
                      ? "bg-slate-800 border-emerald-500"
                      : "bg-slate-800/40 border-slate-700/50 hover:bg-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white truncate max-w-[170px]">
                      {st.name.split(",")[0]}
                    </span>
                    <span
                      style={{ backgroundColor: st.color }}
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold text-slate-950"
                    >
                      {st.aqi} AQI
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                    <span>{st.aqi_category}</span>
                    <span>PM2.5: {st.pm25 || "--"}</span>
                  </div>
                </div>
              ))}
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
        {selectedStation && (
          <div className="absolute top-6 left-6 max-w-sm w-full bg-slate-900/95 border border-slate-700/80 rounded-2xl p-5 shadow-2xl backdrop-blur-md z-20">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
              <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider">
                Station Telemetry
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
                <div className="text-2xl font-black text-white">{selectedStation.aqi} AQI</div>
                <div className="text-xs font-semibold text-emerald-400">
                  {selectedStation.aqi_category}
                </div>
              </div>
              <div className="text-right text-xs text-slate-400">
                <div>PM2.5: <span className="font-bold text-white">{selectedStation.pm25}</span></div>
                <div>PM10: <span className="font-bold text-white">{selectedStation.pm10}</span></div>
              </div>
            </div>

            <div className="text-[11px] text-slate-400">
              Prominent Pollutant: <span className="text-slate-200 font-semibold">{selectedStation.prominent_pollutant}</span>
            </div>
          </div>
        )}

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
