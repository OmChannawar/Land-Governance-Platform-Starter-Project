const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const loadConfig = require("../src/config/loadConfig");
const Policy = require("../src/models/Policy");
const User = require("../src/models/User");

const demoPolicies = [
  {
    title: "Illustrative land-record digitization pilot",
    description: "Demo policy record for exploring digitized land-record workflows and service delivery.",
    state: "Maharashtra", district: "Pune", category: "Digital Records", status: "Published"
  },
  {
    title: "Illustrative watershed-linked land planning",
    description: "Demo policy record for examining land-use planning alongside watershed priorities.",
    state: "Maharashtra", district: "Nagpur", category: "Land Use", status: "Under Review"
  },
  {
    title: "Illustrative rural land services improvement",
    description: "Demo policy record for evaluating access to transparent rural land administration services.",
    state: "Madhya Pradesh", district: "Indore", category: "Public Services", status: "Draft"
  },
  {
    title: "Illustrative land governance research note",
    description: "Demo policy record for evidence-led assessment of district-level land governance.",
    state: "Karnataka", district: "Bengaluru Urban", category: "Research", status: "Published"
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

    // Insert demo documents only when the collection is empty to avoid duplicates.
    if (await Policy.countDocuments() === 0) {
      await Policy.insertMany(demoPolicies);
      console.log(`Inserted ${demoPolicies.length} illustrative policy records.`);
    } else {
      console.log("Policies collection is not empty; skipped sample insertion.");
    }
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
