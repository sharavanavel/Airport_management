const express = require("express");
const bcrypt = require("bcryptjs");
const { Admin, Employee, Notification, Passenger } = require("../models");
const { requireRole, signToken } = require("../middleware/auth");

const router = express.Router();

router.post("/login", async (req, res) => {
  try {
    const role = String(req.body.role || "passenger").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!password) {
      return res.status(400).json({ error: "Password is required." });
    }

    if (role === "admin") {
      const username = String(req.body.username || "").trim();
      const admin = await Admin.findOne({ username: new RegExp(`^${username}$`, "i") });
      if (!admin || !(bcrypt.compareSync(password, admin.passwordHash) || bcrypt.compareSync(password.trim(), admin.passwordHash))) {
        return res.status(401).json({ error: "Invalid admin username or password." });
      }
      const token = signToken({ userId: admin.adminId, role: "admin", name: admin.fullName });
      return res.json({ token, user: { userId: admin.adminId, role: "admin", name: admin.fullName } });
    }

    if (role === "staff") {
      const empId = Number(req.body.employee_id);
      if (!Number.isInteger(empId)) {
        return res.status(400).json({ error: "Valid Employee ID is required." });
      }
      const emp = await Employee.findOne({ employeeId: empId });
      if (!emp || !(bcrypt.compareSync(password, emp.passwordHash) || bcrypt.compareSync(password.trim(), emp.passwordHash))) {
        return res.status(401).json({ error: "Invalid Employee ID or password." });
      }
      const name = `${emp.firstName} ${emp.lastName || ""}`.trim();
      const token = signToken({ userId: emp.employeeId, role: "staff", name });
      return res.json({ token, user: { userId: emp.employeeId, role: "staff", name } });
    }

    const ident = String(req.body.passenger_id || req.body.identifier || req.body.email || "").trim();
    if (!ident) {
      return res.status(400).json({ error: "Passenger ID or Email is required." });
    }
    const passenger = /^\d+$/.test(ident)
      ? await Passenger.findOne({ passengerId: Number(ident) })
      : await Passenger.findOne({ email: new RegExp(`^${ident}$`, "i") });

    if (!passenger || !(bcrypt.compareSync(password, passenger.passwordHash) || bcrypt.compareSync(password.trim(), passenger.passwordHash))) {
      return res.status(401).json({ error: "Invalid passenger credentials." });
    }
    const name = `${passenger.firstName} ${passenger.lastName}`;
    const token = signToken({ userId: passenger.passengerId, role: "passenger", name });
    return res.json({ token, user: { userId: passenger.passengerId, role: "passenger", name } });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post("/register", async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      gender,
      nationality,
      passport_number,
      email = "",
      password,
      phone_numbers = [],
    } = req.body;

    const passportNo = String(passport_number || "").trim().toUpperCase();
    if (!first_name || !last_name || !gender || !nationality || !passportNo || !password || password.length < 4) {
      return res.status(400).json({ error: "All required fields and a password (min 4 chars) are required." });
    }
    if (!/^[A-Z0-9-]{5,30}$/.test(passportNo)) {
      return res.status(400).json({ error: "Passport number must be 5-30 alphanumeric characters." });
    }
    const existing = await Passenger.findOne({ passportNo });
    if (existing) {
      return res.status(409).json({ error: `Passport '${passportNo}' is already registered.` });
    }

    const lastPass = await Passenger.findOne().sort({ passengerId: -1 });
    const nextId = (lastPass ? lastPass.passengerId : 0) + 1;

    await Passenger.create({
      passengerId: nextId,
      firstName: String(first_name).trim(),
      lastName: String(last_name).trim(),
      gender,
      nationality: String(nationality).trim(),
      passportNo,
      email: String(email || "").trim(),
      contacts: (Array.isArray(phone_numbers) ? phone_numbers : [phone_numbers]).map((c) => String(c).trim()).filter(Boolean),
      passwordHash: bcrypt.hashSync(password, 10),
    });

    const lastNotif = await Notification.findOne().sort({ notificationId: -1 });
    await Notification.create({
      notificationId: (lastNotif ? lastNotif.notificationId : 0) + 1,
      passengerId: nextId,
      title: "Welcome to Amravati Airport",
      message: `Passenger account #${nextId} created. You can now use AI flight recommendations, seat maps, and online check-in.`,
      category: "General",
    });

    return res.status(201).json({ passenger_id: nextId, message: "Passenger registered successfully." });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get("/me", requireRole("passenger", "staff", "admin"), (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
