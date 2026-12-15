const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "amravati-mern-jwt-secret-2026";

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "12h" });
}

function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    try {
      req.user = jwt.verify(header.slice(7), JWT_SECRET);
    } catch (_err) {
      req.user = null;
    }
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Authentication required." });
    }
    try {
      const decoded = jwt.verify(header.slice(7), JWT_SECRET);
      req.user = decoded;
      if (roles.length && !roles.includes(decoded.role)) {
        return res.status(403).json({ error: "Forbidden: insufficient role permissions." });
      }
      return next();
    } catch (_err) {
      return res.status(401).json({ error: "Invalid or expired token." });
    }
  };
}

module.exports = { signToken, optionalAuth, requireRole };
