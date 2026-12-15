const express = require("express");
const bcrypt = require("bcryptjs");
const { Airline, Airport, Baggage, Employee, Flight, Gate, Passenger, Runway, Ticket } = require("../models");
const { requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/airports", async (_req, res) => {
  const airports = await Airport.find().sort({ city: 1 }).lean();
  res.json({ airports });
});

router.get("/airlines", async (_req, res) => {
  const airlines = await Airline.find().sort({ airlineName: 1 }).lean();
  res.json({ airlines });
});

router.post("/airlines", requireRole("admin"), async (req, res) => {
  try {
    const airlineName = String(req.body.airline_name || "").trim();
    const iataCode = String(req.body.iata_code || "").trim().toUpperCase();
    const ceo = String(req.body.ceo_name || "").trim();
    if (!airlineName || !/^[A-Z]{2}$/.test(iataCode)) {
      return res.status(400).json({ error: "Valid airline name and 2-letter uppercase IATA code required." });
    }
    const dup = await Airline.findOne({ $or: [{ airlineName }, { iataCode }] });
    if (dup) return res.status(409).json({ error: "Airline name or IATA code already exists." });

    const last = await Airline.findOne().sort({ airlineId: -1 });
    const airline = await Airline.create({
      airlineId: (last ? last.airlineId : 0) + 1,
      airlineName,
      ceo,
      iataCode,
    });
    return res.status(201).json({ airline });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get("/employees", requireRole("admin"), async (_req, res) => {
  const employees = await Employee.find().select("-passwordHash").sort({ employeeId: 1 }).lean();
  res.json({ employees });
});

router.post("/employees", requireRole("admin"), async (req, res) => {
  try {
    const { first_name, last_name = "", salary, gate_number, runway_number, password, contacts = [] } = req.body;
    if (!password || String(password).length < 4) {
      return res.status(400).json({ error: "Staff password (min 4 characters) is required." });
    }
    const gNo = gate_number ? Number(gate_number) : null;
    const rNo = runway_number ? Number(runway_number) : null;
    if ((gNo && rNo) || (!gNo && !rNo)) {
      return res.status(400).json({ error: "Provide either Gate Number or Runway Number, not both." });
    }
    if (gNo && !(await Gate.findOne({ gateNo: gNo }))) return res.status(404).json({ error: "Gate not found." });
    if (rNo && !(await Runway.findOne({ runwayNo: rNo }))) return res.status(404).json({ error: "Runway not found." });

    const last = await Employee.findOne().sort({ employeeId: -1 });
    const emp = await Employee.create({
      employeeId: (last ? last.employeeId : 0) + 1,
      firstName: String(first_name).trim(),
      lastName: String(last_name).trim(),
      salary: Number(salary),
      gateNo: gNo,
      runwayNo: rNo,
      contacts: (Array.isArray(contacts) ? contacts : [contacts]).filter(Boolean),
      passwordHash: bcrypt.hashSync(String(password), 10),
    });
    return res.status(201).json({ employee: emp });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete("/employees/:id", requireRole("admin"), async (req, res) => {
  const emp = await Employee.findOneAndDelete({ employeeId: Number(req.params.id) });
  if (!emp) return res.status(404).json({ error: "Employee not found." });
  return res.json({ deleted: true });
});

router.patch("/employees/:id/assignment", requireRole("admin"), async (req, res) => {
  const { update_type, new_number } = req.body;
  const num = Number(new_number);
  const update = update_type === "gate" ? { gateNo: num, runwayNo: null } : { runwayNo: num, gateNo: null };
  if (update_type === "gate" && !(await Gate.findOne({ gateNo: num }))) return res.status(404).json({ error: "Gate not found." });
  if (update_type === "runway" && !(await Runway.findOne({ runwayNo: num }))) return res.status(404).json({ error: "Runway not found." });
  const emp = await Employee.findOneAndUpdate({ employeeId: Number(req.params.id) }, { $set: update }, { new: true }).select("-passwordHash");
  if (!emp) return res.status(404).json({ error: "Employee not found." });
  return res.json({ employee: emp });
});

router.get("/analytics", requireRole("admin"), async (_req, res) => {
  try {
    const [flights, gates, bags, tickets, employees, passengers] = await Promise.all([
      Flight.find().sort({ departureTime: 1 }).lean(),
      Gate.find().lean(),
      Baggage.find().lean(),
      Ticket.find({ bookingStatus: "Confirmed" }).lean(),
      Employee.find().select("-passwordHash").sort({ salary: -1 }).limit(10).lean(),
      Passenger.find().select("passengerId firstName lastName").lean(),
    ]);

    const bookedByFlight = {};
    const passengerBookingCounts = {};
    for (const t of tickets) {
      bookedByFlight[t.flightInstanceId] = (bookedByFlight[t.flightInstanceId] || 0) + 1;
      passengerBookingCounts[t.passengerId] = (passengerBookingCounts[t.passengerId] || 0) + 1;
    }

    let onTimeCount = 0;
    let delayedCount = 0;
    let canceledCount = 0;
    const loadFactors = flights.map((f) => {
      const booked = bookedByFlight[f.flightInstanceId] || 0;
      const pct = Math.round((booked / (f.capacity || 1)) * 10000) / 100;
      if (["On Time", "Boarding", "Departed", "Scheduled"].includes(f.status)) onTimeCount += 1;
      else if (f.status === "Delayed") delayedCount += 1;
      else if (f.status === "Canceled") canceledCount += 1;
      return { ...f, bookedSeats: booked, loadFactorPct: pct };
    });

    const onTimePct = flights.length ? Math.round((onTimeCount / flights.length) * 10000) / 100 : 0;

    const busiestGates = gates
      .map((g) => {
        const gFlights = flights.filter((f) => f.gateNo === g.gateNo);
        const pax = gFlights.reduce((acc, f) => acc + (bookedByFlight[f.flightInstanceId] || 0), 0);
        return { gateNo: g.gateNo, capacity: g.capacity, flightCount: gFlights.length, passengerCount: pax };
      })
      .filter((g) => g.flightCount > 0)
      .sort((a, b) => b.flightCount - a.flightCount || b.passengerCount - a.passengerCount)
      .slice(0, 10);

    const lostBags = bags.filter((b) => b.status === "Lost").length;
    const deliveredBags = bags.filter((b) => b.status === "Delivered").length;
    const lostBagRatePct = bags.length ? Math.round((lostBags / bags.length) * 10000) / 100 : 0;

    const passMap = Object.fromEntries(passengers.map((p) => [p.passengerId, p]));
    const topPassengers = Object.entries(passengerBookingCounts)
      .map(([pid, count]) => ({ passengerId: Number(pid), name: passMap[pid] ? `${passMap[pid].firstName} ${passMap[pid].lastName}` : `#${pid}`, totalBookings: count }))
      .sort((a, b) => b.totalBookings - a.totalBookings)
      .slice(0, 10);

    res.json({
      loadFactors,
      onTimeMetrics: { totalFlights: flights.length, onTimeCount, delayedCount, canceledCount, onTimePct },
      busiestGates,
      baggageMetrics: { totalBags: bags.length, lostBags, deliveredBags, lostBagRatePct },
      topEmployees: employees,
      topPassengers,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
