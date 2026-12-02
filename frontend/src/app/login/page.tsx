"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import NextLink from "next/link";
import { Shield, ArrowRight, Loader2 } from "lucide-react";
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import { auth } from "@/lib/firebase";

const COUNTRY_CODES = [
  { code: "+91", label: "India (+91)", flag: "🇮🇳" },
  { code: "+1", label: "USA / Canada (+1)", flag: "🇺🇸" },
  { code: "+44", label: "UK (+44)", flag: "🇬🇧" },
  { code: "+971", label: "UAE (+971)", flag: "🇦🇪" },
  { code: "+65", label: "Singapore (+65)", flag: "🇸🇬" },
];

export default function LoginPage() {
  const router = useRouter();
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!window.recaptchaVerifier) {
      try {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container-login", {
          size: "invisible",
          callback: () => {},
          "expired-callback": () => {
            setErrorMessage("reCAPTCHA validation expired. Please submit again.");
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

    const fullE164 = `${countryCode}${cleanDigits}`;
    setIsLoading(true);

    try {
      if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container-login", {
          size: "invisible",
        });
      }

      // Initiate Firebase SMS OTP challenge
      const confirmationResult = await signInWithPhoneNumber(auth, fullE164, window.recaptchaVerifier);
      window.confirmationResult = confirmationResult;

      if (typeof window !== "undefined") {
        sessionStorage.setItem("airguard_pending_phone", fullE164);
        sessionStorage.setItem("airguard_pending_purpose", "login");
      }

      router.push(`/verify-otp?phone=${encodeURIComponent(fullE164)}&purpose=login`);
    } catch (err: any) {
      console.error("Firebase login error", err);
      if (window.recaptchaVerifier) {
        try {
          window.recaptchaVerifier.render().then((widgetId) => {
            // @ts-ignore
            if (window.grecaptcha) window.grecaptcha.reset(widgetId);
          });
        } catch {}
      }

      if (err.code === "auth/invalid-phone-number") {
        setErrorMessage("Invalid phone number format. Please check the digits entered.");
      } else if (err.code === "auth/too-many-requests") {
        setErrorMessage("Too many requests sent from this IP. Please wait before retrying.");
      } else if (err.code === "auth/quota-exceeded") {
        setErrorMessage("SMS quota exceeded. Please use configured test numbers or contact support.");
      } else {
        setErrorMessage(err.message || "Failed to initiate verification code.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 py-12">
      <div id="recaptcha-container-login" />

      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
        <div className="absolute top-0 left-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20 mb-3">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Welcome Back</h1>
          <p className="text-xs text-slate-400 mt-1">
            Sign in to your AirGuard AI account with Firebase SMS OTP verification
          </p>
        </div>

        {errorMessage && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Registered Mobile Phone Number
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
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-emerald-500/25 transition-all disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Requesting Firebase SMS Code...</span>
              </>
            ) : (
              <>
                <span>Send One-Time Code</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-800 text-center">
          <p className="text-xs text-slate-400">
            Don&apos;t have an account yet?{" "}
            <NextLink href="/register" className="text-emerald-400 font-semibold hover:underline">
              Create Account
            </NextLink>
          </p>
        </div>
      </div>
    </div>
  );
}
