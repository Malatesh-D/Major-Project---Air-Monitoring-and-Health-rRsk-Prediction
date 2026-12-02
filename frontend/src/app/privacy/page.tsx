import React from "react";
import NextLink from "next/link";
import { Shield, Eye, Lock, FileText, CheckCircle2 } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — AirGuard AI",
  description: "How AirGuard AI collects, handles, and protects user data and environmental telemetry.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
      <div>
        <div className="flex items-center space-x-2 text-emerald-400 text-xs font-mono uppercase tracking-wider mb-2">
          <Shield className="w-4 h-4" />
          <span>Security & Data Protection</span>
        </div>
        <h1 className="text-3xl font-black text-white tracking-tight sm:text-4xl">Privacy Policy</h1>
        <p className="text-sm text-slate-400 mt-2">
          Last updated: October 2026 • Effective immediately across AirGuard AI platforms
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 text-slate-300 text-xs sm:text-sm leading-relaxed">
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <Lock className="w-4 h-4 text-emerald-400" />
            <span>1. Our Data Protection Principles</span>
          </h2>
          <p>
            AirGuard AI is designed with privacy-by-default architecture. We do not sell, rent, or monetize
            personal information. Our primary mission is to deliver accurate environmental intelligence and actionable
            health advisories to individuals and communities.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <Eye className="w-4 h-4 text-emerald-400" />
            <span>2. Information We Collect</span>
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-slate-400">
            <li>
              <strong className="text-slate-200">Phone Numbers & Authentication Data:</strong> When you register or sign in, we collect your phone number in E.164 format strictly to dispatch one-time verification codes (OTP). Plaintext OTPs are never stored; only cryptographic HMAC hashes are temporarily kept during active challenges.
            </li>
            <li>
              <strong className="text-slate-200">Geographic Location:</strong> With your explicit browser permission, we use latitude and longitude to find the nearest continuous air quality monitoring station. Coordinates are used in-flight to compute station proximity and are not retained as ongoing location tracking history.
            </li>
            <li>
              <strong className="text-slate-200">Preferences & Settings:</strong> Saved alert thresholds, language choices (English, Hindi, Kannada), and notification opt-ins are saved to personalize your dashboard.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>3. How Information is Used</span>
          </h2>
          <p>
            Your information is used solely to:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-slate-400">
            <li>Deliver real-time pollution alerts based on your configured AQI sensitivity threshold.</li>
            <li>Localize health advisories according to your preferred language.</li>
            <li>Authenticate sessions securely using HTTP-only, encrypted session cookies.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>4. User Control & Right to Deletion</span>
          </h2>
          <p>
            You have full control over your data. You may update your profile preferences or permanently delete
            your account and associated session tokens at any time via{" "}
            <NextLink href="/settings/account" className="text-emerald-400 font-semibold hover:underline">
              Account Settings
            </NextLink>
            . Upon deletion, all associated session records and personal configurations are purged immediately.
          </p>
        </section>

        <section className="space-y-3 border-t border-slate-800 pt-6">
          <h2 className="text-base font-bold text-white">5. Contact Information</h2>
          <p className="text-slate-400">
            For questions regarding our privacy practices or data handling policies, please visit our{" "}
            <NextLink href="/contact" className="text-emerald-400 hover:underline">
              Contact Page
            </NextLink>
            .
          </p>
        </section>
      </div>
    </div>
  );
}

