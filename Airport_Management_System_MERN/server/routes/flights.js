const express = require("express");
const { Airline, Airport, Flight, Gate, Notification, Runway, Seat, Ticket } = require("../models");
const { requireRole } = require("../middleware/auth");
const { allocateGateAndRunway } = require("../services/mlClient");
const { generateSeatsForFlight } = require("../seed/seed");

const router = express.Router();
const CLASS_MULT = { Economy: 1.0, Business: 1.5, First: 2.2 };

async function enrichFlights(flights) {
  const results = [];
  for (const f of flights) {
    const [avail, booked] = await Promise.all([
      Seat.countDocuments({ flightInstanceId: f.flightInstanceId, status: "Available" }),
      Ticket.countDocuments({ flightInstanceId: f.flightInstanceId, bookingStatus: "Confirmed" }),
    ]);
    results.push({
      ...f.toObject(),
      availableSeats: avail,
      bookedCount: booked,
    });
  }
  return results;
}

router.get("/", async (req, res) => {
  try {
    const { from = "", to = "", date = "", airline = "", max_price, time_of_day = "" } = req.query;
    const query = {};
    if (from.trim()) {
      query.$or = [
        { originCity: new RegExp(from.trim(), "i") },
        { originIata: new RegExp(`^${from.trim()}$`, "i") },
      ];
    }
    if (to.trim()) {
      const toCond = [
        { destinationCity: new RegExp(to.trim(), "i") },
        { destinationIata: new RegExp(`^${to.trim()}$`, "i") },
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: toCond }];
        delete query.$or;
      } else {
        query.$or = toCond;
      }
    }
    if (airline.trim()) {
      query.airlineName = new RegExp(airline.trim(), "i");
    }
    if (max_price !== undefined && max_price !== "") {
      query.basePrice = { $lte: Number(max_price) };
    }
    if (date.trim()) {
      const start = new Date(`${date.trim()}T00:00:00`);
      const end = new Date(`${date.trim()}T23:59:59.999`);
      query.departureTime = { $gte: start, $lte: end };
    }

    let flights = await Flight.find(query).sort({ departureTime: 1 });
    const tod = time_of_day.trim().toLowerCase();
    if (tod) {
      flights = flights.filter((f) => {
        const h = new Date(f.departureTime).getHours();
        if (tod === "morning") return h >= 5 && h <= 11;
        if (tod === "afternoon") return h >= 12 && h <= 16;
        if (tod === "evening") return h >= 17 && h <= 20;
        if (tod === "night") return h >= 21 || h <= 4;
        return true;
      });
    }

    const enriched = await enrichFlights(flights);
    res.json({ count: enriched.length, flights: enriched });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/:id/seats", async (req, res) => {
  try {
    const fid = Number(req.params.id);
    const flight = await Flight.findOne({ flightInstanceId: fid });
    if (!flight) return res.status(404).json({ error: "Flight not found." });

    const seats = await Seat.find({ flightInstanceId: fid }).sort({ _id: 1 });
    const enrichedSeats = seats.map((s) => ({
      ...s.toObject(),
      price: Math.round(flight.basePrice * (CLASS_MULT[s.seatClass] || 1) * 100) / 100,
    }));
    const availableCount = enrichedSeats.filter((s) => s.status === "Available").length;
    const bookedCount = enrichedSeats.filter((s) => s.status === "Booked").length;

    return res.json({
      flight,
      seats: enrichedSeats,
      available_count: availableCount,
      booked_count: bookedCount,
      capacity: flight.capacity,
      is_full: availableCount === 0 || bookedCount >= flight.capacity,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Internal Smart Runway & Gate Allocation happens transparently here on flight creation
router.post("/", requireRole("admin"), async (req, res) => {
  try {
    const {
      flight_number,
      airline,
      origin_city = "Amravati",
      destination_city,
      arrival_time,
      departure_time,
      aircraft_type = "Narrow-Body",
      required_capacity,
      base_price = 4500,
      status = "On Time",
    } = req.body;

    if (!flight_number || !airline || !destination_city || !arrival_time || !departure_time) {
      return res.status(400).json({ error: "Missing required flight details." });
    }
    const arrDt = new Date(arrival_time);
    const depDt = new Date(departure_time);
    if (Number.isNaN(arrDt.getTime()) || Number.isNaN(depDt.getTime()) || depDt <= arrDt) {
      return res.status(400).json({ error: "Departure time must be after Arrival time." });
    }

    const [airlineDoc, originDoc, destDoc, gates, runways, existingFlights] = await Promise.all([
      Airline.findOne({ airlineName: new RegExp(`^${String(airline).trim()}$`, "i") }),
      Airport.findOne({ city: new RegExp(`^${String(origin_city).trim()}$`, "i") }),
      Airport.findOne({ city: new RegExp(`^${String(destination_city).trim()}$`, "i") }),
      Gate.find().lean(),
      Runway.find().lean(),
      Flight.find({ status: { $ne: "Canceled" } }).lean(),
    ]);

    if (!airlineDoc) return res.status(404).json({ error: `Airline '${airline}' not found.` });
    if (!originDoc) return res.status(404).json({ error: `Origin city '${origin_city}' not found.` });
    if (!destDoc) return res.status(404).json({ error: `Destination city '${destination_city}' not found.` });

    // Internal constraint-solving allocation (not exposed as a standalone UI)
    const allocation = await allocateGateAndRunway({
      arrivalTime: arrDt.toISOString(),
      departureTime: depDt.toISOString(),
      aircraftType: aircraft_type,
      requiredCapacity: Number(required_capacity) || undefined,
      gates,
      runways,
      existingFlights,
    });

    const lastFlight = await Flight.findOne().sort({ flightInstanceId: -1 });
    const nextId = (lastFlight ? lastFlight.flightInstanceId : 0) + 1;

    const flight = await Flight.create({
      flightInstanceId: nextId,
      flightNumber: Number(flight_number),
      aircraftType: aircraft_type,
      arrivalTime: arrDt,
      departureTime: depDt,
      boardingOpen: new Date(depDt.getTime() - 45 * 60000),
      boardingClose: new Date(depDt.getTime() - 15 * 60000),
      status,
      basePrice: Number(base_price) || 4500,
      originAirportId: originDoc.airportId,
      originCity: originDoc.city,
      originIata: originDoc.iataCode,
      destinationAirportId: destDoc.airportId,
      destinationCity: destDoc.city,
      destinationIata: destDoc.iataCode,
      airlineId: airlineDoc.airlineId,
      airlineName: airlineDoc.airlineName,
      airlineIata: airlineDoc.iataCode,
      gateNo: allocation.gate_no,
      runwayNo: allocation.runway_no,
      capacity: allocation.gate_capacity,
    });

    await generateSeatsForFlight(nextId, allocation.gate_capacity);
    return res.status(201).json({ flight });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.patch("/:id/status", requireRole("staff", "admin"), async (req, res) => {
  try {
    const fid = Number(req.params.id);
    const flight = await Flight.findOne({ flightInstanceId: fid });
    if (!flight) return res.status(404).json({ error: "Flight not found." });

    const newGate = req.body.gate_no ? Number(req.body.gate_no) : flight.gateNo;
    const newRunway = req.body.runway_no ? Number(req.body.runway_no) : flight.runwayNo;
    const newStatus = req.body.status || flight.status;
    const newArrival = req.body.arrival_time ? new Date(req.body.arrival_time) : flight.arrivalTime;
    const newDeparture = req.body.departure_time ? new Date(req.body.departure_time) : flight.departureTime;

    if (Number.isNaN(newArrival.getTime()) || Number.isNaN(newDeparture.getTime()) || newDeparture <= newArrival) {
      return res.status(400).json({ error: "Departure time must be after Arrival time." });
    }

    if (newStatus !== "Canceled") {
      const conflict = await Flight.findOne({
        flightInstanceId: { $ne: fid },
        status: { $ne: "Canceled" },
        $or: [{ gateNo: newGate }, { runwayNo: newRunway }],
        arrivalTime: { $lt: newDeparture },
        departureTime: { $gt: newArrival },
      });
      if (conflict) {
        return res.status(409).json({
          error: `Gate/Runway conflict with Flight ${conflict.flightNumber}.`,
        });
      }
    }

    const gateChanged = newGate !== flight.gateNo;
    flight.gateNo = newGate;
    flight.runwayNo = newRunway;
    flight.arrivalTime = newArrival;
    flight.departureTime = newDeparture;
    flight.boardingOpen = new Date(newDeparture.getTime() - 45 * 60000);
    flight.boardingClose = new Date(newDeparture.getTime() - 15 * 60000);
    flight.status = gateChanged && !req.body.status ? "Gate Changed" : newStatus;
    await flight.save();

    if (gateChanged || ["Delayed", "Gate Changed", "Boarding", "Canceled"].includes(flight.status)) {
      const confirmed = await Ticket.find({ flightInstanceId: fid, bookingStatus: "Confirmed" });
      let lastNotif = await Notification.findOne().sort({ notificationId: -1 });
      let nid = lastNotif ? lastNotif.notificationId : 0;
      for (const t of confirmed) {
        nid += 1;
        await Notification.create({
          notificationId: nid,
          passengerId: t.passengerId,
          title: gateChanged ? `Gate Changed - Flight ${flight.flightNumber}` : `Flight Status - ${flight.flightNumber}`,
          message: `Flight ${flight.flightNumber} is now '${flight.status}' at Gate ${flight.gateNo}.`,
          category: gateChanged ? "GateChange" : "Delay",
        });
      }
    }

    return res.json({ flight, gate_changed: gateChanged });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = { router, enrichFlights };
