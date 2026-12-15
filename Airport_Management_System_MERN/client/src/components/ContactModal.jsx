import React, { useState } from "react";

export default function ContactModal({ open, onClose }) {
  const [copied, setCopied] = useState("");
  const [sentMsg, setSentMsg] = useState("");
  const [form, setForm] = useState({ name: "", contact: "", dept: "Flight Enquiry", message: "" });

  if (!open) return null;

  const copyText = async (val) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(val);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      setCopied(val);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const ref = `AMV-${Math.floor(100000 + Math.random() * 900000)}`;
    setSentMsg(`Thank you, ${form.name}. Inquiry (${ref}) logged for ${form.dept}. Call +91 98230 45120 or 0721-2550400 for urgent support.`);
    setForm({ name: "", contact: "", dept: "Flight Enquiry", message: "" });
  };

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box">
        <div style={{ background: "linear-gradient(135deg,#0a2342,#004085)", color: "#fff", padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2><i className="fas fa-headset" /> Amravati Airport Contact Directory</h2>
            <p style={{ fontSize: "0.88rem", color: "#dbeafe" }}>24/7 Passenger Helpdesk, Terminal Landline &amp; Department Extensions</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose}>&times;</button>
        </div>

        <div className="grid-2" style={{ padding: 24 }}>
          <div>
            <div style={{ background: "#f4f8fc", border: "1px solid #dce6f2", borderRadius: 10, padding: 12, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748b" }}>PHONE NO. (24x7 MOBILE)</div>
                <a href="tel:+919823045120" style={{ fontWeight: 700, color: "#0a2342" }}>+91 98230 45120</a>
              </div>
              <button type="button" className="btn btn-outline" onClick={() => copyText("+919823045120")}>
                {copied === "+919823045120" ? "Copied!" : "Copy"}
              </button>
            </div>

            <div style={{ background: "#f4f8fc", border: "1px solid #dce6f2", borderRadius: 10, padding: 12, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748b" }}>TELEPHONE NO. (LANDLINE)</div>
                <a href="tel:+917212550400" style={{ fontWeight: 700, color: "#0a2342" }}>0721-2550400</a>
              </div>
              <button type="button" className="btn btn-outline" onClick={() => copyText("0721-2550400")}>
                {copied === "0721-2550400" ? "Copied!" : "Copy"}
              </button>
            </div>

            <div style={{ background: "#f4f8fc", border: "1px solid #dce6f2", borderRadius: 10, padding: 12, marginBottom: 10 }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748b" }}>TOLL-FREE HELPLINE</div>
              <a href="tel:18002334567" style={{ fontWeight: 700, color: "#0a2342" }}>1800-233-4567</a>
            </div>

            <div style={{ background: "#f4f8fc", border: "1px solid #dce6f2", borderRadius: 10, padding: 12, marginBottom: 10 }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748b" }}>EMAIL &amp; ADDRESS</div>
              <a href="mailto:support@amravatiairport.in" style={{ fontWeight: 700, color: "#0a2342", display: "block" }}>support@amravatiairport.in</a>
              <small style={{ color: "#52637a" }}>Belora Airport, NH-6, Amravati 444606 • Open 24/7</small>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <h3 style={{ marginBottom: 10, color: "#0a2342" }}>Send Quick Message</h3>
            <input className="form-control" placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input className="form-control" placeholder="Phone / Email" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} required />
            <select className="form-control" value={form.dept} onChange={(e) => setForm({ ...form, dept: e.target.value })}>
              <option>Flight Enquiry</option>
              <option>Ticket &amp; Reservations</option>
              <option>Baggage &amp; Lost/Found</option>
            </select>
            <textarea className="form-control" rows="3" placeholder="Your message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
            <button type="submit" className="btn btn-accent" style={{ width: "100%", justifyContent: "center" }}>Submit Request</button>
            {sentMsg && <div className="alert alert-ok" style={{ marginTop: 10 }}>{sentMsg}</div>}
          </form>
        </div>
      </div>
    </div>
  );
}
