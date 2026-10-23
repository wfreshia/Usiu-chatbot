// ── ChatSidebar component: Displays categories and quick links in a responsive sidebar

import { CATEGORIES } from "@/lib/chatbot-knowledge";
import { BookOpen, ExternalLink, GraduationCap, HelpCircle, X } from "lucide-react";

interface ChatSidebarProps {
  selectedCategory: string | null;
  onCategorySelect: (categoryId: string | null) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function ChatSidebar({
  selectedCategory,
  onCategorySelect,
  isOpen,
  onClose,
}: ChatSidebarProps) {
  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-20 lg:hidden"
          style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(2px)" }}
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full z-30 w-72 flex flex-col
          transition-transform duration-300 ease-in-out
          lg:relative lg:translate-x-0 lg:z-auto
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
        style={{ background: "#0f172a", borderRight: "1px solid rgba(255,255,255,0.06)" }}
      >

        {/* ── Brand header ───────────────────────────────────────────────── */}
        <div
          className="px-5 pt-6 pb-5"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              {/* Logo mark */}
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0"
                style={{
                  background: "linear-gradient(135deg, #c9a84c, #f0d080)",
                  color: "#0f172a",
                  fontFamily: "'DM Sans', sans-serif",
                  letterSpacing: "0.05em",
                }}
              >
                UA
              </div>
              <div>
                <div
                  className="text-sm font-bold leading-tight"
                  style={{
                    color: "#f8fafc",
                    fontFamily: "'Playfair Display', serif",
                  }}
                >
                  USIU-Africa
                </div>
                <div
                  className="text-xs mt-0.5"
                  style={{ color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}
                >
                  Student Assistant
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
              style={{ color: "#94a3b8" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.08)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <X size={15} />
            </button>
          </div>

          {/* Status badge */}
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-lg"
            style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}
          >
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: "#22c55e" }} />
            <span
              className="text-xs font-medium"
              style={{ color: "#86efac", fontFamily: "'DM Sans', sans-serif" }}
            >
              Online · Always available 24/7
            </span>
          </div>
        </div>

        {/* ── Navigation ─────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div
            className="text-xs font-bold uppercase tracking-widest mb-3 px-2"
            style={{ color: "#475569", fontFamily: "'DM Sans', sans-serif", letterSpacing: "0.12em" }}
          >
            Topics
          </div>

          {/* All Topics */}
          <button
            onClick={() => onCategorySelect(null)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 text-left mb-1"
            style={{
              background: selectedCategory === null ? "rgba(201,168,76,0.15)" : "transparent",
              borderLeft: selectedCategory === null ? "3px solid #c9a84c" : "3px solid transparent",
              color: selectedCategory === null ? "#f0d080" : "#94a3b8",
              fontFamily: "'DM Sans', sans-serif",
            }}
            onMouseEnter={(e) => {
              if (selectedCategory !== null) {
                (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)";
                (e.currentTarget as HTMLElement).style.color = "#cbd5e1";
              }
            }}
            onMouseLeave={(e) => {
              if (selectedCategory !== null) {
                (e.currentTarget as HTMLElement).style.background = "transparent";
                (e.currentTarget as HTMLElement).style.color = "#94a3b8";
              }
            }}
          >
            <HelpCircle size={15} className="shrink-0" />
            <span>All Topics</span>
          </button>

          {/* Category buttons */}
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => onCategorySelect(cat.id)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 text-left mb-0.5"
                style={{
                  background: isActive ? "rgba(201,168,76,0.15)" : "transparent",
                  borderLeft: isActive ? "3px solid #c9a84c" : "3px solid transparent",
                  color: isActive ? "#f0d080" : "#94a3b8",
                  fontFamily: "'DM Sans', sans-serif",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)";
                    (e.currentTarget as HTMLElement).style.color = "#cbd5e1";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    (e.currentTarget as HTMLElement).style.background = "transparent";
                    (e.currentTarget as HTMLElement).style.color = "#94a3b8";
                  }
                }}
              >
                <span className="text-base shrink-0">{cat.icon}</span>
                <div className="flex flex-col items-start min-w-0">
                  <span className="leading-tight truncate w-full">{cat.label}</span>
                  <span
                    className="text-xs leading-tight truncate w-full mt-0.5"
                    style={{ color: isActive ? "rgba(240,208,128,0.6)" : "#475569", fontWeight: 400 }}
                  >
                    {cat.description}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* ── Quick links ─────────────────────────────────────────────────── */}
        <div
          className="px-3 py-4"
          style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}
        >
          <div
            className="text-xs font-bold uppercase tracking-widest mb-3 px-2"
            style={{ color: "#475569", fontFamily: "'DM Sans', sans-serif", letterSpacing: "0.12em" }}
          >
            Quick Links
          </div>
          {[
            { label: "USIU Website", href: "https://usiu.ac.ke", icon: ExternalLink },
            { label: "Student Portal", href: "https://my.usiu.ac.ke", icon: GraduationCap },
            { label: "Library Portal", href: "https://library.usiu.ac.ke", icon: BookOpen },
          ].map(({ label, href, icon: Icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-all duration-150 mb-0.5"
              style={{ color: "#64748b", fontFamily: "'DM Sans', sans-serif" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)";
                (e.currentTarget as HTMLElement).style.color = "#c9a84c";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = "transparent";
                (e.currentTarget as HTMLElement).style.color = "#64748b";
              }}
            >
              <Icon size={13} className="shrink-0" />
              {label}
            </a>
          ))}
        </div>
      </aside>
    </>
  );
}
