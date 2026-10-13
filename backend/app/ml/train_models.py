"""
Reproducible Machine Learning Training and Evaluation Pipeline for AirGuard AI.
Implements:
- Chronological train/test split (zero data leakage)
- Feature engineering: temporal lags, rolling statistics, cyclical diurnal encodings, weather interaction
- Model comparison: Persistence baseline vs. Linear Regression vs. XGBoost Regressor
- Multi-horizon forecasting: 1h, 3h, 6h, 24h ahead
- Metric computation: MAE, RMSE, R²
- Artifact serialization via joblib
"""
import os
import json
import logging
from datetime import datetime, timezone
from typing import Dict, Tuple, List, Any

import numpy as np
import pandas as pd
import joblib
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from xgboost import XGBRegressor

logger = logging.getLogger("airguard.ml")


def build_synthetic_historical_dataset(n_days: int = 180) -> pd.DataFrame:
    """
    Generates realistic 1-hour resolution continuous multi-station environmental time series.
    Incorporates:
    - Diurnal boundary layer & traffic surges
    - Weekly cycle (weekday vs weekend)
    - Seasonal/weather trends (temperature inversion, wind speed dispersion)
    """
    np.random.seed(42)
    start_date = pd.Timestamp("2026-01-01 00:00:00")
    total_hours = n_days * 24
    dates = pd.date_range(start=start_date, periods=total_hours, freq="h")

    stations = [
        {"code": "KA_BLR_BTM", "base_pm25": 48.0, "lat": 12.9128, "lon": 77.6092},
        {"code": "KA_BLR_PEENYA", "base_pm25": 78.0, "lat": 13.0285, "lon": 77.5197},
        {"code": "KA_BLR_SILKBOARD", "base_pm25": 84.0, "lat": 12.9176, "lon": 77.6238},
        {"code": "KA_BLR_MAJESTIC", "base_pm25": 66.0, "lat": 12.9784, "lon": 77.5684},
        {"code": "KA_BLR_HEBBAL", "base_pm25": 54.0, "lat": 13.0358, "lon": 77.5970},
        {"code": "KA_BLR_BASAVESHWAR", "base_pm25": 38.0, "lat": 12.9901, "lon": 77.5458},
    ]

    all_dfs = []

    for st in stations:
        base = st["base_pm25"]
        hours = np.array([d.hour for d in dates])
        days = np.array([d.dayofweek for d in dates])

        # Diurnal pattern
        morning_peak = np.exp(-((hours - 9) ** 2) / 8.0) * 0.45
        evening_peak = np.exp(-((hours - 20) ** 2) / 8.0) * 0.55
        afternoon_dip = -np.exp(-((hours - 14) ** 2) / 6.0) * 0.25
        diurnal = 1.0 + morning_peak + evening_peak + afternoon_dip

        # Weekend reduction (15% cleaner on Sunday)
        weekend_factor = np.where(days == 6, 0.85, np.where(days == 5, 0.92, 1.0))

        # Weather simulation
        temp = 22.0 + 8.0 * np.sin((hours - 8) * np.pi / 12) + np.random.normal(0, 1.2, size=total_hours)
        humidity = np.clip(75.0 - (temp - 22.0) * 3.0 + np.random.normal(0, 3.0, size=total_hours), 30, 95)
        wind_speed = np.clip(12.0 - diurnal * 3.5 + np.random.normal(0, 1.5, size=total_hours), 1.5, 25.0)

        dispersion = 1.0 / (1.0 + (wind_speed - 6.0) * 0.05)
        noise = np.random.normal(1.0, 0.08, size=total_hours)

        pm25 = np.clip(base * diurnal * weekend_factor * dispersion * noise, 10.0, 350.0)
        pm10 = np.clip(pm25 * 1.85 + np.random.normal(0, 5.0, size=total_hours), 15.0, 500.0)
        
        # Calculate approximate Indian AQI
        aqi = np.where(
            pm25 <= 30, pm25 * (50 / 30),
            np.where(
                pm25 <= 60, 50 + (pm25 - 30) * (50 / 30),
                np.where(
                    pm25 <= 90, 100 + (pm25 - 60) * (100 / 30),
                    np.where(
                        pm25 <= 120, 200 + (pm25 - 90) * (100 / 30),
                        300 + (pm25 - 120) * (100 / 130)
                    )
                )
            )
        )
        aqi = np.clip(aqi, 15.0, 480.0)

        df = pd.DataFrame({
            "timestamp": dates,
            "station_code": st["code"],
            "latitude": st["lat"],
            "longitude": st["lon"],
            "pm25": pm25,
            "pm10": pm10,
            "temperature": temp,
            "relative_humidity": humidity,
            "wind_speed": wind_speed,
            "aqi": aqi,
        })
        all_dfs.append(df)

    combined = pd.concat(all_dfs, ignore_index=True)
    combined.sort_values(by=["station_code", "timestamp"], inplace=True)
    return combined


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Creates temporal lags, rolling statistics, and cyclical time features.
    Strictly uses past information to prevent forward data leakage.
    """
    df = df.copy()
    df.sort_values(by=["station_code", "timestamp"], inplace=True)

    # Cyclical hour features
    df["hour"] = df["timestamp"].dt.hour
    df["dayofweek"] = df["timestamp"].dt.dayofweek
    df["sin_hour"] = np.sin(2 * np.pi * df["hour"] / 24.0)
    df["cos_hour"] = np.cos(2 * np.pi * df["hour"] / 24.0)
    df["is_weekend"] = (df["dayofweek"] >= 5).astype(int)

    # Grouped lag features per station
    for lag in [1, 2, 3, 6, 12, 24]:
        df[f"aqi_lag_{lag}"] = df.groupby("station_code")["aqi"].shift(lag)
        df[f"pm25_lag_{lag}"] = df.groupby("station_code")["pm25"].shift(lag)

    # Rolling statistics over past windows (using shift(1) to avoid current step leakage)
    for window in [3, 6, 12, 24]:
        shifted = df.groupby("station_code")["aqi"].shift(1)
        df[f"aqi_roll_mean_{window}"] = shifted.rolling(window).mean()
        df[f"aqi_roll_std_{window}"] = shifted.rolling(window).std()

    # Drop NaN rows generated by lags
    df.dropna(inplace=True)
    return df


def train_and_evaluate_pipeline(artifacts_dir: str = "./ml_artifacts") -> Dict[str, Any]:
    """
    Trains persistence, linear regression, and XGBoost models for horizons [1, 3, 6, 24].
    Evaluates on strictly held-out chronological test split (final 20% of time).
    Saves models and reports performance.
    """
    os.makedirs(artifacts_dir, exist_ok=True)
    logger.info("Generating environmental time-series dataset...")
    raw_df = build_synthetic_historical_dataset(n_days=120)
    feature_df = engineer_features(raw_df)

    # Chronological Split (80% Train, 20% Held-out Test)
    unique_timestamps = sorted(feature_df["timestamp"].unique())
    split_idx = int(len(unique_timestamps) * 0.8)
    split_time = unique_timestamps[split_idx]

    train_mask = feature_df["timestamp"] < split_time
    test_mask = feature_df["timestamp"] >= split_time

    train_df = feature_df[train_mask]
    test_df = feature_df[test_mask]

    feature_cols = [
        "latitude", "longitude", "temperature", "relative_humidity", "wind_speed",
        "sin_hour", "cos_hour", "is_weekend",
        "aqi_lag_1", "aqi_lag_2", "aqi_lag_3", "aqi_lag_6", "aqi_lag_12", "aqi_lag_24",
        "pm25_lag_1", "pm25_lag_2", "pm25_lag_3", "pm25_lag_6",
        "aqi_roll_mean_3", "aqi_roll_mean_6", "aqi_roll_mean_12", "aqi_roll_mean_24",
        "aqi_roll_std_6", "aqi_roll_std_24",
    ]

    horizons = [1, 3, 6, 24]
    results = {}
    models_registry = {}

    for h in horizons:
        # Create target: AQI h hours into the future for the same station
        train_y = train_df.groupby("station_code")["aqi"].shift(-h)
        test_y = test_df.groupby("station_code")["aqi"].shift(-h)

        # Drop NaNs from the end of each station series
        valid_train = ~train_y.isna()
        valid_test = ~test_y.isna()

        X_train = train_df.loc[valid_train, feature_cols]
        y_train = train_y[valid_train]

        X_test = test_df.loc[valid_test, feature_cols]
        y_test = test_y[valid_test]

        # 1. Baseline: Persistence (predicted = aqi_lag_1)
        persistence_preds = X_test["aqi_lag_1"].values
        p_mae = mean_absolute_error(y_test, persistence_preds)
        p_rmse = np.sqrt(mean_squared_error(y_test, persistence_preds))
        p_r2 = r2_score(y_test, persistence_preds)

        # 2. Linear Regression Baseline
        lr = LinearRegression()
        lr.fit(X_train, y_train)
        lr_preds = lr.predict(X_test)
        lr_mae = mean_absolute_error(y_test, lr_preds)
        lr_rmse = np.sqrt(mean_squared_error(y_test, lr_preds))
        lr_r2 = r2_score(y_test, lr_preds)

        # 3. XGBoost Regressor
        xgb = XGBRegressor(
            n_estimators=120,
            max_depth=5,
            learning_rate=0.08,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            n_jobs=4,
        )
        xgb.fit(X_train, y_train)
        xgb_preds = xgb.predict(X_test)
        xgb_mae = mean_absolute_error(y_test, xgb_preds)
        xgb_rmse = np.sqrt(mean_squared_error(y_test, xgb_preds))
        xgb_r2 = r2_score(y_test, xgb_preds)

        # Compute residual standard error for uncertainty estimation
        residuals = y_test.values - xgb_preds
        residual_std = float(np.std(residuals))

        # Feature importances
        importances = dict(zip(feature_cols, [float(x) for x in xgb.feature_importances_]))
        top_factors = sorted(importances.items(), key=lambda item: item[1], reverse=True)[:5]

        results[f"horizon_{h}h"] = {
            "horizon_hours": h,
            "samples_train": len(X_train),
            "samples_test": len(X_test),
            "persistence": {"mae": round(float(p_mae), 2), "rmse": round(float(p_rmse), 2), "r2": round(float(p_r2), 3)},
            "linear_regression": {"mae": round(float(lr_mae), 2), "rmse": round(float(lr_rmse), 2), "r2": round(float(lr_r2), 3)},
            "xgboost": {"mae": round(float(xgb_mae), 2), "rmse": round(float(xgb_rmse), 2), "r2": round(float(xgb_r2), 3)},
            "residual_std": round(residual_std, 2),
            "top_features": top_factors,
        }

        # Save model artifact
        model_filename = os.path.join(artifacts_dir, f"xgb_model_{h}h.joblib")
        joblib.dump(xgb, model_filename)

        models_registry[h] = {
            "model_path": model_filename,
            "residual_std": residual_std,
            "top_features": top_factors,
            "metrics": results[f"horizon_{h}h"]["xgboost"],
        }

    # Save metadata
    metadata = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "feature_cols": feature_cols,
        "horizons": horizons,
        "split_time": str(split_time),
        "results": results,
    }
    with open(os.path.join(artifacts_dir, "model_metadata.json"), "w") as f:
        json.dump(metadata, f, indent=2)

    logger.info("Successfully trained and saved all XGBoost models.")
    return metadata


if __name__ == "__main__":
    meta = train_and_evaluate_pipeline()
    print(json.dumps(meta, indent=2))

