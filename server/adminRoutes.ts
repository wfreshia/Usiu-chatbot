// ── Admin routes: stats, users, FAQs, conversations and escalations.
// Every route here requires a logged-in admin (requireAdmin is applied to the whole router).
import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Category, Conversation, Escalation, ESCALATION_STATUSES, FAQ } from "../db/model.js";
import { getStats } from "../db/queries.js";
import { User } from "../db/userModel.js";
import { escalationRef, notifyStudentResolved } from "./escalation.js";
import { buildEntries, ImportError, type ImportedEntry } from "./knowledgeImport.js";
import { buildEntriesFromUrls } from "./webImport.js";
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

// ── Knowledge import: add many FAQs from an uploaded file or a website link ───

const ImportSchema = z.object({
  fileName: z.string().min(1).max(200),
  contentBase64: z.string().min(1),
  categoryId: z.string().min(1),
});
const ImportUrlSchema = z.object({
  urls: z.array(z.string().min(8).max(2000)).min(1).max(20),
  crawl: z.boolean().optional(),
  categoryId: z.string().min(1),
});

async function validCategoryIds(): Promise<string[]> {
  return (await Category.find({}, "_id").lean()).map((c: any) => String(c._id));
}

/** Saves imported entries as FAQs, skipping questions that already exist in the category. */
async function saveEntries(entries: ImportedEntry[], categoryId: string, categories: string[], source: string) {
  let created = 0, skipped = 0;
  const samples: string[] = [];
  for (const entry of entries) {
    const cat = entry.categoryId && categories.includes(entry.categoryId) ? entry.categoryId : categoryId;
    const exists = await FAQ.findOne({ categoryId: cat, question: entry.question })
      .collation({ locale: "en", strength: 2 }) // case-insensitive exact match
      .lean();
    if (exists) { skipped++; continue; }
    await FAQ.create({
      categoryId: cat,
      question: entry.question.slice(0, 300),
      answer: entry.answer,
      keywords: entry.keywords,
      source: entry.source ?? source,
      isActive: true,
    });
    created++;
    if (samples.length < 5) samples.push(entry.question);
  }
  return { created, skipped, samples };
}

function importFailed(res: express.Response, err: unknown) {
  if (err instanceof ImportError) return res.status(err.status).json({ error: err.message });
  console.error("Knowledge import error:", err);
  // Admin-only endpoint, so it is safe to show the real reason on screen.
  const reason = err instanceof Error ? err.message : String(err);
  return res.status(500).json({ error: `Import failed: ${reason}` });
}

adminRouter.post("/knowledge/import", async (req, res) => {
  const parsed = ImportSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Choose a category and a file." });
  const { fileName, contentBase64, categoryId } = parsed.data;
  if (contentBase64.length > 14_000_000) {
    return res.status(413).json({ error: "File is too large (maximum about 10 MB)." });
  }
  try {
    const categories = await validCategoryIds();
    if (!categories.includes(categoryId)) return res.status(400).json({ error: "Unknown category." });
    const entries = await buildEntries(fileName, Buffer.from(contentBase64, "base64"));
    res.status(201).json(await saveEntries(entries, categoryId, categories, fileName));
  } catch (err) {
    importFailed(res, err);
  }
});

adminRouter.post("/knowledge/import-url", async (req, res) => {
  const parsed = ImportUrlSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter at least one link (up to 20) and choose a category." });
  try {
    const categories = await validCategoryIds();
    if (!categories.includes(parsed.data.categoryId)) return res.status(400).json({ error: "Unknown category." });
    const crawled = await buildEntriesFromUrls(parsed.data.urls, { crawl: parsed.data.crawl });
    const saved = await saveEntries(crawled.entries, parsed.data.categoryId, categories, parsed.data.urls[0]);
    res.status(201).json({ ...saved, pages: crawled.pages, failedPages: crawled.failed.length });
  } catch (err) {
    importFailed(res, err);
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
