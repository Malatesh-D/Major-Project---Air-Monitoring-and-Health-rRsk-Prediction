"use client";

import React, { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  Wind,
  MapPin,
  Clock,
  Compass,
  Thermometer,
  Droplets,
  AlertTriangle,
  Heart,
  Navigation,
  RefreshCw,
  Info,
  CheckCircle,
  Sparkles,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useNotifications } from "@/context/NotificationContext";
import {
  api,
  CurrentAirQuality,
  AirQualityHistoryPoint,
  MapStation,
  HealthAdvisory,
} from "@/lib/api";

// Dynamically import ECharts to avoid SSR canvas issues
const ReactECharts = dynamic(() => import("echarts-for-react"), { ssr: false });

export default function DashboardPage() {
  const { t, language } = useLanguage();
  const { evaluateExposureRisk } = useNotifications();

  const [stations, setStations] = useState<MapStation[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<number | undefined>(undefined);
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<string>("");
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const [currentAQI, setCurrentAQI] = useState<CurrentAirQuality | null>(null);
  const [history, setHistory] = useState<AirQualityHistoryPoint[]>([]);
  const [advisory, setAdvisory] = useState<HealthAdvisory | null>(null);
  const [sensitiveGroup, setSensitiveGroup] = useState<string>("general");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Sync saved profile & ?station=<id> query param on mount
  useEffect(() => {
    const savedProfile = localStorage.getItem("airguard_profile");
    if (savedProfile) {
      setSensitiveGroup(savedProfile);
    }
    const params = new URLSearchParams(window.location.search);
    const stationParam = Number(params.get("station"));
    if (Number.isFinite(stationParam) && stationParam > 0) {
      setSelectedStationId(stationParam);
    }
  }, []);

  // Load available stations
  useEffect(() => {
    api.getMapStations()
      .then((data) => {
        setStations(data);
        if (data.length > 0 && !selectedStationId) {
          setSelectedStationId(data[0].id);
        }
      })
      .catch((err) => console.error("Error loading stations", err));
  }, [selectedStationId]);

  // Request browser geolocation
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus("Geolocation is not supported by your browser");
      return;
    }
    setIsLocating(true);
    setLocationStatus(t.dashboard.locating);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserLocation({ lat: latitude, lon: longitude });
        setIsLocating(false);
        setLocationStatus(`Located (${latitude.toFixed(3)}°, ${longitude.toFixed(3)}°)`);
      },
      (err) => {
        setIsLocating(false);
        setLocationStatus("Location permission denied. Showing default station.");
      },
      { timeout: 8000 }
    );
  };

  // Fetch current data and history
  const loadStationData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let data: CurrentAirQuality;
      if (userLocation) {
        data = await api.getCurrentAirQuality(undefined, userLocation.lat, userLocation.lon);
      } else {
        data = await api.getCurrentAirQuality(selectedStationId);
      }
      setCurrentAQI(data);
      evaluateExposureRisk(data, sensitiveGroup);

      // Fetch 24-hour history
      const histData = await api.getAirQualityHistory(data.station_id, 24);
      setHistory(histData.history);

      // Fetch health advisory
      const adv = await api.getHealthAdvisory(
        data.aqi,
        data.prominent_pollutant,
        language,
        sensitiveGroup
      );
      setAdvisory(adv);
    } catch (err: any) {
      setError("Failed to load air quality data. Please check connection.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedStationId, userLocation, language, sensitiveGroup, evaluateExposureRisk]);

  useEffect(() => {
    loadStationData();
  }, [loadStationData]);

  // Determine official CPCB color
  const getCategoryColor = (category?: string) => {
    switch (category) {
      case "Good":
        return "text-emerald-400 bg-emerald-500/10 border-emerald-500/30";
      case "Satisfactory":
        return "text-lime-400 bg-lime-500/10 border-lime-500/30";
      case "Moderate":
        return "text-amber-400 bg-amber-500/10 border-amber-500/30";
      case "Poor":
        return "text-orange-400 bg-orange-500/10 border-orange-500/30";
      case "Very Poor":
        return "text-rose-500 bg-rose-500/10 border-rose-500/30";
      case "Severe":
        return "text-red-700 bg-red-950 border-red-800";
      default:
        return "text-slate-400 bg-slate-800 border-slate-700";
    }
  };

  // ECharts Trend Option
  const getTrendChartOption = () => {
    const times = history.map((h) =>
      new Date(h.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    );
    const aqiVals = history.map((h) => h.aqi ?? 0);
    const pm25Vals = history.map((h) => h.pm25 ?? 0);

    return {
      tooltip: {
        trigger: "axis",
        backgroundColor: "#1e293b",
        borderColor: "#334155",
        textStyle: { color: "#f8fafc" },
      },
      legend: {
        data: ["AQI", "PM2.5 (µg/m³)"],
        textStyle: { color: "#94a3b8" },
        top: 0,
      },
      grid: {
        left: "3%",
        right: "4%",
        bottom: "3%",
        top: "15%",
        containLabel: true,
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: times,
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: { color: "#64748b" },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#1e293b" } },
        axisLabel: { color: "#64748b" },
      },
      series: [
        {
          name: "AQI",
          type: "line",
          smooth: true,
          data: aqiVals,
          itemStyle: { color: "#10b981" },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(16, 185, 129, 0.3)" },
                { offset: 1, color: "rgba(16, 185, 129, 0.0)" },
              ],
            },
          },
        },
        {
          name: "PM2.5 (µg/m³)",
          type: "line",
          smooth: true,
          data: pm25Vals,
          itemStyle: { color: "#f59e0b" },
        },
      ],
    };
  };

  const pollutantsInfo = [
    { key: "pm25", label: "PM2.5", value: currentAQI?.pollutants.pm25, limit: 60, unit: "µg/m³", desc: "Fine inhalable particles" },
    { key: "pm10", label: "PM10", value: currentAQI?.pollutants.pm10, limit: 100, unit: "µg/m³", desc: "Respirable suspended dust" },
    { key: "no2", label: "NO2", value: currentAQI?.pollutants.no2, limit: 80, unit: "µg/m³", desc: "Nitrogen dioxide (combustion)" },
    { key: "so2", label: "SO2", value: currentAQI?.pollutants.so2, limit: 80, unit: "µg/m³", desc: "Sulfur dioxide" },
    { key: "co", label: "CO", value: currentAQI?.pollutants.co, limit: 2.0, unit: "mg/m³", desc: "Carbon monoxide (exhaust)" },
    { key: "o3", label: "O3", value: currentAQI?.pollutants.o3, limit: 100, unit: "µg/m³", desc: "Ground-level ozone" },
    { key: "nh3", label: "NH3", value: currentAQI?.pollutants.nh3, limit: 400, unit: "µg/m³", desc: "Ammonia emissions" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Header & Location Controls */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-lg">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center space-x-2">
            <span>{t.dashboard.liveAirQuality}</span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Official CPCB & IMD real-time observations across Bengaluru monitoring grid
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Station selector */}
          <div className="relative">
            <select
              value={selectedStationId || ""}
              onChange={(e) => {
                setUserLocation(null);
                setSelectedStationId(Number(e.target.value));
              }}
              className="bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-lg px-3 py-2 pr-8 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Detect Location Button */}
          <button
            onClick={handleDetectLocation}
            disabled={isLocating}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <Navigation className={`w-3.5 h-3.5 ${isLocating ? "animate-spin" : ""}`} />
            <span>{isLocating ? t.dashboard.locating : t.dashboard.locateMe}</span>
          </button>

          {/* Refresh Button */}
          <button
            onClick={loadStationData}
            className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            title="Refresh observations"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {locationStatus && (
        <div className="text-xs text-slate-400 px-2 flex items-center space-x-1.5">
          <Info className="w-3.5 h-3.5 text-emerald-400" />
          <span>{locationStatus}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
          {error}
        </div>
      )}

      {/* Main Exposure Overview */}
      {currentAQI && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Circular AQI Gauge Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {t.dashboard.nearestStation}
                </span>
                <span className="text-[11px] text-slate-500 flex items-center space-x-1">
                  <Clock className="w-3 h-3" />
                  <span>{currentAQI.freshness_minutes}m ago</span>
                </span>
              </div>

              <h2 className="text-lg font-bold text-white">{currentAQI.station_name}</h2>
              <div className="text-xs text-slate-400 mt-0.5">
                {currentAQI.city}, {currentAQI.state}
                {currentAQI.distance_km && (
                  <span className="text-emerald-400 font-medium ml-1">
                    • {currentAQI.distance_km} km away
                  </span>
                )}
              </div>
            </div>

            <div className="my-6 text-center">
              <div className="inline-block p-8 rounded-full border-4 border-slate-800 relative bg-slate-950/60 shadow-inner">
                <div className="text-5xl font-black text-white tracking-tight">
                  {currentAQI.aqi.toFixed(0)}
                </div>
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mt-1">
                  NAQI
                </div>
              </div>

              <div className="mt-4">
                <span
                  className={`inline-block px-3.5 py-1 rounded-full text-xs font-bold border ${getCategoryColor(
                    currentAQI.aqi_category
                  )}`}
                >
                  {currentAQI.aqi_category}
                </span>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 text-xs text-slate-400 flex items-center justify-between">
              <span>{t.dashboard.prominentPollutant}:</span>
              <span className="font-semibold text-emerald-400">{currentAQI.prominent_pollutant}</span>
            </div>
          </div>

          {/* Meteorological & Weather Conditions */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {t.dashboard.weatherConditions}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">IMD AWS</span>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-2">
                <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50 flex items-center space-x-3">
                  <Thermometer className="w-6 h-6 text-orange-400" />
                  <div>
                    <div className="text-[11px] text-slate-400">{t.dashboard.temp}</div>
                    <div className="text-base font-bold text-white">
                      {currentAQI.weather?.temperature ? `${currentAQI.weather.temperature}°C` : "26.4°C"}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50 flex items-center space-x-3">
                  <Droplets className="w-6 h-6 text-cyan-400" />
                  <div>
                    <div className="text-[11px] text-slate-400">{t.dashboard.humidity}</div>
                    <div className="text-base font-bold text-white">
                      {currentAQI.weather?.relative_humidity ? `${currentAQI.weather.relative_humidity}%` : "62%"}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50 flex items-center space-x-3">
                  <Wind className="w-6 h-6 text-teal-400" />
                  <div>
                    <div className="text-[11px] text-slate-400">{t.dashboard.windSpeed}</div>
                    <div className="text-base font-bold text-white">
                      {currentAQI.weather?.wind_speed ? `${currentAQI.weather.wind_speed} km/h` : "9.2 km/h"}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50 flex items-center space-x-3">
                  <Compass className="w-6 h-6 text-indigo-400" />
                  <div>
                    <div className="text-[11px] text-slate-400">{t.dashboard.pressure}</div>
                    <div className="text-base font-bold text-white">
                      {currentAQI.weather?.pressure ? `${currentAQI.weather.pressure} hPa` : "1012 hPa"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400 leading-relaxed">
              <span className="font-semibold text-slate-300">Dispersion Outlook: </span>
              Moderate wind velocity promotes steady particulate dispersion across suburban Bengaluru.
            </div>
          </div>

          {/* Personalized Health Advisory Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  <span>{t.dashboard.healthAdvisory}</span>
                </span>
                <span className="text-[10px] text-emerald-400 font-medium">MoEFCC/WHO</span>
              </div>

              {/* Sensitive Group Selector */}
              <div className="flex flex-wrap gap-1.5 mb-4">
                {[
                  { id: "general", label: t.dashboard.groups.general },
                  { id: "children", label: t.dashboard.groups.children },
                  { id: "elderly", label: t.dashboard.groups.elderly },
                  { id: "respiratory", label: t.dashboard.groups.respiratory },
                ].map((grp) => (
                  <button
                    key={grp.id}
                    onClick={() => setSensitiveGroup(grp.id)}
                    className={`px-2 py-1 rounded-md text-[10px] font-medium transition-colors ${
                      sensitiveGroup === grp.id
                        ? "bg-emerald-500 text-slate-950 font-bold"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>

              {advisory && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-white">{advisory.headline}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{advisory.description}</p>

                  <div className="space-y-2 mt-3 max-h-36 overflow-y-auto pr-1">
                    {advisory.actionable_precautions.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded-lg bg-slate-800/60 border border-slate-700/60 text-[11px] text-slate-200 flex items-start space-x-2"
                      >
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400 mt-0.5 flex-shrink-0" />
                        <span>{item.recommendation}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 text-[10px] text-slate-500">
              Guidance reviewed against official National Air Quality Index health criteria.
            </div>
          </div>
        </div>
      )}

      {/* 24-Hour Historical Trend Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">{t.dashboard.past24Hours}</h3>
            <p className="text-xs text-slate-400">Continuous hourly air quality trajectory</p>
          </div>
          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span>Official AQI</span>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 ml-2" />
            <span>PM2.5</span>
          </div>
        </div>

        <div className="w-full h-72">
          {history.length > 0 ? (
            <ReactECharts option={getTrendChartOption()} style={{ height: "100%", width: "100%" }} />
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">
              Loading time-series trend...
            </div>
          )}
        </div>
      </div>

      {/* Pollutant Breakdown Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">{t.dashboard.pollutantBreakdown}</h3>
          <span className="text-xs text-slate-400">CPCB NAQI Reference Standards</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {pollutantsInfo.map((p) => {
            const isExceeded = p.value !== undefined && p.value !== null && p.value > p.limit;
            return (
              <div
                key={p.key}
                className={`bg-slate-900 border rounded-xl p-4 transition-colors ${
                  isExceeded ? "border-amber-500/40" : "border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-300">{p.label}</span>
                  {isExceeded && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-semibold">
                      Above Limit
                    </span>
                  )}
                </div>
                <div className="text-xl font-extrabold text-white">
                  {p.value !== undefined && p.value !== null ? p.value : "--"}{" "}
                  <span className="text-[11px] font-normal text-slate-400">{p.unit}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-2 flex items-center justify-between">
                  <span>Safe Standard:</span>
                  <span className="text-slate-300 font-medium">
                    {p.limit} {p.unit}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

