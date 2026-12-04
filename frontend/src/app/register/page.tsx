"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import { Mail, ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";

const COUNTRY_CODES = [
  { code: "+91", label: "India (+91)", flag: "🇮🇳" },
  { code: "+1", label: "USA / Canada (+1)", flag: "🇺🇸" },
  { code: "+44", label: "UK (+44)", flag: "🇬🇧" },
  { code: "+971", label: "UAE (+971)", flag: "🇦🇪" },
  { code: "+65", label: "Singapore (+65)", flag: "🇸🇬" },
];

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [language, setLanguage] = useState("en");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [locationConsent, setLocationConsent] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    const cleanDigits = phoneNumber.replace(/[^0-9]/g, "");
    let optionalPhone: string | undefined;
    if (cleanDigits.length > 0) {
      if (cleanDigits.length < 8 || cleanDigits.length > 12) {
        setErrorMessage("Please enter a valid mobile phone number or leave it blank.");
        return;
      }
      optionalPhone = `${countryCode}${cleanDigits}`;
    }

    if (!termsAccepted) {
      setErrorMessage("You must accept the Terms of Service & Privacy Policy to register.");
      return;
    }

    setIsLoading(true);
    try {
      const challenge = await api.registerEmail({
        email: normalizedEmail,
        terms_accepted: termsAccepted,
        phone_number: optionalPhone,
        full_name: fullName.trim() || undefined,
        preferred_language: language,
        location_consent: locationConsent,
      });

      if (typeof window !== "undefined") {
        sessionStorage.setItem("airguard_pending_email", challenge.email);
        sessionStorage.setItem("airguard_pending_purpose", "register");
        sessionStorage.setItem("airguard_pending_name", fullName.trim());
        sessionStorage.setItem("airguard_pending_phone", optionalPhone || "");
        sessionStorage.setItem("airguard_pending_lang", language);
        sessionStorage.setItem("airguard_pending_loc", locationConsent ? "1" : "0");
        sessionStorage.setItem("airguard_pending_terms", "1");
        sessionStorage.setItem("airguard_pending_cooldown", String(challenge.cooldown_seconds));
        sessionStorage.setItem("airguard_pending_expiry", String(challenge.expires_in_seconds));
        if (challenge.dev_otp) {
          sessionStorage.setItem("airguard_pending_dev_otp", challenge.dev_otp);
        } else {
          sessionStorage.removeItem("airguard_pending_dev_otp");
        }
      }

      router.push(`/verify-otp?email=${encodeURIComponent(challenge.email)}&purpose=register`);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to send verification code. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 py-12">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
        <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20 mb-3">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Create AirGuard Account</h1>
          <p className="text-xs text-slate-400 mt-1">
            Verify with an email one-time code for personalized pollution & health risk alerts
          </p>
        </div>

        {errorMessage && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Full Name */}
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Full Name (Optional)
            </label>
            <input
              id="reg-name"
              type="text"
              placeholder="e.g. Ramesh Kumar"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Email Address (OTP Delivery) */}
          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Email Address (For OTP Verification) <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Optional Mobile Number */}
          <div>
            <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-300 mb-1.5">
              Mobile Number (Optional)
            </label>
            <div className="flex space-x-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                aria-label="Country code"
                className="bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.code}
                  </option>
                ))}
              </select>
              <input
                id="reg-phone"
                type="tel"
                placeholder="98765 43210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono tracking-wider"
              />
            </div>
          </div>

          {/* Preferred Language */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Preferred Language for Advisories
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { code: "en", label: "English" },
                { code: "hi", label: "हिन्दी" },
                { code: "kn", label: "ಕನ್ನಡ" },
              ].map((lang) => (
                <button
                  type="button"
                  key={lang.code}
                  onClick={() => setLanguage(lang.code)}
                  className={`py-2 text-xs rounded-xl border font-semibold transition-all ${
                    language === lang.code
                      ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                      : "bg-slate-800 border-slate-700 text-slate-400 hover:text-white"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Consents */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <label className="flex items-start space-x-2.5 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-emerald-500 w-4 h-4"
              />
              <span className="text-[11px] text-slate-400 leading-tight">
                I agree to the{" "}
                <NextLink href="/terms" className="text-slate-200 font-semibold hover:underline">
                  Terms of Service
                </NextLink>{" "}
                and acknowledge the{" "}
                <NextLink href="/privacy" className="text-slate-200 font-semibold hover:underline">
                  Privacy Policy
                </NextLink>
                .
              </span>
            </label>

            <label className="flex items-start space-x-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={locationConsent}
                onChange={(e) => setLocationConsent(e.target.checked)}
                className="mt-0.5 rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-emerald-500 w-4 h-4"
              />
              <span className="text-[11px] text-slate-400 leading-tight">
                Allow AirGuard AI to correlate nearest continuous CPCB stations with my location.
              </span>
            </label>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-emerald-500/25 transition-all disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Sending Email OTP...</span>
              </>
            ) : (
              <>
                <span>Send Verification Code</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-800 text-center">
          <p className="text-xs text-slate-400">
            Already have an account?{" "}
            <NextLink href="/login" className="text-emerald-400 font-semibold hover:underline">
              Sign In with Email OTP
            </NextLink>
          </p>
        </div>
      </div>
    </div>
  );
}
