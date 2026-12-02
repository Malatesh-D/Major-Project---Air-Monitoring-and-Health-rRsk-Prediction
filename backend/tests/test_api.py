import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.core.database import Base, engine, SessionLocal
from backend.app.services.data_ingestion import seed_realistic_historical_and_live_data
from backend.app.services.alert_engine import evaluate_all_stations
from backend.app.services.cpcb_calculator import (
    calculate_sub_index,
    get_aqi_category,
    calculate_cpcb_aqi,
)


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    seed_realistic_historical_and_live_data(db, hours_back=72)
    evaluate_all_stations(db)
    db.close()
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def test_health_endpoint(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["status"] == "healthy"
    assert data["data"]["database_connected"] is True


def test_cpcb_sub_index_calculation():
    # PM2.5: 0-30 -> 0-50
    assert calculate_sub_index("pm25", 15.0) == 25.0
    # PM2.5: 30.1-60 -> 51-100
    sub_60 = calculate_sub_index("pm25", 60.0)
    assert 98.0 <= sub_60 <= 100.0

    # PM10: 0-50 -> 0-50
    assert calculate_sub_index("pm10", 25.0) == 25.0

    # Non-existent or invalid
    assert calculate_sub_index("unknown", 10.0) is None
    assert calculate_sub_index("pm25", -5.0) is None


def test_cpcb_category_mapping():
    assert get_aqi_category(35) == "Good"
    assert get_aqi_category(75) == "Satisfactory"
    assert get_aqi_category(150) == "Moderate"
    assert get_aqi_category(250) == "Poor"
    assert get_aqi_category(350) == "Very Poor"
    assert get_aqi_category(450) == "Severe"


def test_cpcb_overall_aqi():
    pollutants = {
        "pm25": 45.0,  # in 30.1-60 -> ~75
        "pm10": 180.0, # in 100.1-250 -> ~150
        "no2": 25.0,   # Good
    }
    aqi, category, prominent = calculate_cpcb_aqi(pollutants)
    assert aqi is not None
    assert category == "Moderate"
    assert prominent == "PM10"


def test_current_air_quality_endpoint(client):
    response = client.get("/api/v1/air-quality/current")
    assert response.status_code == 200
    payload = response.json()
    assert payload["success"] is True
    data = payload["data"]
    assert "station_name" in data
    assert "aqi" in data
    assert "pollutants" in data
    assert data["aqi"] > 0


def test_current_air_quality_with_coordinates(client):
    # User in Koramangala (12.9352, 77.6245) - should find Silk Board or BTM Layout
    response = client.get("/api/v1/air-quality/current?lat=12.9352&lon=77.6245")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["distance_km"] is not None
    assert data["distance_km"] < 5.0  # within 5km of BTM / Silk Board


def test_nearby_stations_endpoint(client):
    response = client.get("/api/v1/air-quality/nearby?lat=12.9716&lon=77.5946&limit=3")
    assert response.status_code == 200
    data = response.json()["data"]
    assert len(data) == 3
    # Sorted by distance
    assert data[0]["distance_km"] <= data[1]["distance_km"]


def test_forecasts_endpoint(client):
    response = client.get("/api/v1/forecasts")
    assert response.status_code == 200
    data = response.json()["data"]
    assert len(data["forecasts"]) == 4  # 1h, 3h, 6h, 24h
    assert data["forecasts"][0]["horizon_hours"] == 1
    assert data["forecasts"][-1]["horizon_hours"] == 24
    assert data["explainability"]["summary"] is not None
    assert len(data["explainability"]["top_contributing_factors"]) > 0


def test_model_performance_metrics(client):
    response = client.get("/api/v1/forecasts/performance")
    assert response.status_code == 200
    data = response.json()["data"]
    assert len(data) == 4
    for metric in data:
        assert metric["r2"] > 0.80
        assert metric["mae"] < 25.0


def test_map_endpoints(client):
    stations_resp = client.get("/api/v1/map/stations")
    assert stations_resp.status_code == 200
    stations = stations_resp.json()["data"]
    assert len(stations) >= 6
    assert "color" in stations[0]

    risk_resp = client.get("/api/v1/map/risk-zones")
    assert risk_resp.status_code == 200
    assert len(risk_resp.json()["data"]) >= 3


def test_health_advisories_multilingual(client):
    # English
    en_resp = client.get("/api/v1/advisories?aqi=220&language=en")
    assert en_resp.status_code == 200
    assert "Unhealthy" in en_resp.json()["data"]["headline"] or "Warning" in en_resp.json()["data"]["headline"]

    # Hindi
    hi_resp = client.get("/api/v1/advisories?aqi=220&language=hi")
    assert hi_resp.status_code == 200
    assert "खराब" in hi_resp.json()["data"]["headline"] or "चेतावनी" in hi_resp.json()["data"]["headline"]

    # Kannada
    kn_resp = client.get("/api/v1/advisories?aqi=220&language=kn")
    assert kn_resp.status_code == 200
    assert "ಎಚ್ಚರಿಕೆ" in kn_resp.json()["data"]["headline"] or "ಅನಾರೋಗ್ಯಕರ" in kn_resp.json()["data"]["headline"]


def test_alerts_lifecycle(client):
    # List alerts
    resp = client.get("/api/v1/alerts")
    assert resp.status_code == 200
    alerts = resp.json()["data"]
    if alerts:
        first_id = alerts[0]["id"]
        # Mark as read
        patch_resp = client.patch(f"/api/v1/alerts/{first_id}/read")
        assert patch_resp.status_code == 200
        assert patch_resp.json()["data"] is True


def test_auth_registration_and_login(client):
    phone = "+919876599999"

    reg_resp = client.post("/api/v1/auth/register", json={
        "phone_number": phone,
        "terms_accepted": True,
        "full_name": "Senior Air Quality Analyst"
    })
    assert reg_resp.status_code in [200, 400]
    if reg_resp.status_code == 200:
        otp = reg_resp.json()["data"]["dev_otp"]
        verify_resp = client.post("/api/v1/auth/verify-otp", json={
            "phone_number": phone,
            "otp": otp,
            "purpose": "register"
        })
        assert verify_resp.status_code == 200
        token = verify_resp.json()["data"]["access_token"]
        assert token is not None

        # Get me
        me_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me_resp.status_code == 200
        assert me_resp.json()["data"]["phone_number"] == phone
