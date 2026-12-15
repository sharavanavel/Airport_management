const express = require("express");
const { Equipment, Flight, Ticket } = require("../models");
const { optionalAuth, requireRole } = require("../middleware/auth");
const { enrichFlights } = require("./flights");
const { getFlightRecommendations, predictMaintenance } = require("../services/mlClient");

const router = express.Router();

// 1. AI Flight Recommendation System (Main Dashboard)
router.post("/recommendations", optionalAuth, async (req, res) => {
  try {
    const preferences = req.body.preferences || req.body || {};
    let passengerId = null;
    if (req.user && req.user.role === "passenger") {
      passengerId = Number(req.user.userId);
    } else if (req.body.passenger_id) {
      passengerId = Number(req.body.passenger_id);
    }

    const [allFlights, bookingHistory] = await Promise.all([
      Flight.find({ status: { $ne: "Canceled" } }).sort({ departureTime: 1 }),
      passengerId ? Ticket.find({ passengerId }).sort({ createdAt: -1 }).lean() : Promise.resolve([]),
    ]);

    const enrichedFlights = await enrichFlights(allFlights);
    const enrichedHistory = [];
    for (const t of bookingHistory) {
      const f = enrichedFlights.find((fl) => fl.flightInstanceId === t.flightInstanceId);
      enrichedHistory.push({
        ...t,
        departureTime: f ? f.departureTime : t.flightDate,
      });
    }

    const aiResult = await getFlightRecommendations(enrichedFlights, preferences, enrichedHistory);
    return res.json(aiResult);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// 2. Predictive Maintenance (Employee Login ONLY)
router.get("/maintenance", requireRole("staff", "admin"), async (_req, res) => {
  try {
    const equipmentDocs = await Equipment.find().sort({ equipmentId: 1 }).lean();
    const payload = equipmentDocs.map((eq) => ({
      equipment_id: eq.equipmentId,
      name: eq.name,
      equipment_type: eq.equipmentType,
      location: eq.location,
      ...eq.sensors,
      historical_failures: (eq.maintenanceHistory || []).length,
    }));

    const mlOut = await predictMaintenance(payload);
    const predMap = Object.fromEntries((mlOut.predictions || []).map((p) => [p.equipment_id, p]));
    const equipment = equipmentDocs.map((eq) => ({
      ...eq,
      prediction: predMap[eq.equipmentId] || null,
    }));

    return res.json({ model: mlOut.model, equipment });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/maintenance/predict", requireRole("staff", "admin"), async (req, res) => {
  try {
    const {
      equipment_id,
      equipment_type = "Jetbridge",
      name = "Custom Sensor Check",
      temperature_c,
      vibration_mms,
      pressure_psi,
      operating_hours,
      days_since_service,
      error_count_24h = 0,
      historical_failures = 0,
      save = false,
    } = req.body;

    let eqDoc = null;
    if (equipment_id) {
      eqDoc = await Equipment.findOne({ equipmentId: equipment_id });
    }

    if (eqDoc && save) {
      eqDoc.sensors = {
        temperature_c: Number(temperature_c),
        vibration_mms: Number(vibration_mms),
        pressure_psi: Number(pressure_psi),
        operating_hours: Number(operating_hours),
        days_since_service: Number(days_since_service),
        error_count_24h: Number(error_count_24h),
      };
      eqDoc.lastUpdated = new Date();
      await eqDoc.save();
    }

    const mlOut = await predictMaintenance([
      {
        equipment_id: eqDoc ? eqDoc.equipmentId : "CUSTOM",
        name: eqDoc ? eqDoc.name : name,
        equipment_type: eqDoc ? eqDoc.equipmentType : equipment_type,
        temperature_c: Number(temperature_c),
        vibration_mms: Number(vibration_mms),
        pressure_psi: Number(pressure_psi),
        operating_hours: Number(operating_hours),
        days_since_service: Number(days_since_service),
        error_count_24h: Number(error_count_24h),
        historical_failures: eqDoc ? (eqDoc.maintenanceHistory || []).length : Number(historical_failures),
      },
    ]);

    return res.json({ model: mlOut.model, prediction: mlOut.predictions[0] });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
