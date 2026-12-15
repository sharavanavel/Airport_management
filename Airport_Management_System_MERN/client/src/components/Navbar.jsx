import React from "react";
import { Link } from "react-router-dom";

export default function Navbar({ user, onLogout, onOpenContact }) {
  return (
    <nav className="navbar">
      <Link to="/" className="brand">
        <span className="brand-badge"><i className="fas fa-plane-departure" /></span>
        <span>Amravati Airport</span>
      </Link>

      <div className="nav-links">
        <Link to="/">Home</Link>
        <Link to="/flights">Flight Status</Link>
        {user?.role === "passenger" && <Link to="/passenger">Passenger Portal</Link>}
        {user?.role === "staff" && <Link to="/employee">Employee Portal</Link>}
        {user?.role === "admin" && <Link to="/admin">Admin Portal</Link>}
        <button type="button" className="link-btn contact-pill" onClick={onOpenContact}>
          <i className="fas fa-phone-alt" /> Contact
        </button>
        {user && (
          <button type="button" className="link-btn" onClick={onLogout}>
            <i className="fas fa-sign-out-alt" /> Logout ({user.name})
          </button>
        )}
      </div>
    </nav>
  );
}
