import React, { useEffect, useState } from "react";
import api from "../api";

export default function EmployeeDashboard() {
  const [dash, setDash] = useState(null);
  const [departures, setDepartures] = useState([]);
  const [maintenance, setMaintenance] = useState({ model: "", equipment: [] });
  const [sensorForm, setSensorForm] = useState({
    equipment_id: "EQ-JET-101",
    temperature_c: 78,
    vibration_mms: 6.2,
    pressure_psi: 138,
    operating_hours: 5200,
    days_since_service: 95,
    error_count_24h: 5,
    save: true,
  });
  const [bagReg, setBagReg] = useState({ passenger_id: "", weight: "", location: "Amravati Terminal 1 - Counter 1" });
  const [bagUpd, setBagUpd] = useState({ tag_number: "", status: "Loaded", location: "Aircraft Hold Bay 1", notes: "" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadData = async () => {
    try {
      const [dRes, depRes, aiRes] = await Promise.all([
        api.get("/staff/dashboard"),
        api.get("/staff/departures"),
        api.get("/ai/maintenance"),
      ]);
      setDash(dRes.data);
      setDepartures(depRes.data.departures || []);
      setMaintenance(aiRes.data);
    } catch (e) {
      setErr(e.response?.data?.error || "Failed to load staff console.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePredictSensor = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const res = await api.post("/ai/maintenance/predict", sensorForm);
      const p = res.data.prediction;
      setMsg(`Prediction for ${p.name}: ${p.risk_level} Risk (${p.maintenance_probability}% failure probability) — ${p.recommended_action}`);
      await loadData();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Prediction failed.");
    }
  };

  const handleRegisterBag = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const res = await api.post("/baggage", bagReg);
      setMsg(`Generated Tag ${res.data.bag.tagNumber} (${res.data.bag.weightKg} kg) & notified ${res.data.passengerName}.`);
      setBagUpd({ ...bagUpd, tag_number: res.data.bag.tagNumber });
      setBagReg({ ...bagReg, passenger_id: "", weight: "" });
      await loadData();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Baggage registration failed.");
    }
  };

  const handleUpdateBag = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const res = await api.patch(`/baggage/${bagUpd.tag_number}`, bagUpd);
      setMsg(`Bag ${res.data.bag.tagNumber} updated to ${res.data.bag.status} & passenger notified.`);
      await loadData();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Baggage update failed.");
    }
  };

  return (
    <div className="container">
      {msg && <div className="alert alert-ok">{msg}</div>}
      {err && <div className="alert alert-err">{err}</div>}

      {dash?.employee && (
        <div className="card">
          <h2>Employee Dashboard &bull; {dash.employee.firstName} {dash.employee.lastName} (ID #{dash.employee.employeeId})</h2>
          <p style={{ color: "#52637a" }}>
            Assignment: {dash.employee.gateNo ? `Gate ${dash.employee.gateNo}` : `Runway ${dash.employee.runwayNo}`} &bull; Salary: INR {dash.employee.salary}
          </p>
        </div>
      )}

      {/* 2. AI Predictive Maintenance inside Employee Login */}
      <div className="card" id="predictive-maintenance">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
          <div>
            <span className="badge badge-info">Equipment Health Monitor</span>
            <h2 style={{ marginTop: 6, marginBottom: 2 }}>Predictive Maintenance (Airport Equipment)</h2>
            <p style={{ fontSize: "0.88rem", color: "#52637a" }}>
              Predicts maintenance risks using historical maintenance logs and live sensor telemetry.
            </p>
          </div>
        </div>

        <div style={{ overflowX: "auto", marginBottom: 20 }}>
          <table>
            <thead>
              <tr>
                <th>Equipment</th>
                <th>Live Sensors</th>
                <th>Historical Logs</th>
                <th>Failure Risk</th>
                <th>Sensor Status</th>
                <th>Recommended Action</th>
              </tr>
            </thead>
            <tbody>
              {(maintenance.equipment || []).map((eq) => {
                const p = eq.prediction || {};
                return (
                  <tr key={eq.equipmentId}>
                    <td><strong>{eq.name}</strong><br /><small>{eq.equipmentId} &bull; {eq.location}</small></td>
                    <td style={{ fontSize: "0.8rem" }}>
                      Temp: {eq.sensors.temperature_c}&deg;C | Vib: {eq.sensors.vibration_mms} mm/s<br />
                      PSI: {eq.sensors.pressure_psi} | Service: {eq.sensors.days_since_service}d ago | Errs: {eq.sensors.error_count_24h}
                    </td>
                    <td style={{ fontSize: "0.8rem" }}>
                      {(eq.maintenanceHistory || []).slice(0, 2).map((h, i) => (
                        <div key={i}>{h.issue} ({h.severity})</div>
                      ))}
                    </td>
                    <td>
                      <span className={`badge ${p.risk_level === "Critical" || p.risk_level === "High" ? "badge-bad" : p.risk_level === "Medium" ? "badge-warn" : "badge-ok"}`}>
                        {p.risk_level} ({p.maintenance_probability}%)
                      </span>
                      <div style={{ fontSize: "0.76rem", color: "#64748b" }}>Est. {p.predicted_days_to_failure} days</div>
                    </td>
                    <td>
                      <span className={`badge ${p.is_anomaly ? "badge-bad" : "badge-ok"}`}>
                        {p.is_anomaly ? "Warning" : "Normal"}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.82rem" }}>
                      <strong>{p.recommended_action}</strong>
                      <div style={{ color: "#64748b" }}>{(p.top_risk_factors || []).join(" • ")}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <h3 style={{ fontSize: "1rem", color: "#0a2342", marginBottom: 10 }}>Simulate / Update Equipment Sensor Telemetry</h3>
        <form onSubmit={handlePredictSensor} className="grid-4">
          <div>
            <label className="label">Equipment Unit</label>
            <select className="form-control" value={sensorForm.equipment_id} onChange={(e) => setSensorForm({ ...sensorForm, equipment_id: e.target.value })}>
              {(maintenance.equipment || []).map((eq) => (
                <option key={eq.equipmentId} value={eq.equipmentId}>{eq.equipmentId} - {eq.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Temperature (&deg;C)</label>
            <input className="form-control" type="number" step="0.1" value={sensorForm.temperature_c} onChange={(e) => setSensorForm({ ...sensorForm, temperature_c: e.target.value })} />
          </div>
          <div>
            <label className="label">Vibration (mm/s)</label>
            <input className="form-control" type="number" step="0.1" value={sensorForm.vibration_mms} onChange={(e) => setSensorForm({ ...sensorForm, vibration_mms: e.target.value })} />
          </div>
          <div>
            <label className="label">Pressure (PSI)</label>
            <input className="form-control" type="number" value={sensorForm.pressure_psi} onChange={(e) => setSensorForm({ ...sensorForm, pressure_psi: e.target.value })} />
          </div>
          <div>
            <label className="label">Operating Hours</label>
            <input className="form-control" type="number" value={sensorForm.operating_hours} onChange={(e) => setSensorForm({ ...sensorForm, operating_hours: e.target.value })} />
          </div>
          <div>
            <label className="label">Days Since Service</label>
            <input className="form-control" type="number" value={sensorForm.days_since_service} onChange={(e) => setSensorForm({ ...sensorForm, days_since_service: e.target.value })} />
          </div>
          <div>
            <label className="label">24h Error Count</label>
            <input className="form-control" type="number" value={sensorForm.error_count_24h} onChange={(e) => setSensorForm({ ...sensorForm, error_count_24h: e.target.value })} />
          </div>
          <div style={{ display: "flex", alignItems: "end", paddingBottom: 10 }}>
            <button type="submit" className="btn btn-accent" style={{ width: "100%", justifyContent: "center" }}>Predict Maintenance</button>
          </div>
        </form>
      </div>

      {/* Departures Overview */}
      <div className="card">
        <h2>Today's &amp; Upcoming Departures</h2>
        <table>
          <thead><tr><th>Flight</th><th>Route</th><th>Departure</th><th>Gate / Status</th><th>Passengers</th><th>Checked In</th><th>Bags Loaded</th></tr></thead>
          <tbody>
            {departures.map((d) => (
              <tr key={d.flightInstanceId}>
                <td><strong>{d.airlineName} {d.flightNumber}</strong></td>
                <td>{d.originCity} &rarr; {d.destinationCity}</td>
                <td>{new Date(d.departureTime).toLocaleString()}</td>
                <td>Gate {d.gateNo} ({d.status})</td>
                <td>{d.confirmedCount} / {d.capacity}</td>
                <td>{d.checkedInCount} checked-in / {d.confirmedCount - d.checkedInCount} pending</td>
                <td>{d.bagsLoaded} / {d.totalBags}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Baggage Registration & Status Updates */}
      <div className="grid-2">
        <div className="card">
          <h2>Register Checked Baggage</h2>
          <form onSubmit={handleRegisterBag}>
            <input className="form-control" type="number" placeholder="Passenger ID" value={bagReg.passenger_id} onChange={(e) => setBagReg({ ...bagReg, passenger_id: e.target.value })} required />
            <input className="form-control" type="number" step="0.1" placeholder="Weight (kg)" value={bagReg.weight} onChange={(e) => setBagReg({ ...bagReg, weight: e.target.value })} required />
            <input className="form-control" placeholder="Location" value={bagReg.location} onChange={(e) => setBagReg({ ...bagReg, location: e.target.value })} required />
            <button type="submit" className="btn btn-accent">Check In Bag &amp; Generate Tag</button>
          </form>
        </div>

        <div className="card">
          <h2>Update Baggage Tracking Status</h2>
          <form onSubmit={handleUpdateBag}>
            <input className="form-control" placeholder="Bag Tag Number" value={bagUpd.tag_number} onChange={(e) => setBagUpd({ ...bagUpd, tag_number: e.target.value })} required />
            <select className="form-control" value={bagUpd.status} onChange={(e) => setBagUpd({ ...bagUpd, status: e.target.value })}>
              {["Checked_in", "Loaded", "In_transit", "Arrived", "Delivered", "Lost"].map((s) => <option key={s}>{s}</option>)}
            </select>
            <input className="form-control" placeholder="Checkpoint Location" value={bagUpd.location} onChange={(e) => setBagUpd({ ...bagUpd, location: e.target.value })} required />
            <button type="submit" className="btn">Update Status &amp; Notify Passenger</button>
          </form>
        </div>
      </div>
    </div>
  );
}
