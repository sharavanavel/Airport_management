const mongoose = require("mongoose");

const adminSchema = new mongoose.Schema({
  adminId: { type: Number, unique: true, required: true },
  username: { type: String, unique: true, required: true, trim: true },
  fullName: { type: String, required: true },
  email: { type: String, default: "" },
  passwordHash: { type: String, required: true },
});

const airlineSchema = new mongoose.Schema({
  airlineId: { type: Number, unique: true, required: true },
  airlineName: { type: String, unique: true, required: true, trim: true },
  ceo: { type: String, default: "" },
  iataCode: { type: String, unique: true, required: true, uppercase: true },
});

const airportSchema = new mongoose.Schema({
  airportId: { type: Number, unique: true, required: true },
  airportName: { type: String, required: true },
  city: { type: String, required: true },
  country: { type: String, required: true },
  iataCode: { type: String, unique: true, required: true, uppercase: true },
});

const gateSchema = new mongoose.Schema({
  gateId: { type: Number, unique: true, required: true },
  gateNo: { type: Number, unique: true, required: true },
  capacity: { type: Number, required: true },
  supportedAircraft: {
    type: [String],
    default: ["Regional", "Narrow-Body", "Wide-Body"],
  },
});

const runwaySchema = new mongoose.Schema({
  runwayId: { type: Number, unique: true, required: true },
  runwayNo: { type: Number, unique: true, required: true },
  lengthM: { type: Number, default: 3000 },
  supportedAircraft: {
    type: [String],
    default: ["Regional", "Narrow-Body", "Wide-Body"],
  },
});

const passengerSchema = new mongoose.Schema({
  passengerId: { type: Number, unique: true, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  gender: { type: String, enum: ["Male", "Female", "Other"], required: true },
  nationality: { type: String, required: true },
  passportNo: { type: String, unique: true, required: true, uppercase: true, trim: true },
  email: { type: String, default: "" },
  contacts: { type: [String], default: [] },
  passwordHash: { type: String, required: true },
});

const employeeSchema = new mongoose.Schema({
  employeeId: { type: Number, unique: true, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, default: "" },
  salary: { type: Number, required: true },
  gateNo: { type: Number, default: null },
  runwayNo: { type: Number, default: null },
  contacts: { type: [String], default: [] },
  passwordHash: { type: String, required: true },
});

const flightSchema = new mongoose.Schema({
  flightInstanceId: { type: Number, unique: true, required: true },
  flightNumber: { type: Number, required: true },
  aircraftType: {
    type: String,
    enum: ["Regional", "Narrow-Body", "Wide-Body"],
    default: "Narrow-Body",
  },
  arrivalTime: { type: Date, required: true },
  departureTime: { type: Date, required: true },
  boardingOpen: { type: Date },
  boardingClose: { type: Date },
  status: {
    type: String,
    enum: ["Scheduled", "On Time", "Boarding", "Delayed", "Gate Changed", "Departed", "Canceled"],
    default: "On Time",
  },
  basePrice: { type: Number, default: 4500 },
  originAirportId: { type: Number, required: true },
  originCity: { type: String, required: true },
  originIata: { type: String, required: true },
  destinationAirportId: { type: Number, required: true },
  destinationCity: { type: String, required: true },
  destinationIata: { type: String, required: true },
  airlineId: { type: Number, required: true },
  airlineName: { type: String, required: true },
  airlineIata: { type: String, required: true },
  runwayNo: { type: Number, required: true },
  gateNo: { type: Number, required: true },
  capacity: { type: Number, required: true },
});
flightSchema.index({ departureTime: 1 });
flightSchema.index({ destinationAirportId: 1 });
flightSchema.index({ originAirportId: 1 });

const seatSchema = new mongoose.Schema({
  flightInstanceId: { type: Number, required: true },
  seatNo: { type: String, required: true },
  seatClass: { type: String, enum: ["Economy", "Business", "First"], default: "Economy" },
  status: { type: String, enum: ["Available", "Booked", "Blocked"], default: "Available" },
});
seatSchema.index({ flightInstanceId: 1, seatNo: 1 }, { unique: true });

const ticketSchema = new mongoose.Schema({
  bookingId: { type: Number, unique: true, required: true },
  flightInstanceId: { type: Number, required: true },
  flightNumber: { type: Number, required: true },
  flightDate: { type: Date, required: true },
  airlineId: { type: Number, required: true },
  airlineName: { type: String, required: true },
  originCity: { type: String, required: true },
  destinationCity: { type: String, required: true },
  passengerId: { type: Number, required: true },
  seatNo: { type: String, default: null },
  ticketClass: { type: String, enum: ["Economy", "Business", "First"], default: "Economy" },
  price: { type: Number, default: 4500 },
  bookingStatus: { type: String, enum: ["Confirmed", "Canceled", "Waitlisted"], default: "Confirmed" },
  refundStatus: { type: String, enum: ["None", "Pending", "Processed"], default: "None" },
  refundAmount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});
ticketSchema.index({ passengerId: 1, flightInstanceId: 1 }, { unique: true });

const checkInSchema = new mongoose.Schema({
  bookingId: { type: Number, unique: true, required: true },
  passengerId: { type: Number, required: true },
  flightInstanceId: { type: Number, required: true },
  seatNo: { type: String, required: true },
  boardingPassNo: { type: String, unique: true, required: true },
  checkinTime: { type: Date, default: Date.now },
});

const waitlistSchema = new mongoose.Schema({
  waitlistId: { type: Number, unique: true, required: true },
  flightInstanceId: { type: Number, required: true },
  passengerId: { type: Number, required: true },
  seatClass: { type: String, enum: ["Economy", "Business", "First"], default: "Economy" },
  status: { type: String, enum: ["Waiting", "Confirmed", "Canceled"], default: "Waiting" },
  requestedAt: { type: Date, default: Date.now },
});
waitlistSchema.index({ flightInstanceId: 1, passengerId: 1 }, { unique: true });

const baggageHistoryEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    location: { type: String, required: true },
    notes: { type: String, default: "" },
    updatedBy: { type: String, default: "System" },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const baggageSchema = new mongoose.Schema({
  passengerId: { type: Number, required: true, index: true },
  baggageNo: { type: Number, required: true },
  tagNumber: { type: String, unique: true, required: true },
  bookingId: { type: Number, default: null },
  ticketClass: { type: String, default: "Economy" },
  weightKg: { type: Number, required: true },
  status: {
    type: String,
    enum: ["Checked_in", "Loaded", "In_transit", "Arrived", "Delivered", "Lost"],
    default: "Checked_in",
  },
  updatedAt: { type: Date, default: Date.now },
  history: { type: [baggageHistoryEntrySchema], default: [] },
});
baggageSchema.index({ passengerId: 1, baggageNo: 1 }, { unique: true });

const notificationSchema = new mongoose.Schema({
  notificationId: { type: Number, unique: true, required: true },
  passengerId: { type: Number, required: true, index: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  category: { type: String, default: "General" },
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

const maintenanceRecordSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    issue: { type: String, required: true },
    actionTaken: { type: String, required: true },
    severity: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
  },
  { _id: false }
);

const equipmentSchema = new mongoose.Schema({
  equipmentId: { type: String, unique: true, required: true },
  name: { type: String, required: true },
  equipmentType: {
    type: String,
    enum: ["Runway Lighting", "Jetbridge", "Baggage Carousel", "ILS Radar", "Fuel Pump", "HVAC Chiller"],
    required: true,
  },
  location: { type: String, required: true },
  sensors: {
    temperature_c: { type: Number, required: true },
    vibration_mms: { type: Number, required: true },
    pressure_psi: { type: Number, required: true },
    operating_hours: { type: Number, required: true },
    days_since_service: { type: Number, required: true },
    error_count_24h: { type: Number, default: 0 },
  },
  maintenanceHistory: { type: [maintenanceRecordSchema], default: [] },
  lastUpdated: { type: Date, default: Date.now },
});

module.exports = {
  Admin: mongoose.model("Admin", adminSchema),
  Airline: mongoose.model("Airline", airlineSchema),
  Airport: mongoose.model("Airport", airportSchema),
  Gate: mongoose.model("Gate", gateSchema),
  Runway: mongoose.model("Runway", runwaySchema),
  Passenger: mongoose.model("Passenger", passengerSchema),
  Employee: mongoose.model("Employee", employeeSchema),
  Flight: mongoose.model("Flight", flightSchema),
  Seat: mongoose.model("Seat", seatSchema),
  Ticket: mongoose.model("Ticket", ticketSchema),
  CheckIn: mongoose.model("CheckIn", checkInSchema),
  Waitlist: mongoose.model("Waitlist", waitlistSchema),
  Baggage: mongoose.model("Baggage", baggageSchema),
  Notification: mongoose.model("Notification", notificationSchema),
  Equipment: mongoose.model("Equipment", equipmentSchema),
};
