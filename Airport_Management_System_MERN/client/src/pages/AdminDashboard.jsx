import React, { useEffect, useState } from "react";
import api from "../api";

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [airlines, setAirlines] = useState([]);
  const [airports, setAirports] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [airlineForm, setAirlineForm] = useState({ airline_name: "", iata_code: "", ceo_name: "" });
  const [flightForm, setFlightForm] = useState({
    flight_number: "",
    airline: "IndiGo",
    origin_city: "Amravati",
    destination_city: "Mumbai",
    aircraft_type: "Narrow-Body",
    arrival_time: "",
    departure_time: "",
    base_price: 4500,
    status: "On Time",
  });
  const [empForm, setEmpForm] = useState({ first_name: "", last_name: "", salary: 48000, gate_number: "101", runway_number: "", password: "" });
  const [editingFlight, setEditingFlight] = useState(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const flightStatuses = ["Scheduled", "On Time", "Boarding", "Delayed", "Gate Changed", "Departed", "Canceled"];

  const loadAll = async () => {
    try {
      const [anRes, alRes, apRes, emRes] = await Promise.all([
        api.get("/admin/analytics"),
        api.get("/admin/airlines"),
        api.get("/admin/airports"),
        api.get("/admin/employees"),
      ]);
      setAnalytics(anRes.data);
      setAirlines(alRes.data.airlines || []);
      setAirports(apRes.data.airports || []);
      setEmployees(emRes.data.employees || []);
    } catch (e) {
      setErr(e.response?.data?.error || "Failed to load admin dashboard.");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddAirline = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await api.post("/admin/airlines", airlineForm);
      setMsg(`Airline '${airlineForm.airline_name}' added.`);
      setAirlineForm({ airline_name: "", iata_code: "", ceo_name: "" });
      await loadAll();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Failed to add airline.");
    }
  };

  // Internally allocates Gate & Runway via Smart Constraint Solver on the backend (no allocation UI shown)
  const handleAddFlight = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const res = await api.post("/flights", flightForm);
      const fl = res.data.flight;
      setMsg(`Flight ${fl.flightNumber} scheduled (${fl.originCity} -> ${fl.destinationCity}) at Gate ${fl.gateNo}, Runway ${fl.runwayNo}.`);
      setFlightForm({ ...flightForm, flight_number: "" });
      await loadAll();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Failed to schedule flight.");
    }
  };

  const toLocalInput = (dt) => {
    if (!dt) return "";
    const d = new Date(dt);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const handleUpdateFlight = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await api.patch(`/flights/${editingFlight.flightInstanceId}/status`, {
        status: editingFlight.status,
        arrival_time: editingFlight.arrivalTime,
        departure_time: editingFlight.departureTime,
        gate_no: editingFlight.gateNo,
      });
      setMsg(`Flight #${editingFlight.flightNumber} updated (${editingFlight.status}).`);
      setEditingFlight(null);
      await loadAll();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Failed to update flight.");
    }
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      await api.post("/admin/employees", empForm);
      setMsg("Employee added.");
      setEmpForm({ first_name: "", last_name: "", salary: 48000, gate_number: "101", runway_number: "", password: "" });
      await loadAll();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Failed to add employee.");
    }
  };

  const handleDeleteEmp = async (id) => {
    await api.delete(`/admin/employees/${id}`);
    setMsg(`Employee #${id} deleted.`);
    await loadAll();
  };

  return (
    <div className="container">
      {msg && <div className="alert alert-ok">{msg}</div>}
      {err && <div className="alert alert-err">{err}</div>}

      {analytics && (
        <div className="grid-4" style={{ marginBottom: 22 }}>
          <div className="card" style={{ marginBottom: 0 }}>
            <small className="label">On-Time %</small>
            <strong style={{ fontSize: "1.8rem", color: "#0a2342" }}>{analytics.onTimeMetrics.onTimePct}%</strong>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <small className="label">Total Flights</small>
            <strong style={{ fontSize: "1.8rem", color: "#0a2342" }}>{analytics.onTimeMetrics.totalFlights}</strong>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <small className="label">Lost-Bag Rate</small>
            <strong style={{ fontSize: "1.8rem", color: "#0a2342" }}>{analytics.baggageMetrics.lostBagRatePct}%</strong>
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <small className="label">Delivered Bags</small>
            <strong style={{ fontSize: "1.8rem", color: "#0a2342" }}>{analytics.baggageMetrics.deliveredBags}</strong>
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h2>Schedule Flight</h2>
          <form onSubmit={handleAddFlight}>
            <div className="grid-2">
              <div>
                <label className="label">Flight Number</label>
                <input className="form-control" type="number" placeholder="e.g., 2050" value={flightForm.flight_number} onChange={(e) => setFlightForm({ ...flightForm, flight_number: e.target.value })} required />
              </div>
              <div>
                <label className="label">Airline</label>
                <select className="form-control" value={flightForm.airline} onChange={(e) => setFlightForm({ ...flightForm, airline: e.target.value })}>
                  {airlines.map((a) => <option key={a.airlineId} value={a.airlineName}>{a.airlineName}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Origin City</label>
                <select className="form-control" value={flightForm.origin_city} onChange={(e) => setFlightForm({ ...flightForm, origin_city: e.target.value })}>
                  {airports.map((a) => <option key={a.airportId} value={a.city}>{a.city} ({a.iataCode})</option>)}
                </select>
              </div>
              <div>
                <label className="label">Destination City</label>
                <select className="form-control" value={flightForm.destination_city} onChange={(e) => setFlightForm({ ...flightForm, destination_city: e.target.value })}>
                  {airports.map((a) => <option key={a.airportId} value={a.city}>{a.city} ({a.iataCode})</option>)}
                </select>
              </div>
              <div>
                <label className="label">Arrival Time</label>
                <input className="form-control" type="datetime-local" value={flightForm.arrival_time} onChange={(e) => setFlightForm({ ...flightForm, arrival_time: e.target.value })} required />
              </div>
              <div>
                <label className="label">Departure Time</label>
                <input className="form-control" type="datetime-local" value={flightForm.departure_time} onChange={(e) => setFlightForm({ ...flightForm, departure_time: e.target.value })} required />
              </div>
              <div>
                <label className="label">Aircraft Class</label>
                <select className="form-control" value={flightForm.aircraft_type} onChange={(e) => setFlightForm({ ...flightForm, aircraft_type: e.target.value })}>
                  <option value="Regional">Regional</option>
                  <option value="Narrow-Body">Narrow-Body</option>
                  <option value="Wide-Body">Wide-Body</option>
                </select>
              </div>
              <div>
                <label className="label">Base Fare (INR)</label>
                <input className="form-control" type="number" value={flightForm.base_price} onChange={(e) => setFlightForm({ ...flightForm, base_price: e.target.value })} required />
              </div>
              <div>
                <label className="label">Flight Status</label>
                <select className="form-control" value={flightForm.status} onChange={(e) => setFlightForm({ ...flightForm, status: e.target.value })}>
                  {flightStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-accent">Add Flight</button>
          </form>
        </div>

        <div className="card">
          <h2>Add Airline</h2>
          <form onSubmit={handleAddAirline} style={{ marginBottom: 20 }}>
            <input className="form-control" placeholder="Airline Name (e.g., Akasa Air)" value={airlineForm.airline_name} onChange={(e) => setAirlineForm({ ...airlineForm, airline_name: e.target.value })} required />
            <input className="form-control" placeholder="2-Letter IATA (e.g., QP)" value={airlineForm.iata_code} onChange={(e) => setAirlineForm({ ...airlineForm, iata_code: e.target.value })} required />
            <input className="form-control" placeholder="CEO Name" value={airlineForm.ceo_name} onChange={(e) => setAirlineForm({ ...airlineForm, ceo_name: e.target.value })} required />
            <button type="submit" className="btn">Add Airline</button>
          </form>

          <h2>Add Employee</h2>
          <form onSubmit={handleAddEmployee} className="grid-2">
            <input className="form-control" placeholder="First Name" value={empForm.first_name} onChange={(e) => setEmpForm({ ...empForm, first_name: e.target.value })} required />
            <input className="form-control" placeholder="Last Name" value={empForm.last_name} onChange={(e) => setEmpForm({ ...empForm, last_name: e.target.value })} />
            <input className="form-control" type="number" placeholder="Salary" value={empForm.salary} onChange={(e) => setEmpForm({ ...empForm, salary: e.target.value })} required />
            <input className="form-control" placeholder="Gate No (or blank)" value={empForm.gate_number} onChange={(e) => setEmpForm({ ...empForm, gate_number: e.target.value })} />
            <input className="form-control" placeholder="Runway No (or blank)" value={empForm.runway_number} onChange={(e) => setEmpForm({ ...empForm, runway_number: e.target.value })} />
            <input className="form-control" type="password" placeholder="Set Staff Password" value={empForm.password} onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })} required />
            <button type="submit" className="btn">Add Employee</button>
          </form>
        </div>
      </div>

      {analytics && (
        <div className="grid-2">
          <div className="card">
            <h2>Flights Management &amp; Load Factors</h2>
            {editingFlight && (
              <form onSubmit={handleUpdateFlight} style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 10, padding: 14, marginBottom: 14 }}>
                <strong style={{ display: "block", marginBottom: 8 }}>Edit Flight {editingFlight.airlineName} {editingFlight.flightNumber}</strong>
                <div className="grid-2">
                  <div>
                    <label className="label">Status</label>
                    <select className="form-control" value={editingFlight.status} onChange={(e) => setEditingFlight({ ...editingFlight, status: e.target.value })}>
                      {flightStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Gate No</label>
                    <input className="form-control" type="number" value={editingFlight.gateNo} onChange={(e) => setEditingFlight({ ...editingFlight, gateNo: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Arrival Time</label>
                    <input className="form-control" type="datetime-local" value={editingFlight.arrivalTime} onChange={(e) => setEditingFlight({ ...editingFlight, arrivalTime: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Departure Time</label>
                    <input className="form-control" type="datetime-local" value={editingFlight.departureTime} onChange={(e) => setEditingFlight({ ...editingFlight, departureTime: e.target.value })} required />
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="submit" className="btn btn-accent">Save Flight Changes</button>
                  <button type="button" className="btn btn-outline" onClick={() => setEditingFlight(null)}>Cancel</button>
                </div>
              </form>
            )}
            <table>
              <thead><tr><th>Flight</th><th>Route</th><th>Status</th><th>Booked / Cap</th><th>Load</th><th>Edit</th></tr></thead>
              <tbody>
                {analytics.loadFactors.map((f) => (
                  <tr key={f.flightInstanceId}>
                    <td>{f.airlineName} {f.flightNumber}</td>
                    <td>{f.originCity} &rarr; {f.destinationCity}</td>
                    <td><span className={`badge ${f.status === "Delayed" ? "badge-warn" : f.status === "Canceled" ? "badge-bad" : "badge-ok"}`}>{f.status}</span></td>
                    <td>{f.bookedSeats} / {f.capacity}</td>
                    <td><strong>{f.loadFactorPct}%</strong></td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                        onClick={() =>
                          setEditingFlight({
                            flightInstanceId: f.flightInstanceId,
                            flightNumber: f.flightNumber,
                            airlineName: f.airlineName,
                            status: f.status,
                            gateNo: f.gateNo,
                            arrivalTime: toLocalInput(f.arrivalTime),
                            departureTime: toLocalInput(f.departureTime),
                          })
                        }
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h2>Busiest Gates &amp; Employees</h2>
            <table style={{ marginBottom: 18 }}>
              <thead><tr><th>Gate</th><th>Capacity</th><th>Flights</th><th>Passengers</th></tr></thead>
              <tbody>
                {analytics.busiestGates.map((g) => (
                  <tr key={g.gateNo}><td>Gate {g.gateNo}</td><td>{g.capacity}</td><td>{g.flightCount}</td><td>{g.passengerCount}</td></tr>
                ))}
              </tbody>
            </table>
            <table>
              <thead><tr><th>ID</th><th>Employee</th><th>Assignment</th><th>Action</th></tr></thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.employeeId}>
                    <td>#{emp.employeeId}</td>
                    <td>{emp.firstName} {emp.lastName}</td>
                    <td>{emp.gateNo ? `Gate ${emp.gateNo}` : `Runway ${emp.runwayNo}`}</td>
                    <td><button type="button" className="btn btn-danger" style={{ padding: "4px 10px", fontSize: "0.78rem" }} onClick={() => handleDeleteEmp(emp.employeeId)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
