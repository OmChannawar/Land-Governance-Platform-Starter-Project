const express = require("express");
const mongoose = require("mongoose");
const Policy = require("../models/Policy");
const { requireAuth, allowRoles } = require("../middleware/auth");
const { writeAudit } = require("../services/auditService");

const router = express.Router();
router.use(requireAuth);

// READ: list policies, with optional text, district, and status filters.
router.get("/", async (req, res) => {
  try {
    const filter = {};
    if (req.query.district) filter.district = new RegExp(String(req.query.district), "i");
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      const term = String(req.query.search);
      filter.$or = [{ title: new RegExp(term, "i") }, { description: new RegExp(term, "i") }];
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
    const policy = await Policy.create({
      title, description, state, district, category, status, createdBy: req.user._id
    });
    await writeAudit({ user: req.user, action: "CREATE", resource: "Policy", resourceId: policy._id, details: { title: policy.title } });
    res.status(201).json(policy);
  } catch (error) {
    res.status(500).json({ message: "Could not create policy." });
  }
});

// UPDATE: admin and researcher roles can edit a policy.
router.put("/:id", allowRoles("admin", "researcher"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid policy ID." });
    const allowed = ["title", "description", "state", "district", "category", "status"];
    const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
    const policy = await Policy.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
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
