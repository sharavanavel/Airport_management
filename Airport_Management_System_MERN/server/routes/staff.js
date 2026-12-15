const express = require("express");
const { Baggage, CheckIn, Employee, Flight, Passenger, Ticket } = require("../models");
const { requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/dashboard", requireRole("staff", "admin"), async (req, res) => {
  try {
    const empId = req.user.role === "staff" ? Number(req.user.userId) : Number(req.query.employee_id || 1);
    const [employee, baggageList, passengers] = await Promise.all([
      Employee.findOne({ employeeId: empId }).select("-passwordHash").lean(),
      Baggage.find().sort({ updatedAt: -1 }).lean(),
      Passenger.find().select("passengerId firstName lastName").sort({ passengerId: 1 }).lean(),
    ]);
    return res.json({ employee, baggageList, passengers });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get("/departures", requireRole("staff", "admin"), async (req, res) => {
  try {
    const { date = "" } = req.query;
    const query = {};
    if (date.trim()) {
      query.departureTime = {
        $gte: new Date(`${date.trim()}T00:00:00`),
        $lte: new Date(`${date.trim()}T23:59:59.999`),
      };
    }

    const flights = await Flight.find(query).sort({ departureTime: 1 }).lean();
    const departures = [];
    for (const f of flights) {
      const confirmedTickets = await Ticket.find({
        flightInstanceId: f.flightInstanceId,
        bookingStatus: "Confirmed",
      }).lean();
      const bookingIds = confirmedTickets.map((t) => t.bookingId);
      const passengerIds = confirmedTickets.map((t) => t.passengerId);

      const [checkedInCount, totalBags, bagsLoaded] = await Promise.all([
        CheckIn.countDocuments({ bookingId: { $in: bookingIds } }),
        Baggage.countDocuments({ passengerId: { $in: passengerIds } }),
        Baggage.countDocuments({ passengerId: { $in: passengerIds }, status: "Loaded" }),
      ]);

      departures.push({
        ...f,
        confirmedCount: confirmedTickets.length,
        checkedInCount,
        totalBags,
        bagsLoaded,
      });
    }

    return res.json({ count: departures.length, departures });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
