const AuditLog = require("../models/AuditLog");

// Centralized audit helper keeps route handlers small and consistent.
async function writeAudit({ user, action, resource, resourceId, details = {} }) {
  return AuditLog.create({
    actorId: user?._id,
    actorEmail: user?.email,
    action,
    resource,
    resourceId: resourceId ? String(resourceId) : undefined,
    details
  });
}

module.exports = { writeAudit };
