const express = require("express");
const Policy = require("../models/Policy");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildMatchFilter(query = {}) {
  const match = {};
  if (query.state) match.state = new RegExp(`^${escapeRegex(String(query.state).trim())}$`, "i");
  if (query.category) match.category = new RegExp(`^${escapeRegex(String(query.category).trim())}$`, "i");
  if (query.status) match.status = String(query.status).trim();
  return match;
}

async function getAnalyticsSummary(req, res) {
  try {
    const matchStage = buildMatchFilter(req.query);
    const pipeline = [];
    if (Object.keys(matchStage).length > 0) {
      pipeline.push({ $match: matchStage });
    }

    pipeline.push({
      $facet: {
        overview: [
          {
            $group: {
              _id: null,
              totalPolicies: { $sum: 1 },
              mappablePolicies: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$location.type", "Point"] },
                        { $eq: [{ $size: { $ifNull: ["$location.coordinates", []] } }, 2] }
                      ]
                    },
                    1,
                    0
                  ]
                }
              },
              totalAffectedHectares: { $sum: { $ifNull: ["$metrics.affectedHectares", 0] } },
              totalActiveDisputes: { $sum: { $ifNull: ["$metrics.activeDisputes", 0] } },
              avgClimateRiskScore: { $avg: { $ifNull: ["$metrics.climateRiskScore", 0] } }
            }
          }
        ],
        byState: [
          {
            $group: {
              _id: "$state",
              policyCount: { $sum: 1 },
              affectedHectares: { $sum: { $ifNull: ["$metrics.affectedHectares", 0] } },
              activeDisputes: { $sum: { $ifNull: ["$metrics.activeDisputes", 0] } },
              avgClimateRiskScore: { $avg: { $ifNull: ["$metrics.climateRiskScore", 0] } }
            }
          },
          { $sort: { activeDisputes: -1, _id: 1 } },
          {
            $project: {
              _id: 0,
              state: "$_id",
              policyCount: 1,
              affectedHectares: 1,
              activeDisputes: 1,
              avgClimateRiskScore: { $round: ["$avgClimateRiskScore", 1] }
            }
          }
        ],
        byStatus: [
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 }
            }
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              status: "$_id",
              count: 1
            }
          }
        ],
        byCategory: [
          {
            $group: {
              _id: "$category",
              policyCount: { $sum: 1 },
              affectedHectares: { $sum: { $ifNull: ["$metrics.affectedHectares", 0] } },
              activeDisputes: { $sum: { $ifNull: ["$metrics.activeDisputes", 0] } }
            }
          },
          { $sort: { policyCount: -1, _id: 1 } },
          {
            $project: {
              _id: 0,
              category: "$_id",
              policyCount: 1,
              affectedHectares: 1,
              activeDisputes: 1
            }
          }
        ]
      }
    });

    const [facetResult, availableStates, availableCategories] = await Promise.all([
      Policy.aggregate(pipeline),
      Policy.distinct("state"),
      Policy.distinct("category")
    ]);

    const raw = facetResult[0] || {};
    const rawOverview = (raw.overview && raw.overview[0]) || {};

    res.json({
      overview: {
        totalPolicies: rawOverview.totalPolicies || 0,
        mappablePolicies: rawOverview.mappablePolicies || 0,
        totalAffectedHectares: rawOverview.totalAffectedHectares || 0,
        totalActiveDisputes: rawOverview.totalActiveDisputes || 0,
        avgClimateRiskScore: Math.round((rawOverview.avgClimateRiskScore || 0) * 10) / 10
      },
      byState: raw.byState || [],
      byStatus: raw.byStatus || [],
      byCategory: raw.byCategory || [],
      filters: {
        states: availableStates.filter(Boolean).sort(),
        categories: availableCategories.filter(Boolean).sort()
      }
    });
  } catch (error) {
    res.status(500).json({ message: "Could not compute analytics summary." });
  }
}

// READ: aggregated KPIs and breakdowns by state, status, and category.
router.get("/", getAnalyticsSummary);
router.get("/summary", getAnalyticsSummary);

// READ: GeoJSON FeatureCollection of policies with valid coordinates for Leaflet mapping.
router.get("/geojson", async (req, res) => {
  try {
    const filter = {
      ...buildMatchFilter(req.query),
      "location.type": "Point",
      "location.coordinates.1": { $exists: true }
    };

    const policies = await Policy.find(filter).sort({ updatedAt: -1 }).limit(500);
    const features = policies.map(policy => ({
      type: "Feature",
      id: String(policy._id),
      geometry: {
        type: "Point",
        coordinates: policy.location.coordinates
      },
      properties: {
        id: String(policy._id),
        title: policy.title,
        description: policy.description,
        state: policy.state,
        district: policy.district,
        category: policy.category,
        status: policy.status,
        affectedHectares: policy.metrics?.affectedHectares ?? 0,
        activeDisputes: policy.metrics?.activeDisputes ?? 0,
        climateRiskScore: policy.metrics?.climateRiskScore ?? 0,
        updatedAt: policy.updatedAt
      }
    }));

    res.json({
      type: "FeatureCollection",
      features
    });
  } catch (error) {
    res.status(500).json({ message: "Could not retrieve GeoJSON policy features." });
  }
});

module.exports = router;
