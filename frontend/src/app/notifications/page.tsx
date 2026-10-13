"use client";

import React, { useState } from "react";
import {
  Bell,
  ShieldAlert,
  CheckCheck,
  Filter,
  AlertTriangle,
  Info,
  CheckCircle2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useNotifications } from "@/context/NotificationContext";
import { api } from "@/lib/api";

export default function NotificationsPage() {
  const { t } = useLanguage();
  const { alerts, unreadCount, markAsRead, markAllAsRead, refreshAlerts } = useNotifications();

  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [unreadOnly, setUnreadOnly] = useState<boolean>(false);
  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [pushStatus, setPushStatus] = useState<string>("");

  const handleTriggerEvaluation = async () => {
    setEvaluating(true);
    try {
      await api.triggerRiskEvaluation();
      await refreshAlerts();
    } catch (err) {
      console.error(err);
    } finally {
      setEvaluating(false);
    }
  };

  const handleRequestPush = async () => {
    if (!("Notification" in window)) {
      setPushStatus("Browser push notifications are not supported by this browser.");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      setPushStatus("Push notifications enabled! You will receive high-risk environmental alerts.");
    } else {
      setPushStatus("Push notification permission was denied.");
    }
  };

  const filteredAlerts = alerts.filter((a) => {
    if (unreadOnly && a.is_read) return false;
    if (severityFilter !== "ALL" && a.severity !== severityFilter) return false;
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-mono mb-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>REAL-TIME RISK DETECTION</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {t.alerts.title}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Server-side continuous risk evaluation with duplicate-event suppression (60m window)
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={handleTriggerEvaluation}
            disabled={evaluating}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${evaluating ? "animate-spin" : ""}`} />
            <span>{evaluating ? "Evaluating..." : t.alerts.triggerCheck}</span>
          </button>

          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t.alerts.markAllRead}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-4 rounded-xl">
        <div className="flex items-center space-x-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-300">Filter Severity:</span>
          {["ALL", "CRITICAL", "DANGER", "WARNING", "INFO"].map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                severityFilter === sev
                  ? "bg-slate-700 text-white"
                  : "bg-slate-800/60 text-slate-400 hover:text-slate-200"
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="w-4 h-4 accent-emerald-500 rounded"
          />
          <span>Unread alerts only ({unreadCount})</span>
        </label>
      </div>

      {/* Browser Push Opt-In Banner */}
      <div className="bg-slate-900/80 border border-slate-800 p-4 rounded-xl flex items-center justify-between text-xs">
        <div className="flex items-center space-x-3">
          <Bell className="w-5 h-5 text-emerald-400" />
          <div>
            <div className="font-semibold text-white">Browser Push Notifications</div>
            <div className="text-slate-400 text-[11px]">
              Receive OS desktop alerts when air quality deteriorates even if the tab is inactive.
            </div>
          </div>
        </div>
        <button
          onClick={handleRequestPush}
          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
        >
          Enable Push
        </button>
      </div>
      {pushStatus && (
        <div className="text-xs text-emerald-400 bg-emerald-500/10 p-2.5 rounded-lg border border-emerald-500/30">
          {pushStatus}
        </div>
      )}

      {/* Alerts Feed */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <div className="text-center py-16 bg-slate-900/40 rounded-2xl border border-slate-800 text-slate-400 text-sm">
            {t.alerts.noAlerts}
          </div>
        ) : (
          filteredAlerts.map((alert) => (
            <div
              key={alert.id}
              onClick={() => markAsRead(alert.id)}
              className={`p-5 rounded-xl border transition-all cursor-pointer ${
                !alert.is_read
                  ? "bg-slate-900 border-slate-700 shadow-md"
                  : "bg-slate-900/40 border-slate-800/80 opacity-75 hover:opacity-100"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      alert.severity === "CRITICAL"
                        ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                        : alert.severity === "DANGER"
                        ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                        : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                    }`}
                  >
                    {alert.severity}
                  </span>
                  <span className="text-xs font-semibold text-slate-300">
                    {alert.station_name}
                  </span>
                  {!alert.is_read && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400" title="Unread" />
                  )}
                </div>
                <span className="text-[11px] text-slate-500 font-mono">
                  {new Date(alert.created_at).toLocaleString([], {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>

              <h3 className="text-sm font-bold text-white mb-1">{alert.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed">{alert.message}</p>

              <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-[10px] text-slate-500 flex items-center justify-between">
                <span>Observed AQI: {alert.aqi_value.toFixed(0)}</span>
                <span className="text-emerald-400 hover:underline">
                  {alert.is_read ? "Read" : "Click to mark as read"}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

