import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";

export default function AIRecommendations({ user }) {
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState({
    max_price: "5500",
    travel_date: "",
    preferred_airline: "",
    departure_time: "",
    destination: "",
    passenger_id: user?.role === "passenger" ? String(user.userId) : "",
  });
  const [recs, setRecs] = useState([]);
  const [historyUsed, setHistoryUsed] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchRecs = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post("/ai/recommendations", {
        passenger_id: prefs.passenger_id ? Number(prefs.passenger_id) : undefined,
        preferences: {
          max_price: prefs.max_price,
          travel_date: prefs.travel_date,
          preferred_airline: prefs.preferred_airline,
          departure_time: prefs.departure_time,
          destination: prefs.destination,
        },
      });
      setRecs(res.data.recommendations || []);
      setHistoryUsed(res.data.used_history_count || 0);
    } catch {
      setRecs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecs();
  }, [user?.userId]);

  return (
    <div className="card" id="ai-recommendations">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <div>
          <span className="badge badge-info">AI Recommendation Engine</span>
          <h2 style={{ marginTop: 6, marginBottom: 2 }}>AI Flight Recommendation System</h2>
          <p style={{ fontSize: "0.9rem", color: "#52637a" }}>
            Personalized recommendations ranked by ticket price, travel date, preferred airline, departure time, and previous booking history ({historyUsed} past booking(s) analyzed).
          </p>
        </div>
      </div>

      <form onSubmit={fetchRecs} className="grid-3" style={{ marginBottom: 18 }}>
        <div>
          <label className="label">Max Ticket Price (INR)</label>
          <input className="form-control" type="number" placeholder="e.g., 5500" value={prefs.max_price} onChange={(e) => setPrefs({ ...prefs, max_price: e.target.value })} />
        </div>
        <div>
          <label className="label">Travel Date</label>
          <input className="form-control" type="date" value={prefs.travel_date} onChange={(e) => setPrefs({ ...prefs, travel_date: e.target.value })} />
        </div>
        <div>
          <label className="label">Preferred Airline</label>
          <select className="form-control" value={prefs.preferred_airline} onChange={(e) => setPrefs({ ...prefs, preferred_airline: e.target.value })}>
            <option value="">Any Airline</option>
            <option value="Air India">Air India</option>
            <option value="IndiGo">IndiGo</option>
            <option value="SpiceJet">SpiceJet</option>
            <option value="Vistara">Vistara</option>
          </select>
        </div>
        <div>
          <label className="label">Preferred Departure Time</label>
          <select className="form-control" value={prefs.departure_time} onChange={(e) => setPrefs({ ...prefs, departure_time: e.target.value })}>
            <option value="">Any Time</option>
            <option value="morning">Morning (05:00 – 11:59)</option>
            <option value="afternoon">Afternoon (12:00 – 16:59)</option>
            <option value="evening">Evening (17:00 – 20:59)</option>
            <option value="night">Night (21:00 – 04:59)</option>
          </select>
        </div>
        <div>
          <label className="label">Destination City</label>
          <input className="form-control" placeholder="e.g., Mumbai, Delhi" value={prefs.destination} onChange={(e) => setPrefs({ ...prefs, destination: e.target.value })} />
        </div>
        <div>
          <label className="label">Previous Booking Profile</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="form-control"
              type="number"
              placeholder="Passenger ID"
              value={prefs.passenger_id}
              disabled={user?.role === "passenger"}
              onChange={(e) => setPrefs({ ...prefs, passenger_id: e.target.value })}
            />
            <button type="submit" className="btn btn-accent" style={{ height: 40, whiteSpace: "nowrap" }}>
              {loading ? "Scoring..." : "Recommend"}
            </button>
          </div>
        </div>
      </form>

      <div className="grid-3">
        {recs.map((f) => (
          <div key={f.flightInstanceId} style={{ background: "#f8fafc", border: "1px solid #dbe7f5", borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <strong>{f.airlineName} ({f.airlineIata} {f.flightNumber})</strong>
              <span className="badge badge-ok">{f.match_score}% Match</span>
            </div>
            <div style={{ fontSize: "1.02rem", fontWeight: 700, color: "#0a2342", marginBottom: 4 }}>
              {f.originCity} &rarr; {f.destinationCity}
            </div>
            <div style={{ fontSize: "0.84rem", color: "#52637a", marginBottom: 8 }}>
              Dep: {new Date(f.departureTime).toLocaleString()} &bull; Gate {f.gateNo} &bull; Base INR {f.basePrice}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              {(f.reasons || []).map((r, i) => (
                <span key={i} className="badge badge-info">{r}</span>
              ))}
            </div>
            <button
              type="button"
              className="btn"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => navigate(user?.role === "passenger" ? `/passenger?book=${f.flightInstanceId}` : "/login/passenger")}
            >
              {user?.role === "passenger" ? "Select Seat & Book" : "Sign In to Book"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
