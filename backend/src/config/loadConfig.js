const fs = require("fs");
const path = require("path");

// Keep local credentials in config/config.json; that file is excluded by .gitignore.
const configPath = path.join(__dirname, "../../config/config.json");

function loadConfig() {
  const hasConfigFile = fs.existsSync(configPath);
  const fileConfig = hasConfigFile ? JSON.parse(fs.readFileSync(configPath, "utf8")) : {};

  const config = {
    ...fileConfig,
    port: process.env.PORT ? Number(process.env.PORT) : fileConfig.port,
    mongodbUri: process.env.MONGODB_URI || fileConfig.mongodbUri,
    jwtSecret: process.env.JWT_SECRET || fileConfig.jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || fileConfig.jwtExpiresIn,
    frontendOrigin: process.env.FRONTEND_ORIGIN !== undefined ? process.env.FRONTEND_ORIGIN : fileConfig.frontendOrigin
  };

  if (!hasConfigFile && (!config.mongodbUri || !config.jwtSecret)) {
    throw new Error("Missing backend/config/config.json. Copy config.example.json or set MONGODB_URI and JWT_SECRET.");
  }

  if (
    !config.mongodbUri ||
    config.mongodbUri.startsWith("REPLACE_") ||
    !config.jwtSecret ||
    config.jwtSecret.startsWith("REPLACE_")
  ) {
    throw new Error("Set valid mongodbUri and jwtSecret in backend/config/config.json or environment variables.");
  }

  return config;
}

module.exports = loadConfig;
