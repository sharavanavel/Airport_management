from datetime import datetime, timedelta
import os
from flask import Flask, jsonify, request
from flask_cors import CORS
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from train_models import EQUIPMENT_TYPE_MAP, build_maintenance_models

app = Flask(__name__)
CORS(app)

RF_MODEL, ISO_MODEL = build_maintenance_models()
FEATURE_NAMES = [
    "Temperature (°C)",
    "Vibration (mm/s)",
    "Pressure (PSI)",
    "Operating Hours",
    "Days Since Service",
    "24h Error Count",
    "Equipment Type",
]


def _parse_iso(raw):
    raw = str(raw or "").strip()
    if raw.endswith("Z"):
        raw = raw[:-1]
    for fmt in (
        "%Y-%m-%dT%H:%M:%S.%f",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%dT%H:%M",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
    ):
        try:
            return datetime.strptime(raw, fmt)
        except ValueError:
            continue
    return None


def _time_bucket(hour):
    if 5 <= hour <= 11:
        return "morning"
    if 12 <= hour <= 16:
        return "afternoon"
    if 17 <= hour <= 20:
        return "evening"
    return "night"


@app.route("/", methods=["GET"])
def index():
    return jsonify({
        "status": "ok",
        "service": "airport-ml-service",
        "message": "ML microservice is running. Open the React frontend at http://localhost:5173 (or Express server at http://127.0.0.1:5001).",
        "endpoints": ["/health", "/predict/recommendations", "/predict/maintenance", "/allocate/gate-runway"],
    })


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "airport-ml-service"})


# ---------------------------------------------------
# 1. AI Flight Recommendation System
# ---------------------------------------------------
@app.route("/predict/recommendations", methods=["POST"])
def recommend_flights():
    payload = request.get_json(silent=True) or {}
    flights = payload.get("flights") or []
    prefs = payload.get("preferences") or {}
    history = payload.get("booking_history") or []

    # Learn implicit preferences from previous bookings
    hist_airlines = {}
    hist_destinations = {}
    hist_hours = []
    hist_prices = []
    for b in history:
        al = (b.get("airlineName") or "").strip().lower()
        if al:
            hist_airlines[al] = hist_airlines.get(al, 0) + 1
        dest = (b.get("destinationCity") or "").strip().lower()
        if dest:
            hist_destinations[dest] = hist_destinations.get(dest, 0) + 1
        dep_dt = _parse_iso(b.get("departureTime"))
        if dep_dt:
            hist_hours.append(dep_dt.hour)
        if b.get("price"):
            hist_prices.append(float(b["price"]))

    pref_airline = (prefs.get("preferred_airline") or "").strip().lower()
    pref_date = (prefs.get("travel_date") or "").strip()
    pref_time = (prefs.get("departure_time") or "").strip().lower()
    pref_origin = (prefs.get("origin") or "").strip().lower()
    pref_dest = (prefs.get("destination") or "").strip().lower()
    max_price_raw = prefs.get("max_price")
    max_price = float(max_price_raw) if max_price_raw not in (None, "") else (
        float(np.mean(hist_prices)) * 1.15 if hist_prices else 6500.0
    )

    scored = []
    for f in flights:
        if f.get("status") == "Canceled":
            continue
        avail = int(f.get("availableSeats", 1))
        if avail <= 0:
            continue

        score = 35.0
        reasons = []
        price = float(f.get("basePrice", 4500.0))
        airline = (f.get("airlineName") or "").strip()
        airline_l = airline.lower()
        origin_l = (f.get("originCity") or "").strip().lower()
        dest_l = (f.get("destinationCity") or "").strip().lower()
        dep_dt = _parse_iso(f.get("departureTime"))

        # Price utility (max +22)
        if price <= max_price:
            ratio = max(0.0, (max_price - price) / max(max_price, 1.0))
            score += 12.0 + 10.0 * ratio
            reasons.append(f"Within budget (INR {price:.0f})")
        else:
            over_ratio = min(1.0, (price - max_price) / max(max_price, 1.0))
            score -= 12.0 * over_ratio

        # Travel date affinity (max +18)
        if pref_date and dep_dt:
            try:
                target_dt = datetime.strptime(pref_date[:10], "%Y-%m-%d")
                diff_days = abs((dep_dt.date() - target_dt.date()).days)
                if diff_days == 0:
                    score += 18.0
                    reasons.append("Exact travel date match")
                elif diff_days <= 2:
                    score += 10.0
                    reasons.append(f"Near travel date ({diff_days}d)")
            except ValueError:
                pass

        # Airline preference (explicit + historical, max +16)
        if pref_airline and pref_airline in airline_l:
            score += 16.0
            reasons.append(f"Matches preferred airline ({airline})")
        elif airline_l in hist_airlines:
            score += min(12.0, 5.0 + 3.0 * hist_airlines[airline_l])
            reasons.append(f"Frequently booked airline ({airline})")

        # Departure time preference (explicit + historical, max +14)
        if dep_dt:
            bucket = _time_bucket(dep_dt.hour)
            if pref_time and pref_time == bucket:
                score += 14.0
                reasons.append(f"Preferred {bucket} departure")
            elif hist_hours:
                avg_h = float(np.mean(hist_hours))
                diff_h = abs(dep_dt.hour - avg_h)
                if diff_h <= 3:
                    score += 9.0
                    reasons.append("Matches your usual departure window")

        # Origin / Destination & past route preference
        if pref_origin and pref_origin in origin_l:
            score += 8.0
        if pref_dest and pref_dest in dest_l:
            score += 12.0
            reasons.append(f"Matches destination ({f.get('destinationCity')})")
        elif dest_l in hist_destinations:
            score += 7.0
            reasons.append(f"Based on past trips to {f.get('destinationCity')}")

        if f.get("status") in ("On Time", "Boarding"):
            score += 4.0

        final_score = round(float(np.clip(score, 10.0, 99.0)), 1)
        scored.append({
            **f,
            "match_score": final_score,
            "reasons": reasons[:4] or ["Balanced fare and schedule"],
        })

    scored.sort(key=lambda x: (-x["match_score"], x.get("basePrice", 999999)))
    return jsonify({
        "recommendations": scored[:6],
        "used_history_count": len(history),
    })


# ---------------------------------------------------
# 2. Predictive Maintenance (Random Forest + IsolationForest)
# ---------------------------------------------------
@app.route("/predict/maintenance", methods=["POST"])
def predict_maintenance():
    payload = request.get_json(silent=True) or {}
    items = payload.get("equipment") or ([payload] if "temperature_c" in payload else [])
    if not items:
        return jsonify({"error": "No equipment sensor records provided."}), 400

    results = []
    importances = RF_MODEL.feature_importances_
    for item in items:
        eq_type = str(item.get("equipment_type", "Jetbridge"))
        eq_code = EQUIPMENT_TYPE_MAP.get(eq_type, 1)
        hist_failures = int(item.get("historical_failures", 0) or 0)
        features = np.array([[
            float(item.get("temperature_c", 45.0)),
            float(item.get("vibration_mms", 2.0)),
            float(item.get("pressure_psi", 100.0)),
            float(item.get("operating_hours", 1000.0)),
            float(item.get("days_since_service", 30.0)),
            float(item.get("error_count_24h", 0)) + min(hist_failures, 5) * 0.5,
            float(eq_code),
        ]])

        prob = float(RF_MODEL.predict_proba(features)[0][1])
        anomaly_pred = int(ISO_MODEL.predict(features)[0])
        anomaly_raw = float(ISO_MODEL.decision_function(features)[0])
        is_anomaly = anomaly_pred == -1

        combined_prob = min(0.99, prob + (0.08 if is_anomaly else 0.0))
        pct = round(combined_prob * 100.0, 1)

        if pct >= 75.0:
            risk_level = "Critical"
            est_days = max(1, int(round((1.0 - combined_prob) * 14)))
            action = "Immediate inspection and preventive part replacement recommended."
        elif pct >= 50.0:
            risk_level = "High"
            est_days = max(3, int(round((1.0 - combined_prob) * 28)))
            action = "Schedule maintenance crew within 48 hours."
        elif pct >= 28.0:
            risk_level = "Medium"
            est_days = max(10, int(round((1.0 - combined_prob) * 45)))
            action = "Monitor sensor telemetry and plan routine servicing."
        else:
            risk_level = "Low"
            est_days = 60
            action = "Operating within normal thresholds."

        # Identify top contributing sensor factors
        top_factors = []
        if features[0][0] > 65:
            top_factors.append(f"Elevated temperature ({features[0][0]:.1f}°C)")
        if features[0][1] > 4.0:
            top_factors.append(f"High vibration ({features[0][1]:.1f} mm/s)")
        if features[0][4] > 60:
            top_factors.append(f"Overdue service interval ({int(features[0][4])} days)")
        if features[0][5] >= 3:
            top_factors.append(f"Frequent 24h error alerts ({int(features[0][5])})")
        if is_anomaly and not top_factors:
            top_factors.append("Anomalous multi-sensor pattern detected")
        if not top_factors:
            idx = int(np.argmax(importances[:6]))
            top_factors.append(f"Primary model driver: {FEATURE_NAMES[idx]}")

        results.append({
            "equipment_id": item.get("equipment_id"),
            "name": item.get("name", eq_type),
            "equipment_type": eq_type,
            "maintenance_required": pct >= 50.0 or is_anomaly,
            "maintenance_probability": pct,
            "risk_level": risk_level,
            "is_anomaly": is_anomaly,
            "anomaly_score": round(-anomaly_raw, 4),
            "predicted_days_to_failure": est_days,
            "recommended_action": action,
            "top_risk_factors": top_factors,
        })

    return jsonify({"predictions": results, "model": "RandomForestClassifier + IsolationForest"})


# ---------------------------------------------------
# 3. Internal Smart Runway & Gate Allocation (Constraint Solving / MILP)
# ---------------------------------------------------
@app.route("/allocate/gate-runway", methods=["POST"])
def allocate_gate_runway():
    payload = request.get_json(silent=True) or {}
    arrival_dt = _parse_iso(payload.get("arrival_time"))
    departure_dt = _parse_iso(payload.get("departure_time"))
    aircraft_type = (payload.get("aircraft_type") or "Narrow-Body").strip()
    required_capacity = int(payload.get("required_capacity") or (200 if aircraft_type == "Wide-Body" else 140))

    gates = payload.get("gates") or []
    runways = payload.get("runways") or []
    existing_flights = payload.get("existing_flights") or []

    if not arrival_dt or not departure_dt or departure_dt <= arrival_dt:
        return jsonify({"error": "Valid arrival_time and departure_time are required."}), 400

    buffer = timedelta(minutes=15)
    win_start = arrival_dt - buffer
    win_end = departure_dt + buffer

    # Determine occupied gates & runways during [win_start, win_end]
    busy_gates = set()
    busy_runways = set()
    gate_usage_counts = {}
    runway_usage_counts = {}

    for ef in existing_flights:
        if ef.get("status") == "Canceled":
            continue
        g_no = int(ef.get("gateNo", 0))
        r_no = int(ef.get("runwayNo", 0))
        gate_usage_counts[g_no] = gate_usage_counts.get(g_no, 0) + 1
        runway_usage_counts[r_no] = runway_usage_counts.get(r_no, 0) + 1
        ef_arr = _parse_iso(ef.get("arrivalTime"))
        ef_dep = _parse_iso(ef.get("departureTime"))
        if ef_arr and ef_dep and win_start < ef_dep and win_end > ef_arr:
            busy_gates.add(g_no)
            busy_runways.add(r_no)

    feasible_gates = []
    for g in gates:
        g_no = int(g["gateNo"])
        cap = int(g["capacity"])
        supported = g.get("supportedAircraft") or ["Narrow-Body", "Regional", "Wide-Body"]
        if g_no in busy_gates:
            continue
        if cap < required_capacity:
            continue
        if aircraft_type not in supported:
            continue
        # Cost = tight capacity fit + load balancing penalty
        cost = (cap - required_capacity) * 0.5 + gate_usage_counts.get(g_no, 0) * 10.0
        feasible_gates.append((g_no, cap, cost))

    feasible_runways = []
    for r in runways:
        r_no = int(r["runwayNo"])
        supported = r.get("supportedAircraft") or ["Narrow-Body", "Regional", "Wide-Body"]
        if r_no in busy_runways:
            continue
        if aircraft_type not in supported:
            continue
        cost = runway_usage_counts.get(r_no, 0) * 10.0 + (float(r.get("lengthM", 3000)) * 0.001)
        feasible_runways.append((r_no, cost))

    if not feasible_gates:
        return jsonify({
            "error": f"No feasible gate available for {aircraft_type} (capacity >= {required_capacity}) in this time window."
        }), 409
    if not feasible_runways:
        return jsonify({
            "error": f"No feasible runway available for {aircraft_type} in this time window."
        }), 409

    # Solve exact binary assignment with SciPy MILP
    n_g = len(feasible_gates)
    n_r = len(feasible_runways)
    c = np.array([g[2] for g in feasible_gates] + [r[1] for r in feasible_runways], dtype=float)

    # Exactly 1 gate chosen (sum x_g == 1) and 1 runway chosen (sum y_r == 1)
    A = np.zeros((2, n_g + n_r), dtype=float)
    A[0, :n_g] = 1.0
    A[1, n_g:] = 1.0
    constraints = LinearConstraint(A, [1.0, 1.0], [1.0, 1.0])
    integrality = np.ones(n_g + n_r)
    bounds = Bounds(0, 1)

    res = milp(c=c, integrality=integrality, bounds=bounds, constraints=constraints)
    if not res.success:
        chosen_gate = min(feasible_gates, key=lambda x: x[2])
        chosen_runway = min(feasible_runways, key=lambda x: x[1])
    else:
        g_idx = int(np.argmax(res.x[:n_g]))
        r_idx = int(np.argmax(res.x[n_g:]))
        chosen_gate = feasible_gates[g_idx]
        chosen_runway = feasible_runways[r_idx]

    return jsonify({
        "gate_no": chosen_gate[0],
        "gate_capacity": chosen_gate[1],
        "runway_no": chosen_runway[0],
        "solver": "scipy.optimize.milp",
    })


if __name__ == "__main__":
    port = int(os.environ.get("ML_PORT", "5002"))
    app.run(host="127.0.0.1", port=port, debug=False)
