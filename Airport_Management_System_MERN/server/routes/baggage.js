const express = require("express");
const { Baggage, Notification, Passenger, Ticket } = require("../models");
const { requireRole } = require("../middleware/auth");

const router = express.Router();
const WEIGHT_LIMITS = { Economy: 25, Business: 35, First: 45 };

router.get("/:identifier", requireRole("passenger", "staff", "admin"), async (req, res) => {
  try {
    const ident = String(req.params.identifier || "").trim();
    let bags = [];
    if (/^\d+$/.test(ident)) {
      if (req.user.role === "passenger" && Number(ident) !== Number(req.user.userId)) {
        return res.status(403).json({ error: "Forbidden: cannot view another passenger's baggage." });
      }
      bags = await Baggage.find({ passengerId: Number(ident) }).sort({ baggageNo: 1 });
    } else {
      const bag = await Baggage.findOne({ tagNumber: ident.toUpperCase() });
      if (bag) {
        if (req.user.role === "passenger" && bag.passengerId !== Number(req.user.userId)) {
          return res.status(403).json({ error: "Forbidden." });
        }
        bags = [bag];
      }
    }
    return res.json({ count: bags.length, baggage: bags });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/", requireRole("staff", "admin"), async (req, res) => {
  try {
    const pid = Number(req.body.passenger_id);
    const weightKg = Number(req.body.weight);
    const bookingId = req.body.booking_id ? Number(req.body.booking_id) : null;
    const location = String(req.body.location || "Amravati Terminal 1 - Counter 1").trim();

    if (!Number.isInteger(pid) || !(weightKg > 0)) {
      return res.status(400).json({ error: "Valid passenger_id and weight (> 0) are required." });
    }
    const passenger = await Passenger.findOne({ passengerId: pid });
    if (!passenger) return res.status(404).json({ error: "Passenger not found." });

    const ticket = bookingId
      ? await Ticket.findOne({ bookingId, passengerId: pid })
      : await Ticket.findOne({ passengerId: pid, bookingStatus: "Confirmed" }).sort({ bookingId: -1 });

    const ticketClass = ticket ? ticket.ticketClass : "Economy";
    const maxLimit = WEIGHT_LIMITS[ticketClass] || 25;
    if (weightKg > maxLimit) {
      return res.status(400).json({
        error: `Overweight baggage: ${weightKg.toFixed(2)} kg exceeds ${ticketClass} class limit (${maxLimit} kg).`,
      });
    }

    const lastBag = await Baggage.findOne({ passengerId: pid }).sort({ baggageNo: -1 });
    const nextNo = (lastBag ? lastBag.baggageNo : 0) + 1;
    const tagNumber = `AMV-BAG-${String(pid).padStart(2, "0")}${String(nextNo).padStart(2, "0")}`;

    const bag = await Baggage.create({
      passengerId: pid,
      baggageNo: nextNo,
      tagNumber,
      bookingId: ticket ? ticket.bookingId : null,
      ticketClass,
      weightKg,
      status: "Checked_in",
      history: [
        {
          status: "Checked_in",
          location,
          notes: `Accepted within ${ticketClass} ${maxLimit}kg limit`,
          updatedBy: `${req.user.role} #${req.user.userId}`,
        },
      ],
    });

    const lastNotif = await Notification.findOne().sort({ notificationId: -1 });
    await Notification.create({
      notificationId: (lastNotif ? lastNotif.notificationId : 0) + 1,
      passengerId: pid,
      title: `Baggage Checked In (${tagNumber})`,
      message: `Your bag ${tagNumber} (${weightKg} kg) was checked in at ${location}.`,
      category: "Baggage",
    });

    return res.status(201).json({ bag, passengerName: `${passenger.firstName} ${passenger.lastName}` });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch("/:identifier", requireRole("staff", "admin"), async (req, res) => {
  try {
    const ident = String(req.params.identifier || "").trim();
    const { status, location = "Terminal 1", notes = "" } = req.body;
    const bag = /^\d+$/.test(ident)
      ? await Baggage.findOne({ baggageNo: Number(ident) })
      : await Baggage.findOne({ tagNumber: ident.toUpperCase() });
    if (!bag) return res.status(404).json({ error: `Baggage '${ident}' not found.` });

    bag.status = status;
    bag.updatedAt = new Date();
    bag.history.unshift({
      status,
      location,
      notes: notes || `Updated to ${status}`,
      updatedBy: `${req.user.role} #${req.user.userId}`,
    });
    await bag.save();

    const lastNotif = await Notification.findOne().sort({ notificationId: -1 });
    await Notification.create({
      notificationId: (lastNotif ? lastNotif.notificationId : 0) + 1,
      passengerId: bag.passengerId,
      title: `Baggage Update: ${bag.tagNumber}`,
      message: `Your bag ${bag.tagNumber} is now '${status}' at ${location}.`,
      category: "Baggage",
    });

    return res.json({ bag });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
