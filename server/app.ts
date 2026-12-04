// ── Express app: middleware + API routes (no listen, no static files).
// Used by server/index.ts (local / VPS) and api/index.ts (Vercel serverless).
import express from "express";
import cookieParser from "cookie-parser";
import { authRouter } from "./authRoute.js";
import { chatRouter } from "./chatRoutes.js";
import { escalationRouter } from "./escalationRoutes.js";
import { adminRouter } from "./adminRoutes.js";

export const app = express();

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
