"use client";

import React, { useState, useEffect } from "react";
import {
  Radio,
  RefreshCw,
  Database,
  Cpu,
  ShieldCheck,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Server,
  Layers,
} from "lucide-react";
import { api } from "@/lib/api";

export default function AdminMonitoringPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionFeedback, setActionFeedback] = useState<string>("");
  const [isIngesting, setIsIngesting] = useState<boolean>(false);
  const [isRetraining, setIsRetraining] = useState<boolean>(false);

  const loadStats = () => {
    setLoading(true);
    api.getAdminStats()
      .then(setStats)
      .catch((err) => console.error("Error loading admin stats", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleManualIngest = async () => {
    setIsIngesting(true);
    setActionFeedback("Triggering live government ingestion pipeline...");
    try {
      const res = await api.triggerManualIngestion();
      setActionFeedback(`Ingestion completed! ${res.records_ingested || 0} observations refreshed.`);
      loadStats();
    } catch (err: any) {
      setActionFeedback("Ingestion encountered an issue or rate limit.");
    } finally {
      setIsIngesting(false);
      setTimeout(() => setActionFeedback(""), 5000);
    }
  };

  const handleRetrain = async () => {
    setIsRetraining(true);
    setActionFeedback("Starting XGBoost chronological retraining pipeline...");
    try {
      await api.triggerRetraining();
      setActionFeedback("Models retrained and updated in memory successfully!");
      loadStats();
    } catch (err: any) {
      setActionFeedback("Retraining failed.");
    } finally {
      setIsRetraining(false);
      setTimeout(() => setActionFeedback(""), 5000);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono mb-2">
            <Radio className="w-3.5 h-3.5" />
            <span>OPERATIONAL MONITORING CONSOLE</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Admin & Model Ingestion Telemetry
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Pipeline health, CPCB adapter status, and continuous ML evaluation metrics
          </p>
        </div>

        <button
          onClick={loadStats}
          className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
          title="Refresh telemetry"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {actionFeedback && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl flex items-center space-x-2">
          <Activity className="w-4 h-4 animate-pulse" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* Metrics Grid */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
              <Server className="w-3.5 h-3.5 text-emerald-400" />
              <span>Active Stations</span>
            </div>
            <div className="text-2xl font-bold text-white mt-1">{stats.total_stations}</div>
            <div className="text-[10px] text-slate-500 mt-1">Bengaluru Grid</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              <span>Total Observations</span>
            </div>
            <div className="text-2xl font-bold text-white mt-1">{stats.total_observations}</div>
            <div className="text-[10px] text-slate-500 mt-1">Timeseries Records</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
              <Cpu className="w-3.5 h-3.5 text-teal-400" />
              <span>ML Inference Engine</span>
            </div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">
              {stats.ml_models_ready ? "Online" : "Initializing"}
            </div>
            <div className="text-[10px] text-slate-500 mt-1">{stats.ml_model_version}</div>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <div className="text-[11px] text-slate-400 flex items-center space-x-1.5">
              <Activity className="w-3.5 h-3.5 text-amber-400" />
              <span>Active Alerts</span>
            </div>
            <div className="text-2xl font-bold text-white mt-1">{stats.total_alerts}</div>
            <div className="text-[10px] text-slate-500 mt-1">{stats.unread_alerts} unread</div>
          </div>
        </div>
      )}

      {/* Pipeline Control Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-300">
            <Database className="w-4 h-4 text-emerald-400" />
            <span>Government Data Adapter Pipeline</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Pulls continuous air quality measurements from CPCB CAAQMS and Data.gov.in resources.
            Validates pollutant units, computes official Indian sub-indices, and applies deduplication.
          </p>

          <div className="text-[11px] text-slate-400 p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
            <div className="flex justify-between">
              <span>Adapter Source:</span>
              <span className="text-slate-200 font-semibold">{stats?.active_government_adapter}</span>
            </div>
            <div className="flex justify-between">
              <span>Demo Dataset Fallback:</span>
              <span className="text-emerald-400 font-semibold">{stats?.demo_fallback_active ? "Active" : "Disabled (Live API)"}</span>
            </div>
          </div>

          <button
            onClick={handleManualIngest}
            disabled={isIngesting}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isIngesting ? "animate-spin" : ""}`} />
            <span>{isIngesting ? "Ingesting Data..." : "Run Ingestion Cycle Now"}</span>
          </button>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-300">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <span>ML Retraining & Serialization</span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Executes chronological feature extraction, builds lag & rolling temporal statistics,
            fits multi-horizon XGBoost models, and evaluates against held-out test splits.
          </p>

          <div className="text-[11px] text-slate-400 p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
            <div className="flex justify-between">
              <span>Target Horizons:</span>
              <span className="text-slate-200 font-semibold">+1h, +3h, +6h, +24h</span>
            </div>
            <div className="flex justify-between">
              <span>Validation Split:</span>
              <span className="text-slate-200 font-semibold">Strict Chronological 80/20</span>
            </div>
          </div>

          <button
            onClick={handleRetrain}
            disabled={isRetraining}
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRetraining ? "animate-spin" : ""}`} />
            <span>{isRetraining ? "Retraining Models..." : "Trigger Model Retraining"}</span>
          </button>
        </div>
      </div>

      {/* Ingestion Audit Trail Table */}
      {stats?.recent_ingestion_jobs && (
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
          <h3 className="text-base font-bold text-white flex items-center space-x-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>Recent Ingestion Jobs Audit Trail</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="text-[11px] uppercase tracking-wider text-slate-400 bg-slate-950/80 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Job ID</th>
                  <th className="py-2.5 px-3">Source Name</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Records</th>
                  <th className="py-2.5 px-3 text-right">Duration</th>
                  <th className="py-2.5 px-3 text-right">Started At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {stats.recent_ingestion_jobs.map((j: any) => (
                  <tr key={j.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-slate-400">#{j.id}</td>
                    <td className="py-2.5 px-3">{j.source}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                        {j.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">{j.records}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{j.duration_sec}s</td>
                    <td className="py-2.5 px-3 text-right text-slate-400">
                      {new Date(j.started_at).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

