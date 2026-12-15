const express = require("express");
const { CheckIn, Flight, Notification, Passenger, Seat, Ticket, Waitlist } = require("../models");
const { requireRole } = require("../middleware/auth");

const router = express.Router();
const CLASS_MULT = { Economy: 1.0, Business: 1.5, First: 2.2 };

async function pushNotification(passengerId, title, message, category = "General") {
  const last = await Notification.findOne().sort({ notificationId: -1 });
  await Notification.create({
    notificationId: (last ? last.notificationId : 0) + 1,
    passengerId,
    title,
    message,
    category,
  });
}

async function bookSeatInternal(passengerId, flightInstanceId, requestedSeatNo = null, requestedClass = null) {
  const flight = await Flight.findOne({ flightInstanceId });
  if (!flight) throw Object.assign(new Error("Flight not found."), { statusCode: 404 });
  if (flight.status === "Canceled") throw Object.assign(new Error("Cannot book a canceled flight."), { statusCode: 409 });

  const existing = await Ticket.findOne({ passengerId, flightInstanceId });
  if (existing && existing.bookingStatus === "Confirmed") {
    throw Object.assign(new Error("You already have a confirmed booking on this flight."), { statusCode: 409 });
  }

  const confirmedCount = await Ticket.countDocuments({ flightInstanceId, bookingStatus: "Confirmed" });
  if (confirmedCount >= flight.capacity) {
    throw Object.assign(new Error("Flight is at full capacity. Please join the waitlist."), { statusCode: 409 });
  }

  // Atomic seat lock & claim via findOneAndUpdate
  let seat = null;
  if (requestedSeatNo) {
    seat = await Seat.findOneAndUpdate(
      { flightInstanceId, seatNo: String(requestedSeatNo).trim().toUpperCase(), status: "Available" },
      { $set: { status: "Booked" } },
      { new: true }
    );
    if (!seat) throw Object.assign(new Error(`Seat ${requestedSeatNo} is unavailable.`), { statusCode: 409 });
  } else {
    const query = { flightInstanceId, status: "Available" };
    if (requestedClass && CLASS_MULT[requestedClass]) query.seatClass = requestedClass;
    seat = await Seat.findOneAndUpdate(query, { $set: { status: "Booked" } }, { sort: { _id: 1 }, new: true });
    if (!seat && requestedClass) {
      seat = await Seat.findOneAndUpdate(
        { flightInstanceId, status: "Available" },
        { $set: { status: "Booked" } },
        { sort: { _id: 1 }, new: true }
      );
    }
    if (!seat) throw Object.assign(new Error("No available seats on this flight."), { statusCode: 409 });
  }

  const price = Math.round(flight.basePrice * (CLASS_MULT[seat.seatClass] || 1) * 100) / 100;

  let booking;
  if (existing) {
    existing.bookingStatus = "Confirmed";
    existing.seatNo = seat.seatNo;
    existing.ticketClass = seat.seatClass;
    existing.price = price;
    existing.refundStatus = "None";
    existing.refundAmount = 0;
    booking = await existing.save();
  } else {
    const lastT = await Ticket.findOne().sort({ bookingId: -1 });
    booking = await Ticket.create({
      bookingId: (lastT ? lastT.bookingId : 0) + 1,
      flightInstanceId,
      flightNumber: flight.flightNumber,
      flightDate: flight.departureTime,
      airlineId: flight.airlineId,
      airlineName: flight.airlineName,
      originCity: flight.originCity,
      destinationCity: flight.destinationCity,
      passengerId,
      seatNo: seat.seatNo,
      ticketClass: seat.seatClass,
      price,
      bookingStatus: "Confirmed",
    });
  }

  await Waitlist.updateOne({ flightInstanceId, passengerId, status: "Waiting" }, { $set: { status: "Confirmed" } });
  await pushNotification(
    passengerId,
    `Booking Confirmed - Flight ${flight.flightNumber}`,
    `Booking #${booking.bookingId} to ${flight.destinationCity} confirmed! Seat ${seat.seatNo} (${seat.seatClass}), Gate ${flight.gateNo}.`,
    "Booking"
  );
  return booking;
}

router.get("/", requireRole("passenger", "admin"), async (req, res) => {
  try {
    const pid =
      req.user.role === "admin" && req.query.passenger_id
        ? Number(req.query.passenger_id)
        : Number(req.user.userId);
    if (req.user.role === "passenger" && req.query.passenger_id && Number(req.query.passenger_id) !== pid) {
      return res.status(403).json({ error: "Forbidden." });
    }
    const bookings = await Ticket.find({ passengerId: pid }).sort({ bookingId: -1 }).lean();
    for (const b of bookings) {
      const [ci, fl] = await Promise.all([
        CheckIn.findOne({ bookingId: b.bookingId }).lean(),
        Flight.findOne({ flightInstanceId: b.flightInstanceId }).lean(),
      ]);
      b.checkIn = ci || null;
      b.flight = fl || null;
    }
    return res.json({ passenger_id: pid, bookings });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/", requireRole("passenger", "admin"), async (req, res) => {
  try {
    const pid = req.user.role === "admin" && req.body.passenger_id ? Number(req.body.passenger_id) : Number(req.user.userId);
    const fid = Number(req.body.flight_instance_id);
    if (!Number.isInteger(fid)) return res.status(400).json({ error: "Valid flight_instance_id is required." });
    const booking = await bookSeatInternal(pid, fid, req.body.seat_no, req.body.seat_class);
    return res.status(201).json({ booking });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.post("/:id/cancel", requireRole("passenger", "admin"), async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const ticket = await Ticket.findOne({ bookingId });
    if (!ticket) return res.status(404).json({ error: "Booking not found." });
    if (req.user.role !== "admin" && ticket.passengerId !== req.user.userId) {
      return res.status(403).json({ error: "Forbidden." });
    }
    if (ticket.bookingStatus === "Canceled") {
      return res.status(409).json({ error: "Booking is already canceled." });
    }

    const freedSeat = ticket.seatNo;
    ticket.bookingStatus = "Canceled";
    ticket.refundStatus = "Processed";
    ticket.refundAmount = ticket.price;
    ticket.seatNo = null;
    await ticket.save();
    await CheckIn.deleteOne({ bookingId });

    if (freedSeat) {
      await Seat.updateOne({ flightInstanceId: ticket.flightInstanceId, seatNo: freedSeat }, { $set: { status: "Available" } });
    }

    await pushNotification(
      ticket.passengerId,
      `Ticket Canceled - Flight ${ticket.flightNumber}`,
      `Booking #${bookingId} canceled. Refund of INR ${ticket.refundAmount} processed.`,
      "Booking"
    );

    // Auto-confirm oldest waitlisted passenger
    let promoted = null;
    const waiting = await Waitlist.findOne({ flightInstanceId: ticket.flightInstanceId, status: "Waiting" }).sort({ requestedAt: 1, waitlistId: 1 });
    if (waiting) {
      try {
        promoted = await bookSeatInternal(waiting.passengerId, ticket.flightInstanceId, null, waiting.seatClass);
        await pushNotification(
          waiting.passengerId,
          "Waitlist Auto-Confirmed!",
          `Seat ${promoted.seatNo} opened up on Flight ${promoted.flightNumber}. Booking #${promoted.bookingId} is confirmed!`,
          "Waitlist"
        );
      } catch (_e) {
        promoted = null;
      }
    }

    return res.json({ booking: ticket, waitlist_promoted: promoted });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/:id/rebook", requireRole("passenger", "admin"), async (req, res) => {
  try {
    const bookingId = Number(req.params.id);
    const newFid = Number(req.body.new_flight_instance_id);
    const ticket = await Ticket.findOne({ bookingId });
    if (!ticket) return res.status(404).json({ error: "Booking not found." });
    if (req.user.role !== "admin" && ticket.passengerId !== req.user.userId) {
      return res.status(403).json({ error: "Forbidden." });
    }

    if (ticket.bookingStatus === "Confirmed" && ticket.seatNo) {
      await Seat.updateOne({ flightInstanceId: ticket.flightInstanceId, seatNo: ticket.seatNo }, { $set: { status: "Available" } });
      ticket.bookingStatus = "Canceled";
      ticket.refundStatus = "Processed";
      ticket.refundAmount = ticket.price;
      ticket.seatNo = null;
      await ticket.save();
      await CheckIn.deleteOne({ bookingId });
    }

    const rebooked = await bookSeatInternal(ticket.passengerId, newFid, req.body.new_seat_no, ticket.ticketClass);
    return res.json({ booking: rebooked });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.post("/waitlist", requireRole("passenger", "admin"), async (req, res) => {
  try {
    const pid = Number(req.user.userId);
    const fid = Number(req.body.flight_instance_id);
    const seatClass = req.body.seat_class || "Economy";
    const avail = await Seat.countDocuments({ flightInstanceId: fid, status: "Available" });
    if (avail > 0) return res.status(400).json({ error: "Seats are still available; book directly." });

    const existing = await Waitlist.findOne({ flightInstanceId: fid, passengerId: pid });
    if (existing && existing.status === "Waiting") {
      return res.status(409).json({ error: "Already on waitlist for this flight." });
    }
    const lastW = await Waitlist.findOne().sort({ waitlistId: -1 });
    const wl = existing
      ? await Waitlist.findOneAndUpdate({ _id: existing._id }, { $set: { status: "Waiting", seatClass } }, { new: true })
      : await Waitlist.create({ waitlistId: (lastW ? lastW.waitlistId : 0) + 1, flightInstanceId: fid, passengerId: pid, seatClass });

    await pushNotification(pid, "Waitlist Joined", `Added to waitlist #${wl.waitlistId} for flight #${fid}.`, "Waitlist");
    return res.status(201).json({ waitlist: wl });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/checkin", requireRole("passenger", "admin"), async (req, res) => {
  try {
    const bookingId = Number(req.body.booking_id);
    const ticket = await Ticket.findOne({ bookingId });
    if (!ticket) return res.status(404).json({ error: "Booking not found." });
    if (req.user.role !== "admin" && ticket.passengerId !== req.user.userId) {
      return res.status(403).json({ error: "Forbidden." });
    }
    if (ticket.bookingStatus !== "Confirmed") {
      return res.status(409).json({ error: "Only confirmed bookings can check in." });
    }

    let ci = await CheckIn.findOne({ bookingId });
    if (!ci) {
      const bpNo = `BP-AMV-${String(bookingId).padStart(6, "0")}`;
      ci = await CheckIn.create({
        bookingId,
        passengerId: ticket.passengerId,
        flightInstanceId: ticket.flightInstanceId,
        seatNo: ticket.seatNo || "1A",
        boardingPassNo: bpNo,
      });
      await pushNotification(
        ticket.passengerId,
        `Checked In - Flight ${ticket.flightNumber}`,
        `Boarding Pass ${bpNo} issued for Seat ${ci.seatNo}.`,
        "CheckIn"
      );
    }

    const [flight, passenger] = await Promise.all([
      Flight.findOne({ flightInstanceId: ticket.flightInstanceId }).lean(),
      Passenger.findOne({ passengerId: ticket.passengerId }).lean(),
    ]);
    return res.status(201).json({ checkIn: ci, ticket, flight, passenger });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get("/profile", requireRole("passenger"), async (req, res) => {
  const pid = Number(req.user.userId);
  const [passenger, bookings, waitlist, notifications] = await Promise.all([
    Passenger.findOne({ passengerId: pid }).select("-passwordHash").lean(),
    Ticket.find({ passengerId: pid }).sort({ bookingId: -1 }).lean(),
    Waitlist.find({ passengerId: pid }).sort({ requestedAt: -1 }).lean(),
    Notification.find({ passengerId: pid }).sort({ createdAt: -1 }).lean(),
  ]);
  for (const b of bookings) {
    b.checkIn = await CheckIn.findOne({ bookingId: b.bookingId }).lean();
    b.flight = await Flight.findOne({ flightInstanceId: b.flightInstanceId }).lean();
  }
  res.json({ passenger, bookings, waitlist, notifications });
});

router.put("/profile", requireRole("passenger"), async (req, res) => {
  const pid = Number(req.user.userId);
  const contacts = (req.body.contacts || []).map((c) => String(c).trim()).filter(Boolean);
  if (contacts.length === 0) return res.status(400).json({ error: "At least one contact is required." });
  const passenger = await Passenger.findOneAndUpdate(
    { passengerId: pid },
    { $set: { contacts, email: String(req.body.email || "").trim() } },
    { new: true }
  ).select("-passwordHash");
  res.json({ passenger });
});

router.post("/notifications/read", requireRole("passenger"), async (req, res) => {
  const pid = Number(req.user.userId);
  const nid = req.body.notification_id ? Number(req.body.notification_id) : null;
  if (nid) {
    await Notification.updateOne({ notificationId: nid, passengerId: pid }, { $set: { isRead: true } });
  } else {
    await Notification.updateMany({ passengerId: pid }, { $set: { isRead: true } });
  }
  res.json({ ok: true });
});

module.exports = router;
