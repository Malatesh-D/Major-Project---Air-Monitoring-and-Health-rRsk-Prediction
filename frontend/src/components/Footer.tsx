import React from "react";
import { Database, Cpu, HeartPulse } from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-400 text-xs py-10 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center space-x-2 text-white font-bold text-base mb-2">
            <span className="text-emerald-400">AirGuard AI</span>
          </div>
          <p className="text-slate-400 text-xs leading-relaxed">
            Real-time environmental intelligence platform for Bengaluru. Combining official CPCB observations,
            multi-horizon gradient-boosted forecasting, and location-aware precautionary health alerts.
          </p>
        </div>

        <div>
          <h4 className="text-slate-200 font-semibold mb-2 flex items-center space-x-1.5">
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            <span>Official Data Sources</span>
          </h4>
          <ul className="space-y-1.5 text-slate-400 text-xs">
            <li>Central Pollution Control Board (CPCB)</li>
            <li>Karnataka State Pollution Control Board (KSPCB)</li>
            <li>Open Government Data (Data.gov.in)</li>
            <li>India Meteorological Department (IMD)</li>
          </ul>
        </div>

        <div>
          <h4 className="text-slate-200 font-semibold mb-2 flex items-center space-x-1.5">
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
            <span>AI Architecture</span>
          </h4>
          <ul className="space-y-1.5 text-slate-400 text-xs">
            <li>Multi-Horizon XGBoost Ensemble (1h, 3h, 6h, 24h)</li>
            <li>SHAP TreeExplainer Factor Attribution</li>
            <li>Strict Chronological Splitting (Zero Leakage)</li>
            <li>CPCB Sub-Index Piecewise Breakpoints</li>
          </ul>
        </div>

        <div>
          <h4 className="text-slate-200 font-semibold mb-2 flex items-center space-x-1.5">
            <HeartPulse className="w-3.5 h-3.5 text-rose-400" />
            <span>Health Precaution Notice</span>
          </h4>
          <p className="text-slate-400 text-xs leading-relaxed">
            AirGuard AI advisories are precautionary guidelines derived from official MoEFCC & WHO air standards.
            They are intended for general environmental awareness and do not substitute for personalized medical diagnosis.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-900 mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between text-slate-500 text-[11px]">
        <p>© 2026 AirGuard AI — Engineered for Academic Major Project Demonstration.</p>
        <p className="mt-2 sm:mt-0">Production-Ready • Open Source Environmental Architecture</p>
      </div>
    </footer>
  );
};

