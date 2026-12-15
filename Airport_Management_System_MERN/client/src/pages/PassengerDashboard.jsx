import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api";

export default function PassengerDashboard({ user }) {
  const [searchParams] = useSearchParams();
  const [profile, setProfile] = useState(null);
  const [flights, setFlights] = useState([]);
  const [seatData, setSeatData] = useState(null);
  const [selectedSeat, setSelectedSeat] = useState("");
  const [baggage, setBaggage] = useState([]);
  const [boardingPass, setBoardingPass] = useState(null);
  const [rebookTarget, setRebookTarget] = useState(null);
  const [rebookFlightId, setRebookFlightId] = useState("");
  const [contactsText, setContactsText] = useState("");
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadAll = async () => {
    try {
      const [profRes, flRes, bagRes] = await Promise.all([
        api.get("/bookings/profile"),
        api.get("/flights"),
        api.get(`/baggage/${user.userId}`),
      ]);
      setProfile(profRes.data);
      setContactsText((profRes.data.passenger?.contacts || []).join(", "));
      setEmail(profRes.data.passenger?.email || "");
      setFlights(flRes.data.flights || []);
      setBaggage(bagRes.data.baggage || []);

      const bookParam = searchParams.get("book");
      if (bookParam) {
        loadSeats(Number(bookParam));
      } else if ((flRes.data.flights || []).length > 0 && !seatData) {
        loadSeats(flRes.data.flights[0].flightInstanceId);
      }
    } catch (e) {
      setErr(e.response?.data?.error || "Failed to load dashboard.");
    }
  };

  const loadSeats = async (fid) => {
    setSelectedSeat("");
    const res = await api.get(`/flights/${fid}/seats`);
    setSeatData(res.data);
  };

  useEffect(() => {
    loadAll();
  }, [user.userId]);

  const handleBook = async () => {
    setMsg(""); setErr("");
    try {
      const res = await api.post("/bookings", {
        flight_instance_id: seatData.flight.flightInstanceId,
        seat_no: selectedSeat || undefined,
      });
      setMsg(`Confirmed booking #${res.data.booking.bookingId} — Seat ${res.data.booking.seatNo}!`);
      await loadAll();
      await loadSeats(seatData.flight.flightInstanceId);
    } catch (e) {
      setErr(e.response?.data?.error || "Booking failed.");
    }
  };

  const handleWaitlist = async () => {
    setMsg(""); setErr("");
    try {
      const res = await api.post("/bookings/waitlist", { flight_instance_id: seatData.flight.flightInstanceId });
      setMsg(`Added to waitlist (#${res.data.waitlist.waitlistId}).`);
      await loadAll();
    } catch (e) {
      setErr(e.response?.data?.error || "Waitlist failed.");
    }
  };

  const handleCheckIn = async (bookingId) => {
    setMsg(""); setErr("");
    try {
      const res = await api.post("/bookings/checkin", { booking_id: bookingId });
      setBoardingPass(res.data);
      setMsg(`Checked in! Boarding Pass ${res.data.checkIn.boardingPassNo} generated.`);
      await loadAll();
    } catch (e) {
      setErr(e.response?.data?.error || "Check-in failed.");
    }
  };

  const handleCancel = async (bookingId) => {
    setMsg(""); setErr("");
    try {
      const res = await api.post(`/bookings/${bookingId}/cancel`);
      setMsg(`Booking #${bookingId} canceled & refunded (INR ${res.data.booking.refundAmount}).`);
      await loadAll();
    } catch (e) {
      setErr(e.response?.data?.error || "Cancel failed.");
    }
  };

  const handleRebook = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const res = await api.post(`/bookings/${rebookTarget}/rebook`, { new_flight_instance_id: Number(rebookFlightId) });
      setMsg(`Rebooked into Booking #${res.data.booking.bookingId} (Seat ${res.data.booking.seatNo}).`);
      setRebookTarget(null);
      await loadAll();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Rebook failed.");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setMsg(""); setErr("");
    try {
      const contacts = contactsText.split(",").map((c) => c.trim()).filter(Boolean);
      await api.put("/bookings/profile", { email, contacts });
      setMsg("Profile & contacts updated.");
      await loadAll();
    } catch (e2) {
      setErr(e2.response?.data?.error || "Update failed.");
    }
  };

  const markAllRead = async () => {
    await api.post("/bookings/notifications/read", {});
    await loadAll();
  };

  const renderQrSvg = (bp) => {
    const payload = `AMV-BP|${bp.checkIn.boardingPassNo}|BK:${bp.ticket.bookingId}|FLT:${bp.ticket.flightNumber}|SEAT:${bp.checkIn.seatNo}`;
    const size = 21;
    const cell = 5;
    let hash = 2166136261;
    for (let i = 0; i < payload.length; i += 1) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const isFinder = (r, c) =>
      [
        [0, 0],
        [0, size - 7],
        [size - 7, 0],
      ].some(([zr, zc]) => {
        if (r < zr || r >= zr + 7 || c < zc || c >= zc + 7) return false;
        const dr = r - zr;
        const dc = c - zc;
        return dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
      });
    let cells = "";
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        let dark = isFinder(r, c);
        if (!dark && !((r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8))) {
          dark = (((hash ^ (r * 31 + c * 17)) >>> ((r + c) % 16)) & 1) === 1;
        }
        if (dark) {
          cells += `<rect x="${c * cell}" y="${r * cell}" width="${cell}" height="${cell}" fill="#0a2342" />`;
        }
      }
    }
    const px = size * cell;
    return `<svg width="${px}" height="${px}" viewBox="0 0 ${px} ${px}" aria-label="Boarding Pass QR">${cells}</svg>`;
  };

  if (!profile) return <div className="container"><div className="card">Loading Passenger Portal...</div></div>;

  return (
    <div className="container">
      {msg && <div className="alert alert-ok">{msg}</div>}
      {err && <div className="alert alert-err">{err}</div>}

      <div className="grid-2">
        <div className="card">
          <h2>Passenger Profile (#{profile.passenger.passengerId})</h2>
          <p style={{ fontSize: "0.9rem", color: "#52637a", marginBottom: 12 }}>
            <strong>{profile.passenger.firstName} {profile.passenger.lastName}</strong> &bull; Passport: {profile.passenger.passportNo} &bull; {profile.passenger.nationality}
          </p>
          <form onSubmit={handleSaveProfile}>
            <label className="label">Email</label>
            <input className="form-control" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <label className="label">Contacts (comma-separated)</label>
            <input className="form-control" value={contactsText} onChange={(e) => setContactsText(e.target.value)} required />
            <button type="submit" className="btn">Save Profile</button>
          </form>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ marginBottom: 0 }}>Notifications Inbox</h2>
            <button type="button" className="btn btn-outline" onClick={markAllRead}>Mark All Read</button>
          </div>
          <div style={{ maxHeight: 220, overflowY: "auto" }}>
            {(profile.notifications || []).map((n) => (
              <div key={n.notificationId} style={{ padding: 10, borderRadius: 8, marginBottom: 8, background: n.isRead ? "#f8fafc" : "#eff6ff", border: "1px solid #dbe7f5" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>{n.title}</strong>
                  <span className="badge badge-info">{n.category}</span>
                </div>
                <p style={{ fontSize: "0.85rem" }}>{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Seat Map Booking */}
      <div className="card">
        <h2>Book Flight &amp; Select Seat</h2>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
          {flights.map((f) => (
            <button
              key={f.flightInstanceId}
              type="button"
              className={`btn ${seatData?.flight?.flightInstanceId === f.flightInstanceId ? "btn-accent" : "btn-outline"}`}
              onClick={() => loadSeats(f.flightInstanceId)}
            >
              {f.airlineIata} {f.flightNumber}: {f.originCity} &rarr; {f.destinationCity} ({f.availableSeats}/{f.capacity})
            </button>
          ))}
        </div>

        {seatData && (
          <div>
            <p style={{ fontSize: "0.9rem", color: "#52637a" }}>
              Flight {seatData.flight.airlineName} {seatData.flight.flightNumber} &bull; Gate {seatData.flight.gateNo} &bull; Base INR {seatData.flight.basePrice} &bull; {seatData.available_count}/{seatData.capacity} open
            </p>
            {seatData.is_full ? (
              <div style={{ marginTop: 12 }}>
                <div className="alert alert-err">Flight is full!</div>
                <button type="button" className="btn btn-accent" onClick={handleWaitlist}>Join Waitlist</button>
              </div>
            ) : (
              <>
                <div className="seat-grid">
                  {seatData.seats.map((s) => (
                    <button
                      key={s.seatNo}
                      type="button"
                      disabled={s.status !== "Available"}
                      className={`seat-btn ${s.seatClass.toLowerCase()} ${s.status !== "Available" ? "booked" : ""} ${selectedSeat === s.seatNo ? "selected" : ""}`}
                      onClick={() => setSelectedSeat(s.seatNo)}
                    >
                      {s.seatNo}<br /><small>{s.seatClass.slice(0, 3)}</small>
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn-accent" onClick={handleBook}>
                  Confirm Booking {selectedSeat ? `(Seat ${selectedSeat})` : "(Auto Seat)"}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Boarding Pass QR Modal/Card */}
      {boardingPass && (
        <div className="card" style={{ border: "2px solid #004085" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
            <div>
              <h2>Boarding Pass &bull; {boardingPass.checkIn.boardingPassNo}</h2>
              <p><strong>{boardingPass.passenger.firstName} {boardingPass.passenger.lastName}</strong> &bull; Flight {boardingPass.ticket.airlineName} {boardingPass.ticket.flightNumber}</p>
              <p>{boardingPass.flight.originCity} &rarr; {boardingPass.flight.destinationCity} &bull; Seat <strong>{boardingPass.checkIn.seatNo}</strong> &bull; Gate {boardingPass.flight.gateNo}</p>
            </div>
            <div dangerouslySetInnerHTML={{ __html: renderQrSvg(boardingPass) }} />
            <button type="button" className="btn btn-outline" onClick={() => setBoardingPass(null)}>Close</button>
          </div>
        </div>
      )}

      {/* Rebook Modal */}
      {rebookTarget && (
        <div className="card" style={{ border: "2px solid #ff8800" }}>
          <h2>Rebook Booking #{rebookTarget}</h2>
          <form onSubmit={handleRebook} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <select className="form-control" style={{ maxWidth: 420 }} value={rebookFlightId} onChange={(e) => setRebookFlightId(e.target.value)} required>
              <option value="">Select new flight...</option>
              {flights.map((f) => (
                <option key={f.flightInstanceId} value={f.flightInstanceId}>
                  {f.airlineName} {f.flightNumber}: {f.originCity} &rarr; {f.destinationCity} ({f.availableSeats} open)
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-accent" style={{ height: 40 }}>Confirm Rebook</button>
            <button type="button" className="btn btn-outline" style={{ height: 40 }} onClick={() => setRebookTarget(null)}>Cancel</button>
          </form>
        </div>
      )}

      {/* Booking History */}
      <div className="card">
        <h2>Booking History</h2>
        <table>
          <thead>
            <tr><th>Booking #</th><th>Flight</th><th>Route</th><th>Seat / Class</th><th>Fare</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {(profile.bookings || []).map((b) => (
              <tr key={b.bookingId}>
                <td>#{b.bookingId}</td>
                <td>{b.airlineName} {b.flightNumber}</td>
                <td>{b.originCity} &rarr; {b.destinationCity}</td>
                <td>{b.seatNo || "—"} ({b.ticketClass})</td>
                <td>INR {b.price} {b.refundStatus === "Processed" && `(Refunded ${b.refundAmount})`}</td>
                <td><span className={`badge ${b.bookingStatus === "Confirmed" ? "badge-ok" : "badge-bad"}`}>{b.bookingStatus}</span></td>
                <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {b.bookingStatus === "Confirmed" && (
                    <>
                      <button type="button" className="btn btn-accent" onClick={() => handleCheckIn(b.bookingId)}>
                        {b.checkIn ? "Boarding Pass" : "Check In"}
                      </button>
                      <button type="button" className="btn btn-outline" onClick={() => setRebookTarget(b.bookingId)}>Rebook</button>
                      <button type="button" className="btn btn-danger" onClick={() => handleCancel(b.bookingId)}>Cancel</button>
                    </>
                  )}
                  {b.bookingStatus === "Canceled" && (
                    <button type="button" className="btn" onClick={() => setRebookTarget(b.bookingId)}>Rebook</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Baggage Status + Timestamped History */}
      <div className="card">
        <h2>My Baggage Tracking</h2>
        <table>
          <thead><tr><th>Tag Number</th><th>Weight</th><th>Status</th><th>Timestamped History</th></tr></thead>
          <tbody>
            {baggage.map((bg) => (
              <tr key={bg.tagNumber}>
                <td><strong>{bg.tagNumber}</strong></td>
                <td>{bg.weightKg} kg ({bg.ticketClass})</td>
                <td><span className={`badge ${bg.status === "Lost" ? "badge-bad" : bg.status === "Delivered" ? "badge-ok" : "badge-warn"}`}>{bg.status}</span></td>
                <td>
                  {(bg.history || []).map((h, i) => (
                    <div key={i} style={{ fontSize: "0.8rem", marginBottom: 4 }}>
                      <strong>{h.status}</strong> &bull; {h.location} ({new Date(h.changedAt).toLocaleString()})
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
