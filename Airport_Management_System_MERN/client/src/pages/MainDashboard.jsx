import React from "react";
import { Link } from "react-router-dom";
import AIRecommendations from "../components/AIRecommendations";

export default function MainDashboard({ user, onOpenContact }) {
  return (
    <div>
      <header className="hero">
        <div style={{ display: "inline-block", padding: "6px 14px", borderRadius: 999, background: "rgba(255,255,255,0.12)", fontSize: "0.82rem", fontWeight: 600, marginBottom: 16 }}>
          Belora Terminal &bull; IATA: AMV &bull; 24/7 Operations
        </div>
        <h1>Welcome to Amravati Airport</h1>
        <p>Your gateway to the skies, with AI flight recommendations, real-time seat maps, online check-in, and smart airport operations.</p>
        <div className="btn-row">
          <Link to="/login/admin" className="btn btn-accent"><i className="fas fa-user-shield" /> Admin Login</Link>
          <Link to="/login/passenger" className="btn btn-accent"><i className="fas fa-plane" /> Passenger Login</Link>
          <Link to="/login/employee" className="btn btn-accent"><i className="fas fa-user-tie" /> Employee Login</Link>
          <Link to="/signup" className="btn btn-accent"><i className="fas fa-user-plus" /> Passenger Sign Up</Link>
          <Link to="/flights" className="btn btn-secondary"><i className="fas fa-clock" /> Flight Status</Link>
          <button type="button" className="btn btn-secondary" onClick={onOpenContact}>
            <i className="fas fa-headset" /> Contact Helpdesk
          </button>
        </div>
      </header>

      <main className="container">
        {/* 1. AI Flight Recommendation System on Main Dashboard */}
        <AIRecommendations user={user} />

        {/* Features */}
        <div className="card" id="features">
          <h2>Why Choose Amravati Airport?</h2>
          <div className="grid-3">
            <div style={{ padding: 16, background: "#f8fafc", borderRadius: 12, border: "1px solid #dce6f2" }}>
              <h3>Modern Facilities</h3>
              <p style={{ color: "#52637a", fontSize: "0.92rem" }}>Well-organized gates, runway coordination, and streamlined terminal services.</p>
            </div>
            <div style={{ padding: 16, background: "#f8fafc", borderRadius: 12, border: "1px solid #dce6f2" }}>
              <h3>Top-Notch Service</h3>
              <p style={{ color: "#52637a", fontSize: "0.92rem" }}>24/7 phone &amp; telephone helpdesk, live baggage history, and instant notifications.</p>
            </div>
            <div style={{ padding: 16, background: "#f8fafc", borderRadius: 12, border: "1px solid #dce6f2" }}>
              <h3>Smart Travel Portal</h3>
              <p style={{ color: "#52637a", fontSize: "0.92rem" }}>Interactive seat maps, QR boarding passes, and waitlist auto-confirmation.</p>
            </div>
          </div>
        </div>
      </main>

      <footer style={{ background: "#061529", color: "#cbd5e1", padding: "36px 24px", textAlign: "center" }}>
        <p style={{ fontWeight: 700, color: "#fff", marginBottom: 8 }}>Amravati Airport (Belora) &bull; IATA: AMV</p>
        <p style={{ fontSize: "0.9rem", marginBottom: 14 }}>
          Phone No.: <a href="tel:+919823045120" style={{ color: "#ffdd57" }}>+91 98230 45120</a> &bull; Telephone No.:{" "}
          <a href="tel:+917212550400" style={{ color: "#ffdd57" }}>0721-2550400</a> &bull; Email: support@amravatiairport.in
        </p>
        <button type="button" className="btn btn-accent" onClick={onOpenContact}>
          Open Contact Card &amp; Form
        </button>
      </footer>
    </div>
  );
}
