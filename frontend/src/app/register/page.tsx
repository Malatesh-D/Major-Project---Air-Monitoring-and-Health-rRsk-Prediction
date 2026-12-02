"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import { Phone, Shield, ArrowRight, Loader2 } from "lucide-react";
import { RecaptchaVerifier, signInWithPhoneNumber, ConfirmationResult } from "firebase/auth";
import { auth } from "@/lib/firebase";

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
    confirmationResult?: ConfirmationResult;
  }
}

const COUNTRY_CODES = [
  { code: "+91", label: "India (+91)", flag: "🇮🇳" },
  { code: "+1", label: "USA / Canada (+1)", flag: "🇺🇸" },
  { code: "+44", label: "UK (+44)", flag: "🇬🇧" },
  { code: "+971", label: "UAE (+971)", flag: "🇦🇪" },
  { code: "+65", label: "Singapore (+65)", flag: "🇸🇬" },
];

export default function RegisterPage() {
  const router = useRouter();
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [language, setLanguage] = useState("en");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [locationConsent, setLocationConsent] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize invisible reCAPTCHA on container
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!window.recaptchaVerifier) {
      try {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", {
          size: "invisible",
          callback: () => {
            // reCAPTCHA solved
          },
          "expired-callback": () => {
            setErrorMessage("reCAPTCHA verification expired. Please try again.");
          },
        });
      } catch (e) {
        console.warn("reCAPTCHA verifier initialization warning", e);
      }
    }

    return () => {
      if (window.recaptchaVerifier) {
        try {
          window.recaptchaVerifier.clear();
          window.recaptchaVerifier = undefined;
        } catch {}
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanDigits = phoneNumber.replace(/[^0-9]/g, "");
    if (cleanDigits.length < 8 || cleanDigits.length > 12) {
      setErrorMessage("Please enter a valid mobile phone number.");
      return;
    }

    if (!termsAccepted) {
      setErrorMessage("You must accept the Terms of Service & Privacy Policy to register.");
      return;
    }

    const fullE164 = `${countryCode}${cleanDigits}`;
    setIsLoading(true);

    try {
      if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", {
          size: "invisible",
        });
      }

      // Initiate Firebase SMS OTP challenge
      const confirmationResult = await signInWithPhoneNumber(auth, fullE164, window.recaptchaVerifier);
      window.confirmationResult = confirmationResult;

      // Save pending registration metadata to complete profile synchronization after OTP verification
      if (typeof window !== "undefined") {
        sessionStorage.setItem("airguard_pending_phone", fullE164);
        sessionStorage.setItem("airguard_pending_purpose", "register");
        sessionStorage.setItem("airguard_pending_name", fullName.trim());
        sessionStorage.setItem("airguard_pending_lang", language);
        sessionStorage.setItem("airguard_pending_loc", locationConsent ? "1" : "0");
        sessionStorage.setItem("airguard_pending_terms", "1");
      }

      router.push(`/verify-otp?phone=${encodeURIComponent(fullE164)}&purpose=register`);
    } catch (err: any) {
      console.error("Firebase phone sign in error", err);
      // Reset reCAPTCHA if error occurs
      if (window.recaptchaVerifier) {
        try {
          window.recaptchaVerifier.render().then((widgetId) => {
            // @ts-ignore
            if (window.grecaptcha) window.grecaptcha.reset(widgetId);
          });
        } catch {}
      }

      if (err.code === "auth/invalid-phone-number") {
        setErrorMessage("The phone number format is invalid. Please enter a valid number.");
      } else if (err.code === "auth/too-many-requests") {
        setErrorMessage("Too many requests from this device. Please wait a few moments before trying again.");
      } else if (err.code === "auth/quota-exceeded") {
        setErrorMessage("SMS quota limit reached. Please use configured test numbers or contact support.");
      } else {
        setErrorMessage(err.message || "Failed to initiate SMS verification. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 py-12">
      {/* Invisible reCAPTCHA container required by Firebase */}
      <div id="recaptcha-container" />

      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
        <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20 mb-3">
            <Phone className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Create AirGuard Account</h1>
          <p className="text-xs text-slate-400 mt-1">
            Official Firebase SMS verification for secure, location-aware pollution alerts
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
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Full Name (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Ramesh Kumar"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Phone Number with Country Code */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Mobile Phone Number <span className="text-rose-400">*</span>
            </label>
            <div className="flex space-x-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.code}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                required
                placeholder="98765 43210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono tracking-wider"
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              Protected by Firebase App Verification & reCAPTCHA anti-abuse controls.
            </p>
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
                I agree to the <b className="text-slate-300">Terms of Service</b> and acknowledge the{" "}
                <b className="text-slate-300">Privacy Policy</b> for environmental risk monitoring.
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
                <span>Initiating Firebase SMS OTP...</span>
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
              Sign In with Phone OTP
            </NextLink>
          </p>
        </div>
      </div>
    </div>
  );
}
