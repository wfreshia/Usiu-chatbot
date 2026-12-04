// ── Vercel serverless entry: every /api/* request is rewritten here (see vercel.json).
import type { IncomingMessage, ServerResponse } from "http";
import { connectDB } from "../db/connection.js";
import { app } from "../server/app.js";

export const config = { maxDuration: 30 };

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    await connectDB(); // reuses the connection while the function stays warm
  } catch (err) {
    console.error("Database connection failed:", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Database connection failed" }));
    return;
  }
  (app as any)(req, res);
}
