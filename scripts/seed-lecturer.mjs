// Usage: node --env-file=.env.local scripts/seed-lecturer.mjs <email> <password> [name]
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const [email, password, name = "Lecturer"] = process.argv.slice(2);
if (!email || !password) throw new Error("usage: seed-lecturer.mjs <email> <password> [name]");

await mongoose.connect(process.env.MONGODB_URI);
const users = mongoose.connection.collection("users");
const passwordHash = await bcrypt.hash(password, 12);
await users.updateOne(
  { email: email.toLowerCase() },
  {
    $set: { passwordHash, role: "lecturer", updatedAt: new Date() },
    $setOnInsert: { name, email: email.toLowerCase(), createdAt: new Date() },
  },
  { upsert: true },
);
console.log("Lecturer ready:", email);
await mongoose.disconnect();
