const mongoose = require("mongoose");

// Keep the schema focused; add fields only when the team agrees on the data model.
const policySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  state: { type: String, required: true, trim: true },
  district: { type: String, required: true, trim: true },
  category: { type: String, default: "Land Governance" },
  status: { type: String, enum: ["Draft", "Under Review", "Published"], default: "Draft" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
}, { timestamps: true });

module.exports = mongoose.model("Policy", policySchema);
