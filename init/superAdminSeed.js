const mongoose = require("mongoose");
const User = require("../shared/models/user");
const { normalizePhone } = require("../shared/utils/validators");

/**
 * Ensures the SINGLE Super Admin exists in MongoDB.
 * Credentials are read from environment variables (.env).
 */
async function ensureSuperAdmin() {
  const superEmail = (process.env.SUPERADMIN_EMAIL || "").trim().toLowerCase();
  const superPassword = process.env.SUPERADMIN_PASSWORD || "";
  const superPhone = normalizePhone(process.env.SUPERADMIN_PHONE || "");

  if (!superEmail || !superPassword) {
    console.warn(
      "[SuperAdmin Seed] SUPERADMIN_EMAIL or SUPERADMIN_PASSWORD is not set in .env. Skipping auto-seed."
    );
    return null;
  }

  let existingSuper = await User.findOne({ role: "superadmin" });

  // Ensure only the single-superadmin partial unique index is created
  await User.collection.createIndex(
    { role: 1 },
    {
      unique: true,
      partialFilterExpression: { role: "superadmin" },
      name: "unique_single_superadmin",
    }
  );

  if (existingSuper) {
    let changed = false;
    if (existingSuper.email !== superEmail) {
      existingSuper.email = superEmail;
      changed = true;
    }
    if (existingSuper.approvalStatus !== "approved") {
      existingSuper.approvalStatus = "approved";
      changed = true;
    }
    if (superPhone && existingSuper.phone !== superPhone) {
      existingSuper.phone = superPhone;
      changed = true;
    }
    if (changed) {
      await existingSuper.save();
    }
    // Always sync password only if explicitly invoked via CLI flag or fresh env change?
    // Safe: leave existing password untouched unless missing; CLI script can reset.
    console.log(`[SuperAdmin Seed] Single Super Admin verified: ${existingSuper.email}`);
    return existingSuper;
  }

  // Check if an account already exists with the target email
  let byEmail = await User.findOne({ email: superEmail });
  if (byEmail) {
    byEmail.role = "superadmin";
    byEmail.approvalStatus = "approved";
    byEmail.approvedAt = new Date();
    if (superPhone) byEmail.phone = superPhone;
    await byEmail.setPassword(superPassword);
    await byEmail.save();
    console.log(`[SuperAdmin Seed] Promoted existing account to Super Admin: ${superEmail}`);
    return byEmail;
  }

  const superAdmin = new User({
    username: "superadmin",
    email: superEmail,
    role: "superadmin",
    phone: superPhone,
    businessName: "Smart Tourism HQ",
    approvalStatus: "approved",
    approvedAt: new Date(),
  });

  await User.register(superAdmin, superPassword);
  console.log(`[SuperAdmin Seed] Single Super Admin created in DB: ${superEmail}`);
  return superAdmin;
}

if (require.main === module) {
  require("dotenv").config({ path: __dirname + "/../.env" });
  const atlasUrl = process.env.ATLASDB_URL;
  const localUrl = "mongodb://127.0.0.1:27017/wanderlust";

  (async () => {
    try {
      if (atlasUrl) {
        try {
          await mongoose.connect(atlasUrl);
          console.log("Connected to Atlas DB");
        } catch (err) {
          console.warn("Atlas connection failed, trying local MongoDB fallback...");
          await mongoose.connect(localUrl);
          console.log("Connected to local MongoDB fallback");
        }
      } else {
        await mongoose.connect(localUrl);
        console.log("Connected to local MongoDB");
      }

      const sa = await ensureSuperAdmin();

      // Force-sync password from .env when running CLI seed script directly
      if (sa && process.env.SUPERADMIN_PASSWORD) {
        await sa.setPassword(process.env.SUPERADMIN_PASSWORD);
        await sa.save();
        console.log("[SuperAdmin Seed] Password synced from .env");
      }

      process.exit(0);
    } catch (err) {
      console.error("[SuperAdmin Seed] Failed:", err);
      process.exit(1);
    }
  })();
}

module.exports = { ensureSuperAdmin };
