// ── Student escalation routes: send a question to staff, list my own cases
import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Escalation } from "../db/model.js";
import { User } from "../db/userModel.js";
import { createEscalation, escalationRef, EscalationRateLimitError } from "./escalation.js";
import { requireAuth, type AuthedRequest } from "./middleware.js";

export const escalationRouter = express.Router();

const CreateSchema = z.object({
  question: z.string().min(3).max(2000),
  conversationId: z.string().optional(),
  categoryId: z.string().optional(),
  reason: z.enum(["manual", "negative_feedback", "no_answer"]).default("manual"),
});

// POST /api/escalations — student sends a question to staff
escalationRouter.post("/", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = CreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid request" });

  try {
    const user = await User.findById(req.userId).lean();
    if (!user) return res.status(404).json({ error: "User not found" });

    const { conversationId, categoryId, question, reason } = parsed.data;
    const { escalation, duplicate } = await createEscalation({
      user: user as any,
      question,
      reason,
      categoryId: categoryId ?? null,
      conversationId:
        conversationId && mongoose.isValidObjectId(conversationId) ? conversationId : null,
    });

    res.status(duplicate ? 200 : 201).json({
      id: String(escalation._id),
      ref: escalationRef(escalation._id),
      status: escalation.status,
      duplicate,
    });
  } catch (err) {
    if (err instanceof EscalationRateLimitError) {
      return res.status(429).json({ error: err.message });
    }
    console.error("Create escalation error:", err);
    res.status(500).json({ error: "Could not send your request to staff" });
  }
});

// GET /api/escalations/mine — the logged-in student's own cases
escalationRouter.get("/mine", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const items = await Escalation.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .select("question status priority reason adminNote createdAt resolvedAt")
      .lean();
    res.json(items.map((e: any) => ({ ...e, ref: escalationRef(e._id) })));
  } catch (err) {
    console.error("List my escalations error:", err);
    res.status(500).json({ error: "Failed to fetch your requests" });
  }
});
