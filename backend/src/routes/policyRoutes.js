const express = require("express");
const mongoose = require("mongoose");
const Policy = require("../models/Policy");
const { requireAuth, allowRoles } = require("../middleware/auth");
const { writeAudit } = require("../services/auditService");

const router = express.Router();
router.use(requireAuth);

const METRIC_FIELDS = ["affectedHectares", "activeDisputes", "climateRiskScore"];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseMetrics(rawMetrics) {
  if (rawMetrics === undefined) return {};
  if (rawMetrics === null || typeof rawMetrics !== "object" || Array.isArray(rawMetrics)) {
    throw new Error("metrics must be an object.");
  }

  const parsed = {};
  for (const field of METRIC_FIELDS) {
    if (rawMetrics[field] === undefined || rawMetrics[field] === "") continue;
    const num = Number(rawMetrics[field]);
    if (!Number.isFinite(num) || num < 0) {
      throw new Error(`metrics.${field} must be a non-negative number.`);
    }
    if (field === "climateRiskScore" && num > 100) {
      throw new Error("metrics.climateRiskScore must be between 0 and 100.");
    }
    parsed[field] = num;
  }
  return parsed;
}

function parseLocation(rawLocation) {
  if (rawLocation === undefined) return undefined;
  if (rawLocation === null) return null;
  if (typeof rawLocation !== "object" || !Array.isArray(rawLocation.coordinates)) {
    throw new Error("location must include a coordinates array [longitude, latitude].");
  }
  if (rawLocation.coordinates.length !== 2) {
    throw new Error("location.coordinates must contain exactly [longitude, latitude].");
  }
  const lng = Number(rawLocation.coordinates[0]);
  const lat = Number(rawLocation.coordinates[1]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || lng < -180 || lng > 180 || lat < -90 || lat > 90) {
    throw new Error("location.coordinates must be valid [longitude, latitude] numbers.");
  }
  return { type: "Point", coordinates: [lng, lat] };
}

// READ: list policies, with optional text, state, district, category, and status filters.
router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (req.query.state) filter.state = new RegExp(escapeRegex(req.query.state), "i");
    if (req.query.district) filter.district = new RegExp(escapeRegex(req.query.district), "i");
    if (req.query.category) filter.category = new RegExp(escapeRegex(req.query.category), "i");
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      const term = new RegExp(escapeRegex(req.query.search), "i");
      filter.$or = [{ title: term }, { description: term }];
    }
    const policies = await Policy.find(filter).sort({ updatedAt: -1 }).limit(100);
    res.json(policies);
  } catch (error) {
    res.status(500).json({ message: "Could not retrieve policies." });
  }
});

// READ: fetch one policy by MongoDB ID.
router.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid policy ID." });
  const policy = await Policy.findById(req.params.id);
  if (!policy) return res.status(404).json({ message: "Policy not found." });
  res.json(policy);
});

// CREATE: admin and researcher roles can add policies.
router.post("/", allowRoles("admin", "researcher"), async (req, res) => {
  try {
    const { title, description, state, district, category, status } = req.body;
    if (![title, description, state, district].every(value => typeof value === "string" && value.trim())) {
      return res.status(400).json({ message: "title, description, state, and district are required." });
    }

    let metrics;
    let location;
    try {
      metrics = parseMetrics(req.body.metrics);
      location = parseLocation(req.body.location);
    } catch (validationError) {
      return res.status(400).json({ message: validationError.message });
    }

    const payload = {
      title, description, state, district, category, status, createdBy: req.user._id
    };
    if (Object.keys(metrics).length > 0) payload.metrics = metrics;
    if (location) payload.location = location;

    const policy = await Policy.create(payload);
    await writeAudit({ user: req.user, action: "CREATE", resource: "Policy", resourceId: policy._id, details: { title: policy.title } });
    res.status(201).json(policy);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: "Could not create policy." });
  }
});

// UPDATE: admin and researcher roles can edit a policy.
router.put("/:id", allowRoles("admin", "researcher"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid policy ID." });
    const allowed = ["title", "description", "state", "district", "category", "status"];
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));

    let metrics;
    let location;
    try {
      metrics = parseMetrics(req.body.metrics);
      location = parseLocation(req.body.location);
    } catch (validationError) {
      return res.status(400).json({ message: validationError.message });
    }

    // Use dot-notation for metrics so partial updates preserve sibling metric fields.
    for (const [key, value] of Object.entries(metrics)) {
      updates[`metrics.${key}`] = value;
    }

    const updateOperation = {};
    if (location) {
      updates.location = location;
    } else if (location === null) {
      updateOperation.$unset = { location: "" };
    }

    if (Object.keys(updates).length > 0) {
      updateOperation.$set = updates;
    }

    const policy = await Policy.findByIdAndUpdate(req.params.id, updateOperation, { new: true, runValidators: true });
    if (!policy) return res.status(404).json({ message: "Policy not found." });
    await writeAudit({ user: req.user, action: "UPDATE", resource: "Policy", resourceId: policy._id, details: updates });
    res.json(policy);
  } catch (error) {
    res.status(400).json({ message: "Could not update policy. Check the submitted fields." });
  }
});

// DELETE: only admins can remove a policy.
router.delete("/:id", allowRoles("admin"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid policy ID." });
    const policy = await Policy.findByIdAndDelete(req.params.id);
    if (!policy) return res.status(404).json({ message: "Policy not found." });
    await writeAudit({ user: req.user, action: "DELETE", resource: "Policy", resourceId: policy._id, details: { title: policy.title } });
    res.json({ message: "Policy deleted." });
  } catch (error) {
    res.status(500).json({ message: "Could not delete policy." });
  }
});

module.exports = router;
