"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { AlertItem, CurrentAirQuality, api } from "@/lib/api";
import { RiskAlertPopup, RiskPopupItem } from "@/components/RiskAlertPopup";

interface RiskPreferences {
  threshold: number;
  sensitiveProfile: string;
  notifySpikes: boolean;
  notifyForecastRisk: boolean;
}

interface NotificationContextType {
  alerts: AlertItem[];
  unreadCount: number;
  toast: AlertItem | null;
  clearToast: () => void;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refreshAlerts: () => Promise<void>;
  evaluateExposureRisk: (
    aqiData: CurrentAirQuality,
    sensitiveGroupOverride?: string
  ) => void;
  reloadRiskSettings: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  alerts: [],
  unreadCount: 0,
  toast: null,
  clearToast: () => {},
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  refreshAlerts: async () => {},
  evaluateExposureRisk: () => {},
  reloadRiskSettings: async () => {},
});

const DISMISSED_STORAGE_KEY = "airguard_dismissed_risk_popups";
const SENSITIVE_GROUPS = new Set(["children", "elderly", "respiratory"]);

const PROFILE_LABELS: Record<string, string> = {
  general: "General Public",
  children: "Children & Infants",
  elderly: "Senior Citizens (65+)",
  respiratory: "Asthma & Respiratory",
};

const SEVERITY_RANK: Record<string, number> = {
  CRITICAL: 3,
  DANGER: 2,
  WARNING: 1,
  INFO: 0,
};

function getPrecautionForRisk(aqi: number, profile: string): string {
  const isSensitive = SENSITIVE_GROUPS.has(profile);
  if (aqi >= 300) {
    return "Avoid all outdoor physical activity, keep windows sealed, run an air purifier if available, and wear a fitted N95/FFP2 mask if stepping outside is unavoidable.";
  }
  if (aqi >= 200) {
    return isSensitive
      ? "Stay indoors, keep quick-relief medication accessible, avoid all outdoor exertion, and use an N95 mask if going outside."
      : "Limit prolonged outdoor exertion, wear an N95 mask during commutes, and keep indoor ventilation filtered.";
  }
  if (isSensitive) {
    return "Sensitive individuals should reduce intense or prolonged outdoor activities, take frequent breaks indoors, and monitor breathing symptoms.";
  }
  return "Consider reducing heavy outdoor workouts near high-traffic corridors and check hourly AI forecasts before planning outdoor commutes.";
}

function getEffectiveThreshold(baseThreshold: number, profile: string): number {
  if (SENSITIVE_GROUPS.has(profile)) {
    return Math.min(baseThreshold, 101);
  }
  return baseThreshold;
}

function loadDismissedKeys(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(DISMISSED_STORAGE_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissedKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadDismissedKeys();
    current.add(key);
    sessionStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // Ignore storage errors
  }
}

function readLocalPreferences(): RiskPreferences {
  if (typeof window === "undefined") {
    return {
      threshold: 150,
      sensitiveProfile: "general",
      notifySpikes: true,
      notifyForecastRisk: true,
    };
  }
  const savedThreshold = Number(localStorage.getItem("airguard_threshold"));
  const savedProfile = localStorage.getItem("airguard_profile") || "general";
  const notifySpikes = localStorage.getItem("airguard_notify_spikes") !== "false";
  const notifyForecastRisk = localStorage.getItem("airguard_notify_forecast") !== "false";
  return {
    threshold: Number.isFinite(savedThreshold) && savedThreshold >= 50 ? savedThreshold : 150,
    sensitiveProfile: savedProfile,
    notifySpikes,
    notifyForecastRisk,
  };
}

function triggerDesktopNotification(item: RiskPopupItem, notifiedSet: Set<string>) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted" || notifiedSet.has(item.key)) return;
  try {
    notifiedSet.add(item.key);
    new Notification(`AirGuard AI • ${item.title}`, {
      body: `${item.stationName} (AQI ${Math.round(item.aqiValue)}) — ${item.precaution}`,
      tag: item.key,
    });
  } catch {
    // Desktop notifications may fail in restricted browser contexts
  }
}

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [toast, setToast] = useState<AlertItem | null>(null);
  const [popupQueue, setPopupQueue] = useState<RiskPopupItem[]>([]);
  const [popupIndex, setPopupIndex] = useState<number>(0);

  const prefsRef = useRef<RiskPreferences>(readLocalPreferences());
  const desktopNotifiedRef = useRef<Set<string>>(new Set());

  const loadPreferences = useCallback(async (): Promise<RiskPreferences> => {
    const local = readLocalPreferences();
    try {
      const remote = await api.getPreferences();
      const hasLocalThreshold =
        typeof window !== "undefined" && localStorage.getItem("airguard_threshold") !== null;
      const hasLocalProfile =
        typeof window !== "undefined" && localStorage.getItem("airguard_profile") !== null;

      const merged: RiskPreferences = {
        threshold: hasLocalThreshold ? local.threshold : remote.alert_aqi_threshold || 150,
        sensitiveProfile: hasLocalProfile
          ? local.sensitiveProfile
          : remote.sensitive_groups === "none"
          ? "general"
          : remote.sensitive_groups || "general",
        notifySpikes: local.notifySpikes && remote.notify_spikes,
        notifyForecastRisk: local.notifyForecastRisk && remote.notify_forecast_risk,
      };
      prefsRef.current = merged;
      return merged;
    } catch {
      prefsRef.current = local;
      return local;
    }
  }, []);

  const mapBackendAlertToPopup = useCallback(
    (alert: AlertItem, profile: string): RiskPopupItem | null => {
      if (alert.severity === "INFO") return null;
      return {
        key: `alert-${alert.id}`,
        alertId: alert.id,
        stationId: alert.station_id,
        stationName: alert.station_name || "Bengaluru Monitoring Station",
        severity: alert.severity === "CRITICAL" || alert.severity === "DANGER" ? alert.severity : "WARNING",
        alertType: alert.alert_type,
        title: alert.title,
        message: alert.message,
        aqiValue: alert.aqi_value,
        thresholdValue: alert.threshold_value,
        precaution: getPrecautionForRisk(alert.aqi_value, profile),
        profileLabel: SENSITIVE_GROUPS.has(profile) ? PROFILE_LABELS[profile] : undefined,
      };
    },
    []
  );

  const buildLocalExposurePopup = useCallback(
    (
      stationId: number,
      stationName: string,
      aqi: number,
      category: string,
      prominentPollutant: string,
      prefs: RiskPreferences
    ): RiskPopupItem | null => {
      const effectiveThreshold = getEffectiveThreshold(prefs.threshold, prefs.sensitiveProfile);
      if (aqi < effectiveThreshold) return null;

      const severity: "CRITICAL" | "DANGER" | "WARNING" =
        aqi >= 300 ? "CRITICAL" : aqi >= 200 ? "DANGER" : "WARNING";
      const isSensitive = SENSITIVE_GROUPS.has(prefs.sensitiveProfile);
      const profileName = PROFILE_LABELS[prefs.sensitiveProfile] || "General Public";

      return {
        key: `exposure-${stationId}-${severity}-${effectiveThreshold}`,
        stationId,
        stationName,
        severity,
        alertType: "EXPOSURE_RISK",
        title:
          severity === "CRITICAL"
            ? "Severe Air Pollution Exposure"
            : severity === "DANGER"
            ? "Unhealthy Air Quality Detected"
            : isSensitive
            ? `Health Risk for ${profileName}`
            : "Air Quality Exceeded Your Threshold",
        message: isSensitive
          ? `${stationName} is currently at ${Math.round(aqi)} AQI (${category}) driven by ${prominentPollutant}, which poses elevated risk for ${profileName.toLowerCase()} (threshold ${effectiveThreshold} AQI).`
          : `${stationName} is currently at ${Math.round(aqi)} AQI (${category}) driven by ${prominentPollutant}, exceeding your alert threshold of ${effectiveThreshold} AQI.`,
        aqiValue: aqi,
        thresholdValue: effectiveThreshold,
        precaution: getPrecautionForRisk(aqi, prefs.sensitiveProfile),
        profileLabel: isSensitive ? profileName : undefined,
      };
    },
    []
  );

  const syncPopupQueue = useCallback((candidates: RiskPopupItem[]) => {
    const dismissed = loadDismissedKeys();
    const deduped = new Map<string, RiskPopupItem>();

    for (const item of candidates) {
      if (dismissed.has(item.key)) continue;
      if (!deduped.has(item.key)) {
        deduped.set(item.key, item);
      }
    }

    const sorted = Array.from(deduped.values()).sort((a, b) => {
      const rankDiff = (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0);
      if (rankDiff !== 0) return rankDiff;
      return b.aqiValue - a.aqiValue;
    });

    setPopupQueue(sorted);
    setPopupIndex((prev) => (sorted.length === 0 ? 0 : Math.min(prev, sorted.length - 1)));

    if (sorted.length > 0) {
      triggerDesktopNotification(sorted[0], desktopNotifiedRef.current);
    }
  }, []);

  const refreshAlerts = useCallback(async () => {
    try {
      const prefs = await loadPreferences();
      const data = await api.getAlerts(false);
      setAlerts(data);

      const candidates: RiskPopupItem[] = [];
      for (const a of data) {
        if (a.is_read || !a.is_active) continue;
        if (a.alert_type === "POLLUTION_SPIKE" && !prefs.notifySpikes) continue;
        if (a.alert_type === "FORECAST_HIGH_RISK" && !prefs.notifyForecastRisk) continue;
        const mapped = mapBackendAlertToPopup(a, prefs.sensitiveProfile);
        if (mapped) candidates.push(mapped);
      }

      // Check already-granted geolocation exposure silently without prompting
      if (
        typeof navigator !== "undefined" &&
        navigator.permissions &&
        navigator.geolocation
      ) {
        try {
          const perm = await navigator.permissions.query({ name: "geolocation" });
          if (perm.state === "granted") {
            const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
              navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 4000 })
            );
            const localAQI = await api.getCurrentAirQuality(
              undefined,
              pos.coords.latitude,
              pos.coords.longitude
            );
            const localPopup = buildLocalExposurePopup(
              localAQI.station_id,
              localAQI.station_name,
              localAQI.aqi,
              localAQI.aqi_category,
              localAQI.prominent_pollutant,
              prefs
            );
            if (localPopup) candidates.unshift(localPopup);
          }
        } catch {
          // Ignore geolocation errors
        }
      }

      syncPopupQueue(candidates);
    } catch {
      // Fallback silently if offline or initializing
    }
  }, [loadPreferences, mapBackendAlertToPopup, buildLocalExposurePopup, syncPopupQueue]);

  const evaluateExposureRisk = useCallback(
    (aqiData: CurrentAirQuality, sensitiveGroupOverride?: string) => {
      const basePrefs = readLocalPreferences();
      const prefs: RiskPreferences = {
        ...basePrefs,
        threshold: prefsRef.current.threshold || basePrefs.threshold,
        sensitiveProfile: sensitiveGroupOverride || prefsRef.current.sensitiveProfile || basePrefs.sensitiveProfile,
      };
      const localPopup = buildLocalExposurePopup(
        aqiData.station_id,
        aqiData.station_name,
        aqiData.aqi,
        aqiData.aqi_category,
        aqiData.prominent_pollutant,
        prefs
      );

      if (!localPopup) return;
      const dismissed = loadDismissedKeys();
      if (dismissed.has(localPopup.key)) return;

      setPopupQueue((prev) => {
        const filtered = prev.filter((p) => p.key !== localPopup.key);
        const nextQueue = [localPopup, ...filtered];
        setPopupIndex(0);
        triggerDesktopNotification(localPopup, desktopNotifiedRef.current);
        return nextQueue;
      });
    },
    [buildLocalExposurePopup]
  );

  const reloadRiskSettings = useCallback(async () => {
    await refreshAlerts();
  }, [refreshAlerts]);

  const markAsRead = async (id: number) => {
    try {
      await api.markAlertRead(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: true } : a)));
      setPopupQueue((prev) => prev.filter((p) => p.alertId !== id));
      setPopupIndex(0);
    } catch (e) {
      console.error(e);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.markAllAlertsRead();
      setAlerts((prev) => prev.map((a) => ({ ...a, is_read: true })));
      setPopupQueue((prev) => prev.filter((p) => !p.alertId));
      setPopupIndex(0);
    } catch (e) {
      console.error(e);
    }
  };

  const clearToast = () => setToast(null);

  const handleDismissPopup = (item: RiskPopupItem) => {
    saveDismissedKey(item.key);
    setPopupQueue((prev) => {
      const next = prev.filter((p) => p.key !== item.key);
      setPopupIndex((idx) => (next.length === 0 ? 0 : Math.min(idx, next.length - 1)));
      return next;
    });
  };

  const handleAcknowledgePopup = async (item: RiskPopupItem) => {
    if (item.alertId) {
      await markAsRead(item.alertId);
    }
    handleDismissPopup(item);
  };

  useEffect(() => {
    refreshAlerts();

    const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource(`${apiBase}/alerts/stream`);

      eventSource.addEventListener("alert", (event) => {
        try {
          const newAlert: AlertItem = JSON.parse(event.data);
          setAlerts((prev) => [newAlert, ...prev]);
          setToast(newAlert);

          const mapped = mapBackendAlertToPopup(newAlert, prefsRef.current.sensitiveProfile);
          if (mapped) {
            setPopupQueue((prev) => {
              const next = [mapped, ...prev.filter((p) => p.key !== mapped.key)];
              setPopupIndex(0);
              triggerDesktopNotification(mapped, desktopNotifiedRef.current);
              return next;
            });
          }
        } catch (err) {
          console.error("Failed to parse incoming SSE alert", err);
        }
      });

      eventSource.onerror = () => {
        if (eventSource) {
          eventSource.close();
        }
      };
    } catch {
      // EventSource not supported or blocked
    }

    const interval = setInterval(refreshAlerts, 60000);

    return () => {
      clearInterval(interval);
      if (eventSource) eventSource.close();
    };
  }, [refreshAlerts, mapBackendAlertToPopup]);

  const unreadCount = alerts.filter((a) => !a.is_read).length;
  const activePopup = popupQueue[popupIndex] || null;

  return (
    <NotificationContext.Provider
      value={{
        alerts,
        unreadCount,
        toast,
        clearToast,
        markAsRead,
        markAllAsRead,
        refreshAlerts,
        evaluateExposureRisk,
        reloadRiskSettings,
      }}
    >
      {children}
      {activePopup && (
        <RiskAlertPopup
          item={activePopup}
          currentIndex={popupIndex}
          totalCount={popupQueue.length}
          onPrev={() =>
            setPopupIndex((prev) => (prev - 1 + popupQueue.length) % popupQueue.length)
          }
          onNext={() => setPopupIndex((prev) => (prev + 1) % popupQueue.length)}
          onDismiss={handleDismissPopup}
          onAcknowledge={handleAcknowledgePopup}
        />
      )}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
