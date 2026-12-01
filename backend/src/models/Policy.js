const mongoose = require("mongoose");

// Keep the schema focused; add fields only when the team agrees on the data model.
const policySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  state: { type: String, required: true, trim: true },
  district: { type: String, required: true, trim: true },
  category: { type: String, default: "Land Governance" },
  status: { type: String, enum: ["Draft", "Under Review", "Published"], default: "Draft" },
  metrics: {
    affectedHectares: { type: Number, default: 0, min: 0 },
    activeDisputes: { type: Number, default: 0, min: 0 },
    climateRiskScore: { type: Number, default: 0, min: 0, max: 100 }
  },
  location: {
    type: {
      type: String,
      enum: ["Point"]
    },
    coordinates: {
      type: [Number],
      default: undefined,
      validate: {
        validator(coords) {
          if (coords === undefined) return true;
          return (
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords.every(n => typeof n === "number" && Number.isFinite(n)) &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90
          );
        },
        message: "location.coordinates must be [longitude, latitude]."
      }
    }
  },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
}, { timestamps: true });

// Ensure GeoJSON type is set only when coordinates are present so 2dsphere indexing never fails on text-only records.
policySchema.pre("validate", function normalizeLocation(next) {
  if (this.location && Array.isArray(this.location.coordinates) && this.location.coordinates.length > 0) {
    this.location.type = "Point";
  } else if (this.location && (!this.location.coordinates || this.location.coordinates.length === 0)) {
    this.location = undefined;
  }
  next();
});

policySchema.index({ location: "2dsphere" }, { sparse: true });

module.exports = mongoose.model("Policy", policySchema);
