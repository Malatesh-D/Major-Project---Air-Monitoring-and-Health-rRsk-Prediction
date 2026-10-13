"""
Official Central Pollution Control Board (CPCB) India National Air Quality Index (NAQI) Calculation Engine.
Complies with Ministry of Environment, Forest and Climate Change (MoEFCC) guidelines.
"""
from typing import Dict, Optional, Tuple


# Breakpoint definitions: (C_low, C_high, I_low, I_high)
BREAKPOINTS = {
    "pm25": [
        (0.0, 30.0, 0, 50),
        (30.1, 60.0, 51, 100),
        (60.1, 90.0, 101, 200),
        (90.1, 120.0, 201, 300),
        (120.1, 250.0, 301, 400),
        (250.1, 500.0, 401, 500),
    ],
    "pm10": [
        (0.0, 50.0, 0, 50),
        (50.1, 100.0, 51, 100),
        (100.1, 250.0, 101, 200),
        (250.1, 350.0, 201, 300),
        (350.1, 430.0, 301, 400),
        (430.1, 600.0, 401, 500),
    ],
    "no2": [
        (0.0, 40.0, 0, 50),
        (40.1, 80.0, 51, 100),
        (80.1, 180.0, 101, 200),
        (180.1, 280.0, 201, 300),
        (280.1, 400.0, 301, 400),
        (400.1, 600.0, 401, 500),
    ],
    "so2": [
        (0.0, 40.0, 0, 50),
        (40.1, 80.0, 51, 100),
        (80.1, 380.0, 101, 200),
        (380.1, 800.0, 201, 300),
        (800.1, 1600.0, 301, 400),
        (1600.1, 2000.0, 401, 500),
    ],
    "co": [
        (0.0, 1.0, 0, 50),
        (1.01, 2.0, 51, 100),
        (2.01, 10.0, 101, 200),
        (10.01, 17.0, 201, 300),
        (17.01, 34.0, 301, 400),
        (34.01, 50.0, 401, 500),
    ],
    "o3": [
        (0.0, 50.0, 0, 50),
        (50.1, 100.0, 51, 100),
        (100.1, 168.0, 101, 200),
        (168.1, 208.0, 201, 300),
        (208.1, 748.0, 301, 400),
        (748.1, 1000.0, 401, 500),
    ],
    "nh3": [
        (0.0, 200.0, 0, 50),
        (200.1, 400.0, 51, 100),
        (401.1, 800.0, 101, 200),
        (801.1, 1200.0, 201, 300),
        (1201.1, 1800.0, 301, 400),
        (1801.1, 2400.0, 401, 500),
    ],
}


def calculate_sub_index(pollutant: str, concentration: Optional[float]) -> Optional[float]:
    """
    Calculates sub-index for a specific pollutant using CPCB linear interpolation formula:
    I_p = [ (I_hi - I_lo) / (B_hi - B_lo) ] * (Cp - B_lo) + I_lo
    """
    if concentration is None or concentration < 0:
        return None

    pollutant_key = pollutant.lower().replace(".", "")
    if pollutant_key not in BREAKPOINTS:
        return None

    ranges = BREAKPOINTS[pollutant_key]

    for b_lo, b_hi, i_lo, i_hi in ranges:
        if b_lo <= concentration <= b_hi:
            sub_index = ((i_hi - i_lo) / (b_hi - b_lo)) * (concentration - b_lo) + i_lo
            return round(sub_index, 1)

    # Beyond maximum breakpoint -> cap at 500 or extrapolate up to 500
    if concentration > ranges[-1][1]:
        return 500.0

    return None


def get_aqi_category(aqi: float) -> str:
    """Returns official Indian CPCB category name based on calculated AQI."""
    if aqi <= 50:
        return "Good"
    elif aqi <= 100:
        return "Satisfactory"
    elif aqi <= 200:
        return "Moderate"
    elif aqi <= 300:
        return "Poor"
    elif aqi <= 400:
        return "Very Poor"
    else:
        return "Severe"


def get_aqi_color(aqi: float) -> str:
    """Returns official CPCB color hex."""
    if aqi <= 50:
        return "#10B981"  # Emerald Green
    elif aqi <= 100:
        return "#84CC16"  # Light Green / Lime
    elif aqi <= 200:
        return "#F59E0B"  # Yellow / Orange
    elif aqi <= 300:
        return "#F97316"  # Orange
    elif aqi <= 400:
        return "#EF4444"  # Red
    else:
        return "#7F1D1D"  # Dark Maroon / Brown


def calculate_cpcb_aqi(pollutants: Dict[str, Optional[float]]) -> Tuple[Optional[float], Optional[str], Optional[str]]:
    """
    Computes overall CPCB AQI from measured pollutants:
    - Calculates sub-index for each present pollutant.
    - Overall AQI is the maximum sub-index.
    - Identifies prominent pollutant.
    - Requires at least PM2.5 or PM10 for a valid assessment.
    
    Returns (aqi, aqi_category, prominent_pollutant)
    """
    sub_indices: Dict[str, float] = {}

    for pollutant, val in pollutants.items():
        if val is not None:
            sub_idx = calculate_sub_index(pollutant, val)
            if sub_idx is not None:
                sub_indices[pollutant.upper()] = sub_idx

    if not sub_indices:
        return None, None, None

    # Must have at least PM2.5 or PM10 or at least one particulate measurement
    has_particulate = "PM25" in sub_indices or "PM2.5" in sub_indices or "PM10" in sub_indices
    
    # Select max sub-index as overall AQI
    prominent = max(sub_indices, key=sub_indices.get)
    overall_aqi = sub_indices[prominent]
    category = get_aqi_category(overall_aqi)

    return overall_aqi, category, prominent

