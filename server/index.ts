// ── Server entry point: wires middleware and mounts the route modules.
import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB } from "../db/connection";
import { authRouter } from "./authRoute";
import { chatRouter } from "./chatRoutes";
import { escalationRouter } from "./escalationRoutes";
import { adminRouter } from "./adminRoutes";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  await connectDB();

  const app = express();
  const server = createServer(app);

  app.use(express.json({ limit: "15mb" })); // large enough for base64 file uploads
  app.use(cookieParser());

  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });

  // ── API routes ─────────────────────────────────────────────────────────────
  app.use("/api/auth", authRouter);               // register, login, logout, me
  app.use("/api/escalations", escalationRouter);  // student: send to staff, my cases
  app.use("/api/admin", adminRouter);             // admin only: stats, users, FAQs, escalations
  app.use("/api", chatRouter);                    // categories, chat, conversations, feedback

  // ── Static frontend ────────────────────────────────────────────────────────
  const staticPath =
    process.env.NODE_ENV === "production"
      ? path.resolve(__dirname, "public")
      : path.resolve(__dirname, "..", "dist", "public");

  app.use(express.static(staticPath));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(staticPath, "index.html"));
  });

  const port = process.env.PORT || 5000;
  server.listen(port, () => {
    console.log(`🚀 Server running → http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
