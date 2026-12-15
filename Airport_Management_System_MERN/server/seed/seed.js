require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env") });
const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const {
  Admin,
  Airline,
  Airport,
  Gate,
  Runway,
  Passenger,
  Employee,
  Flight,
  Seat,
  Ticket,
  Baggage,
  Notification,
  Equipment,
} = require("../models");

async function generateSeatsForFlight(flightInstanceId, capacity) {
  const existing = await Seat.countDocuments({ flightInstanceId });
  if (existing > 0) return;

  const cols = capacity <= 12 ? ["A", "B"] : ["A", "B", "C", "D", "E", "F"];
  const docs = [];
  let created = 0;
  let row = 1;
  while (created < capacity) {
    for (const col of cols) {
      if (created >= capacity) break;
      let seatClass = "Economy";
      if (capacity <= 12) {
        seatClass = row === 1 ? "First" : row === 2 ? "Business" : "Economy";
      } else {
        seatClass = row <= 2 ? "First" : row <= 5 ? "Business" : "Economy";
      }
      docs.push({
        flightInstanceId,
        seatNo: `${row}${col}`,
        seatClass,
        status: "Available",
      });
      created += 1;
    }
    row += 1;
  }
  await Seat.insertMany(docs);
}

async function seedDatabase({ closeConnection = true } = {}) {
  await connectDB();

  const adminCount = await Admin.countDocuments();
  if (adminCount === 0) {
    await Admin.create({
      adminId: 1,
      username: "admin",
      fullName: "Airport Operations Admin",
      email: "admin@amravatiairport.in",
      passwordHash: bcrypt.hashSync("admin123", 10),
    });
  }

  if ((await Airline.countDocuments()) === 0) {
    await Airline.insertMany([
      { airlineId: 1, airlineName: "Air India", ceo: "Campbell Wilson", iataCode: "AI" },
      { airlineId: 2, airlineName: "IndiGo", ceo: "Pieter Elbers", iataCode: "6E" },
      { airlineId: 3, airlineName: "SpiceJet", ceo: "Ajay Singh", iataCode: "SG" },
      { airlineId: 4, airlineName: "Vistara", ceo: "Vinod Kannan", iataCode: "UK" },
    ]);
  }

  if ((await Airport.countDocuments()) === 0) {
    await Airport.insertMany([
      { airportId: 1, airportName: "Chhatrapati Shivaji Maharaj International Airport", city: "Mumbai", country: "India", iataCode: "BOM" },
      { airportId: 2, airportName: "Indira Gandhi International Airport", city: "Delhi", country: "India", iataCode: "DEL" },
      { airportId: 3, airportName: "Kempegowda International Airport", city: "Bangalore", country: "India", iataCode: "BLR" },
      { airportId: 4, airportName: "Netaji Subhas Chandra Bose International Airport", city: "Kolkata", country: "India", iataCode: "CCU" },
      { airportId: 5, airportName: "Chennai International Airport", city: "Chennai", country: "India", iataCode: "MAA" },
      { airportId: 6, airportName: "Rajiv Gandhi International Airport", city: "Hyderabad", country: "India", iataCode: "HYD" },
      { airportId: 7, airportName: "Sardar Vallabhbhai Patel International Airport", city: "Ahmedabad", country: "India", iataCode: "AMD" },
      { airportId: 8, airportName: "Cochin International Airport", city: "Kochi", country: "India", iataCode: "COK" },
      { airportId: 9, airportName: "Pune International Airport", city: "Pune", country: "India", iataCode: "PNQ" },
      { airportId: 10, airportName: "Goa International Airport", city: "Goa", country: "India", iataCode: "GOI" },
      { airportId: 11, airportName: "Trivandrum International Airport", city: "Thiruvananthapuram", country: "India", iataCode: "TRV" },
      { airportId: 12, airportName: "Jaipur International Airport", city: "Jaipur", country: "India", iataCode: "JAI" },
      { airportId: 13, airportName: "Amravati Airport (Belora)", city: "Amravati", country: "India", iataCode: "AMV" },
    ]);
  }

  if ((await Gate.countDocuments()) === 0) {
    const gates = [];
    for (let i = 1; i <= 20; i += 1) {
      const cap = 130 + ((i * 15) % 100);
      gates.push({
        gateId: i,
        gateNo: 100 + i,
        capacity: cap,
        supportedAircraft: cap >= 190 ? ["Regional", "Narrow-Body", "Wide-Body"] : ["Regional", "Narrow-Body"],
      });
    }
    gates.push({ gateId: 21, gateNo: 121, capacity: 4, supportedAircraft: ["Regional", "Narrow-Body"] });
    await Gate.insertMany(gates);
  }

  if ((await Runway.countDocuments()) === 0) {
    await Runway.insertMany([
      { runwayId: 1, runwayNo: 25, lengthM: 3200, supportedAircraft: ["Regional", "Narrow-Body", "Wide-Body"] },
      { runwayId: 2, runwayNo: 26, lengthM: 3000, supportedAircraft: ["Regional", "Narrow-Body", "Wide-Body"] },
      { runwayId: 3, runwayNo: 27, lengthM: 2600, supportedAircraft: ["Regional", "Narrow-Body"] },
      { runwayId: 4, runwayNo: 28, lengthM: 2500, supportedAircraft: ["Regional", "Narrow-Body"] },
    ]);
  }

  if ((await Passenger.countDocuments()) === 0) {
    const passHash = bcrypt.hashSync("pass123", 10);
    await Passenger.insertMany([
      { passengerId: 1, firstName: "Aarav", lastName: "Kapoor", gender: "Male", nationality: "Indian", passportNo: "IN123456789", email: "aarav@example.com", contacts: ["9876543210"], passwordHash: passHash },
      { passengerId: 2, firstName: "Sanya", lastName: "Sharma", gender: "Female", nationality: "Indian", passportNo: "IN987654321", email: "sanya@example.com", contacts: ["9876543211"], passwordHash: passHash },
      { passengerId: 3, firstName: "Ishaan", lastName: "Singh", gender: "Male", nationality: "Indian", passportNo: "IN345678912", email: "ishaan@example.com", contacts: ["9876543212"], passwordHash: passHash },
      { passengerId: 4, firstName: "Meera", lastName: "Ahuja", gender: "Female", nationality: "Indian", passportNo: "IN876543219", email: "meera@example.com", contacts: ["9876543213"], passwordHash: passHash },
      { passengerId: 5, firstName: "Rahul", lastName: "Jain", gender: "Male", nationality: "Indian", passportNo: "IN456789123", email: "rahul@example.com", contacts: ["9876543214"], passwordHash: passHash },
      { passengerId: 6, firstName: "Puja", lastName: "Thakur", gender: "Female", nationality: "Indian", passportNo: "IN567891234", email: "puja@example.com", contacts: ["9876543215"], passwordHash: passHash },
    ]);
  }

  if ((await Employee.countDocuments()) === 0) {
    const empHash = bcrypt.hashSync("emp123", 10);
    await Employee.insertMany([
      { employeeId: 1, firstName: "Raj", lastName: "Sharma", salary: 50000, gateNo: 101, runwayNo: null, contacts: ["9876543210"], passwordHash: empHash },
      { employeeId: 2, firstName: "Amit", lastName: "Kumar", salary: 45000, gateNo: 102, runwayNo: null, contacts: ["9876543211"], passwordHash: empHash },
      { employeeId: 3, firstName: "Divya", lastName: "Rao", salary: 46000, gateNo: null, runwayNo: 25, contacts: ["9876543215"], passwordHash: empHash },
    ]);
  }

  if ((await Flight.countDocuments()) === 0) {
    const flightSeed = [
      { flightInstanceId: 1, flightNumber: 1001, aircraftType: "Narrow-Body", arrivalTime: new Date("2026-12-15T10:30:00"), departureTime: new Date("2026-12-15T12:00:00"), status: "On Time", basePrice: 4200, destinationAirportId: 1, destinationCity: "Mumbai", destinationIata: "BOM", airlineId: 1, airlineName: "Air India", airlineIata: "AI", runwayNo: 25, gateNo: 101, capacity: 145 },
      { flightInstanceId: 2, flightNumber: 1002, aircraftType: "Narrow-Body", arrivalTime: new Date("2026-12-15T14:00:00"), departureTime: new Date("2026-12-15T16:30:00"), status: "Delayed", basePrice: 5400, destinationAirportId: 2, destinationCity: "Delhi", destinationIata: "DEL", airlineId: 2, airlineName: "IndiGo", airlineIata: "6E", runwayNo: 26, gateNo: 102, capacity: 160 },
      { flightInstanceId: 3, flightNumber: 1003, aircraftType: "Narrow-Body", arrivalTime: new Date("2026-12-16T07:30:00"), departureTime: new Date("2026-12-16T09:30:00"), status: "On Time", basePrice: 4800, destinationAirportId: 3, destinationCity: "Bangalore", destinationIata: "BLR", airlineId: 3, airlineName: "SpiceJet", airlineIata: "SG", runwayNo: 27, gateNo: 103, capacity: 175 },
      { flightInstanceId: 4, flightNumber: 1004, aircraftType: "Wide-Body", arrivalTime: new Date("2026-12-16T17:00:00"), departureTime: new Date("2026-12-16T19:00:00"), status: "Boarding", basePrice: 4600, destinationAirportId: 1, destinationCity: "Mumbai", destinationIata: "BOM", airlineId: 4, airlineName: "Vistara", airlineIata: "UK", runwayNo: 26, gateNo: 104, capacity: 190 },
      { flightInstanceId: 5, flightNumber: 1005, aircraftType: "Narrow-Body", arrivalTime: new Date("2026-12-17T08:30:00"), departureTime: new Date("2026-12-17T10:45:00"), status: "On Time", basePrice: 3900, destinationAirportId: 6, destinationCity: "Hyderabad", destinationIata: "HYD", airlineId: 1, airlineName: "Air India", airlineIata: "AI", runwayNo: 25, gateNo: 105, capacity: 205 },
      { flightInstanceId: 6, flightNumber: 1013, aircraftType: "Regional", arrivalTime: new Date("2026-12-16T06:00:00"), departureTime: new Date("2026-12-16T07:30:00"), status: "On Time", basePrice: 4100, destinationAirportId: 1, destinationCity: "Mumbai", destinationIata: "BOM", airlineId: 2, airlineName: "IndiGo", airlineIata: "6E", runwayNo: 25, gateNo: 121, capacity: 4 },
    ];

    for (const f of flightSeed) {
      await Flight.create({
        ...f,
        boardingOpen: new Date(f.departureTime.getTime() - 45 * 60000),
        boardingClose: new Date(f.departureTime.getTime() - 15 * 60000),
        originAirportId: 13,
        originCity: "Amravati",
        originIata: "AMV",
      });
      await generateSeatsForFlight(f.flightInstanceId, f.capacity);
    }
  }

  if ((await Ticket.countDocuments()) === 0) {
    await Ticket.insertMany([
      { bookingId: 1, flightInstanceId: 1, flightNumber: 1001, flightDate: new Date("2026-12-15T12:00:00"), airlineId: 1, airlineName: "Air India", originCity: "Amravati", destinationCity: "Mumbai", passengerId: 1, seatNo: "1A", ticketClass: "First", price: 9240, bookingStatus: "Confirmed" },
      { bookingId: 2, flightInstanceId: 4, flightNumber: 1004, flightDate: new Date("2026-12-16T19:00:00"), airlineId: 4, airlineName: "Vistara", originCity: "Amravati", destinationCity: "Mumbai", passengerId: 1, seatNo: "6A", ticketClass: "Economy", price: 4600, bookingStatus: "Confirmed" },
      { bookingId: 3, flightInstanceId: 2, flightNumber: 1002, flightDate: new Date("2026-12-15T16:30:00"), airlineId: 2, airlineName: "IndiGo", originCity: "Amravati", destinationCity: "Delhi", passengerId: 2, seatNo: "3A", ticketClass: "Business", price: 8100, bookingStatus: "Confirmed" },
      { bookingId: 4, flightInstanceId: 6, flightNumber: 1013, flightDate: new Date("2026-12-16T07:30:00"), airlineId: 2, airlineName: "IndiGo", originCity: "Amravati", destinationCity: "Mumbai", passengerId: 2, seatNo: "1A", ticketClass: "First", price: 9020, bookingStatus: "Confirmed" },
      { bookingId: 5, flightInstanceId: 6, flightNumber: 1013, flightDate: new Date("2026-12-16T07:30:00"), airlineId: 2, airlineName: "IndiGo", originCity: "Amravati", destinationCity: "Mumbai", passengerId: 3, seatNo: "1B", ticketClass: "First", price: 9020, bookingStatus: "Confirmed" },
      { bookingId: 6, flightInstanceId: 6, flightNumber: 1013, flightDate: new Date("2026-12-16T07:30:00"), airlineId: 2, airlineName: "IndiGo", originCity: "Amravati", destinationCity: "Mumbai", passengerId: 4, seatNo: "2A", ticketClass: "Business", price: 6150, bookingStatus: "Confirmed" },
    ]);

    const bookedPairs = [
      [1, "1A"],
      [4, "6A"],
      [2, "3A"],
      [6, "1A"],
      [6, "1B"],
      [6, "2A"],
    ];
    for (const [fid, sno] of bookedPairs) {
      await Seat.updateOne({ flightInstanceId: fid, seatNo: sno }, { $set: { status: "Booked" } });
    }
  }

  if ((await Baggage.countDocuments()) === 0) {
    await Baggage.insertMany([
      {
        passengerId: 1,
        baggageNo: 1,
        tagNumber: "AMV-BAG-0001",
        bookingId: 1,
        ticketClass: "First",
        weightKg: 23.5,
        status: "Checked_in",
        history: [
          { status: "Checked_in", location: "Amravati Terminal 1 - Counter 3", notes: "Accepted within First 45kg limit", updatedBy: "Staff #1" },
        ],
      },
      {
        passengerId: 2,
        baggageNo: 1,
        tagNumber: "AMV-BAG-0002",
        bookingId: 3,
        ticketClass: "Business",
        weightKg: 20.75,
        status: "Lost",
        history: [
          { status: "Checked_in", location: "Amravati Terminal 1 - Counter 2", notes: "Accepted within Business 35kg limit", updatedBy: "Staff #2" },
          { status: "Lost", location: "Transfer Belt B", notes: "Delayed at transfer belt", updatedBy: "Staff #2" },
        ],
      },
    ]);
  }

  if ((await Notification.countDocuments()) === 0) {
    await Notification.insertMany([
      {
        notificationId: 1,
        passengerId: 1,
        title: "Booking Confirmed - Flight 1001",
        message: "Your booking #1 to Mumbai on Flight 1001 (Seat 1A, First) is confirmed.",
        category: "Booking",
      },
      {
        notificationId: 2,
        passengerId: 2,
        title: "Flight 1002 Delayed",
        message: "Flight 1002 to Delhi is marked Delayed. Monitor Gate 102.",
        category: "Delay",
      },
    ]);
  }

  if ((await Equipment.countDocuments()) === 0) {
    await Equipment.insertMany([
      {
        equipmentId: "EQ-RWY-25",
        name: "Runway 25 Edge Lighting Array",
        equipmentType: "Runway Lighting",
        location: "Runway 25",
        sensors: { temperature_c: 82.4, vibration_mms: 6.4, pressure_psi: 118, operating_hours: 6820, days_since_service: 112, error_count_24h: 7 },
        maintenanceHistory: [
          { date: new Date("2026-08-20"), issue: "Voltage fluctuation on circuit B", actionTaken: "Replaced transformer relay", severity: "High" },
          { date: new Date("2026-05-10"), issue: "Lamp housing moisture", actionTaken: "Resealed fixtures", severity: "Medium" },
        ],
      },
      {
        equipmentId: "EQ-JET-101",
        name: "Passenger Boarding Bridge G101",
        equipmentType: "Jetbridge",
        location: "Gate 101",
        sensors: { temperature_c: 47.2, vibration_mms: 1.9, pressure_psi: 102, operating_hours: 2150, days_since_service: 24, error_count_24h: 0 },
        maintenanceHistory: [
          { date: new Date("2026-11-20"), issue: "Routine hydraulic fluid check", actionTaken: "Topped hydraulic reservoir", severity: "Low" },
        ],
      },
      {
        equipmentId: "EQ-BAG-01",
        name: "Main Baggage Carousel Belt A",
        equipmentType: "Baggage Carousel",
        location: "Terminal 1 Arrivals",
        sensors: { temperature_c: 71.5, vibration_mms: 5.3, pressure_psi: 112, operating_hours: 5410, days_since_service: 84, error_count_24h: 4 },
        maintenanceHistory: [
          { date: new Date("2026-09-18"), issue: "Drive motor bearing wear", actionTaken: "Lubricated bearing assembly", severity: "Medium" },
        ],
      },
      {
        equipmentId: "EQ-ILS-01",
        name: "Instrument Landing Radar (ILS)",
        equipmentType: "ILS Radar",
        location: "North Tower",
        sensors: { temperature_c: 44.0, vibration_mms: 1.4, pressure_psi: 99, operating_hours: 3100, days_since_service: 19, error_count_24h: 0 },
        maintenanceHistory: [
          { date: new Date("2026-11-25"), issue: "Calibration verification", actionTaken: "Aligned azimuth beam", severity: "Low" },
        ],
      },
      {
        equipmentId: "EQ-FUEL-02",
        name: "Apron Jet-A1 Fuel Booster Pump",
        equipmentType: "Fuel Pump",
        location: "Apron Bay 2",
        sensors: { temperature_c: 86.0, vibration_mms: 7.9, pressure_psi: 158, operating_hours: 7600, days_since_service: 135, error_count_24h: 9 },
        maintenanceHistory: [
          { date: new Date("2026-07-30"), issue: "Seal pressure drop", actionTaken: "Replaced primary mechanical seal", severity: "High" },
        ],
      },
      {
        equipmentId: "EQ-HVAC-03",
        name: "Terminal Departure Concourse Chiller",
        equipmentType: "HVAC Chiller",
        location: "Terminal 1 Roof",
        sensors: { temperature_c: 52.1, vibration_mms: 2.7, pressure_psi: 106, operating_hours: 2950, days_since_service: 40, error_count_24h: 1 },
        maintenanceHistory: [
          { date: new Date("2026-11-01"), issue: "Filter differential high", actionTaken: "Replaced intake filters", severity: "Low" },
        ],
      },
    ]);
  }

  console.log("MongoDB seed complete.");
  if (closeConnection) {
    await require("mongoose").disconnect();
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { seedDatabase, generateSeatsForFlight };
