const axios = require("axios");

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://127.0.0.1:5002";

async function getFlightRecommendations(flights, preferences, bookingHistory) {
  try {
    const res = await axios.post(
      `${ML_SERVICE_URL}/predict/recommendations`,
      { flights, preferences, booking_history: bookingHistory },
      { timeout: 4000 }
    );
    return res.data;
  } catch (_err) {
    // Graceful JS fallback if Python ML microservice is offline
    const maxPrice = Number(preferences?.max_price || 6500);
    const prefAirline = String(preferences?.preferred_airline || "").toLowerCase();
    const prefDest = String(preferences?.destination || "").toLowerCase();
    const scored = flights
      .filter((f) => f.status !== "Canceled" && (f.availableSeats ?? 1) > 0)
      .map((f) => {
        let score = 45;
        const reasons = [];
        if (f.basePrice <= maxPrice) {
          score += 20;
          reasons.push(`Within budget (INR ${f.basePrice})`);
        }
        if (prefAirline && f.airlineName.toLowerCase().includes(prefAirline)) {
          score += 18;
          reasons.push(`Preferred airline (${f.airlineName})`);
        }
        if (prefDest && f.destinationCity.toLowerCase().includes(prefDest)) {
          score += 12;
          reasons.push(`Matches destination (${f.destinationCity})`);
        }
        return { ...f, match_score: Math.min(99, score), reasons: reasons.length ? reasons : ["Available flight"] };
      })
      .sort((a, b) => b.match_score - a.match_score)
      .slice(0, 6);
    return { recommendations: scored, used_history_count: bookingHistory.length, fallback: true };
  }
}

async function predictMaintenance(equipmentList) {
  try {
    const res = await axios.post(
      `${ML_SERVICE_URL}/predict/maintenance`,
      { equipment: equipmentList },
      { timeout: 5000 }
    );
    return res.data;
  } catch (_err) {
    // Graceful JS fallback if Python ML microservice is offline
    const predictions = equipmentList.map((item) => {
      const temp = Number(item.temperature_c || 45);
      const vib = Number(item.vibration_mms || 2);
      const days = Number(item.days_since_service || 30);
      const errs = Number(item.error_count_24h || 0);
      const risk = Math.min(98, Math.max(8, (temp - 40) * 1.1 + vib * 6 + days * 0.25 + errs * 5));
      const pct = Math.round(risk * 10) / 10;
      return {
        equipment_id: item.equipment_id,
        name: item.name,
        equipment_type: item.equipment_type,
        maintenance_required: pct >= 50,
        maintenance_probability: pct,
        risk_level: pct >= 75 ? "Critical" : pct >= 50 ? "High" : pct >= 28 ? "Medium" : "Low",
        is_anomaly: vib > 5.5 || temp > 75,
        anomaly_score: Math.round((vib / 10) * 1000) / 1000,
        predicted_days_to_failure: pct >= 75 ? 3 : pct >= 50 ? 12 : 45,
        recommended_action: pct >= 50 ? "Schedule preventive inspection." : "Normal operation.",
        top_risk_factors: ["Sensor threshold evaluation"],
      };
    });
    return { predictions, model: "Standard" };
  }
}

async function allocateGateAndRunway({ arrivalTime, departureTime, aircraftType, requiredCapacity, gates, runways, existingFlights }) {
  try {
    const res = await axios.post(
      `${ML_SERVICE_URL}/allocate/gate-runway`,
      {
        arrival_time: arrivalTime,
        departure_time: departureTime,
        aircraft_type: aircraftType,
        required_capacity: requiredCapacity,
        gates,
        runways,
        existing_flights: existingFlights,
      },
      { timeout: 4000 }
    );
    return res.data;
  } catch (err) {
    if (err.response && err.response.data && err.response.data.error) {
      const e = new Error(err.response.data.error);
      e.statusCode = err.response.status;
      throw e;
    }
    // Constraint-solver JS fallback if ML microservice is offline
    const bufferMs = 15 * 60 * 1000;
    const winStart = new Date(arrivalTime).getTime() - bufferMs;
    const winEnd = new Date(departureTime).getTime() + bufferMs;

    const busyGates = new Set();
    const busyRunways = new Set();
    for (const ef of existingFlights) {
      if (ef.status === "Canceled") continue;
      const ea = new Date(ef.arrivalTime).getTime();
      const ed = new Date(ef.departureTime).getTime();
      if (winStart < ed && winEnd > ea) {
        busyGates.add(ef.gateNo);
        busyRunways.add(ef.runwayNo);
      }
    }

    const reqCap = requiredCapacity || (aircraftType === "Wide-Body" ? 200 : 140);
    const gate = gates
      .filter((g) => !busyGates.has(g.gateNo) && g.capacity >= reqCap && g.supportedAircraft.includes(aircraftType))
      .sort((a, b) => a.capacity - b.capacity)[0];
    if (!gate) {
      const e = new Error(`No feasible gate available for ${aircraftType} in this time window.`);
      e.statusCode = 409;
      throw e;
    }
    const runway = runways.find((r) => !busyRunways.has(r.runwayNo) && r.supportedAircraft.includes(aircraftType));
    if (!runway) {
      const e = new Error(`No feasible runway available for ${aircraftType} in this time window.`);
      e.statusCode = 409;
      throw e;
    }
    return { gate_no: gate.gateNo, gate_capacity: gate.capacity, runway_no: runway.runwayNo, solver: "js-constraint-fallback" };
  }
}

module.exports = { getFlightRecommendations, predictMaintenance, allocateGateAndRunway };
