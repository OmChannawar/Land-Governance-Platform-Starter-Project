const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const loadConfig = require("./config/loadConfig");
const authRoutes = require("./routes/authRoutes");
const policyRoutes = require("./routes/policyRoutes");

const config = loadConfig();
const app = express();

// Allow the configured local frontend origin to call this API.
app.use(cors({ origin: config.frontendOrigin || true }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "SIH26019 API" }));
app.use("/api/auth", authRoutes);
app.use("/api/policies", policyRoutes);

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
