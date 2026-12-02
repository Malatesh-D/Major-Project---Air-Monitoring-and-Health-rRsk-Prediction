"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import NextLink from "next/link";
import { 
  Wind, 
  MapPin, 
  BarChart3, 
  Bell, 
  Settings as SettingsIcon, 
  ShieldAlert, 
  Globe, 
  Radio, 
  CheckCheck,
  ChevronDown
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useNotifications } from "@/context/NotificationContext";
import { useAuth } from "@/context/AuthContext";
import { Language } from "@/lib/translations";

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const { language, setLanguage, t } = useLanguage();
  const { alerts, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const { user } = useAuth();
  const [showBellDropdown, setShowBellDropdown] = useState(false);
  const [showLangDropdown, setShowLangDropdown] = useState(false);

  const navItems = [
    { href: "/dashboard", label: t.nav.dashboard, icon: Wind },
    { href: "/map", label: t.nav.map, icon: MapPin },
    { href: "/forecast", label: t.nav.forecast, icon: BarChart3 },
    { href: "/notifications", label: t.nav.notifications, icon: Bell },
    { href: "/settings", label: t.nav.settings, icon: SettingsIcon },
    { href: "/admin", label: t.nav.admin, icon: Radio },
  ];

  const languages: { code: Language; label: string }[] = [
    { code: "en", label: "English" },
    { code: "hi", label: "हिन्दी" },
    { code: "kn", label: "ಕನ್ನಡ" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-900/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <NextLink href="/" className="flex items-center space-x-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
            <Wind className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-lg text-white tracking-tight">AirGuard</span>
              <span className="text-xs px-1.5 py-0.5 rounded font-mono bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30">
                AI
              </span>
            </div>
            <p className="text-[10px] text-slate-400 hidden sm:block tracking-wide">
              Bengaluru Environmental Intelligence
            </p>
          </div>
        </NextLink>

        {/* Center Nav */}
        <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <NextLink
                key={item.href}
                href={item.href}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-slate-800 text-emerald-400 border border-slate-700 shadow-sm"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "text-emerald-400" : "text-slate-400"}`} />
                <span>{item.label}</span>
              </NextLink>
            );
          })}
        </nav>

        {/* Right Tools */}
        <div className="flex items-center space-x-3">
          {/* Notification Bell Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowBellDropdown(!showBellDropdown)}
              className="relative p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              title="Environmental Alerts"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {showBellDropdown && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                <div className="p-3 bg-slate-800/70 border-b border-slate-700 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-semibold text-white uppercase tracking-wider">
                      {t.alerts.title} ({unreadCount})
                    </span>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="text-[11px] text-emerald-400 hover:underline flex items-center space-x-1"
                    >
                      <CheckCheck className="w-3 h-3" />
                      <span>{t.alerts.markAllRead}</span>
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800">
                  {alerts.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      {t.alerts.noAlerts}
                    </div>
                  ) : (
                    alerts.slice(0, 5).map((alert) => (
                      <div
                        key={alert.id}
                        onClick={() => markAsRead(alert.id)}
                        className={`p-3 cursor-pointer hover:bg-slate-800/50 transition-colors ${
                          !alert.is_read ? "bg-slate-800/20" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              alert.severity === "CRITICAL"
                                ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                                : alert.severity === "DANGER"
                                ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                                : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                            }`}
                          >
                            {alert.severity}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {new Date(alert.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <h5 className="text-xs font-medium text-slate-200">{alert.title}</h5>
                        <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{alert.message}</p>
                      </div>
                    ))
                  )}
                </div>
                <NextLink
                  href="/notifications"
                  onClick={() => setShowBellDropdown(false)}
                  className="block p-2 text-center text-xs text-emerald-400 hover:bg-slate-800/60 font-medium border-t border-slate-800"
                >
                  View All Alerts & History →
                </NextLink>
              </div>
            )}
          </div>

          {/* Multilingual Selector Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowLangDropdown(!showLangDropdown)}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>{languages.find((l) => l.code === language)?.label}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showLangDropdown && (
              <div className="absolute right-0 mt-2 w-32 bg-slate-900 border border-slate-700 rounded-xl shadow-xl z-50 py-1">
                {languages.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      setLanguage(l.code);
                      setShowLangDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${
                      language === l.code
                        ? "bg-emerald-500/20 text-emerald-400 font-semibold"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    <span>{l.label}</span>
                    {language === l.code && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* User Account / Login Button */}
          {user ? (
            <NextLink
              href="/settings/account"
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/25 transition-colors"
              title="Account Settings"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="max-w-[100px] truncate">{user.full_name?.split(" ")[0] || "Account"}</span>
            </NextLink>
          ) : (
            <NextLink
              href="/login"
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all shadow-sm shadow-emerald-500/20"
            >
              Sign In
            </NextLink>
          )}
        </div>
      </div>
    </header>
  );
};

