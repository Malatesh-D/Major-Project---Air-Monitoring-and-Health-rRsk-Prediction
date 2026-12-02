"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldAlert,
  AlertTriangle,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  HeartHandshake,
  ArrowUpRight,
} from "lucide-react";

export interface RiskPopupItem {
  key: string;
  alertId?: number;
  stationId?: number;
  stationName: string;
  severity: "CRITICAL" | "DANGER" | "WARNING";
  alertType: string;
  title: string;
  message: string;
  aqiValue: number;
  thresholdValue?: number | null;
  precaution: string;
  profileLabel?: string;
}

interface RiskAlertPopupProps {
  item: RiskPopupItem;
  currentIndex: number;
  totalCount: number;
  onPrev: () => void;
  onNext: () => void;
  onDismiss: (item: RiskPopupItem) => void;
  onAcknowledge: (item: RiskPopupItem) => void;
}

const SEVERITY_STYLES = {
  CRITICAL: {
    border: "border-rose-500/60 shadow-rose-950/50",
    topBar: "from-rose-600 via-red-500 to-rose-400",
    badge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    aqiBadge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    dot: "bg-rose-500",
    iconColor: "text-rose-400",
    label: "Critical Health Risk",
  },
  DANGER: {
    border: "border-orange-500/60 shadow-orange-950/40",
    topBar: "from-orange-600 via-amber-500 to-orange-400",
    badge: "bg-orange-500/20 text-orange-300 border-orange-500/40",
    aqiBadge: "bg-orange-500/20 text-orange-300 border-orange-500/40",
    dot: "bg-orange-500",
    iconColor: "text-orange-400",
    label: "High Pollution Risk",
  },
  WARNING: {
    border: "border-amber-500/50 shadow-amber-950/30",
    topBar: "from-amber-500 via-yellow-500 to-amber-400",
    badge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    aqiBadge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    dot: "bg-amber-400",
    iconColor: "text-amber-400",
    label: "Exposure Warning",
  },
} as const;

export const RiskAlertPopup: React.FC<RiskAlertPopupProps> = ({
  item,
  currentIndex,
  totalCount,
  onPrev,
  onNext,
  onDismiss,
  onAcknowledge,
}) => {
  const style = SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.WARNING;

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={`Air quality risk alert for ${item.stationName}`}
      className={`fixed bottom-5 right-5 z-50 w-[calc(100vw-2rem)] sm:w-[26rem] rounded-2xl bg-slate-900/95 backdrop-blur-xl border ${style.border} shadow-2xl overflow-hidden transition-all duration-300`}
    >
      {/* Top Severity Accent Bar */}
      <div className={`h-1 w-full bg-gradient-to-r ${style.topBar}`} />

      <div className="p-4 sm:p-5 space-y-3.5">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${style.dot}`}
              />
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${style.dot}`} />
            </span>

            <span
              className={`inline-flex items-center space-x-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${style.badge}`}
            >
              {item.severity === "WARNING" ? (
                <AlertTriangle className="w-3 h-3" />
              ) : (
                <ShieldAlert className="w-3 h-3" />
              )}
              <span>{style.label}</span>
            </span>

            {item.profileLabel && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                {item.profileLabel}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onDismiss(item)}
            aria-label="Dismiss risk notification"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Title & AQI Pill */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-white leading-snug">{item.title}</h4>
            <div className="flex items-center space-x-1.5 text-[11px] text-slate-400">
              <MapPin className={`w-3.5 h-3.5 shrink-0 ${style.iconColor}`} />
              <span>{item.stationName}</span>
            </div>
          </div>

          <div
            className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-center ${style.aqiBadge}`}
          >
            <div className="text-base font-black leading-none">{Math.round(item.aqiValue)}</div>
            <div className="text-[9px] font-bold uppercase tracking-wider opacity-85 mt-0.5">
              AQI
            </div>
          </div>
        </div>

        {/* Risk Message */}
        <p className="text-xs text-slate-300 leading-relaxed">{item.message}</p>

        {/* Actionable Precaution Box */}
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 flex items-start space-x-2.5">
          <HeartHandshake className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-[11px] text-slate-300 leading-relaxed">
            <span className="font-semibold text-emerald-400">Precaution: </span>
            {item.precaution}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-1 gap-2">
          <div className="flex items-center space-x-2">
            <Link
              href={item.stationId ? `/dashboard?station=${item.stationId}` : "/notifications"}
              onClick={() => onDismiss(item)}
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <span>View Advice</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => onAcknowledge(item)}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
            >
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>{item.alertId ? "Mark Read" : "Got it"}</span>
            </button>
          </div>

          {totalCount > 1 && (
            <div className="flex items-center space-x-1 text-[11px] text-slate-400 font-mono">
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous alert"
                className="p-1 rounded hover:bg-slate-800 hover:text-white transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span>
                {currentIndex + 1}/{totalCount}
              </span>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next alert"
                className="p-1 rounded hover:bg-slate-800 hover:text-white transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
