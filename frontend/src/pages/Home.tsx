// ── Home page: Main chat interface with sidebar, header, and chat body
import { ChatInput } from "@/components/ChatInput";
import { ChatMessage, TypingIndicator } from "@/components/ChatMessage";
import { ChatSidebar } from "@/components/ChatSidebar";
import { WelcomeScreen } from "@/components/WelcomeScreen";
import { CATEGORIES, SUGGESTIONS } from "@/lib/chatbot-knowledge";
import { Menu, Plus, Trash2 } from "lucide-react";
import { UserMenu } from "@/components/UserMenu";
import { nanoid } from "nanoid";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "wouter";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  serverMessageId?: string;
  faqId?: string | null;
  sourceQuestion?: string;   // the student question that produced this reply
  canEscalate?: boolean;     // show the "Send this to staff" button
  escalated?: boolean;       // already sent to staff
}

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem("usiu_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function getSessionId(): string {
  let id = localStorage.getItem("usiu_session_id");
  if (!id) { id = nanoid(); localStorage.setItem("usiu_session_id", id); }
  return id;
}

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "assistant",
  content:
    "Hello! I'm your USIU-Africa Student Assistant. I'm here to help you with information about admissions, academic programs, fees, registration, campus life, and more.\n\nWhat would you like to know today?",
  timestamp: new Date(),
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [feedbackSent, setFeedbackSent] = useState<Set<string>>(new Set());

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const sessionId = getSessionId();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = async (text: string) => {
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: "user", content: text, timestamp: new Date() },
    ]);
    setIsLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          message: text,
          conversationId,
          categoryId: selectedCategory ?? undefined,
          sessionId,
        }),
      });
      if (!res.ok) throw new Error(`API ${res.status}`);
      const data = await res.json();
      if (!conversationId) setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: data.content,
          timestamp: new Date(),
          serverMessageId: data.assistantMessageId,
          faqId: data.faqId,
          sourceQuestion: text,
          canEscalate: Boolean(data.canEscalate),
          escalated: Boolean(data.escalation),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: "I'm sorry, I encountered a technical issue. Please try again or contact USIU-Africa at **+254 730 116 000**.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFeedback = async (msg: Message, type: "positive" | "negative") => {
    if (!msg.serverMessageId || feedbackSent.has(msg.serverMessageId)) return;
    setFeedbackSent((prev) => new Set(prev).add(msg.serverMessageId!));
    if (type === "negative" && msg.sourceQuestion && !msg.escalated) {
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, canEscalate: true } : m)));
    }
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId: msg.serverMessageId, faqId: msg.faqId ?? undefined, type }),
      });
    } catch { /* silent */ }
  };

  const handleEscalate = async (msg: Message) => {
    if (!msg.sourceQuestion || msg.escalated) return;
    // Mark immediately so the button cannot be double-clicked.
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, escalated: true } : m)));
    try {
      const res = await fetch("/api/escalations", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          question: msg.sourceQuestion,
          conversationId,
          categoryId: selectedCategory ?? undefined,
          reason: msg.faqId ? "negative_feedback" : "no_answer",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `API ${res.status}`);
      setMessages((prev) => [
        ...prev,
        {
          id: `escalation-${Date.now()}`,
          role: "assistant",
          content:
            `✅ I've sent your question to the **USIU-Africa student support team**.\n\n` +
            `Reference: **#${data.ref}**\nA staff member will contact you at **${user?.email}**.`,
          timestamp: new Date(),
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev.map((m) => (m.id === msg.id ? { ...m, escalated: false } : m)),
        {
          id: `escalation-error-${Date.now()}`,
          role: "assistant",
          content:
            (err instanceof Error && err.message ? err.message + " " : "") +
            "I couldn't reach staff just now. Please try again or call **+254 730 116 000**.",
          timestamp: new Date(),
        },
      ]);
    }
  };

  const handleCategorySelect = (categoryId: string | null) => {
    setSelectedCategory(categoryId);
    setSidebarOpen(false);
    if (categoryId) {
      const cat = CATEGORIES.find((c) => c.id === categoryId);
      if (cat) handleSend(`Tell me about ${cat.label.toLowerCase()} at USIU-Africa`);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setSelectedCategory(null);
    setConversationId(undefined);
  };

  const isEmptyChat = messages.length === 0;
  const activeCategoryLabel = selectedCategory
    ? CATEGORIES.find((c) => c.id === selectedCategory)?.label
    : null;

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "#f8fafc" }}>
      <ChatSidebar
        selectedCategory={selectedCategory}
        onCategorySelect={handleCategorySelect}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full">

        {/* ── Header ────────────────────────────────────────────────────── */}
        <header
          className="flex items-center gap-3 px-4 py-3 shrink-0"
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e2e8f0",
            boxShadow: "0 1px 8px rgba(0,0,0,0.04)",
          }}
        >
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center transition-colors"
            style={{ color: "#475569" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f1f5f9"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            <Menu size={18} />
          </button>

          {/* Brand mark — visible on desktop */}
          <div
            className="hidden lg:flex w-9 h-9 rounded-xl items-center justify-center font-bold text-xs shrink-0"
            style={{
              background: "linear-gradient(135deg, #c9a84c, #f0d080)",
              color: "#0f172a",
              fontFamily: "'DM Sans', sans-serif",
            }}
          >
            UA
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                className="text-sm font-bold leading-tight"
                style={{
                  fontFamily: "'Playfair Display', serif",
                  color: "#0f172a",
                }}
              >
                USIU-Africa Student Assistant
              </h2>
              {/* Active category pill */}
              {activeCategoryLabel && (
                <button
                  onClick={() => setSelectedCategory(null)}
                  className="flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full font-medium transition-all"
                  style={{
                    background: "rgba(201,168,76,0.12)",
                    border: "1px solid rgba(201,168,76,0.35)",
                    color: "#92711f",
                    fontFamily: "'DM Sans', sans-serif",
                  }}
                >
                  {activeCategoryLabel} ×
                </button>
              )}
            </div>
            <p
              className="text-xs mt-0.5"
              style={{ color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}
            >
              {isLoading ? (
                <span className="flex items-center gap-1.5">
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full animate-pulse"
                    style={{ background: "#c9a84c" }}
                  />
                  Searching knowledge base…
                </span>
              ) : (
                "Always here to help · 24/7"
              )}
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                onClick={handleClear}
                className="w-8 h-8 rounded-xl flex items-center justify-center transition-colors"
                title="Clear conversation"
                style={{ color: "#94a3b8" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#fee2e2"; (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#94a3b8"; }}
              >
                <Trash2 size={15} />
              </button>
            )}

            {/* Dashboard button — changes based on role */}
            <button
              onClick={() => navigate(user?.role === "admin" ? "/admin" : "/dashboard")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
              style={{
                background: "rgba(201,168,76,0.12)",
                color: "#92711f",
                border: "1px solid rgba(201,168,76,0.25)",
                fontFamily: "'DM Sans', sans-serif",
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(201,168,76,0.2)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(201,168,76,0.12)"; }}
            >
              {user?.role === "admin" ? "🛡️ Admin" : "📊 Dashboard"}
            </button>

            <UserMenu />
          </div>
        </header>

        {/* ── Chat body ─────────────────────────────────────────────────── */}
        {isEmptyChat ? (
          <WelcomeScreen onCategorySelect={handleCategorySelect} />
        ) : (
          <div
            ref={chatContainerRef}
            className="flex-1 overflow-y-auto py-4 space-y-0.5"
            style={{ background: "#f8fafc" }}
          >
            <ChatMessage
              key={WELCOME_MESSAGE.id}
              role={WELCOME_MESSAGE.role}
              content={WELCOME_MESSAGE.content}
              timestamp={WELCOME_MESSAGE.timestamp}
            />

            {messages.map((msg) => (
              <div key={msg.id}>
                <ChatMessage role={msg.role} content={msg.content} timestamp={msg.timestamp} />

                {/* Feedback row */}
                {msg.role === "assistant" && msg.serverMessageId && (
                  <div className="flex items-center gap-2 px-14 pb-1">
                    {feedbackSent.has(msg.serverMessageId) ? (
                      <span
                        className="text-xs"
                        style={{ color: "#22c55e", fontFamily: "'DM Sans', sans-serif" }}
                      >
                        ✓ Thanks for your feedback!
                      </span>
                    ) : (
                      <>
                        <span
                          className="text-xs"
                          style={{ color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}
                        >
                          Was this helpful?
                        </span>
                        <button
                          onClick={() => handleFeedback(msg, "positive")}
                          className="text-xs px-2.5 py-1 rounded-lg border font-medium transition-all"
                          style={{
                            borderColor: "#bbf7d0",
                            color: "#16a34a",
                            background: "#f0fdf4",
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#dcfce7"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0fdf4"; }}
                        >
                          👍 Yes
                        </button>
                        <button
                          onClick={() => handleFeedback(msg, "negative")}
                          className="text-xs px-2.5 py-1 rounded-lg border font-medium transition-all"
                          style={{
                            borderColor: "#fecaca",
                            color: "#dc2626",
                            background: "#fef2f2",
                            fontFamily: "'DM Sans', sans-serif",
                          }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#fee2e2"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#fef2f2"; }}
                        >
                          👎 No
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Escalation: send an unanswered / unhelpful question to staff by email */}
                {msg.role === "assistant" && msg.canEscalate && !msg.escalated && (
                  <div className="px-14 pb-2 pt-1">
                    <button
                      onClick={() => handleEscalate(msg)}
                      className="text-xs px-3 py-1.5 rounded-lg font-semibold transition-all"
                      style={{
                        background: "linear-gradient(135deg, #c9a84c, #f0d080)",
                        color: "#0f172a",
                        fontFamily: "'DM Sans', sans-serif",
                        boxShadow: "0 2px 8px rgba(201,168,76,0.3)",
                      }}
                    >
                      📨 Send this to staff
                    </button>
                  </div>
                )}
              </div>
            ))}

            {isLoading && <TypingIndicator />}
            <div ref={messagesEndRef} />
          </div>
        )}

        {/* ── Input ─────────────────────────────────────────────────────── */}
        <ChatInput
          onSend={handleSend}
          isLoading={isLoading}
          suggestions={SUGGESTIONS}
          showSuggestions={isEmptyChat || messages.length <= 2}
        />
      </div>
    </div>
  );
}

