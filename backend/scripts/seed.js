const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const loadConfig = require("../src/config/loadConfig");
const Policy = require("../src/models/Policy");
const User = require("../src/models/User");

const demoPolicies = [
  {
    title: "Illustrative land-record digitization pilot",
    description: "Demo policy record for exploring digitized land-record workflows and service delivery.",
    state: "Maharashtra", district: "Pune", category: "Digital Records", status: "Published",
    metrics: { affectedHectares: 12500, activeDisputes: 340, climateRiskScore: 48 },
    location: { type: "Point", coordinates: [73.8567, 18.5204] }
  },
  {
    title: "Illustrative watershed-linked land planning",
    description: "Demo policy record for examining land-use planning alongside watershed priorities.",
    state: "Maharashtra", district: "Nagpur", category: "Land Use", status: "Under Review",
    metrics: { affectedHectares: 9400, activeDisputes: 215, climateRiskScore: 62 },
    location: { type: "Point", coordinates: [79.0882, 21.1458] }
  },
  {
    title: "Illustrative rural land services improvement",
    description: "Demo policy record for evaluating access to transparent rural land administration services.",
    state: "Madhya Pradesh", district: "Indore", category: "Public Services", status: "Draft",
    metrics: { affectedHectares: 7800, activeDisputes: 190, climateRiskScore: 41 },
    location: { type: "Point", coordinates: [75.8577, 22.7196] }
  },
  {
    title: "Illustrative land governance research note",
    description: "Demo policy record for evidence-led assessment of district-level land governance.",
    state: "Karnataka", district: "Bengaluru Urban", category: "Research", status: "Published",
    metrics: { affectedHectares: 6200, activeDisputes: 410, climateRiskScore: 54 },
    location: { type: "Point", coordinates: [77.5946, 12.9716] }
  },
  {
    title: "Illustrative peri-urban agricultural conversion framework",
    description: "Demo policy record modeling zoning buffers and compensation rules along industrial corridors.",
    state: "Maharashtra", district: "Nashik", category: "Urbanization & Zoning", status: "Published",
    metrics: { affectedHectares: 11200, activeDisputes: 295, climateRiskScore: 52 },
    location: { type: "Point", coordinates: [73.7898, 19.9975] }
  },
  {
    title: "Illustrative floodplain land zoning initiative",
    description: "Demo policy record examining seasonal flood buffers and resilient settlement planning.",
    state: "Assam", district: "Kamrup", category: "Climate Resilience", status: "Under Review",
    metrics: { affectedHectares: 18600, activeDisputes: 460, climateRiskScore: 86 },
    location: { type: "Point", coordinates: [91.7362, 26.1445] }
  },
  {
    title: "Illustrative riverine erosion resettlement brief",
    description: "Demo policy record tracking land parcel re-allocation for riverbank erosion-affected villages.",
    state: "Assam", district: "Jorhat", category: "Climate Resilience", status: "Draft",
    metrics: { affectedHectares: 8900, activeDisputes: 275, climateRiskScore: 82 },
    location: { type: "Point", coordinates: [94.2167, 26.7509] }
  },
  {
    title: "Illustrative community forest rights mapping",
    description: "Demo policy record evaluating participatory GIS boundary verification in forested districts.",
    state: "Jharkhand", district: "Ranchi", category: "Forest & Tribal Rights", status: "Published",
    metrics: { affectedHectares: 21400, activeDisputes: 380, climateRiskScore: 59 },
    location: { type: "Point", coordinates: [85.3096, 23.3441] }
  },
  {
    title: "Illustrative coastal regulation zone buffer study",
    description: "Demo policy record assessing shoreline setback rules and fisherfolk tenure security.",
    state: "Kerala", district: "Ernakulam", category: "Coastal Regulation", status: "Published",
    metrics: { affectedHectares: 5400, activeDisputes: 165, climateRiskScore: 79 },
    location: { type: "Point", coordinates: [76.2673, 9.9312] }
  },
  {
    title: "Illustrative wetland conservation tenure audit",
    description: "Demo policy record analyzing backwater wetland encroachment and cadastral demarcation.",
    state: "Kerala", district: "Alappuzha", category: "Coastal Regulation", status: "Under Review",
    metrics: { affectedHectares: 4700, activeDisputes: 145, climateRiskScore: 84 },
    location: { type: "Point", coordinates: [76.3388, 9.4981] }
  },
  {
    title: "Illustrative cadastral resurvey modernization",
    description: "Demo policy record testing drone-assisted parcel boundary updates to cut mutation delays.",
    state: "Uttar Pradesh", district: "Lucknow", category: "Digital Records", status: "Published",
    metrics: { affectedHectares: 15800, activeDisputes: 520, climateRiskScore: 46 },
    location: { type: "Point", coordinates: [80.9462, 26.8467] }
  },
  {
    title: "Illustrative arid pastureland governance plan",
    description: "Demo policy record exploring commons management and drought-risk land classification.",
    state: "Rajasthan", district: "Jodhpur", category: "Land Use", status: "Under Review",
    metrics: { affectedHectares: 24500, activeDisputes: 185, climateRiskScore: 76 },
    location: { type: "Point", coordinates: [73.0243, 26.2389] }
  },
  {
    title: "Illustrative urban green-belt protection policy",
    description: "Demo policy record evaluating peri-urban tank restoration and non-conversion zones.",
    state: "Tamil Nadu", district: "Coimbatore", category: "Urbanization & Zoning", status: "Draft",
    metrics: { affectedHectares: 6800, activeDisputes: 230, climateRiskScore: 57 },
    location: { type: "Point", coordinates: [76.9558, 11.0168] }
  },
  {
    title: "Illustrative cyclone-belt land resilience framework",
    description: "Demo policy record combining coastal shelterbelt mapping with tenure documentation.",
    state: "Odisha", district: "Puri", category: "Climate Resilience", status: "Published",
    metrics: { affectedHectares: 10300, activeDisputes: 210, climateRiskScore: 88 },
    location: { type: "Point", coordinates: [85.8312, 19.8135] }
  },
  {
    title: "Illustrative industrial corridor compensation model",
    description: "Demo policy record reviewing transparent valuation and grievance redressal timelines.",
    state: "Gujarat", district: "Vadodara", category: "Public Services", status: "Under Review",
    metrics: { affectedHectares: 9100, activeDisputes: 260, climateRiskScore: 49 },
    location: { type: "Point", coordinates: [73.1812, 22.3072] }
  },
  {
    title: "Illustrative deltaic salinity land-use brief",
    description: "Demo policy record examining crop-shift zoning and embankment buffer governance.",
    state: "West Bengal", district: "South 24 Parganas", category: "Research", status: "Draft",
    metrics: { affectedHectares: 14200, activeDisputes: 315, climateRiskScore: 85 },
    location: { type: "Point", coordinates: [88.4317, 22.1352] }
  }
];

async function seed() {
  try {
    const config = loadConfig();
    await mongoose.connect(config.mongodbUri);

    // Create a predictable local demo admin if it does not already exist.
    const email = "admin@example.com";
    const existingAdmin = await User.findOne({ email });
    if (!existingAdmin) {
      await User.create({
        name: "Demo Administrator",
        email,
        passwordHash: await bcrypt.hash("Admin@123", 12),
        role: "admin"
      });
      console.log("Created demo admin: admin@example.com / Admin@123");
    } else {
      console.log("Demo admin already exists; password was not changed.");
    }

    const upsertDemo = process.argv.includes("--upsert-demo");

    // Insert demo documents only when the collection is empty to avoid duplicates,
    // unless --upsert-demo is explicitly passed to sync illustrative records.
    if (await Policy.countDocuments() === 0) {
      await Policy.insertMany(demoPolicies);
      console.log(`Inserted ${demoPolicies.length} illustrative policy records.`);
    } else if (upsertDemo) {
      let updatedCount = 0;
      for (const item of demoPolicies) {
        await Policy.updateOne(
          { title: item.title },
          { $set: item },
          { upsert: true }
        );
        updatedCount += 1;
      }
      console.log(`Synced ${updatedCount} illustrative policy records (--upsert-demo).`);
    } else {
      console.log("Policies collection is not empty; skipped sample insertion (pass --upsert-demo to sync demo GIS records).");
    }
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
