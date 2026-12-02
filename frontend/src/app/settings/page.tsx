"use client";

import React, { useState, useEffect } from "react";
import {
  Settings as SettingsIcon,
  Shield,
  Sliders,
  Globe,
  Trash2,
  CheckCircle,
  Lock,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useNotifications } from "@/context/NotificationContext";
import { api } from "@/lib/api";
import { Language } from "@/lib/translations";

export default function SettingsPage() {
  const { language, setLanguage, t } = useLanguage();
  const { reloadRiskSettings } = useNotifications();

  const [threshold, setThreshold] = useState<number>(150);
  const [notifySpikes, setNotifySpikes] = useState<boolean>(true);
  const [notifyForecastRisk, setNotifyForecastRisk] = useState<boolean>(true);
  const [sensitiveProfile, setSensitiveProfile] = useState<string>("general");
  const [savedFeedback, setSavedFeedback] = useState<string>("");

  useEffect(() => {
    const savedThreshold = Number(localStorage.getItem("airguard_threshold"));
    const savedProfile = localStorage.getItem("airguard_profile");
    const savedSpikes = localStorage.getItem("airguard_notify_spikes");
    const savedForecast = localStorage.getItem("airguard_notify_forecast");

    if (Number.isFinite(savedThreshold) && savedThreshold >= 50) {
      setThreshold(savedThreshold);
    }
    if (savedProfile) setSensitiveProfile(savedProfile);
    if (savedSpikes !== null) setNotifySpikes(savedSpikes !== "false");
    if (savedForecast !== null) setNotifyForecastRisk(savedForecast !== "false");
  }, []);

  const handleSave = async () => {
    localStorage.setItem("airguard_threshold", threshold.toString());
    localStorage.setItem("airguard_profile", sensitiveProfile);
    localStorage.setItem("airguard_notify_spikes", notifySpikes ? "true" : "false");
    localStorage.setItem("airguard_notify_forecast", notifyForecastRisk ? "true" : "false");
    sessionStorage.removeItem("airguard_dismissed_risk_popups");

    try {
      await api.updatePreferences({
        alert_aqi_threshold: threshold,
        notify_spikes: notifySpikes,
        notify_forecast_risk: notifyForecastRisk,
        sensitive_groups: sensitiveProfile === "general" ? "none" : sensitiveProfile,
        preferred_language: language,
      });
    } catch {
      // Local preferences remain active even if backend preferences sync fails
    }

    await reloadRiskSettings();
    setSavedFeedback("Preferences saved successfully!");
    setTimeout(() => setSavedFeedback(""), 3000);
  };

  const handleClearData = async () => {
    localStorage.clear();
    sessionStorage.clear();
    setLanguage("en");
    setThreshold(150);
    setNotifySpikes(true);
    setNotifyForecastRisk(true);
    setSensitiveProfile("general");
    await reloadRiskSettings();
    setSavedFeedback(t.settings.dataCleared);
    setTimeout(() => setSavedFeedback(""), 3000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl">
        <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono mb-2">
          <SettingsIcon className="w-3.5 h-3.5" />
          <span>USER PREFERENCES & PRIVACY</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          {t.settings.title}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {t.settings.preferences}
        </p>
      </div>

      {savedFeedback && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl flex items-center space-x-2 animate-fade-in">
          <CheckCircle className="w-4 h-4" />
          <span>{savedFeedback}</span>
        </div>
      )}

      {/* Threshold Configuration */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
        <div>
          <h2 className="text-base font-bold text-white flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <span>{t.settings.thresholdTitle}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">{t.settings.thresholdHelp}</p>
        </div>

        <div className="space-y-4 max-w-lg">
          <div className="flex items-center justify-between text-xs font-bold text-white">
            <span>Alert Trigger Level</span>
            <span className="text-lg text-emerald-400 font-black">{threshold} AQI</span>
          </div>

          <input
            type="range"
            min="50"
            max="300"
            step="10"
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />

          <div className="flex justify-between text-[10px] text-slate-500 font-mono">
            <span>50 (Good)</span>
            <span>100 (Satisfactory)</span>
            <span>150 (Sensitive)</span>
            <span>200 (Poor)</span>
            <span>300 (Very Poor)</span>
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-800">
          <label className="flex items-center space-x-3 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={notifySpikes}
              onChange={(e) => setNotifySpikes(e.target.checked)}
              className="w-4 h-4 accent-emerald-500 rounded"
            />
            <span>Notify me on sudden pollution spikes (+30 AQI increase in 3 hours)</span>
          </label>

          <label className="flex items-center space-x-3 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyForecastRisk}
              onChange={(e) => setNotifyForecastRisk(e.target.checked)}
              className="w-4 h-4 accent-emerald-500 rounded"
            />
            <span>Notify me if AI model forecasts high pollution crossing into Unhealthy</span>
          </label>
        </div>
      </div>

      {/* Language & Profile Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-white flex items-center space-x-2">
            <Globe className="w-4 h-4 text-emerald-400" />
            <span>{t.settings.languageTitle}</span>
          </h2>
          <div className="grid grid-cols-3 gap-2">
            {[
              { code: "en", label: "English" },
              { code: "hi", label: "हिन्दी" },
              { code: "kn", label: "ಕನ್ನಡ" },
            ].map((l) => (
              <button
                key={l.code}
                onClick={() => setLanguage(l.code as Language)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                  language === l.code
                    ? "bg-emerald-500/20 text-emerald-400 border-emerald-500 shadow-md"
                    : "bg-slate-800 text-slate-400 border-slate-700 hover:text-white"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <h2 className="text-base font-bold text-white flex items-center space-x-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>{t.settings.sensitiveProfileTitle}</span>
          </h2>
          <select
            value={sensitiveProfile}
            onChange={(e) => setSensitiveProfile(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-xs text-slate-200 rounded-xl p-2.5 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="general">General Public</option>
            <option value="children">Children & Infants</option>
            <option value="elderly">Senior Citizens (65+)</option>
            <option value="respiratory">Asthma & Respiratory Patients</option>
          </select>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg transition-colors"
        >
          {t.settings.savePreferences}
        </button>
      </div>

      {/* Privacy and Data Deletion */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center space-x-2 text-xs font-bold text-slate-300">
          <Lock className="w-4 h-4 text-emerald-400" />
          <span>{t.settings.privacyTitle}</span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          AirGuard AI detects nearest monitoring stations via ephemeral client-side GPS coordinates.
          We never retain your continuous travel tracks or movement histories.
          All client preferences and cached locations can be completely deleted from this device at any time.
        </p>

        <button
          onClick={handleClearData}
          className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-semibold transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{t.settings.clearData}</span>
        </button>
      </div>
    </div>
  );
}

