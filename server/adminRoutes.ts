// ── Admin routes: stats, users, FAQs, conversations and escalations.
// Every route here requires a logged-in admin (requireAdmin is applied to the whole router).
import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Conversation, Escalation, ESCALATION_STATUSES, FAQ } from "../db/model.js";
import { getStats } from "../db/queries.js";
import { User } from "../db/userModel.js";
import { escalationRef, notifyStudentResolved } from "./escalation.js";
import { requireAdmin, type AuthedRequest } from "./middleware.js";

export const adminRouter = express.Router();
adminRouter.use(requireAdmin);

const badId = (id: string) => !mongoose.isValidObjectId(id);

function parseKeywords(keywords: unknown): string[] {
  if (Array.isArray(keywords)) return keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean);
  if (typeof keywords === "string") {
    return keywords.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
  }
  return [];
}

// ── Stats ────────────────────────────────────────────────────────────────────

adminRouter.get("/stats", async (_req, res) => {
  try {
    res.json(await getStats());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

// ── Users ────────────────────────────────────────────────────────────────────

adminRouter.get("/users", async (_req, res) => {
  try {
    res.json(await User.find({}).select("-password").sort({ createdAt: -1 }).lean());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

adminRouter.delete("/users/:id", async (req: AuthedRequest, res) => {
  if (badId(req.params.id)) return res.status(400).json({ error: "Invalid user id" });
  if (req.params.id === req.userId) {
    return res.status(400).json({ error: "You cannot delete your own account" });
  }
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: "User deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete user" });
  }
});

adminRouter.patch("/users/:id/role", async (req: AuthedRequest, res) => {
  const { role } = req.body;
  if (badId(req.params.id)) return res.status(400).json({ error: "Invalid user id" });
  if (!["student", "admin"].includes(role)) {
    return res.status(400).json({ error: "Invalid role. Must be student or admin" });
  }
  if (req.params.id === req.userId && role !== "admin") {
    return res.status(400).json({ error: "You cannot remove your own admin role" });
  }
  try {
    const updated = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select("-password");
    if (!updated) return res.status(404).json({ error: "User not found" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update role" });
  }
});

// ── FAQs (the chatbot's knowledge base) ──────────────────────────────────────

adminRouter.get("/faqs", async (_req, res) => {
  try {
    res.json(await FAQ.find({}).sort({ categoryId: 1, createdAt: -1 }).lean());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch FAQs" });
  }
});

adminRouter.post("/faqs", async (req, res) => {
  const { categoryId, question, answer, keywords } = req.body;
  if (!categoryId || !question || !answer) {
    return res.status(400).json({ error: "categoryId, question, and answer are required" });
  }
  try {
    const faq = await FAQ.create({
      categoryId,
      question,
      answer,
      keywords: parseKeywords(keywords),
      isActive: true,
    });
    res.status(201).json(faq);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create FAQ" });
  }
});

adminRouter.put("/faqs/:id", async (req, res) => {
  if (badId(req.params.id)) return res.status(400).json({ error: "Invalid FAQ id" });
  const { categoryId, question, answer, keywords, isActive } = req.body;
  try {
    const updated = await FAQ.findByIdAndUpdate(
      req.params.id,
      {
        ...(categoryId && { categoryId }),
        ...(question && { question }),
        ...(answer && { answer }),
        ...(keywords !== undefined && { keywords: parseKeywords(keywords) }),
        ...(isActive !== undefined && { isActive }),
      },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: "FAQ not found" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update FAQ" });
  }
});

adminRouter.delete("/faqs/:id", async (req, res) => {
  if (badId(req.params.id)) return res.status(400).json({ error: "Invalid FAQ id" });
  try {
    await FAQ.findByIdAndDelete(req.params.id);
    res.json({ message: "FAQ deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete FAQ" });
  }
});

// ── Conversations ────────────────────────────────────────────────────────────

adminRouter.get("/conversations", async (_req, res) => {
  try {
    res.json(await Conversation.find({}).sort({ updatedAt: -1 }).limit(50).lean());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
});

// ── Escalations (cases that need a human) ────────────────────────────────────

adminRouter.get("/escalations", async (req, res) => {
  const status = String(req.query.status || "");
  const filter = (ESCALATION_STATUSES as readonly string[]).includes(status) ? { status } : {};
  try {
    const items = await Escalation.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    res.json(items.map((e: any) => ({ ...e, ref: escalationRef(e._id) })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch escalations" });
  }
});

const UpdateEscalationSchema = z.object({
  status: z.enum(ESCALATION_STATUSES).optional(),
  adminNote: z.string().max(2000).optional(),
});

adminRouter.patch("/escalations/:id", async (req: AuthedRequest, res) => {
  if (badId(req.params.id)) return res.status(400).json({ error: "Invalid escalation id" });
  const parsed = UpdateEscalationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid request" });

  const { status, adminNote } = parsed.data;
  try {
    const escalation = await Escalation.findById(req.params.id);
    if (!escalation) return res.status(404).json({ error: "Escalation not found" });

    const wasResolved = escalation.status === "resolved";
    if (adminNote !== undefined) escalation.adminNote = adminNote.trim() || null;
    if (status) {
      escalation.status = status;
      if (status === "resolved") {
        escalation.resolvedAt = new Date();
        escalation.resolvedBy = req.userId;
      } else {
        escalation.resolvedAt = null;
        escalation.resolvedBy = null;
      }
    }
    await escalation.save();

    // Close the loop: email the student when a case is newly resolved.
    if (status === "resolved" && !wasResolved) void notifyStudentResolved(escalation);

    res.json({ ...escalation.toObject(), ref: escalationRef(escalation._id) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update escalation" });
  }
});
