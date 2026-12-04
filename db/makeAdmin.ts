// ── Promote an existing user to admin:  pnpm db:make-admin you@example.com
import "dotenv/config";
import { connectDB } from "./connection";
import { User } from "./userModel";

async function makeAdmin() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: pnpm db:make-admin <email>");
    process.exit(1);
  }

  await connectDB();
  const user = await User.findOneAndUpdate({ email }, { role: "admin" }, { new: true });
  if (!user) {
    console.error(`❌ No user found with email ${email}. Register that account first.`);
    process.exit(1);
  }
  console.log(`✅ ${user.email} is now an admin. Log out and back in to see /admin.`);
  process.exit(0);
}

makeAdmin().catch((err) => {
  console.error("❌ Failed:", err);
  process.exit(1);
});
