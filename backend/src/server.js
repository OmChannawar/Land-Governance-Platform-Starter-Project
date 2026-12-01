const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const loadConfig = require("./config/loadConfig");
const authRoutes = require("./routes/authRoutes");
const policyRoutes = require("./routes/policyRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");

const config = loadConfig();
const app = express();

function resolveCorsOrigin(rawOrigin) {
  if (!rawOrigin) return true;
  if (Array.isArray(rawOrigin)) return rawOrigin;
  const text = String(rawOrigin).trim();
  if (!text) return true;
  if (text.includes(",")) {
    const origins = text.split(",").map(item => item.trim()).filter(Boolean);
    return origins.length ? origins : true;
  }
  return text;
}

// Allow configured frontend origin(s) to call this API.
app.use(cors({ origin: resolveCorsOrigin(config.frontendOrigin) }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "SIH26019 API" }));
app.use("/api/auth", authRoutes);
app.use("/api/policies", policyRoutes);
app.use("/api/analytics", analyticsRoutes);

// Connect to Atlas before accepting requests.
mongoose.connect(config.mongodbUri)
  .then(() => {
    console.log("Connected to MongoDB.");
    app.listen(config.port || 5000, () => console.log(`API running on port ${config.port || 5000}`));
  })
  .catch(error => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
