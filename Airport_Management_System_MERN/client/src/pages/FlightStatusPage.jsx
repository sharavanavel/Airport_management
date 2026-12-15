import React, { useEffect, useState } from "react";
import api from "../api";

export default function FlightStatusPage() {
  const [filters, setFilters] = useState({ from: "", to: "", date: "", airline: "", max_price: "", time_of_day: "" });
  const [flights, setFlights] = useState([]);

  const loadFlights = async (e) => {
    if (e) e.preventDefault();
    const res = await api.get("/flights", { params: filters });
    setFlights(res.data.flights || []);
  };

  useEffect(() => {
    loadFlights();
  }, []);

  return (
    <div className="container">
      <div className="card">
        <h2>Live Flight Status &amp; Search</h2>
        <form onSubmit={loadFlights} className="grid-3" style={{ marginBottom: 16 }}>
          <input className="form-control" placeholder="Origin City / IATA" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          <input className="form-control" placeholder="Destination City / IATA" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
          <input className="form-control" type="date" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
          <input className="form-control" placeholder="Airline (e.g., IndiGo)" value={filters.airline} onChange={(e) => setFilters({ ...filters, airline: e.target.value })} />
          <input className="form-control" type="number" placeholder="Max Price (INR)" value={filters.max_price} onChange={(e) => setFilters({ ...filters, max_price: e.target.value })} />
          <div style={{ display: "flex", gap: 8 }}>
            <select className="form-control" value={filters.time_of_day} onChange={(e) => setFilters({ ...filters, time_of_day: e.target.value })}>
              <option value="">Any Time</option>
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
              <option value="night">Night</option>
            </select>
            <button type="submit" className="btn" style={{ height: 40 }}>Filter</button>
          </div>
        </form>

        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Flight</th>
                <th>Route</th>
                <th>Departure</th>
                <th>Gate / Runway</th>
                <th>Status</th>
                <th>Base Fare</th>
                <th>Seats Open</th>
              </tr>
            </thead>
            <tbody>
              {flights.map((f) => (
                <tr key={f.flightInstanceId}>
                  <td><strong>{f.airlineName}</strong> ({f.airlineIata} {f.flightNumber})</td>
                  <td>{f.originCity} &rarr; {f.destinationCity}</td>
                  <td>{new Date(f.departureTime).toLocaleString()}</td>
                  <td>Gate {f.gateNo} / R{f.runwayNo}</td>
                  <td>
                    <span className={`badge ${f.status === "Delayed" ? "badge-warn" : f.status === "Canceled" ? "badge-bad" : "badge-ok"}`}>
                      {f.status}
                    </span>
                  </td>
                  <td>INR {f.basePrice}</td>
                  <td>{f.availableSeats} / {f.capacity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
