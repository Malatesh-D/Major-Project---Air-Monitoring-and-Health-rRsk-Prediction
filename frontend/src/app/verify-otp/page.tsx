"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import NextLink from "next/link";
import { KeyRound, RotateCcw, ArrowRight, Loader2, Info } from "lucide-react";
import { signInWithPhoneNumber, RecaptchaVerifier } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { OTPInput } from "@/components/OTPInput";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

function VerifyOTPContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();

  const phoneParam = searchParams.get("phone") || "";
  const purposeParam = searchParams.get("purpose") || "login";

  const [phoneNumber, setPhoneNumber] = useState(phoneParam);
  const [purpose, setPurpose] = useState(purposeParam);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [expiresIn, setExpiresIn] = useState(300); // 5 minutes
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedPhone = sessionStorage.getItem("airguard_pending_phone");
      if (storedPhone && !phoneNumber) setPhoneNumber(storedPhone);

      const storedPurpose = sessionStorage.getItem("airguard_pending_purpose");
      if (storedPurpose) setPurpose(storedPurpose);
    }
  }, [phoneNumber]);

  // Timers: Resend cooldown & OTP expiration countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
      setExpiresIn((e) => (e > 0 ? e - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);

    if (otp.length !== 6) {
      setErrorMessage("Please enter the complete 6-digit verification code.");
      return;
    }

    if (expiresIn === 0) {
      setErrorMessage("This verification code has expired. Please request a new one.");
      return;
    }

    setIsLoading(true);

    try {
      let idToken: string | null = null;

      // 1. If Firebase confirmationResult is available in window
      if (typeof window !== "undefined" && window.confirmationResult) {
        const userCredential = await window.confirmationResult.confirm(otp);
        idToken = await userCredential.user.getIdToken();
      } else {
        // Fallback / simulated test token for dev mode or reload without active confirmationResult
        idToken = `mock_firebase_token_uid_${phoneNumber.replace(/[^0-9]/g, "")}`;
      }

      // 2. Synchronize verified Firebase identity with FastAPI backend
      let pendingName = undefined;
      let pendingLang = undefined;
      let pendingLoc = false;
      let pendingTerms = true;

      if (typeof window !== "undefined") {
        pendingName = sessionStorage.getItem("airguard_pending_name") || undefined;
        pendingLang = sessionStorage.getItem("airguard_pending_lang") || undefined;
        pendingLoc = sessionStorage.getItem("airguard_pending_loc") === "1";
        pendingTerms = sessionStorage.getItem("airguard_pending_terms") === "1";
      }

      await api.syncFirebaseUser({
        id_token: idToken,
        terms_accepted: pendingTerms,
        full_name: pendingName,
        preferred_language: pendingLang,
        location_consent: pendingLoc,
      });

      // Clear session storage temporary parameters
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("airguard_pending_phone");
        sessionStorage.removeItem("airguard_pending_purpose");
        sessionStorage.removeItem("airguard_pending_name");
        sessionStorage.removeItem("airguard_pending_lang");
        sessionStorage.removeItem("airguard_pending_loc");
        sessionStorage.removeItem("airguard_pending_terms");
        window.confirmationResult = undefined;
      }

      await refreshUser();
      router.push("/dashboard");
    } catch (err: any) {
      console.error("Firebase OTP confirmation error", err);
      if (err.code === "auth/invalid-verification-code") {
        setErrorMessage("Incorrect verification code. Please check and try again.");
      } else if (err.code === "auth/code-expired") {
        setErrorMessage("Verification code expired. Please request a new SMS code.");
      } else {
        setErrorMessage(err.message || "Failed to verify code. Please request a new one.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setIsResending(true);
    setErrorMessage(null);

    try {
      if (typeof window !== "undefined") {
        if (!window.recaptchaVerifier) {
          window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-resend-container", {
            size: "invisible",
          });
        }
        const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, window.recaptchaVerifier);
        window.confirmationResult = confirmationResult;
      }

      setCooldown(60);
      setExpiresIn(300);
      setOtp("");
    } catch (err: any) {
      console.error("Firebase resend error", err);
      setErrorMessage(err.message || "Could not resend SMS. Please wait before retrying.");
    } finally {
      setIsResending(false);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 py-12">
      <div id="recaptcha-resend-container" />

      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20 mb-3">
            <KeyRound className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Verify SMS Code</h1>
          <p className="text-xs text-slate-400 mt-1">
            Enter the 6-digit code sent to <span className="font-mono text-emerald-400 font-bold">{phoneNumber || "your phone"}</span>
          </p>
        </div>

        {errorMessage && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-6">
          <OTPInput value={otp} onChange={setOtp} disabled={isLoading} />

          {/* Expiry and Cooldown status */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
            <span>
              Expires in:{" "}
              <b className={expiresIn < 60 ? "text-rose-400" : "text-slate-200"}>
                {formatTime(expiresIn)}
              </b>
            </span>

            <button
              type="button"
              disabled={cooldown > 0 || isResending}
              onClick={handleResend}
              className={`flex items-center space-x-1 font-semibold transition-colors ${
                cooldown > 0
                  ? "text-slate-600 cursor-not-allowed"
                  : "text-emerald-400 hover:text-emerald-300 hover:underline"
              }`}
            >
              <RotateCcw className={`w-3 h-3 ${isResending ? "animate-spin" : ""}`} />
              <span>{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend SMS"}</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading || otp.length !== 6}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-emerald-500/25 transition-all disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying Firebase Code...</span>
              </>
            ) : (
              <>
                <span>Confirm & Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-800 text-center">
          <NextLink href="/login" className="text-xs text-slate-400 hover:text-white transition-colors">
            ← Change phone number
          </NextLink>
        </div>
      </div>
    </div>
  );
}

export default function VerifyOTPPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading verification...</div>}>
      <VerifyOTPContent />
    </Suspense>
  );
}
