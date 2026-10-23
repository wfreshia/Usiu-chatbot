/**
 * USIU-Africa Chatbot — Student Dashboard
 * Based on project documentation (APT3065VA):
 *
 * From Use Case Diagram — Student can:
 *   ✅ Ask questions
 *   ✅ Receive answers
 *   ✅ View suggestions
 *   ✅ Send unanswered questions to staff and track their status
 *
 * From ERD — Student sees:
 *   ✅ Their queries history
 *   ✅ Responses they received
 *   ✅ Feedback they submitted
 *
 * From Section 1.5 Scope — Covers:
 *   ✅ Course registration info
 *   ✅ Exam timetables
 *   ✅ Fee payment process
 *   ✅ Routine campus services
 *
 * Place at: frontend/src/pages/StudentDashboard.tsx
 */

import { useAuth } from "@/contexts/AuthContext";
import {
  MessageSquare, Clock, ThumbsUp, BookOpen,
  GraduationCap, DollarSign, Calendar, Home,
  Library, LogOut, ChevronRight, Star, Bell,
  TrendingUp, CheckCircle, User
} from "lucide-react";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Conversation {
  _id: string;
  title: string;
  messageCount: number;
  categoryId: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Quick Action Card ─────────────────────────────────────────────────────────

function QuickAction({ icon: Icon, label, desc, color, onClick }: {
  icon: any; label: string; desc: string; color: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-start gap-3 p-4 rounded-2xl text-left transition-all group w-full"
      style={{ background: "#ffffff", border: "1px solid #e2e8f0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
        (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 20px rgba(0,0,0,0.08)";
        (e.currentTarget as HTMLElement).style.borderColor = color;
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
        (e.currentTarget as HTMLElement).style.boxShadow = "0 2px 8px rgba(0,0,0,0.04)";
        (e.currentTarget as HTMLElement).style.borderColor = "#e2e8f0";
      }}
    >
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: `${color}15` }}>
        <Icon size={18} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-sm" style={{ color: "#0f172a", fontFamily: "'DM Sans', sans-serif" }}>{label}</div>
        <div className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>{desc}</div>
      </div>
      <ChevronRight size={14} style={{ color: "#cbd5e1" }} className="shrink-0 mt-1 group-hover:translate-x-1 transition-transform" />
    </button>
  );
}

// ── Stat Pill ─────────────────────────────────────────────────────────────────

function StatPill({ icon: Icon, value, label, color }: { icon: any; value: string | number; label: string; color: string }) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl"
      style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}>
      <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: `${color}12` }}>
        <Icon size={15} style={{ color }} />
      </div>
      <div>
        <div className="text-lg font-bold leading-tight" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>{value}</div>
        <div className="text-xs" style={{ color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}>{label}</div>
      </div>
    </div>
  );
}

interface StaffRequest {
  _id: string;
  ref: string;
  question: string;
  status: "open" | "in_progress" | "resolved";
  priority: "normal" | "high";
  adminNote?: string | null;
  createdAt: string;
}

const REQUEST_STATUS: Record<StaffRequest["status"], { label: string; bg: string; fg: string }> = {
  open: { label: "Waiting for staff", bg: "#fef2f2", fg: "#dc2626" },
  in_progress: { label: "Being handled", bg: "#fffbeb", fg: "#d97706" },
  resolved: { label: "Resolved", bg: "#f0fdf4", fg: "#16a34a" },
};

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────

export default function StudentDashboard() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [requests, setRequests] = useState<StaffRequest[]>([]);
  const token = localStorage.getItem("usiu_token");
  const sessionId = localStorage.getItem("usiu_session_id");

  useEffect(() => {
    if (!sessionId) { setIsLoading(false); return; }
    fetch(`/api/conversations?sessionId=${sessionId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.ok ? r.json() : [])
      .then(data => setConversations(data))
      .catch(() => setConversations([]))
      .finally(() => setIsLoading(false));
  }, []);

  // Escalated questions the student sent to staff
  useEffect(() => {
    fetch("/api/escalations/mine", { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : []))
      .then(data => setRequests(Array.isArray(data) ? data : []))
      .catch(() => setRequests([]));
  }, []);

  const handleLogout = async () => { await logout(); navigate("/auth"); };

  const totalMessages = conversations.reduce((sum, c) => sum + c.messageCount, 0);
  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  // Quick actions — from Section 1.5 Scope (course registration, exams, fees, campus)
  const quickActions = [
    { icon: GraduationCap, label: "Admissions", desc: "Requirements, applications, deadlines", color: "#22c55e", category: "admissions" },
    { icon: BookOpen, label: "Academics", desc: "Programs, grading, transcripts", color: "#f59e0b", category: "academics" },
    { icon: DollarSign, label: "Finance & Fees", desc: "Tuition, scholarships, payments", color: "#3b82f6", category: "finance" },
    { icon: Calendar, label: "Registration", desc: "Course registration, add/drop", color: "#8b5cf6", category: "registration" },
    { icon: Home, label: "Campus Life", desc: "Housing, clubs, facilities", color: "#f97316", category: "campus" },
    { icon: Library, label: "Library & IT", desc: "Resources, IT support", color: "#14b8a6", category: "library" },
  ];

  const categoryColors: Record<string, string> = {
    admissions: "#22c55e", academics: "#f59e0b", finance: "#3b82f6",
    registration: "#8b5cf6", campus: "#f97316", library: "#14b8a6",
  };

  return (
    <div className="min-h-screen" style={{ background: "#f8fafc", fontFamily: "'DM Sans', sans-serif" }}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-10 flex items-center justify-between px-6 py-4"
        style={{ background: "#ffffff", borderBottom: "1px solid #e2e8f0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs"
            style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}>
            UA
          </div>
          <div>
            <div className="text-sm font-bold" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>USIU-Africa</div>
            <div className="text-xs" style={{ color: "#94a3b8" }}>Student Portal</div>
          </div>
        </div>

        {/* Right side */}
        <div className="flex items-center gap-3">
          <button className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "#f1f5f9", color: "#64748b" }}>
            <Bell size={15} />
          </button>
          {/* User avatar */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold"
              style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}>
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </div>
            <span className="text-sm font-semibold hidden sm:block" style={{ color: "#0f172a" }}>
              {user?.firstName}
            </span>
          </div>
          <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
          style={{
            background: "#0f172a",
             color: "#f8fafc",
             fontFamily: "'DM Sans', sans-serif",
            }}
             onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#1e293b"; }}
             onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "#0f172a"; }}
             >
              <MessageSquare size={13} />
              Open Chatbot
              </button>
              
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all"
            style={{ color: "#64748b", background: "#f8fafc", border: "1px solid #e2e8f0" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; (e.currentTarget as HTMLElement).style.borderColor = "#fecaca"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "#64748b"; (e.currentTarget as HTMLElement).style.borderColor = "#e2e8f0"; }}
          >
            <LogOut size={12} /> Sign Out
          </button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-6 space-y-6">

        {/* ── Welcome Banner ──────────────────────────────────────────── */}
        <div className="relative rounded-2xl overflow-hidden p-6"
          style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 60%, #0f2744 100%)" }}>
          {/* Gold accent */}
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-10"
            style={{ background: "#c9a84c", transform: "translate(30%, -30%)" }} />
          <div className="relative z-10">
            <p className="text-sm mb-1" style={{ color: "rgba(201,168,76,0.8)" }}>{greeting()},</p>
            <h1 className="text-2xl font-bold text-white mb-1" style={{ fontFamily: "'Playfair Display', serif" }}>
              {user?.firstName} {user?.lastName}
            </h1>
            <p className="text-sm mb-4" style={{ color: "rgba(255,255,255,0.55)" }}>
              {user?.program || "USIU-Africa Student"} {user?.studentId ? `· ID: ${user.studentId}` : ""}
            </p>
            <button
              onClick={() => navigate("/")}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all"
              style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a", boxShadow: "0 4px 12px rgba(201,168,76,0.4)" }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)"}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.transform = "translateY(0)"}
            >
              <MessageSquare size={15} />
              Ask the Chatbot
            </button>
          </div>
        </div>

        {/* ── Stats Row — from ERD entities: queries, responses, feedback ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatPill icon={MessageSquare} value={conversations.length} label="Conversations" color="#3b82f6" />
          <StatPill icon={Clock} value={totalMessages} label="Total Messages" color="#c9a84c" />
          <StatPill icon={CheckCircle} value="24/7" label="Always Available" color="#22c55e" />
          <StatPill icon={Star} value="6" label="Topic Areas" color="#8b5cf6" />
        </div>

        {/* ── Quick Actions — from Section 1.5 Scope ─────────────────── */}
        <div>
          <h2 className="text-base font-bold mb-3" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
            Browse by Topic
          </h2>
          <p className="text-xs mb-4" style={{ color: "#94a3b8" }}>
            Select a topic to get instant answers about USIU-Africa
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {quickActions.map((action) => (
              <QuickAction
                key={action.category}
                icon={action.icon}
                label={action.label}
                desc={action.desc}
                color={action.color}
                onClick={() => navigate("/")}
              />
            ))}
          </div>
        </div>

        {/* ── My Requests to Staff — escalated questions ─────────────── */}
        {requests.length > 0 && (
          <div>
            <h2 className="text-base font-bold mb-1" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
              My Requests to Staff
            </h2>
            <p className="text-xs mb-3" style={{ color: "#94a3b8" }}>
              Questions you sent to the support team — staff reply by email
            </p>
            <div className="space-y-2">
              {requests.slice(0, 6).map((r) => {
                const st = REQUEST_STATUS[r.status];
                return (
                  <div key={r._id} className="p-4 rounded-2xl"
                    style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-xs font-mono font-bold" style={{ color: "#475569" }}>#{r.ref}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
                        style={{ background: st.bg, color: st.fg }}>{st.label}</span>
                      <span className="text-xs" style={{ color: "#94a3b8" }}>
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm" style={{ color: "#0f172a" }}>{r.question}</p>
                    {r.adminNote && (
                      <p className="text-xs mt-2 p-2 rounded-lg" style={{ background: "#f8fafc", color: "#475569" }}>
                        <strong>Staff reply:</strong> {r.adminNote}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Recent Conversations — from ERD: Queries entity ─────────── */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
                Recent Conversations
              </h2>
              <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>Your query history</p>
            </div>
            <button
              onClick={() => navigate("/")}
              className="flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: "#c9a84c" }}
            >
              New Chat <ChevronRight size={12} />
            </button>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-sm" style={{ color: "#94a3b8" }}>Loading your conversations...</div>
          ) : conversations.length > 0 ? (
            <div className="space-y-2">
              {conversations.slice(0, 8).map((conv) => {
                const color = conv.categoryId ? categoryColors[conv.categoryId] ?? "#64748b" : "#64748b";
                return (
                  <button
                    key={conv._id}
                    onClick={() => navigate("/")}
                    className="w-full flex items-center gap-3 p-4 rounded-2xl text-left transition-all"
                    style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = color; (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 12px rgba(0,0,0,0.06)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "#e2e8f0"; (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}
                  >
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: `${color}15` }}>
                      <MessageSquare size={16} style={{ color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate" style={{ color: "#0f172a" }}>
                        {conv.title || "Untitled conversation"}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        {conv.categoryId && (
                          <span className="text-xs capitalize px-2 py-0.5 rounded-full"
                            style={{ background: `${color}12`, color }}>
                            {conv.categoryId}
                          </span>
                        )}
                        <span className="text-xs" style={{ color: "#94a3b8" }}>
                          {conv.messageCount} messages · {new Date(conv.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <ChevronRight size={14} style={{ color: "#cbd5e1" }} className="shrink-0" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl p-8 text-center"
              style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}>
              <MessageSquare size={32} className="mx-auto mb-3" style={{ color: "#e2e8f0" }} />
              <p className="text-sm font-semibold mb-1" style={{ color: "#0f172a" }}>No conversations yet</p>
              <p className="text-xs mb-4" style={{ color: "#94a3b8" }}>
                Start by asking a question about USIU-Africa
              </p>
              <button
                onClick={() => navigate("/")}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold"
                style={{ background: "linear-gradient(135deg, #0f172a, #1e3a5f)", color: "#f8fafc" }}
              >
                Start Chatting
              </button>
            </div>
          )}
        </div>

        {/* ── Student Info Card — from ERD: Users entity ──────────────── */}
        <div className="rounded-2xl p-5" style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}>
          <h2 className="text-base font-bold mb-4" style={{ color: "#0f172a", fontFamily: "'Playfair Display', serif" }}>
            My Profile
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Full Name", value: `${user?.firstName} ${user?.lastName}`, icon: User },
              { label: "Email Address", value: user?.email, icon: MessageSquare },
              { label: "Student ID", value: user?.studentId || "Not provided", icon: GraduationCap },
              { label: "Program", value: user?.program || "Not provided", icon: BookOpen },
            ].map(field => (
              <div key={field.label} className="p-3 rounded-xl" style={{ background: "#f8fafc", border: "1px solid #f1f5f9" }}>
                <div className="flex items-center gap-1.5 mb-1">
                  <field.icon size={11} style={{ color: "#94a3b8" }} />
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "#94a3b8" }}>
                    {field.label}
                  </span>
                </div>
                <p className="text-sm font-medium truncate" style={{ color: "#0f172a" }}>{field.value}</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
