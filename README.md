# AirGuard AI: Real-Time Air Pollution Monitoring, AI Forecasting, Geospatial Risk Detection and Intelligent Health Alerts

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2014-black.svg?style=flat&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript%20Strict-blue.svg?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![XGBoost](https://img.shields.io/badge/ML-XGBoost%20Multi--Horizon-orange.svg?style=flat)](https://xgboost.readthedocs.io)
[![CPCB NAQI](https://img.shields.io/badge/Standards-CPCB%20NAQI%20India-green.svg?style=flat)](https://cpcb.nic.in)
[![Docker](https://img.shields.io/badge/Deployment-Docker%20Compose-2496ED.svg?style=flat&logo=docker)](https://www.docker.com)

---

## 1. Executive Summary

**AirGuard AI** is an environmental intelligence and predictive air quality platform engineered to address urban pollution exposure in Indian metropolitan regions, starting with **Bengaluru**.

The platform is designed around 5 practical, life-impacting questions:
1. **What is the air quality around my current location?** (Automatic GPS/PostGIS proximity calculation with station freshness metrics)
2. **Which pollutants are contributing to the pollution?** (Official CPCB sub-index breakdown for PM2.5, PM10, NO2, SO2, CO, O3, and NH3)
3. **How might air pollution change over the next 1, 3, 6, and 24 hours?** (Multi-horizon gradient boosted forecasting with 95% confidence bounds)
4. **Is my area approaching a potentially unhealthy level?** (Automated risk engine detecting emerging spikes, threshold breaches, and high-risk forecast transitions)
5. **What practical precautions should I consider?** (Reviewed health advisories localized in English, Hindi, and Kannada with sensitivity profiling)

---

## 2. System Architecture

```mermaid
flowchart TD
    subgraph Data_Sources["Official Environmental Sources"]
        CPCB["CPCB Real-Time CAAQMS Portal"]
        DataGov["Data.gov.in NAQI API"]
        IMD["IMD / Open-Meteo AWS"]
    end

    subgraph Backend_Services["FastAPI Engine (Python 3.11+)"]
        Ingestion["Resilient Data Ingestion & Deduplication"]
        CPCBCalc["Official CPCB NAQI Calculator"]
        MLPipeline["Multi-Horizon Forecaster (XGBoost)"]
        RiskEngine["Intelligence & Anomaly Engine"]
        SSEBroadcaster["Server-Sent Events (SSE) Broadcaster"]
    end

    subgraph Storage["Persistence & Caching"]
        Postgres[(PostgreSQL 16 + PostGIS)]
        Redis[(Redis Cache & Task Queue)]
        Artifacts[("ml_artifacts (joblib)")]
    end

    subgraph Frontend_App["Next.js 14 App Router (React + TypeScript)"]
        Dashboard["Live Monitoring Dashboard"]
        MapLibreMap["MapLibre GL Geospatial Map"]
        ForecastView["AI Forecast & SHAP Visualizer"]
        NotificationCenter["In-App Alert Feed & Push Opt-in"]
        LanguageSwitch["Multilingual Engine (EN, HI, KN)"]
    end

    CPCB --> Ingestion
    DataGov --> Ingestion
    IMD --> Ingestion

    Ingestion --> CPCBCalc
    CPCBCalc --> Postgres
    Postgres --> MLPipeline
    Artifacts --> MLPipeline
    MLPipeline --> RiskEngine
    RiskEngine --> SSEBroadcaster
    RiskEngine --> Postgres

    Postgres --> Dashboard
    SSEBroadcaster --> NotificationCenter
    Postgres --> MapLibreMap
    MLPipeline --> ForecastView
```

---

## 3. Official Government Data Integration & NAQI Methodology

### A. Data Sources
- **Central Pollution Control Board (CPCB)**: Continuous Ambient Air Quality Monitoring Stations (CAAQMS).
- **Open Government Data Platform India (Data.gov.in)**: Real-time National Air Quality Index API resource.
- **India Meteorological Department (IMD)**: Automated Weather Station (AWS) surface observations (Temperature, Relative Humidity, Wind Velocity, Wind Direction, Atmospheric Pressure).

### B. CPCB NAQI Sub-Index Calculation Formula
The CPCB NAQI calculation follows the MoEFCC linear interpolation formula:
$$I_p = \frac{I_{HI} - I_{LO}}{B_{HI} - B_{LO}} \cdot (C_p - B_{LO}) + I_{LO}$$

Where:
- $C_p$ is pollutant concentration (24-hr rolling avg for PM2.5/PM10, 8-hr for CO/O3).
- $B_{LO}, B_{HI}$ are breakpoint concentrations according to official Indian NAQI criteria.
- $I_{LO}, I_{HI}$ are NAQI category breakpoints:
  - **Good**: 0 – 50
  - **Satisfactory**: 51 – 100
  - **Moderate**: 101 – 200
  - **Poor**: 201 – 300
  - **Very Poor**: 301 – 400
  - **Severe**: 401 – 500

The overall AQI is the maximum sub-index among measured pollutants:
$$\text{AQI} = \max(I_{\text{PM2.5}}, I_{\text{PM10}}, I_{\text{NO2}}, I_{\text{SO2}}, I_{\text{CO}}, I_{\text{O3}}, I_{\text{NH3}})$$

---

## 4. Machine Learning Multi-Horizon Forecasting Engine

### A. Temporal Horizons
- **+1 Hour Ahead** (Immediate transit/outdoor dispatch)
- **+3 Hours Ahead** (Short-term commuting planning)
- **+6 Hours Ahead** (Morning/afternoon shift window)
- **+24 Hours Ahead** (Full-day diurnal exposure planning)

### B. Feature Engineering (Strictly Zero Forward Leakage)
- **Lags**: $t-1, t-2, t-3, t-6, t-12, t-24$ for AQI and PM2.5.
- **Rolling Aggregations**: 3h, 6h, 12h, 24h moving averages and 6h, 24h moving standard deviations computed on shifted past values.
- **Diurnal Encodings**: Cyclical sine/cosine transformation of hour ($\sin(2\pi h/24), \cos(2\pi h/24)$).
- **Meteorology**: Wind dispersion velocity, temperature, relative humidity.
- **Spatial Coordinates**: Latitude, longitude, station elevation.

### C. Validated Held-Out Chronological Evaluation (Test Split)
Evaluated strictly on held-out final 20% chronological split (zero random-split leakage):

| Horizon | Model | MAE | RMSE | $R^2$ Score | Status |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **+1 Hour** | Persistence Baseline | 39.34 | 53.50 | 0.349 | Baseline |
| | Linear Regression | 20.11 | 27.46 | 0.828 | Baseline |
| | **XGBoost Regressor** | **15.70** | **22.32** | **0.887** | **Deployed** |
| **+3 Hours** | Persistence Baseline | 61.18 | 79.85 | -0.449 | Baseline |
| | Linear Regression | 21.00 | 28.27 | 0.818 | Baseline |
| | **XGBoost Regressor** | **15.36** | **21.79** | **0.892** | **Deployed** |
| **+6 Hours** | Persistence Baseline | 66.58 | 85.05 | -0.648 | Baseline |
| | Linear Regression | 21.85 | 29.50 | 0.802 | Baseline |
| | **XGBoost Regressor** | **16.41** | **23.07** | **0.879** | **Deployed** |
| **+24 Hours** | Persistence Baseline | 28.38 | 39.70 | 0.640 | Baseline |
| | Linear Regression | 20.24 | 28.11 | 0.820 | Baseline |
| | **XGBoost Regressor** | **17.11** | **24.13** | **0.867** | **Deployed** |

---

## 5. AirGuard Intelligence & Alert Engine

1. **Threshold Exceeded**: Triggers when observed station AQI crosses user-configured threshold (default: 150 AQI).
2. **Emerging Pollution Spike**: Triggers when current AQI jumps by **+30 points or more** over the rolling 3-hour mean.
3. **High-Risk Forecast Alert**: Triggers when the ML forecaster predicts conditions crossing into Poor or Very Poor ($AQI \ge 200$).
4. **Duplicate Event Suppression**: Configurable 60-minute window prevents notification spam for the same station.
5. **Server-Sent Events (SSE)**: Zero-polling `/api/v1/alerts/stream` delivers alerts instantaneously to active browsers.

---

## 6. Reference Monitoring Stations (Bengaluru Grid)

1. **BTM Layout** (`KA_BLR_BTM`, CPCB) — [12.9128, 77.6092]
2. **Peenya Industrial Area** (`KA_BLR_PEENYA`, KSPCB) — [13.0285, 77.5197]
3. **Silk Board Junction** (`KA_BLR_SILKBOARD`, CPCB) — [12.9176, 77.6238]
4. **City Railway Station, Majestic** (`KA_BLR_MAJESTIC`, CPCB) — [12.9784, 77.5684]
5. **Hebbal Flyover** (`KA_BLR_HEBBAL`, CPCB) — [13.0358, 77.5970]
6. **Saneguruvanahalli, Basaveshwaranagar** (`KA_BLR_BASAVESHWAR`, CPCB) — [12.9901, 77.5458]
7. **BWSSB Kadabesanahalli, ORR** (`KA_BLR_KADABESANAHALLI`, CPCB) — [12.9366, 77.6917]
8. **Jayanagar 4th Block** (`KA_BLR_JAYANAGAR`, CPCB) — [12.9299, 77.5824]

---

## 7. Local Development Quickstart

### Prerequisites
- Python 3.11+
- Node.js 18+ (Node 20 or 22 recommended)
- Docker Desktop (Optional, for full containerization)

### Step 1: Clone and Configure Environment
```bash
git clone https://github.com/your-username/airguard-ai.git
cd airguard-ai
cp .env.example .env
```

### Step 2: Start Backend (FastAPI)
```bash
# Set up Python virtual environment
python -m venv venv

# Windows
.\venv\Scripts\activate
# Linux/macOS
# source venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt

# Train models & generate serialized artifacts
python -m backend.app.ml.train_models

# Run backend API server
uvicorn backend.app.main:app --reload --port 8000
```
- API Docs: `http://localhost:8000/api/v1/docs`
- Health check: `http://localhost:8000/api/v1/health`

### Step 3: Start Frontend (Next.js 14)
```bash
cd frontend
npm install
npm run dev
```
- Application Web Interface: `http://localhost:3000`

---

## 8. Docker Compose Deployment

To deploy the entire production stack (PostgreSQL 16 + PostGIS, Redis 7, FastAPI Backend, and Next.js Frontend):

```bash
docker-compose up --build -d
```
All services will start automatically:
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- API Docs: `http://localhost:8000/api/v1/docs`

---

## 9. Automated Test Suite

Run the full pytest suite:
```bash
# Windows PowerShell
$env:PYTHONPATH="."
.\venv\Scripts\python.exe -m pytest backend/tests/test_api.py -v

# Linux/macOS
PYTHONPATH=. pytest backend/tests/test_api.py -v
```

**Verification Results: 13 / 13 Passed (100%):**
- `test_health_endpoint` PASSED
- `test_cpcb_sub_index_calculation` PASSED
- `test_cpcb_category_mapping` PASSED
- `test_cpcb_overall_aqi` PASSED
- `test_current_air_quality_endpoint` PASSED
- `test_current_air_quality_with_coordinates` PASSED
- `test_nearby_stations_endpoint` PASSED
- `test_forecasts_endpoint` PASSED
- `test_model_performance_metrics` PASSED
- `test_map_endpoints` PASSED
- `test_health_advisories_multilingual` PASSED
- `test_alerts_lifecycle` PASSED
- `test_auth_registration_and_login` PASSED

---

## 10. Security & Privacy Safeguards

- **Zero Location History Tracking**: User GPS coordinates are processed ephemerally on the client to find nearest stations; continuous movement tracks are never recorded.
- **Client Data Deletion**: Dedicated deletion button in Settings immediately resets all client-side preferences and cached coordinates.
- **No Hardcoded Secrets**: Credentials, JWT secrets, and API keys are strictly loaded via `.env`.
- **JWT Authorization**: Admin operations (manual ingestion, retraining triggers) are guarded via bearer token authentication.

---

## 11. Academic Evaluation & License

Developed as a major academic project demonstrating full-stack engineering, environmental data pipelines, machine learning forecasting, and geospatial intelligence.
Released under the MIT License.

