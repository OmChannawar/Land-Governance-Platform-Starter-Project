const jwt = require("jsonwebtoken");
const loadConfig = require("../config/loadConfig");
const User = require("../models/User");

// Verify the bearer token and attach the matching user to the request.
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Authentication token required." });

    const config = loadConfig();
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.userId).select("-passwordHash");
    if (!user) return res.status(401).json({ message: "User account not found." });

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

// Pass allowed role names, e.g. allowRoles("admin", "researcher").
function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission for this action." });
    }
    next();
  };
}

module.exports = { requireAuth, allowRoles };
