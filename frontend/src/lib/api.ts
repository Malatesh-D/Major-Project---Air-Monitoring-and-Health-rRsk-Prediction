const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface CurrentAirQuality {
  station_id: number;
  station_name: string;
  station_code: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  distance_km?: number | null;
  aqi: number;
  aqi_category: string;
  prominent_pollutant: string;
  pollutants: {
    pm25?: number | null;
    pm10?: number | null;
    no2?: number | null;
    so2?: number | null;
    co?: number | null;
    o3?: number | null;
    nh3?: number | null;
    pb?: number | null;
  };
  weather?: {
    temperature?: number | null;
    relative_humidity?: number | null;
    wind_speed?: number | null;
    wind_direction?: number | null;
    rainfall?: number | null;
    pressure?: number | null;
  } | null;
  source_provenance: string;
  is_demo: boolean;
  source_timestamp: string;
  ingested_at: string;
  freshness_minutes: number;
}

export interface AirQualityHistoryPoint {
  timestamp: string;
  aqi?: number | null;
  pm25?: number | null;
  pm10?: number | null;
  no2?: number | null;
  so2?: number | null;
  co?: number | null;
  o3?: number | null;
}

export interface SingleHorizonForecast {
  horizon_hours: number;
  target_timestamp: string;
  predicted_aqi: number;
  predicted_category: string;
  predicted_pm25?: number | null;
  predicted_pm10?: number | null;
  confidence_lower: number;
  confidence_upper: number;
  confidence_interval_width: number;
}

export interface StationForecast {
  station_id: number;
  station_name: string;
  generated_at: string;
  model_name: string;
  model_version: string;
  forecasts: SingleHorizonForecast[];
  explainability: {
    summary: string;
    top_contributing_factors: Array<{
      factor: string;
      importance_weight: number;
      influence: string;
    }>;
    explanation_method: string;
  };
}

export interface MapStation {
  id: number;
  code: string;
  name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  elevation?: number | null;
  source: string;
  aqi: number;
  aqi_category: string;
  color: string;
  pm25?: number | null;
  pm10?: number | null;
  prominent_pollutant: string;
  last_updated?: string | null;
  freshness_minutes?: number | null;
  is_demo: boolean;
}

export interface GeospatialRiskZone {
  id: string;
  name: string;
  center: [number, number];
  radius_km: number;
  risk_level: string;
  primary_source: string;
  peak_risk_hours: string;
  recommendation: string;
}

export interface AlertItem {
  id: number;
  station_id: number;
  station_name?: string | null;
  alert_type: string;
  severity: "INFO" | "WARNING" | "DANGER" | "CRITICAL";
  title: string;
  message: string;
  aqi_value: number;
  threshold_value?: number | null;
  is_read: boolean;
  is_active: boolean;
  created_at: string;
}

export interface UserPreferences {
  alert_aqi_threshold: number;
  notify_spikes: boolean;
  notify_forecast_risk: boolean;
  sensitive_groups: string;
  preferred_language: string;
  preferred_station_id?: number | null;
}

export interface ModelMetric {
  model_name: string;
  horizon_hours: number;
  mae: number;
  rmse: number;
  r2: number;
  evaluated_at: string;
  samples_count: number;
}

export interface HealthAdvisory {
  aqi: number;
  aqi_category: string;
  primary_pollutant: string;
  language: string;
  target_group: string;
  headline: string;
  description: string;
  actionable_precautions: Array<{
    category: string;
    recommendation: string;
    precaution_level: string;
  }>;
  official_reference: string;
}

export interface UserProfile {
  id: number;
  phone_number?: string | null;
  phone_verified_at?: string | null;
  email?: string | null;
  full_name?: string | null;
  preferred_language?: string | null;
  is_active: boolean;
  is_admin: boolean;
  terms_accepted_at?: string | null;
  location_consent_at?: string | null;
  created_at: string;
}

export interface OTPChallengeResponse {
  phone_number: string;
  purpose: string;
  expires_in_seconds: number;
  cooldown_seconds: number;
  dev_otp?: string | null;
}

export interface EmailOTPChallengeResponse {
  email: string;
  purpose: string;
  expires_in_seconds: number;
  cooldown_seconds: number;
  delivery_channel: string;
  dev_otp?: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user_id: number;
  phone_number?: string | null;
  email?: string | null;
  full_name?: string | null;
  preferred_language?: string | null;
  is_admin: boolean;
}

const TOKEN_STORAGE_KEY = "airguard_access_token";

export function setAuthToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

async function fetchJSON<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const storedToken = getAuthToken();
  const authHeader: Record<string, string> = storedToken
    ? { Authorization: `Bearer ${storedToken}` }
    : {};

  const res = await fetch(url, {
    credentials: "include", // Enables secure HTTP-only cookies
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeader,
      ...options?.headers,
    },
  });
  if (!res.ok) {
    let detail = `API error ${res.status}`;
    try {
      const errJson = await res.json();
      detail = errJson.detail || errJson.message || detail;
    } catch {
      const errorBody = await res.text();
      if (errorBody) detail = errorBody;
    }
    throw new Error(detail);
  }
  const json = await res.json();
  return json.data as T;
}

export const api = {
  getCurrentAirQuality: (stationId?: number, lat?: number, lon?: number) => {
    const params = new URLSearchParams();
    if (stationId) params.append("station_id", stationId.toString());
    if (lat !== undefined && lon !== undefined) {
      params.append("lat", lat.toString());
      params.append("lon", lon.toString());
    }
    const query = params.toString() ? `?${params.toString()}` : "";
    return fetchJSON<CurrentAirQuality>(`/air-quality/current${query}`);
  },

  getAirQualityHistory: (stationId: number, hours = 24) => {
    return fetchJSON<{ station_id: number; station_name: string; history: AirQualityHistoryPoint[] }>(
      `/air-quality/history?station_id=${stationId}&hours=${hours}`
    );
  },

  getForecasts: (stationId?: number) => {
    const query = stationId ? `?station_id=${stationId}` : "";
    return fetchJSON<StationForecast>(`/forecasts${query}`);
  },

  getAllStationForecasts: () => {
    return fetchJSON<StationForecast[]>("/forecasts/all");
  },

  getModelPerformance: () => {
    return fetchJSON<ModelMetric[]>("/forecasts/performance");
  },

  getMapStations: () => {
    return fetchJSON<MapStation[]>("/map/stations");
  },

  getRiskZones: () => {
    return fetchJSON<GeospatialRiskZone[]>("/map/risk-zones");
  },

  getAlerts: (unreadOnly = false, severity?: string) => {
    const params = new URLSearchParams();
    if (unreadOnly) params.append("unread_only", "true");
    if (severity) params.append("severity", severity);
    const query = params.toString() ? `?${params.toString()}` : "";
    return fetchJSON<AlertItem[]>(`/alerts${query}`);
  },

  markAlertRead: (alertId: number) => {
    return fetchJSON<boolean>(`/alerts/${alertId}/read`, { method: "PATCH" });
  },

  markAllAlertsRead: () => {
    return fetchJSON<number>("/alerts/read-all", { method: "POST" });
  },

  triggerRiskEvaluation: () => {
    return fetchJSON<AlertItem[]>("/alerts/trigger-evaluation", { method: "POST" });
  },

  getPreferences: () => {
    return fetchJSON<UserPreferences>("/preferences");
  },

  updatePreferences: (data: Partial<UserPreferences>) => {
    return fetchJSON<UserPreferences>("/preferences", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  getHealthAdvisory: (aqi: number, pollutant = "PM2.5", language = "en", sensitiveGroup = "general") => {
    return fetchJSON<HealthAdvisory>(
      `/advisories?aqi=${aqi}&prominent_pollutant=${pollutant}&language=${language}&sensitive_group=${sensitiveGroup}`
    );
  },

  getAdminStats: () => {
    return fetchJSON<any>("/admin/stats");
  },

  triggerManualIngestion: () => {
    return fetchJSON<any>("/admin/ingest", { method: "POST" });
  },

  triggerRetraining: () => {
    return fetchJSON<any>("/admin/retrain", { method: "POST" });
  },

  // Firebase ID Token Synchronization
  syncFirebaseUser: async (data: {
    id_token: string;
    terms_accepted?: boolean;
    full_name?: string;
    preferred_language?: string;
    location_consent?: boolean;
  }) => {
    const res = await fetchJSON<TokenResponse>("/auth/firebase-sync", {
      method: "POST",
      body: JSON.stringify(data),
    });
    setAuthToken(res.access_token);
    return res;
  },

  // Free Email OTP Authentication API (No SMS Billing)
  registerEmail: (data: {
    email: string;
    terms_accepted: boolean;
    phone_number?: string;
    full_name?: string;
    preferred_language?: string;
    location_consent?: boolean;
  }) => {
    return fetchJSON<EmailOTPChallengeResponse>("/auth/email/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  requestEmailOTP: (email: string, purpose: string = "login") => {
    return fetchJSON<EmailOTPChallengeResponse>("/auth/email/request-otp", {
      method: "POST",
      body: JSON.stringify({ email, purpose }),
    });
  },

  resendEmailOTP: (email: string, purpose: string = "login") => {
    return fetchJSON<EmailOTPChallengeResponse>("/auth/email/resend-otp", {
      method: "POST",
      body: JSON.stringify({ email, purpose }),
    });
  },

  verifyEmailOTP: async (data: {
    email: string;
    otp: string;
    purpose?: string;
    phone_number?: string;
    full_name?: string;
    preferred_language?: string;
    terms_accepted?: boolean;
    location_consent?: boolean;
  }) => {
    const res = await fetchJSON<TokenResponse>("/auth/email/verify-otp", {
      method: "POST",
      body: JSON.stringify(data),
    });
    setAuthToken(res.access_token);
    return res;
  },

  // Phone Number Authentication API
  registerPhone: (data: {
    phone_number: string;
    terms_accepted: boolean;
    full_name?: string;
    preferred_language?: string;
    location_consent?: boolean;
  }) => {
    return fetchJSON<OTPChallengeResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  requestOTP: (phone_number: string, purpose: string = "login") => {
    return fetchJSON<OTPChallengeResponse>("/auth/request-otp", {
      method: "POST",
      body: JSON.stringify({ phone_number, purpose }),
    });
  },

  resendOTP: (phone_number: string, purpose: string = "login") => {
    return fetchJSON<OTPChallengeResponse>("/auth/resend-otp", {
      method: "POST",
      body: JSON.stringify({ phone_number, purpose }),
    });
  },

  verifyOTP: (data: {
    phone_number: string;
    otp: string;
    purpose?: string;
    full_name?: string;
    preferred_language?: string;
    terms_accepted?: boolean;
    location_consent?: boolean;
  }) => {
    return fetchJSON<TokenResponse>("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  getCurrentUser: () => {
    return fetchJSON<UserProfile>("/auth/me");
  },

  updateProfile: (data: { full_name?: string; preferred_language?: string; location_consent?: boolean }) => {
    return fetchJSON<UserProfile>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  logout: async () => {
    try {
      return await fetchJSON<boolean>("/auth/logout", { method: "POST" });
    } finally {
      setAuthToken(null);
    }
  },

  deleteAccount: async () => {
    try {
      return await fetchJSON<boolean>("/auth/account", { method: "DELETE" });
    } finally {
      setAuthToken(null);
    }
  },

  getDevOTP: (phone_number: string) => {
    return fetchJSON<{ phone_number: string; latest_otp: string }>(
      `/auth/dev-otp?phone_number=${encodeURIComponent(phone_number)}`
    );
  },
};

