// ── MongoDB connection utility: Manages connection state and handles reconnections
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI environment variable is not set");
}

let isConnected = false;

export async function connectDB(): Promise<void> {
  if (isConnected) return;

  await mongoose.connect(MONGODB_URI!, {
    dbName: "usiu_chatbot",
  });

  isConnected = true;
  console.log("✅ Connected to MongoDB");

  mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err);
    isConnected = false;
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected. Will reconnect on next request.");
    isConnected = false;
  });
}

export { mongoose };