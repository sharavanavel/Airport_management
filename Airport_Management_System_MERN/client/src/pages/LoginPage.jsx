import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { setAuthSession } from "../api";

export default function LoginPage({ mode, onAuth }) {
  const { role = "passenger" } = useParams();
  const navigate = useNavigate();
  const isSignup = mode === "signup";

  const [form, setForm] = useState({
    identifier: "",
    password: "",
    first_name: "",
    last_name: "",
    gender: "Male",
    nationality: "Indian",
    passport_number: "",
    email: "",
    phone: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      if (isSignup) {
        const res = await api.post("/auth/register", {
          first_name: form.first_name,
          last_name: form.last_name,
          gender: form.gender,
          nationality: form.nationality,
          passport_number: form.passport_number,
          email: form.email,
          password: form.password,
          phone_numbers: [form.phone],
        });
        setSuccess(`Registered successfully! Your Passenger ID is #${res.data.passenger_id}. You can now sign in.`);
        return;
      }

      const payload =
        role === "admin"
          ? { role: "admin", username: form.identifier, password: form.password }
          : role === "employee"
            ? { role: "staff", employee_id: form.identifier, password: form.password }
            : { role: "passenger", identifier: form.identifier, password: form.password };

      const res = await api.post("/auth/login", payload);
      setAuthSession(res.data.token, res.data.user);
      onAuth(res.data.user);
      if (res.data.user.role === "admin") navigate("/admin");
      else if (res.data.user.role === "staff") navigate("/employee");
      else navigate("/passenger");
    } catch (err) {
      setError(err.response?.data?.error || "Authentication failed.");
    }
  };

  return (
    <div style={{ minHeight: "85vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "linear-gradient(135deg,#6a11cb,#2575fc)" }}>
      <div className="card" style={{ maxWidth: 440, width: "100%", marginBottom: 0 }}>
        <h2>
          {isSignup
            ? "Passenger Registration"
            : role === "admin"
              ? "Admin Sign In"
              : role === "employee"
                ? "Employee Sign In"
                : "Passenger Sign In"}
        </h2>

        {error && <div className="alert alert-err">{error}</div>}
        {success && <div className="alert alert-ok">{success}</div>}

        <form onSubmit={handleSubmit}>
          {isSignup ? (
            <>
              <input className="form-control" placeholder="First Name" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
              <input className="form-control" placeholder="Last Name" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required />
              <input className="form-control" placeholder="Passport Number (e.g., IN123456789)" value={form.passport_number} onChange={(e) => setForm({ ...form, passport_number: e.target.value })} required />
              <select className="form-control" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
              <input className="form-control" placeholder="Nationality" value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} required />
              <input className="form-control" type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <input className="form-control" type="tel" placeholder="Phone Number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              <input className="form-control" type="password" placeholder="Password (min 4 chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
              <button type="submit" className="btn btn-accent" style={{ width: "100%", justifyContent: "center" }}>Create Account</button>
            </>
          ) : (
            <>
              <label className="label">
                {role === "admin" ? "Username" : role === "employee" ? "Employee ID" : "Passenger ID or Email"}
              </label>
              <input
                className="form-control"
                placeholder={role === "admin" ? "Enter username" : role === "employee" ? "Enter Employee ID" : "Enter Passenger ID or Email"}
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                required
              />
              <label className="label">Password</label>
              <input
                className="form-control"
                type="password"
                placeholder="Enter password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
              <button type="submit" className="btn" style={{ width: "100%", justifyContent: "center" }}>Sign In</button>
            </>
          )}
        </form>

        <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
          <Link to="/">&larr; Back to Home</Link>
          {isSignup ? <Link to="/login/passenger">Sign In</Link> : <Link to="/signup">New Passenger? Sign Up</Link>}
        </div>
      </div>
    </div>
  );
}
