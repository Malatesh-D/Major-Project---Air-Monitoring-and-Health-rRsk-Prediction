import React from "react";
import NextLink from "next/link";
import { FileCheck2, AlertCircle, Scale, ShieldAlert } from "lucide-react";

export const metadata = {
  title: "Terms of Service — AirGuard AI",
  description: "Terms and conditions governing the use of AirGuard AI environmental monitoring and AI forecasting services.",
};

export default function TermsOfServicePage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div>
        <div className="flex items-center space-x-2 text-emerald-400 text-xs font-mono uppercase tracking-wider mb-2">
          <Scale className="w-4 h-4" />
          <span>Legal Agreement</span>
        </div>
        <h1 className="text-3xl font-black text-white tracking-tight sm:text-4xl">Terms of Service</h1>
        <p className="text-sm text-slate-400 mt-2">
          Last updated: October 2026 • Please read these terms carefully before accessing AirGuard AI
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 text-slate-300 text-xs sm:text-sm leading-relaxed">
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <FileCheck2 className="w-4 h-4 text-emerald-400" />
            <span>1. Acceptance of Terms</span>
          </h2>
          <p>
            By accessing or using AirGuard AI (including our web platform, APIs, and alert services), you agree to
            be bound by these Terms of Service. If you do not agree to all terms and conditions, you must not access
            or use our services.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-emerald-400" />
            <span>2. Nature of Environmental Information & Precautionary Notice</span>
          </h2>
          <p>
            AirGuard AI aggregates official public measurements from government monitoring stations (such as CPCB and State PCBs)
            and applies statistical machine learning models (gradient boosted decision trees) to forecast future trends.
          </p>
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-2">
            <div className="font-bold flex items-center space-x-1.5 text-amber-300">
              <ShieldAlert className="w-4 h-4" />
              <span>Important Health & Medical Disclaimer</span>
            </div>
            <p>
              Air quality advisories and precautionary recommendations are provided for general informational and awareness purposes only.
              They do not constitute medical advice, diagnosis, or personalized medical treatment. Individuals with pre-existing cardiopulmonary
              conditions, severe respiratory illnesses, or specific medical vulnerabilities should consult certified healthcare providers.
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <Scale className="w-4 h-4 text-emerald-400" />
            <span>3. Model Predictions & Uncertainty</span>
          </h2>
          <p>
            Multi-horizon forecasts (+1h, +3h, +6h, +24h) represent probabilistic estimates computed from diurnal patterns, lagged observations,
            and meteorological indicators. While models are validated against held-out historical data, unforeseen local emission events, weather
            inversions, or sensor downtime may result in discrepancies between predicted and actual air quality levels.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <FileCheck2 className="w-4 h-4 text-emerald-400" />
            <span>4. Acceptable Use</span>
          </h2>
          <p>
            Users agree not to disrupt, overload, or attempt unauthorized access to the platform, authentication mechanisms, or API endpoints.
            Automated scraping or abusive request volumes may be throttled or blocked by our rate-limiting systems.
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-800 pt-6">
          <h2 className="text-base font-bold text-white">5. Governing Law</h2>
          <p className="text-slate-400">
            These terms are governed by the applicable laws of India. For inquiries regarding our terms, please{" "}
            <NextLink href="/contact" className="text-emerald-400 hover:underline">
              contact our team
            </NextLink>
            .
          </p>
        </section>
      </div>
    </div>
  );
}

