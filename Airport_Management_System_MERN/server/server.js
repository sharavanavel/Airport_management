const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
require("dotenv").config({ path: path.join(__dirname, ".env") });
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { seedDatabase } = require("./seed/seed");

const authRoutes = require("./routes/auth");
const { router: flightRoutes } = require("./routes/flights");
const bookingRoutes = require("./routes/bookings");
const baggageRoutes = require("./routes/baggage");
const staffRoutes = require("./routes/staff");
const adminRoutes = require("./routes/admin");
const aiRoutes = require("./routes/ai");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", stack: "MERN + Python ML", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/flights", flightRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/baggage", baggageRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai", aiRoutes);

// Serve built React client if present
const clientDist = path.join(__dirname, "..", "client", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    return res.sendFile(path.join(clientDist, "index.html"));
  });
}

const PORT = Number(process.env.PORT || 5001);

connectDB()
  .then(async () => {
    await seedDatabase({ closeConnection: false });
    app.listen(PORT, () => {
      console.log(`Express MERN server running on http://127.0.0.1:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  });
