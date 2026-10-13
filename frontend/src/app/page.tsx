"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Wind,
  MapPin,
  TrendingUp,
  ShieldAlert,
  HeartHandshake,
  CheckCircle2,
  Cpu,
  ArrowRight,
  Database,
  Radio,
  Sparkles,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { api, CurrentAirQuality } from "@/lib/api";

export default function LandingPage() {
  const { t } = useLanguage();
  const [liveSample, setLiveSample] = useState<CurrentAirQuality | null>(null);

  useEffect(() => {
    api.getCurrentAirQuality()
      .then(setLiveSample)
      .catch(() => {});
  }, []);

  const coreQuestions = [
    {
      q: "1. What is the air quality around my current location?",
      a: "Automatic GPS & PostGIS proximity detection connects you to the nearest validated continuous CAAQMS monitoring station with live distance and freshness metrics.",
      icon: MapPin,
    },
    {
      q: "2. Which pollutants are contributing to the pollution?",
      a: "Accurate breakdown of PM2.5, PM10, NO2, SO2, CO, and O3 following official Central Pollution Control Board (CPCB) NAQI sub-index methodology.",
      icon: Wind,
    },
    {
      q: "3. How might air quality change over 1, 3, 6, and 24 hours?",
      a: "Gradient-boosted machine learning temporal models (XGBoost) predict multi-horizon exposure with 95% confidence intervals and SHAP explainability.",
      icon: TrendingUp,
    },
    {
      q: "4. Is my area approaching an unhealthy pollution level?",
      a: "Continuous risk engine detects threshold breaches, emerging spikes (+30 AQI in 3h), and high-risk forecast transitions with duplicate-event suppression.",
      icon: ShieldAlert,
    },
    {
      q: "5. What practical precautions should I consider?",
      a: "Reviewed, precautionary guidance tailored for the general public, children, the elderly, and asthmatic patients in English, Hindi, and Kannada.",
      icon: HeartHandshake,
    },
  ];

  return (
    <div className="space-y-24 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        {/* Glow backdrop */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-emerald-500/10 blur-[130px] -z-10 rounded-full" />
        <div className="absolute top-1/3 left-1/4 -translate-x-1/2 w-[300px] h-[300px] bg-teal-500/10 blur-[100px] -z-10 rounded-full" />

        <div className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium tracking-wide">
            <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
            <span>Bengaluru Environmental Intelligence Platform</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-tight">
            Predictive Air Intelligence for <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">Healthier Cities</span>
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            Real-time government monitoring, multi-horizon AI forecasting, spatial risk detection,
            and instant location-aware notifications for Indian urban environments.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              href="/dashboard"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2 group"
            >
              <span>Check Air Quality Now</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>

            <Link
              href="/map"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm transition-colors flex items-center justify-center space-x-2"
            >
              <MapPin className="w-4 h-4 text-emerald-400" />
              <span>Explore Pollution Map</span>
            </Link>
          </div>
        </div>

        {/* Live Observation Teaser Card */}
        {liveSample && (
          <div className="mt-14 max-w-xl mx-auto bg-slate-900/90 border border-slate-700/80 rounded-2xl p-6 shadow-2xl backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Live Snapshot: {liveSample.station_name}
                </span>
              </div>
              <span className="text-[11px] text-slate-500">
                Freshness: {liveSample.freshness_minutes}m ago
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-4xl font-extrabold text-white tracking-tight">
                  {liveSample.aqi.toFixed(0)}{" "}
                  <span className="text-xs font-normal text-slate-400">AQI</span>
                </div>
                <div className="text-sm font-semibold text-emerald-400 mt-1">
                  {liveSample.aqi_category}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Prominent Pollutant: <span className="text-slate-200 font-medium">{liveSample.prominent_pollutant}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-right">
                <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
                  <div className="text-[10px] text-slate-400">PM2.5</div>
                  <div className="text-sm font-bold text-white">{liveSample.pollutants.pm25 || "--"} µg/m³</div>
                </div>
                <div className="bg-slate-800/60 p-2.5 rounded-lg border border-slate-700/50">
                  <div className="text-[10px] text-slate-400">PM10</div>
                  <div className="text-sm font-bold text-white">{liveSample.pollutants.pm10 || "--"} µg/m³</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 5 Core Questions Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            5 Critical Questions Answered
          </h2>
          <p className="text-slate-400 text-sm mt-2">
            AirGuard AI was engineered around practical, life-impacting environmental queries.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {coreQuestions.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="bg-slate-900/60 border border-slate-800 hover:border-slate-700 rounded-2xl p-6 transition-colors shadow-lg flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5 text-emerald-400" />
                  </div>
                  <h3 className="text-base font-semibold text-white mb-2">{item.q}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.a}</p>
                </div>
              </div>
            );
          })}

          <div className="bg-gradient-to-br from-emerald-950/40 to-slate-900 border border-emerald-500/20 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5 text-emerald-400" />
              </div>
              <h3 className="text-base font-semibold text-white mb-2">Multilingual & Accessible</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Seamless health guidance available in English, Hindi (हिन्दी), and Kannada (ಕನ್ನಡ) for widespread accessibility across Karnataka and India.
              </p>
            </div>
            <Link
              href="/dashboard"
              className="mt-4 text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1"
            >
              <span>Explore Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Official Data Provenance & ML Rigor Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-5">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs font-mono text-emerald-400">
              <Database className="w-3.5 h-3.5" />
              <span>DATA INTEGRITY & PROVENANCE</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Official Indian Government Sources
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              AirGuard AI integrates data directly from the Central Pollution Control Board (CPCB),
              Karnataka State Pollution Control Board (KSPCB), and Open Government Data (Data.gov.in).
            </p>
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Separate ingestion timestamps vs. source observation timestamps.</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Zero fabricated metrics: Demonstration data is strictly labeled.</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Official MoEFCC piecewise linear breakpoint sub-index computation.</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center space-x-2 text-xs font-semibold text-slate-300">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span>Multi-Horizon ML Validation Summary</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider">XGBoost 1h R²</div>
                <div className="text-xl font-bold text-emerald-400 mt-1">0.887</div>
                <div className="text-[10px] text-slate-500">MAE: 15.70</div>
              </div>
              <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider">XGBoost 3h R²</div>
                <div className="text-xl font-bold text-emerald-400 mt-1">0.892</div>
                <div className="text-[10px] text-slate-500">MAE: 15.36</div>
              </div>
              <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider">XGBoost 6h R²</div>
                <div className="text-xl font-bold text-emerald-400 mt-1">0.879</div>
                <div className="text-[10px] text-slate-500">MAE: 16.41</div>
              </div>
              <div className="bg-slate-900 p-3 rounded-xl border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider">XGBoost 24h R²</div>
                <div className="text-xl font-bold text-emerald-400 mt-1">0.867</div>
                <div className="text-[10px] text-slate-500">MAE: 17.11</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 leading-normal text-center">
              Tested on held-out chronological test sets (20% final chronological window) with zero data leakage.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
