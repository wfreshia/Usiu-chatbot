import { useAuth } from "@/contexts/AuthContext";
import { LogOut, User, ChevronDown,Shield } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";

export function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [, navigate] = useLocation();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!user) return null;

  const initials = `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate("/auth");
  };

  return (
    <div className="relative" ref={menuRef}>
      {/* Trigger */}
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-all duration-150"
        style={{ background: open ? "#f1f5f9" : "transparent" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f1f5f9"; }}
        onMouseLeave={(e) => {
          if (!open) (e.currentTarget as HTMLElement).style.background = "transparent";
        }}
      >
        {/* Avatar */}
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
          style={{
            background: "linear-gradient(135deg, #c9a84c, #f0d080)",
            color: "#0f172a",
            fontFamily: "'DM Sans', sans-serif",
          }}
        >
          {initials}
        </div>
        {/* Name */}
        <span
          className="hidden sm:block text-xs font-semibold max-w-24 truncate"
          style={{ color: "#0f172a", fontFamily: "'DM Sans', sans-serif" }}
        >
          {user.firstName}
        </span>
        <ChevronDown
          size={12}
          style={{
            color: "#64748b",
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s",
          }}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-56 rounded-xl py-1 z-50"
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
          }}
        >
          {/* User info */}
          <div
            className="px-4 py-3 border-b"
            style={{ borderColor: "#f1f5f9" }}
          >
            <div
              className="font-semibold text-sm truncate"
              style={{ color: "#0f172a", fontFamily: "'DM Sans', sans-serif" }}
            >
              {user.firstName} {user.lastName}
            </div>
            <div
              className="text-xs truncate mt-0.5"
              style={{ color: "#64748b", fontFamily: "'DM Sans', sans-serif" }}
            >
              {user.email}
            </div>
            <div className="mt-2">
            <span
              className="text-xs px-2 py-0.5 rounded-full font-semibold inline-flex items-center gap-1"
              style={{
                background: user.role === "admin"
                  ? "rgba(139,92,246,0.12)"
                  : "rgba(34,197,94,0.12)",
                color: user.role === "admin" ? "#7c3aed" : "#16a34a",
              }}
            >
              {user.role === "admin" ? <Shield size={10} /> : null}
              {user.role === "admin" ? "Administrator" : "Student"}
            </span>
          </div>
            {user.studentId && (
              <div
                className="text-xs mt-1 px-2 py-0.5 rounded-full inline-block"
                style={{
                  background: "rgba(201,168,76,0.1)",
                  border: "1px solid rgba(201,168,76,0.3)",
                  color: "#92711f",
                  fontFamily: "'DM Sans', sans-serif",
                }}
              >
                ID: {user.studentId}
              </div>
            )}
          </div>

          {/* Menu items */}
          <div className="py-1">
            <button
            onClick={() => {
              setOpen(false);
              navigate(user.role === "admin" ? "/admin" : "/dashboard");
            }}
            className="w-full flex items-center gap-2.5 px-4 py-2 text-sm transition-colors text-left"
            style={{ color: "#475569", fontFamily: "'DM Sans', sans-serif" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f8fafc"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            {user.role === "admin" ? <Shield size={14} /> : <User size={14} />}
            {user.role === "admin" ? "Admin Dashboard" : "My Dashboard"}
          </button>

            <div className="mx-3 my-1 h-px" style={{ background: "#f1f5f9" }} />

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-sm transition-colors text-left"
              style={{ color: "#ef4444", fontFamily: "'DM Sans', sans-serif" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#fef2f2"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
