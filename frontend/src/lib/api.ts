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

async function fetchJSON<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`API error ${res.status}: ${errorBody}`);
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
};

