// ── Creates (or resets) the department admin accounts used for testing and demos.
//   pnpm db:seed-admins "YourPassword123"
// Safe to run again: existing accounts are promoted to admin and get the new password.
import "dotenv/config";
import { connectDB } from "./connection";
import { User } from "./userModel";

const ACCOUNTS = [
  { email: "it@usiu.ac.ke", firstName: "IT", lastName: "Support" },
  { email: "library@usiu.ac.ke", firstName: "Library", lastName: "Services" },
  { email: "admission@usiu.ac.ke", firstName: "Admissions", lastName: "Office" },
  { email: "general@usiu.ac.ke", firstName: "General", lastName: "Support" },
];

async function seedAdmins() {
  const password = process.argv[2] || process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 8) {
    console.error('Usage: pnpm db:seed-admins "a-password-of-8+-characters"');
    process.exit(1);
  }

  await connectDB();
  for (const account of ACCOUNTS) {
    const existing = await User.findOne({ email: account.email });
    if (existing) {
      existing.password = password; // hashed by the model's pre-save hook
      existing.role = "admin";
      existing.isActive = true;
      await existing.save();
      console.log(`🔄 updated  ${account.email}  (admin, password reset)`);
    } else {
      await User.create({ ...account, password, role: "admin" });
      console.log(`✅ created  ${account.email}  (admin)`);
    }
  }
  console.log("\nLog in at http://localhost:3000 with any of these emails and the password you gave.");
  process.exit(0);
}

seedAdmins().catch((err) => {
  console.error("❌ Failed:", err);
  process.exit(1);
});
