/**
 * USIU-Africa Chatbot — Admin Dashboard
 * Fully functional with all CRUD operations:
 *   ✅ View system statistics
 *   ✅ View, search, delete users + change roles
 *   ✅ View, add, edit, delete FAQs
 *   ✅ View reports with live data
 *   ✅ Upload a file (PDF, Word, text, CSV, JSON) to add many FAQs at once
 *   ✅ Manage escalated student cases (email notifications, status, staff notes)
 *
 * Place at: frontend/src/pages/AdminDashboard.tsx
 */

import { useAuth } from "@/contexts/AuthContext";
import {
  Users, MessageSquare, ThumbsUp, ThumbsDown, BookOpen,
  BarChart2, LogOut, TrendingUp, Clock, CheckCircle,
  Plus, Trash2, Edit2, Search, Bell, Shield, Upload,
  RefreshCw, X, Save, ChevronDown, AlertCircle, Inbox
} from "lucide-react";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Stats {
  totalUsers: number;
  totalConversations: number;
  totalMessages: number;
  totalFeedback: number;
  openEscalations?: number;
  totalEscalations?: number;
  topFAQs: FAQ[];
}

type EscalationStatus = "open" | "in_progress" | "resolved";

interface EscalationDoc {
  _id: string;
  ref: string;
  studentName: string;
  studentEmail: string;
  studentId?: string | null;
  program?: string | null;
  question: string;
  reason: string;
  department?: "it" | "library" | "admission" | "general";
  priority: "normal" | "high";
  status: EscalationStatus;
  adminNote?: string | null;
  emailStatus: "sent" | "skipped" | "failed";
  createdAt: string;
  resolvedAt?: string | null;
}

const ESCALATION_REASON_LABEL: Record<string, string> = {
  human_requested: "Asked for a human",
  urgent: "Urgent / sensitive",
  no_answer: "Bot had no answer",
  negative_feedback: "Answer marked unhelpful",
  manual: "Sent to staff",
  personal: "Personal / own records",
  abusive: "Abusive language",
};

const DEPARTMENT_LABEL: Record<string, string> = { it: "IT Support", library: "Library", admission: "Admissions", general: "General" };

const ESCALATION_STATUS_STYLE: Record<EscalationStatus, { label: string; bg: string; fg: string }> = {
  open: { label: "Open", bg: "#fef2f2", fg: "#dc2626" },
  in_progress: { label: "In progress", bg: "#fffbeb", fg: "#d97706" },
  resolved: { label: "Resolved", bg: "#f0fdf4", fg: "#16a34a" },
};

interface FAQ {
  _id: string;
  categoryId: string;
  question: string;
  answer: string;
  keywords: string[];
  isActive: boolean;
  viewCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
}

interface UserDoc {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  studentId?: string;
  program?: string;
  role: string;
  createdAt: string;
  lastLogin: string | null;
}

const CATEGORIES = [
  { id: "admissions", label: "Admissions", color: "#22c55e" },
  { id: "academics", label: "Academics", color: "#f59e0b" },
  { id: "finance", label: "Finance & Fees", color: "#3b82f6" },
  { id: "registration", label: "Registration", color: "#8b5cf6" },
  { id: "campus", label: "Campus Life", color: "#f97316" },
  { id: "library", label: "Library & IT", color: "#14b8a6" },
];

// ── Reusable Components ───────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, color }: {
  icon: any; label: string; value: number | string; color: string;
}) {
  return (
    <div className="rounded-2xl p-5 flex items-start gap-4"
      style={{ background: "#fff", border: "1px solid #e2e8f0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
      <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: `${color}18` }}>
        <Icon size={20} style={{ color }} />
      </div>
      <div>
        <div className="text-2xl font-bold" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
          {value}
        </div>
        <div className="text-xs font-semibold mt-0.5" style={{ color: "#64748b" }}>{label}</div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }: {
  title: string; onClose: () => void; children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(15,23,42,0.6)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl overflow-hidden"
        style={{ background: "#fff", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: "1px solid #f1f5f9" }}>
          <h2 className="font-bold text-base" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
            {title}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "#f1f5f9", color: "#64748b" }}>
            <X size={15} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

function FormField({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="mb-4">
      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
        style={{ color: "#475569" }}>
        {label} {required && <span style={{ color: "#ef4444" }}>*</span>}
      </label>
      {children}
    </div>
  );
}

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: "12px",
  border: "1.5px solid #e2e8f0",
  background: "#f8fafc",
  color: "#0f172a",
  fontSize: "14px",
  fontFamily: "'DM Sans', sans-serif",
  outline: "none",
};

// ── Main Component ────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<"overview" | "users" | "knowledge" | "escalations" | "reports">("overview");

  // Data state
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<UserDoc[]>([]);
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [escalations, setEscalations] = useState<EscalationDoc[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // UI state
  const [searchQuery, setSearchQuery] = useState("");
  const [faqSearch, setFaqSearch] = useState("");
  const [faqCategory, setFaqCategory] = useState("all");
  const [toast, setToast] = useState("");

  // FAQ modal state
  const [showFaqModal, setShowFaqModal] = useState(false);

  // File import state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importCategory, setImportCategory] = useState("admissions");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importUrl, setImportUrl] = useState("");
  const [importCrawl, setImportCrawl] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null);
  const [faqForm, setFaqForm] = useState({
    categoryId: "admissions",
    question: "",
    answer: "",
    keywords: "",
  });
  const [faqSaving, setFaqSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Escalation UI state
  const [escFilter, setEscFilter] = useState<"all" | EscalationStatus>("all");
  const [escSelected, setEscSelected] = useState<EscalationDoc | null>(null);
  const [escNote, setEscNote] = useState("");
  const [escSaving, setEscSaving] = useState(false);

  const token = localStorage.getItem("usiu_token");
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  // Redirect non-admins
  useEffect(() => {
    if (user && user.role !== "admin") navigate("/dashboard");
  }, [user]);

  // Fetch data
  useEffect(() => {
    const fetchAll = async () => {
      setIsLoading(true);
      setError("");
      try {
        const [sRes, uRes, fRes, eRes] = await Promise.all([
          fetch("/api/admin/stats", { headers }),
          fetch("/api/admin/users", { headers }),
          fetch("/api/admin/faqs", { headers }),
          fetch("/api/admin/escalations", { headers }),
        ]);
        if (sRes.ok) setStats(await sRes.json());
        if (uRes.ok) { const d = await uRes.json(); setUsers(Array.isArray(d) ? d : []); }
        if (fRes.ok) { const d = await fRes.json(); setFaqs(Array.isArray(d) ? d : []); }
        if (eRes.ok) { const d = await eRes.json(); setEscalations(Array.isArray(d) ? d : []); }
        if (sRes.status === 401 || sRes.status === 403) {
          setError("Your session has no admin access. Log out and sign in with an admin account.");
          return;
        }
        if (!sRes.ok && !uRes.ok) setError("Server not responding. Make sure pnpm dev is running.");
      } catch {
        setError("Cannot connect to server. Run pnpm dev in your terminal.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchAll();
  }, [refreshKey]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  // ── FAQ Operations ──────────────────────────────────────────────────────────

  const openAddFaq = () => {
    setEditingFaq(null);
    setFaqForm({ categoryId: "admissions", question: "", answer: "", keywords: "" });
    setShowFaqModal(true);
  };

  const openEditFaq = (faq: FAQ) => {
    setEditingFaq(faq);
    setFaqForm({
      categoryId: faq.categoryId,
      question: faq.question,
      answer: faq.answer,
      keywords: faq.keywords.join(", "),
    });
    setShowFaqModal(true);
  };

  const saveFaq = async () => {
    if (!faqForm.question.trim() || !faqForm.answer.trim()) {
      showToast("⚠️ Question and answer are required");
      return;
    }
    setFaqSaving(true);
    try {
      const body = JSON.stringify({
        categoryId: faqForm.categoryId,
        question: faqForm.question.trim(),
        answer: faqForm.answer.trim(),
        keywords: faqForm.keywords,
      });

      const res = editingFaq
        ? await fetch(`/api/admin/faqs/${editingFaq._id}`, { method: "PUT", headers, body })
        : await fetch("/api/admin/faqs", { method: "POST", headers, body });

      if (res.ok) {
        const saved = await res.json();
        if (editingFaq) {
          setFaqs(prev => prev.map(f => f._id === saved._id ? saved : f));
          showToast("✅ FAQ updated successfully");
        } else {
          setFaqs(prev => [saved, ...prev]);
          showToast("✅ FAQ added successfully");
        }
        setShowFaqModal(false);
      } else {
        const err = await res.json();
        showToast(`⚠️ ${err.error}`);
      }
    } catch {
      showToast("⚠️ Failed to save FAQ");
    } finally {
      setFaqSaving(false);
    }
  };

  const deleteFaq = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/faqs/${id}`, { method: "DELETE", headers });
      if (res.ok) {
        setFaqs(prev => prev.filter(f => f._id !== id));
        showToast("✅ FAQ deleted");
        setDeleteConfirm(null);
      }
    } catch {
      showToast("⚠️ Failed to delete FAQ");
    }
  };

  // ── User Operations ─────────────────────────────────────────────────────────

  const changeUserRole = async (userId: string, newRole: string) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) {
        const updated = await res.json();
        setUsers(prev => prev.map(u => u._id === userId ? { ...u, role: updated.role } : u));
        showToast(`✅ Role updated to ${newRole}`);
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(`⚠️ ${d.error || "Could not update role"}`);
      }
    } catch {
      showToast("⚠️ Failed to update role");
    }
  };

  const deleteUser = async (userId: string) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE", headers });
      if (res.ok) {
        setUsers(prev => prev.filter(u => u._id !== userId));
        showToast("✅ User deleted");
        setDeleteConfirm(null);
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(`⚠️ ${d.error || "Could not delete user"}`);
        setDeleteConfirm(null);
      }
    } catch {
      showToast("⚠️ Failed to delete user");
    }
  };

  // ── File import ─────────────────────────────────────────────────────────────

  const fileToBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = () => reject(new Error("Could not read the file"));
      reader.readAsDataURL(file);
    });

  const handleImport = async () => {
    if (!importFile && !importUrl.trim()) { setImportError("Choose a file or paste a link first."); return; }
    setImporting(true);
    setImportError("");
    try {
      const useFile = Boolean(importFile);
      const urls = importUrl.split(/\s+/).map(u => u.trim()).filter(Boolean);
      const res = await fetch(useFile ? "/api/admin/knowledge/import" : "/api/admin/knowledge/import-url", {
        method: "POST",
        headers,
        body: JSON.stringify(
          useFile
            ? { fileName: importFile!.name, contentBase64: await fileToBase64(importFile!), categoryId: importCategory }
            : { urls, crawl: importCrawl, categoryId: importCategory }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Import failed");
      setShowImportModal(false);
      setImportFile(null);
      setImportUrl("");
      showToast(`✅ Imported ${data.created} entr${data.created === 1 ? "y" : "ies"}` +
        (data.pages ? ` from ${data.pages} page${data.pages === 1 ? "" : "s"}` : "") +
        (data.skipped ? ` (${data.skipped} duplicates skipped)` : ""));
      setRefreshKey(k => k + 1);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  // ── Escalation Operations ───────────────────────────────────────────────────

  const openEscalation = (esc: EscalationDoc) => {
    setEscSelected(esc);
    setEscNote(esc.adminNote ?? "");
  };

  const updateEscalation = async (status?: EscalationStatus) => {
    if (!escSelected) return;
    setEscSaving(true);
    try {
      const res = await fetch(`/api/admin/escalations/${escSelected._id}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ ...(status && { status }), adminNote: escNote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Update failed");
      setEscalations(prev => prev.map(e => (e._id === data._id ? { ...e, ...data } : e)));
      setEscSelected(null);
      showToast(status === "resolved" ? "✅ Resolved — student notified by email" : "✅ Case updated");
      setRefreshKey(k => k + 1);
    } catch (err) {
      showToast(`⚠️ ${err instanceof Error ? err.message : "Failed to update case"}`);
    } finally {
      setEscSaving(false);
    }
  };

  const openEscalationCount = escalations.filter(e => e.status !== "resolved").length;
  const filteredEscalations = escalations.filter(e => escFilter === "all" || e.status === escFilter);

  // ── Filtered data ───────────────────────────────────────────────────────────

  const filteredUsers = users.filter(u =>
    `${u.firstName} ${u.lastName} ${u.email} ${u.studentId || ""}`.toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  const filteredFaqs = faqs.filter(f => {
    const matchesSearch = faqSearch
      ? f.question.toLowerCase().includes(faqSearch.toLowerCase()) ||
        f.answer.toLowerCase().includes(faqSearch.toLowerCase())
      : true;
    const matchesCategory = faqCategory !== "all" ? f.categoryId === faqCategory : true;
    return matchesSearch && matchesCategory;
  });

  const navItems = [
    { id: "overview" as const, label: "Overview", icon: BarChart2 },
    { id: "users" as const, label: "Manage Users", icon: Users },
    { id: "knowledge" as const, label: "Knowledge Base", icon: BookOpen },
    { id: "escalations" as const, label: "Escalations", icon: Inbox },
    { id: "reports" as const, label: "Reports", icon: TrendingUp },
  ];

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen flex" style={{ background: "#f8fafc", fontFamily: "'DM Sans', sans-serif" }}>

      {/* Toast notification */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 px-4 py-3 rounded-xl text-sm font-medium shadow-lg"
          style={{ background: "#0f172a", color: "#f8fafc", minWidth: "220px" }}>
          {toast}
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteConfirm && (
        <Modal title="Confirm Delete" onClose={() => setDeleteConfirm(null)}>
          <p className="text-sm mb-5" style={{ color: "#475569" }}>
            Are you sure you want to delete this item? This action cannot be undone.
          </p>
          <div className="flex gap-3">
            <button onClick={() => setDeleteConfirm(null)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "#f1f5f9", color: "#64748b" }}>
              Cancel
            </button>
            <button
              onClick={() => {
                if (deleteConfirm.startsWith("user-")) deleteUser(deleteConfirm.replace("user-", ""));
                else if (deleteConfirm.startsWith("faq-")) deleteFaq(deleteConfirm.replace("faq-", ""));
              }}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "#ef4444", color: "#fff" }}>
              Delete
            </button>
          </div>
        </Modal>
      )}

      {/* File import modal */}
      {showImportModal && (
        <Modal title="Add to the Knowledge Base from a file or website" onClose={() => setShowImportModal(false)}>
          <FormField label="Category for the new entries" required>
            <select value={importCategory} onChange={e => setImportCategory(e.target.value)} style={{ ...inputStyle }}>
              {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </FormField>
          <FormField label="File" required>
            <input type="file" accept=".pdf,.docx,.txt,.md,.csv,.json"
              onChange={e => { setImportFile(e.target.files?.[0] ?? null); setImportError(""); }}
              style={{ ...inputStyle }} />
          </FormField>
          <div className="text-center text-xs mb-2" style={{ color: "#94a3b8" }}>— or —</div>
          <FormField label="Web page or PDF links, one per line (e.g. pages from www.usiu.ac.ke)">
            <textarea value={importUrl} placeholder={"https://www.usiu.ac.ke/…\nhttps://www.usiu.ac.ke/…"} rows={3}
              onChange={e => { setImportUrl(e.target.value); setImportError(""); }}
              disabled={Boolean(importFile)}
              style={{ ...inputStyle, resize: "vertical" }} />
          </FormField>
          <label className="flex items-center gap-2 text-xs mb-3" style={{ color: "#475569" }}>
            <input type="checkbox" checked={importCrawl} onChange={e => setImportCrawl(e.target.checked)} />
            Also import the other pages linked from these pages on the same website (up to 20 pages, may take a minute)
          </label>
          <div className="text-xs p-3 rounded-xl mb-3 space-y-1" style={{ background: "#f8fafc", color: "#475569" }}>
            <div><strong>.pdf / .docx / .txt / .md</strong> — each heading becomes a question and the text under it the answer. Files without headings are cut into sections. Lines like <code>Q: …</code> / <code>A: …</code> are also recognised.</div>
            <div><strong>.csv</strong> — columns <code>question, answer</code> (optional <code>category, keywords</code>).</div>
            <div><strong>.json</strong> — a list of <code>{"{question, answer, keywords}"}</code> objects.</div>
            <div><strong>Website links</strong> — each page is read once now and saved as entries with a link back to the page (it is not re-checked live). Review them afterwards, and re-import when the website changes.</div>
            <div>You can edit or delete any imported entry afterwards in the table below.</div>
          </div>
          {importError && (
            <div className="text-sm p-3 rounded-xl mb-3" style={{ background: "#fef2f2", color: "#dc2626" }}>⚠️ {importError}</div>
          )}
          <button onClick={handleImport} disabled={importing}
            className="w-full py-2.5 rounded-xl text-sm font-semibold"
            style={{ background: importing ? "#94a3b8" : "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}>
            {importing ? "Importing…" : "Import"}
          </button>
        </Modal>
      )}

      {/* FAQ Add/Edit Modal */}
      {showFaqModal && (
        <Modal
          title={editingFaq ? "Edit FAQ" : "Add New FAQ"}
          onClose={() => setShowFaqModal(false)}
        >
          <FormField label="Category" required>
            <select
              value={faqForm.categoryId}
              onChange={e => setFaqForm(p => ({ ...p, categoryId: e.target.value }))}
              style={{ ...inputStyle }}>
              {CATEGORIES.map(c => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Question" required>
            <input
              value={faqForm.question}
              onChange={e => setFaqForm(p => ({ ...p, question: e.target.value }))}
              placeholder="e.g. What are the admission requirements?"
              style={{ ...inputStyle }}
              onFocus={e => e.target.style.borderColor = "#c9a84c"}
              onBlur={e => e.target.style.borderColor = "#e2e8f0"}
            />
          </FormField>

          <FormField label="Answer" required>
            <textarea
              value={faqForm.answer}
              onChange={e => setFaqForm(p => ({ ...p, answer: e.target.value }))}
              placeholder="Write the full answer here. You can use **bold** and bullet points."
              rows={6}
              style={{ ...inputStyle, resize: "vertical" }}
              onFocus={e => e.target.style.borderColor = "#c9a84c"}
              onBlur={e => e.target.style.borderColor = "#e2e8f0"}
            />
          </FormField>

          <FormField label="Keywords (comma separated)">
            <input
              value={faqForm.keywords}
              onChange={e => setFaqForm(p => ({ ...p, keywords: e.target.value }))}
              placeholder="e.g. admission, requirements, apply, kcse"
              style={{ ...inputStyle }}
              onFocus={e => e.target.style.borderColor = "#c9a84c"}
              onBlur={e => e.target.style.borderColor = "#e2e8f0"}
            />
            <p className="text-xs mt-1" style={{ color: "#94a3b8" }}>
              Keywords help the chatbot find this FAQ when students ask questions.
            </p>
          </FormField>

          <div className="flex gap-3 mt-2">
            <button onClick={() => setShowFaqModal(false)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background: "#f1f5f9", color: "#64748b" }}>
              Cancel
            </button>
            <button
              onClick={saveFaq}
              disabled={faqSaving}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold"
              style={{
                background: faqSaving ? "#94a3b8" : "linear-gradient(135deg, #c9a84c, #f0d080)",
                color: "#0f172a",
              }}>
              {faqSaving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              {faqSaving ? "Saving…" : editingFaq ? "Update FAQ" : "Add FAQ"}
            </button>
          </div>
        </Modal>
      )}

      {escSelected && (
        <Modal title={`Case #${escSelected.ref}`} onClose={() => setEscSelected(null)}>
          <div className="space-y-3 text-sm" style={{ color: "#334155" }}>
            <div>
              <div className="font-semibold" style={{ color: "#0f172a" }}>{escSelected.studentName}</div>
              <a href={`mailto:${escSelected.studentEmail}`} style={{ color: "#2563eb" }}>{escSelected.studentEmail}</a>
              <div className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>
                {escSelected.studentId ? `ID ${escSelected.studentId}` : "No student ID"}
                {escSelected.program ? ` · ${escSelected.program}` : ""}
              </div>
            </div>
            <div className="p-3 rounded-xl text-sm whitespace-pre-wrap"
              style={{ background: "#f8fafc", borderLeft: "3px solid #c9a84c" }}>
              {escSelected.question}
            </div>
            <div className="text-xs" style={{ color: "#64748b" }}>
              {ESCALATION_REASON_LABEL[escSelected.reason] ?? escSelected.reason} ·{" "}
              {new Date(escSelected.createdAt).toLocaleString()}
            </div>
            <FormField label="Staff note (emailed to the student when resolved)">
              <textarea value={escNote} onChange={e => setEscNote(e.target.value)} rows={4}
                placeholder="Write the answer or next steps for the student…"
                style={{ ...inputStyle, resize: "vertical" }} />
            </FormField>
            <div className="flex gap-2 flex-wrap">
              <button disabled={escSaving} onClick={() => updateEscalation("in_progress")}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={{ background: "#fffbeb", color: "#d97706", border: "1px solid #fde68a" }}>
                Mark in progress
              </button>
              <button disabled={escSaving} onClick={() => updateEscalation("resolved")}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}>
                {escSaving ? "Saving…" : "Resolve & email student"}
              </button>
            </div>
            <button disabled={escSaving} onClick={() => updateEscalation()}
              className="w-full py-2 rounded-xl text-xs font-semibold"
              style={{ background: "#f1f5f9", color: "#475569" }}>
              Save note only
            </button>
          </div>
        </Modal>
      )}

      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <aside className="w-64 shrink-0 flex flex-col"
        style={{ background: "#0f172a", minHeight: "100vh", position: "sticky", top: 0, height: "100vh" }}>

        <div className="px-5 py-6" style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs"
              style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}>
              UA
            </div>
            <div>
              <div className="text-sm font-bold text-white" style={{ fontFamily: "'Playfair Display', serif" }}>
                USIU-Africa
              </div>
              <div className="text-xs flex items-center gap-1" style={{ color: "#c9a84c" }}>
                <Shield size={10} /> Admin Panel
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left"
              style={{
                background: activeTab === id ? "rgba(201,168,76,0.15)" : "transparent",
                borderLeft: activeTab === id ? "3px solid #c9a84c" : "3px solid transparent",
                color: activeTab === id ? "#f0d080" : "#94a3b8",
              }}>
              <Icon size={15} />
              {label}
              {id === "knowledge" && (
                <span className="ml-auto text-xs px-1.5 py-0.5 rounded-full"
                  style={{ background: "rgba(201,168,76,0.2)", color: "#f0d080" }}>
                  {faqs.length}
                </span>
              )}
              {id === "escalations" && openEscalationCount > 0 && (
                <span className="ml-auto text-xs px-1.5 py-0.5 rounded-full font-semibold"
                  style={{ background: "rgba(239,68,68,0.25)", color: "#fca5a5" }}>
                  {openEscalationCount}
                </span>
              )}
              {id === "users" && (
                <span className="ml-auto text-xs px-1.5 py-0.5 rounded-full"
                  style={{ background: "rgba(59,130,246,0.2)", color: "#93c5fd" }}>
                  {users.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="px-4 py-4" style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
              style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}>
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {user?.firstName} {user?.lastName}
              </div>
              <div className="text-xs" style={{ color: "#475569" }}>Administrator</div>
            </div>
          </div>
          <button onClick={() => navigate("/")}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs mb-1 transition-colors"
            style={{ color: "#64748b" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "#c9a84c"; (e.currentTarget as HTMLElement).style.background = "rgba(201,168,76,0.08)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "#64748b"; (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
            <MessageSquare size={13} /> Go to Chatbot
          </button>
          <button onClick={() => { logout(); navigate("/auth"); }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-colors"
            style={{ color: "#64748b" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.08)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "#64748b"; (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main ─────────────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto">

        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4"
          style={{ background: "#fff", borderBottom: "1px solid #e2e8f0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
          <div>
            <h1 className="text-lg font-bold" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
              {navItems.find(n => n.id === activeTab)?.label}
            </h1>
            <p className="text-xs" style={{ color: "#94a3b8" }}>USIU-Africa AI Chatbot System</p>
          </div>
          <button onClick={() => setRefreshKey(k => k + 1)}
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "#f1f5f9", color: "#64748b" }}
            title="Refresh">
            <RefreshCw size={15} className={isLoading ? "animate-spin" : ""} />
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-6 mt-4 flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
            style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626" }}>
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <div>
              <strong>Connection Error</strong>
              <p className="text-xs mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Loading */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <RefreshCw size={24} className="animate-spin" style={{ color: "#c9a84c" }} />
            <p className="text-sm" style={{ color: "#94a3b8" }}>Loading dashboard…</p>
          </div>
        ) : (
          <div className="p-6">

            {/* ── OVERVIEW ─────────────────────────────────────────────── */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                  <StatCard icon={Inbox} label="Open Escalations" value={stats?.openEscalations ?? openEscalationCount} color="#ef4444" />
                  <StatCard icon={Users} label="Total Users" value={stats?.totalUsers ?? 0} color="#3b82f6" />
                  <StatCard icon={MessageSquare} label="Total Messages" value={stats?.totalMessages ?? 0} color="#c9a84c" />
                  <StatCard icon={BarChart2} label="Conversations" value={stats?.totalConversations ?? 0} color="#22c55e" />
                  <StatCard icon={ThumbsUp} label="Feedback Given" value={stats?.totalFeedback ?? 0} color="#8b5cf6" />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  {[
                    { label: "Response Accuracy", value: stats?.totalFeedback ? `${Math.round(((stats.topFAQs?.reduce((s, f) => s + f.helpfulCount, 0) ?? 0) / Math.max(stats.totalFeedback, 1)) * 100)}%` : "N/A", icon: CheckCircle, color: "#22c55e", desc: "Based on positive feedback" },
                    { label: "System Availability", value: "24/7", icon: Clock, color: "#3b82f6", desc: "Always accessible" },
                    { label: "Total FAQs", value: faqs.length, icon: BookOpen, color: "#c9a84c", desc: "Knowledge base entries" },
                  ].map(m => (
                    <div key={m.label} className="rounded-2xl p-5"
                      style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                      <div className="flex items-center gap-2 mb-2">
                        <m.icon size={15} style={{ color: m.color }} />
                        <span className="text-xs font-semibold" style={{ color: "#64748b" }}>{m.label}</span>
                      </div>
                      <div className="text-2xl font-bold" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
                        {m.value}
                      </div>
                      <div className="text-xs mt-1" style={{ color: "#94a3b8" }}>{m.desc}</div>
                    </div>
                  ))}
                </div>

                {/* Top FAQs */}
                <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                  <h2 className="font-bold text-base mb-4" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
                    Most Viewed FAQs
                  </h2>
                  {stats?.topFAQs?.length ? (
                    <div className="space-y-2">
                      {stats.topFAQs.map((faq, i) => {
                        const cat = CATEGORIES.find(c => c.id === faq.categoryId);
                        return (
                          <div key={faq._id} className="flex items-center gap-3 p-3 rounded-xl"
                            style={{ background: "#f8fafc" }}>
                            <span className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                              style={{ background: i === 0 ? "rgba(201,168,76,0.15)" : "#f1f5f9", color: i === 0 ? "#c9a84c" : "#64748b" }}>
                              {i + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate" style={{ color: "#0f172a" }}>{faq.question}</p>
                              <span className="text-xs px-2 py-0.5 rounded-full"
                                style={{ background: `${cat?.color ?? "#64748b"}15`, color: cat?.color ?? "#64748b" }}>
                                {cat?.label ?? faq.categoryId}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs shrink-0">
                              <span style={{ color: "#94a3b8" }}>{faq.viewCount} views</span>
                              <span className="flex items-center gap-1" style={{ color: "#22c55e" }}><ThumbsUp size={10} /> {faq.helpfulCount}</span>
                              <span className="flex items-center gap-1" style={{ color: "#ef4444" }}><ThumbsDown size={10} /> {faq.notHelpfulCount}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-center py-6" style={{ color: "#94a3b8" }}>
                      No data yet. Students need to start using the chatbot first.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ── USERS ────────────────────────────────────────────────── */}
            {activeTab === "users" && (
              <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-bold text-base" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
                      User Management
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>
                      {users.length} registered users
                    </p>
                  </div>
                </div>

                <div className="relative mb-4">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#94a3b8" }} />
                  <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search by name, email or student ID..."
                    style={{ ...inputStyle, paddingLeft: "36px" }}
                    onFocus={e => e.target.style.borderColor = "#c9a84c"}
                    onBlur={e => e.target.style.borderColor = "#e2e8f0"} />
                </div>

                {filteredUsers.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr style={{ borderBottom: "2px solid #f1f5f9" }}>
                          {["Name", "Email", "Student ID", "Role", "Joined", "Actions"].map(h => (
                            <th key={h} className="text-left pb-3 pr-3 text-xs font-semibold uppercase tracking-wider"
                              style={{ color: "#94a3b8" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map(u => (
                          <tr key={u._id} style={{ borderBottom: "1px solid #f8fafc" }}
                            onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "#f8fafc"}
                            onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                                  style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}>
                                  {u.firstName[0]}{u.lastName[0]}
                                </div>
                                <span className="font-medium" style={{ color: "#0f172a" }}>
                                  {u.firstName} {u.lastName}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 pr-3 text-xs" style={{ color: "#64748b" }}>{u.email}</td>
                            <td className="py-3 pr-3 text-xs" style={{ color: "#64748b" }}>{u.studentId || "—"}</td>
                            <td className="py-3 pr-3">
                              {/* Role toggle */}
                              <div className="flex items-center gap-1">
                                <span className="px-2 py-0.5 rounded-full text-xs font-semibold"
                                  style={{
                                    background: u.role === "admin" ? "rgba(139,92,246,0.1)" : "rgba(34,197,94,0.1)",
                                    color: u.role === "admin" ? "#7c3aed" : "#16a34a",
                                  }}>
                                  {u.role === "admin" ? "🛡️ Admin" : "🎓 Student"}
                                </span>
                                <button
                                  onClick={() => changeUserRole(u._id, u.role === "admin" ? "student" : "admin")}
                                  className="w-5 h-5 rounded flex items-center justify-center"
                                  title={`Change to ${u.role === "admin" ? "student" : "admin"}`}
                                  style={{ background: "#f1f5f9", color: "#94a3b8" }}>
                                  <ChevronDown size={10} />
                                </button>
                              </div>
                            </td>
                            <td className="py-3 pr-3 text-xs" style={{ color: "#94a3b8" }}>
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3">
                              {u._id !== user?._id && (
                                <button
                                  onClick={() => setDeleteConfirm(`user-${u._id}`)}
                                  className="w-7 h-7 rounded-lg flex items-center justify-center"
                                  style={{ background: "#fef2f2", color: "#ef4444" }}
                                  title="Delete user">
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-center py-8 text-sm" style={{ color: "#94a3b8" }}>
                    {searchQuery ? `No users matching "${searchQuery}"` : "No users registered yet."}
                  </p>
                )}
              </div>
            )}

            {/* ── KNOWLEDGE BASE ───────────────────────────────────────── */}
            {activeTab === "knowledge" && (
              <div className="space-y-4">
                <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="font-bold text-base" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
                        Knowledge Base
                      </h2>
                      <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>
                        {faqs.length} FAQs — {filteredFaqs.length} shown
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => { setImportError(""); setImportFile(null); setImportUrl(""); setImportCrawl(false); setShowImportModal(true); }}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold"
                        style={{ background: "#0f172a", color: "#f0d080" }}>
                        <Upload size={14} /> Import File / Website
                      </button>
                      <button onClick={openAddFaq}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold"
                        style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a", boxShadow: "0 2px 8px rgba(201,168,76,0.3)" }}>
                        <Plus size={14} /> Add FAQ
                      </button>
                    </div>
                  </div>

                  {/* Filters */}
                  <div className="flex gap-3 mb-4 flex-wrap">
                    <div className="relative flex-1 min-w-48">
                      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#94a3b8" }} />
                      <input value={faqSearch} onChange={e => setFaqSearch(e.target.value)}
                        placeholder="Search FAQs..."
                        style={{ ...inputStyle, paddingLeft: "36px" }}
                        onFocus={e => e.target.style.borderColor = "#c9a84c"}
                        onBlur={e => e.target.style.borderColor = "#e2e8f0"} />
                    </div>
                    <select value={faqCategory} onChange={e => setFaqCategory(e.target.value)}
                      style={{ ...inputStyle, width: "auto", minWidth: "160px" }}>
                      <option value="all">All Categories</option>
                      {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </div>

                  {/* FAQ list */}
                  {filteredFaqs.length > 0 ? (
                    <div className="space-y-2">
                      {filteredFaqs.map(faq => {
                        const cat = CATEGORIES.find(c => c.id === faq.categoryId);
                        return (
                          <div key={faq._id} className="flex items-start gap-3 p-4 rounded-xl group"
                            style={{ background: "#f8fafc", border: "1px solid #f1f5f9" }}>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold mb-1" style={{ color: "#0f172a" }}>
                                {faq.question}
                              </p>
                              <p className="text-xs mb-2 line-clamp-2" style={{ color: "#64748b" }}>
                                {faq.answer.slice(0, 120)}…
                              </p>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs px-2 py-0.5 rounded-full"
                                  style={{ background: `${cat?.color ?? "#64748b"}15`, color: cat?.color ?? "#64748b" }}>
                                  {cat?.label ?? faq.categoryId}
                                </span>
                                <span className="text-xs" style={{ color: "#94a3b8" }}>{faq.viewCount} views</span>
                                <span className="text-xs flex items-center gap-1" style={{ color: "#22c55e" }}>
                                  <ThumbsUp size={9} /> {faq.helpfulCount}
                                </span>
                                <span className="text-xs flex items-center gap-1" style={{ color: "#ef4444" }}>
                                  <ThumbsDown size={9} /> {faq.notHelpfulCount}
                                </span>
                                {!faq.isActive && (
                                  <span className="text-xs px-2 py-0.5 rounded-full"
                                    style={{ background: "#fef2f2", color: "#ef4444" }}>Inactive</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => openEditFaq(faq)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                                style={{ background: "#f1f5f9", color: "#475569" }}>
                                <Edit2 size={11} /> Edit
                              </button>
                              <button onClick={() => setDeleteConfirm(`faq-${faq._id}`)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                                style={{ background: "#fef2f2", color: "#ef4444" }}>
                                <Trash2 size={11} /> Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-10">
                      <BookOpen size={32} className="mx-auto mb-3" style={{ color: "#e2e8f0" }} />
                      <p className="text-sm font-semibold mb-1" style={{ color: "#0f172a" }}>No FAQs found</p>
                      <p className="text-xs mb-4" style={{ color: "#94a3b8" }}>
                        {faqSearch || faqCategory !== "all"
                          ? "Try adjusting your filters"
                          : "Add your first FAQ to get started"}
                      </p>
                      {!faqSearch && faqCategory === "all" && (
                        <button onClick={openAddFaq}
                          className="px-4 py-2 rounded-xl text-sm font-semibold"
                          style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}>
                          Add First FAQ
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── ESCALATIONS ──────────────────────────────────────────── */}
            {activeTab === "escalations" && (
              <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                  <div>
                    <h2 className="font-bold text-base" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
                      Escalated Cases
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>
                      Questions the chatbot could not resolve. Staff are emailed when a case is created.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {(["all", "open", "in_progress", "resolved"] as const).map(f => (
                      <button key={f} onClick={() => setEscFilter(f)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                        style={{
                          background: escFilter === f ? "#0f172a" : "#f1f5f9",
                          color: escFilter === f ? "#f0d080" : "#64748b",
                        }}>
                        {f === "all" ? "All" : ESCALATION_STATUS_STYLE[f].label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredEscalations.length === 0 ? (
                  <div className="text-center py-12 text-sm" style={{ color: "#94a3b8" }}>
                    No escalated cases here. 🎉
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredEscalations.map(esc => {
                      const st = ESCALATION_STATUS_STYLE[esc.status];
                      return (
                        <div key={esc._id} className="p-4 rounded-xl flex items-start gap-4"
                          style={{
                            border: "1px solid #e2e8f0",
                            borderLeft: `4px solid ${esc.priority === "high" ? "#ef4444" : "#c9a84c"}`,
                          }}>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className="text-xs font-mono font-bold" style={{ color: "#475569" }}>#{esc.ref}</span>
                              {esc.priority === "high" && (
                                <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
                                  style={{ background: "#fef2f2", color: "#dc2626" }}>🚨 High priority</span>
                              )}
                              <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
                                style={{ background: st.bg, color: st.fg }}>{st.label}</span>
                              <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
                                style={{ background: "#eff6ff", color: "#2563eb" }}>
                                → {DEPARTMENT_LABEL[esc.department ?? "general"]}
                              </span>
                              <span className="text-xs" style={{ color: "#94a3b8" }}>
                                {ESCALATION_REASON_LABEL[esc.reason] ?? esc.reason}
                              </span>
                            </div>
                            <p className="text-sm font-medium line-clamp-2" style={{ color: "#0f172a" }}>{esc.question}</p>
                            <p className="text-xs mt-1" style={{ color: "#94a3b8" }}>
                              {esc.studentName} · {esc.studentEmail} · {new Date(esc.createdAt).toLocaleString()}
                              {" · "}email {esc.emailStatus}
                            </p>
                          </div>
                          <button onClick={() => openEscalation(esc)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0"
                            style={{ background: "rgba(201,168,76,0.15)", color: "#92711f" }}>
                            {esc.status === "resolved" ? "View" : "Respond"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── REPORTS ──────────────────────────────────────────────── */}
            {activeTab === "reports" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { title: "User Activity", desc: "Total registrations and active users", icon: Users, color: "#3b82f6", value: stats?.totalUsers ?? 0, label: "Total Users" },
                    { title: "Query Analysis", desc: "Questions asked by students", icon: MessageSquare, color: "#c9a84c", value: stats?.totalMessages ?? 0, label: "Total Messages" },
                    { title: "Feedback Report", desc: "Student ratings and satisfaction", icon: ThumbsUp, color: "#22c55e", value: stats?.totalFeedback ?? 0, label: "Total Feedback" },
                    { title: "Session Report", desc: "Active chat sessions", icon: TrendingUp, color: "#8b5cf6", value: stats?.totalConversations ?? 0, label: "Conversations" },
                  ].map(r => (
                    <div key={r.title} className="rounded-2xl p-5"
                      style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                      <div className="flex items-start gap-3 mb-4">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{ background: `${r.color}15` }}>
                          <r.icon size={18} style={{ color: r.color }} />
                        </div>
                        <div>
                          <h3 className="font-bold text-sm" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
                            {r.title}
                          </h3>
                          <p className="text-xs" style={{ color: "#94a3b8" }}>{r.desc}</p>
                        </div>
                      </div>
                      <div className="text-3xl font-bold mb-1" style={{ color: r.color, fontFamily: "'Playfair Display', serif" }}>
                        {r.value}
                      </div>
                      <div className="text-xs" style={{ color: "#94a3b8" }}>{r.label}</div>
                    </div>
                  ))}
                </div>

                {/* Category breakdown */}
                <div className="rounded-2xl p-5" style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                  <h2 className="font-bold text-base mb-4" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
                    FAQs by Category
                  </h2>
                  <div className="space-y-3">
                    {CATEGORIES.map(cat => {
                      const count = faqs.filter(f => f.categoryId === cat.id).length;
                      const totalViews = faqs.filter(f => f.categoryId === cat.id).reduce((s, f) => s + f.viewCount, 0);
                      const pct = faqs.length > 0 ? Math.round((count / faqs.length) * 100) : 0;
                      return (
                        <div key={cat.id} className="flex items-center gap-3">
                          <span className="text-xs font-semibold w-28 shrink-0" style={{ color: "#475569" }}>
                            {cat.label}
                          </span>
                          <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f1f5f9" }}>
                            <div className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${pct}%`, background: cat.color }} />
                          </div>
                          <span className="text-xs w-16 text-right shrink-0" style={{ color: "#94a3b8" }}>
                            {count} FAQs
                          </span>
                          <span className="text-xs w-20 text-right shrink-0" style={{ color: "#94a3b8" }}>
                            {totalViews} views
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

          </div>
        )}
      </main>
    </div>
  );
}
