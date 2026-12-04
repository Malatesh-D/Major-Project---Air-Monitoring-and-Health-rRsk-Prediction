"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { User, Phone, Shield, Trash2, CheckCircle2, Globe, MapPin, Loader2, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

export default function AccountSettingsPage() {
  const router = useRouter();
  const { user, isLoading, logout, refreshUser } = useAuth();

  const [fullName, setFullName] = useState("");
  const [preferredLang, setPreferredLang] = useState("en");
  const [locationConsent, setLocationConsent] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login");
    } else if (user) {
      setFullName(user.full_name || "");
      setPreferredLang(user.preferred_language || "en");
      setLocationConsent(!!user.location_consent_at);
    }
  }, [user, isLoading, router]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      await api.updateProfile({
        full_name: fullName,
        preferred_language: preferredLang,
        location_consent: locationConsent,
      });
      await refreshUser();
      setSuccessMessage("Account profile updated successfully.");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmDelete = window.confirm(
      "Are you absolutely certain? This will permanently delete your account, session tokens, saved locations, and alert history. This action cannot be reversed."
    );
    if (!confirmDelete) return;

    setIsDeleting(true);
    try {
      await api.deleteAccount();
      await logout();
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to delete account.");
      setIsDeleting(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight flex items-center space-x-2">
          <User className="w-6 h-6 text-emerald-400" />
          <span>Account & Security Settings</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Manage your verified credentials, security sessions, and data privacy preferences.
        </p>
      </div>

      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center space-x-2 text-xs text-emerald-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Profile Card Left */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-black text-2xl mx-auto">
            {user.full_name ? user.full_name.charAt(0).toUpperCase() : "U"}
          </div>

          <div className="text-center space-y-1">
            <h3 className="text-base font-bold text-white">{user.full_name || "AirGuard Member"}</h3>
            {user.email && (
              <div className="text-xs font-mono text-emerald-400 font-semibold break-all">{user.email}</div>
            )}
            {user.phone_number && (
              <div className="text-xs font-mono text-slate-300">{user.phone_number}</div>
            )}
            <div className="text-[10px] text-slate-500">
              Verified: {user.phone_verified_at ? new Date(user.phone_verified_at).toLocaleDateString() : "Active"}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Account Status:</span>
              <span className="font-semibold text-emerald-400">Active</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Member Since:</span>
              <span className="text-slate-300">{new Date(user.created_at).toLocaleDateString()}</span>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center space-x-2 transition-colors border border-slate-700"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Profile Edit Form Right */}
        <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6">
          <h2 className="text-base font-bold text-white border-b border-slate-800 pb-3">Personal Preferences</h2>

          <form onSubmit={handleUpdate} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Display Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center space-x-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
                <span>Preferred Language</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { code: "en", label: "English" },
                  { code: "hi", label: "हिन्दी" },
                  { code: "kn", label: "ಕನ್ನಡ" },
                ].map((l) => (
                  <button
                    type="button"
                    key={l.code}
                    onClick={() => setPreferredLang(l.code)}
                    className={`py-2 text-xs rounded-xl border font-semibold transition-all ${
                      preferredLang === l.code
                        ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                        : "bg-slate-800 border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800">
              <label className="flex items-start space-x-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={locationConsent}
                  onChange={(e) => setLocationConsent(e.target.checked)}
                  className="mt-0.5 rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-emerald-500 w-4 h-4"
                />
                <div className="text-xs text-slate-300">
                  <div className="font-semibold text-white">Location Services Permission</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Authorize AirGuard AI to correlate your coordinates with Bengaluru CPCB monitors.
                  </div>
                </div>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center space-x-2 shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Account Changes</span>
            </button>
          </form>

          {/* Danger Zone: Account Deletion */}
          <div className="pt-6 border-t border-rose-500/20">
            <h3 className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-2">Danger Zone</h3>
            <p className="text-xs text-slate-400 mb-4">
              Permanent deletion will purge your profile, session tokens, and alert history per privacy regulations.
            </p>
            <button
              onClick={handleDeleteAccount}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center space-x-2 transition-colors disabled:opacity-50"
            >
              {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              <span>Permanently Delete My Account</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

