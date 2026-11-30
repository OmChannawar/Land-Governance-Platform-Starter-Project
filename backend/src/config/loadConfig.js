const fs = require("fs");
const path = require("path");

// Keep local credentials in config/config.json; that file is excluded by .gitignore.
const configPath = path.join(__dirname, "../../config/config.json");

function loadConfig() {
  if (!fs.existsSync(configPath)) {
    throw new Error("Missing backend/config/config.json. Copy config.example.json and fill in your local settings.");
  }

  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  if (!config.mongodbUri || !config.jwtSecret || config.jwtSecret.startsWith("REPLACE_")) {
    throw new Error("Set mongodbUri and a real jwtSecret in backend/config/config.json.");
  }
  return config;
}

module.exports = loadConfig;
