import { useAuth } from "@/contexts/AuthContext";
import { Eye, EyeOff, GraduationCap, Loader2, Lock, Mail, User, IdCard, BookOpen } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";

const HERO_IMAGE ="";

const PROGRAMS = [
  "Bachelor of Science in Business Administration",
  "Bachelor of Commerce",
  "Bachelor of Science in Hospitality Management",
  "Bachelor of Science in Computer Science",
  "Bachelor of Science in Applied Computer Technology",
  "Bachelor of Business Information Technology",
  "Bachelor of Science in Management Information Technology",
  "Bachelor of Arts in Communication",
  "Bachelor of Arts in Psychology",
  "Bachelor of Arts in International Relations",
  "Bachelor of Pharmacy",
  "Bachelor of Laws (LLB)",
  "Master of Business Administration",
  "Other",
];

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "8+ characters", pass: password.length >= 8 },
    { label: "Uppercase letter", pass: /[A-Z]/.test(password) },
    { label: "Number", pass: /\d/.test(password) },
    { label: "Special character", pass: /[!@#$%^&*]/.test(password) },
  ];
  const score = checks.filter((c) => c.pass).length;
  const colors = ["#ef4444", "#f97316", "#eab308", "#22c55e"];
  const labels = ["Weak", "Fair", "Good", "Strong"];

  if (!password) return null;

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded-full transition-all duration-300"
            style={{ background: i < score ? colors[score - 1] : "#e2e8f0" }}
          />
        ))}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs" style={{ color: score > 0 ? colors[score - 1] : "#94a3b8" }}>
          {score > 0 ? labels[score - 1] : "Enter a password"}
        </span>
        <div className="flex gap-2">
          {checks.map((c) => (
            <span
              key={c.label}
              className="text-xs"
              style={{ color: c.pass ? "#22c55e" : "#cbd5e1" }}
              title={c.label}
            >
              ✓
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function InputField({
  label, icon: Icon, type = "text", value, onChange, placeholder, error, rightElement,
}: {
  label: string;
  icon: any;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  rightElement?: React.ReactNode;
}) {
  return (
    <div>
      <label
        className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
        style={{ color: "#475569", fontFamily: "'DM Sans', sans-serif", letterSpacing: "0.08em" }}
      >
        {label}
      </label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
          <Icon size={15} style={{ color: error ? "#ef4444" : "#94a3b8" }} />
        </div>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-9 pr-10 py-2.5 rounded-xl text-sm outline-none transition-all duration-200"
          style={{
            background: "#f8fafc",
            border: `1.5px solid ${error ? "#fca5a5" : "#e2e8f0"}`,
            color: "#0f172a",
            fontFamily: "'DM Sans', sans-serif",
          }}
          onFocus={(e) => {
            e.target.style.borderColor = error ? "#ef4444" : "#c9a84c";
            e.target.style.background = "#ffffff";
            e.target.style.boxShadow = `0 0 0 3px ${error ? "rgba(239,68,68,0.1)" : "rgba(201,168,76,0.1)"}`;
          }}
          onBlur={(e) => {
            e.target.style.borderColor = error ? "#fca5a5" : "#e2e8f0";
            e.target.style.background = "#f8fafc";
            e.target.style.boxShadow = "none";
          }}
        />
        {rightElement && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightElement}</div>
        )}
      </div>
      {error && (
        <p className="text-xs mt-1" style={{ color: "#ef4444", fontFamily: "'DM Sans', sans-serif" }}>
          {error}
        </p>
      )}
    </div>
  );
}

// ── LOGIN FORM ────────────────────────────────────────────────────────────────

function LoginForm({ onSwitch }: { onSwitch: () => void }) {
  const { login } = useAuth();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }
    setError("");
    setIsLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Login failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <InputField
        label="Email Address"
        icon={Mail}
        type="email"
        value={email}
        onChange={setEmail}
        placeholder="you@usiu.ac.ke"
      />
      <InputField
        label="Password"
        icon={Lock}
        type={showPassword ? "text" : "password"}
        value={password}
        onChange={setPassword}
        placeholder="Enter your password"
        rightElement={
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            style={{ color: "#94a3b8" }}
          >
            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        }
      />

      {error && (
        <div
          className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm"
          style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", fontFamily: "'DM Sans', sans-serif" }}
        >
          ⚠️ {error}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all duration-200"
        style={{
          background: isLoading ? "#94a3b8" : "linear-gradient(135deg, #0f172a, #1e3a5f)",
          color: "#f8fafc",
          fontFamily: "'DM Sans', sans-serif",
          boxShadow: isLoading ? "none" : "0 4px 14px rgba(15,23,42,0.25)",
        }}
        onMouseEnter={(e) => {
          if (!isLoading) (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
        }}
      >
        {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
        {isLoading ? "Signing in…" : "Sign In"}
      </button>

      <p className="text-center text-sm" style={{ color: "#64748b", fontFamily: "'DM Sans', sans-serif" }}>
        Don't have an account?{" "}
        <button onClick={onSwitch} className="font-semibold underline" style={{ color: "#c9a84c" }}>
          Create one
        </button>
      </p>
    </div>
  );
}

// ── REGISTER FORM ─────────────────────────────────────────────────────────────

function RegisterForm({ onSwitch }: { onSwitch: () => void }) {
  const { register } = useAuth();
  const [, navigate] = useLocation();

  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "",
    studentId: "", program: "", adminCode: "", password: "", confirmPassword: "",
  });
  const [showAdmin, setShowAdmin] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [globalError, setGlobalError] = useState("");

  const set = (field: string) => (value: string) => {
    setForm((p) => ({ ...p, [field]: value }));
    setErrors((p) => ({ ...p, [field]: "" }));
    setGlobalError("");
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.firstName.trim()) e.firstName = "First name is required";
    if (!form.lastName.trim()) e.lastName = "Last name is required";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Enter a valid email";
    if (!form.password) e.password = "Password is required";
    else if (form.password.length < 8) e.password = "Password must be at least 8 characters";
    if (!form.confirmPassword) e.confirmPassword = "Please confirm your password";
    else if (form.password !== form.confirmPassword) e.confirmPassword = "Passwords do not match";
    return e;
  };

  const handleSubmit = async () => {
    const e = validate();
    if (Object.keys(e).length > 0) { setErrors(e); return; }
    setGlobalError("");
    setIsLoading(true);
    try {
      // Send only the fields that were actually filled in
      await register({
        ...form,
        studentId: form.studentId.trim() || undefined,
        program: form.program || undefined,
        adminCode: showAdmin ? form.adminCode.trim() || undefined : undefined,
      });
      navigate("/");
    } catch (err: any) {
      setGlobalError(err.message || "Registration failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <InputField label="First Name" icon={User} value={form.firstName} onChange={set("firstName")} placeholder="John" error={errors.firstName} />
        <InputField label="Last Name" icon={User} value={form.lastName} onChange={set("lastName")} placeholder="Doe" error={errors.lastName} />
      </div>

      <InputField label="Email Address" icon={Mail} type="email" value={form.email} onChange={set("email")} placeholder="you@usiu.ac.ke" error={errors.email} />

      <div className="grid grid-cols-2 gap-3">
        <InputField label="Student ID (optional)" icon={IdCard} value={form.studentId} onChange={set("studentId")} placeholder="e.g. 651234" />
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "#475569", fontFamily: "'DM Sans', sans-serif", letterSpacing: "0.08em" }}>
            Program (optional)
          </label>
          <div className="relative">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <BookOpen size={15} style={{ color: "#94a3b8" }} />
            </div>
            <select
              value={form.program}
              onChange={(e) => set("program")(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none transition-all duration-200 appearance-none"
              style={{
                background: "#f8fafc",
                border: "1.5px solid #e2e8f0",
                color: form.program ? "#0f172a" : "#94a3b8",
                fontFamily: "'DM Sans', sans-serif",
              }}
            >
              <option value="">Select program</option>
              {PROGRAMS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div>
        <InputField
          label="Password"
          icon={Lock}
          type={showPassword ? "text" : "password"}
          value={form.password}
          onChange={set("password")}
          placeholder="Minimum 8 characters"
          error={errors.password}
          rightElement={
            <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ color: "#94a3b8" }}>
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          }
        />
        <PasswordStrength password={form.password} />
      </div>

      <InputField
        label="Confirm Password"
        icon={Lock}
        type={showConfirm ? "text" : "password"}
        value={form.confirmPassword}
        onChange={set("confirmPassword")}
        placeholder="Re-enter your password"
        error={errors.confirmPassword}
        rightElement={
          <button type="button" onClick={() => setShowConfirm(!showConfirm)} style={{ color: "#94a3b8" }}>
            {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        }
      />

      {/* Staff / admin sign-up: needs the access code from the system owner (ADMIN_SIGNUP_CODE in .env) */}
      <div>
        <button type="button" onClick={() => setShowAdmin(!showAdmin)}
          className="text-xs font-semibold underline" style={{ color: "#64748b", fontFamily: "'DM Sans', sans-serif" }}>
          {showAdmin ? "Hide staff / admin option" : "Registering as staff or administrator?"}
        </button>
        {showAdmin && (
          <div className="mt-2">
            <InputField label="Admin Access Code" icon={Lock} type="password" value={form.adminCode}
              onChange={set("adminCode")} placeholder="Provided by the system owner" />
          </div>
        )}
      </div>

      {globalError && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm"
          style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#dc2626", fontFamily: "'DM Sans', sans-serif" }}>
          ⚠️ {globalError}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all duration-200"
        style={{
          background: isLoading ? "#94a3b8" : "linear-gradient(135deg, #c9a84c, #f0d080)",
          color: isLoading ? "#f8fafc" : "#0f172a",
          fontFamily: "'DM Sans', sans-serif",
          boxShadow: isLoading ? "none" : "0 4px 14px rgba(201,168,76,0.35)",
        }}
        onMouseEnter={(e) => {
          if (!isLoading) (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
        }}
      >
        {isLoading ? <Loader2 size={16} className="animate-spin" /> : <GraduationCap size={16} />}
        {isLoading ? "Creating account…" : "Create Account"}
      </button>

      <p className="text-center text-sm" style={{ color: "#64748b", fontFamily: "'DM Sans', sans-serif" }}>
        Already have an account?{" "}
        <button onClick={onSwitch} className="font-semibold underline" style={{ color: "#c9a84c" }}>
          Sign in
        </button>
      </p>
    </div>
  );
}

// ── MAIN AUTH PAGE ────────────────────────────────────────────────────────────

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "register">("login");

  return (
    <div className="min-h-screen flex" style={{ fontFamily: "'DM Sans', sans-serif" }}>

      {/* ── Left panel ───────────────────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">

        {/* Dark navy gradient background — no image */}
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 40%, #0f2744 100%)",
          }}
        />

        {/* Gold accent line on the right edge */}
        <div
          className="absolute right-0 top-0 bottom-0 w-1"
          style={{ background: "linear-gradient(180deg, transparent, #c9a84c, transparent)" }}
        />

        {/* Content — logo, quote, stats all inside this div */}
        <div className="relative z-10 flex flex-col justify-between p-10 w-full">

          {/* Logo */}
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm"
              style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}
            >
              UA
            </div>
            <div>
              <div className="text-white font-bold text-sm" style={{ fontFamily: "'Playfair Display', serif" }}>
                USIU-Africa
              </div>
              <div className="text-xs" style={{ color: "#c9a84c" }}>Student Assistant</div>
            </div>
          </div>

          {/* Quote */}
          <div>
            <div className="w-12 h-1 rounded-full mb-6" style={{ background: "#c9a84c" }} />
            <blockquote
              className="text-3xl font-bold text-white leading-tight mb-4"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Your university journey starts with one question.
            </blockquote>
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.65)" }}>
              Get instant answers about admissions, courses, fees, campus life, and more — 24 hours a day, 7 days a week.
            </p>
          </div>

          {/* Stats — replaces the category pills */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { number: "16+", label: "FAQs" },
              { number: "24/7", label: "Available" },
              { number: "6", label: "Topics" },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <div
                  className="text-2xl font-bold"
                  style={{ color: "#c9a84c", fontFamily: "'Playfair Display', serif" }}
                >
                  {stat.number}
                </div>
                <div className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.5)" }}>
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

        </div>
      </div>

      {/* ── Right panel — form ────────────────────────────────────────────── */}
      <div
        className="flex-1 flex items-center justify-center p-6 overflow-y-auto"
        style={{ background: "#f8fafc" }}
      >
        <div className="w-full max-w-md">

          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-3 mb-8">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm"
              style={{ background: "linear-gradient(135deg, #c9a84c, #f0d080)", color: "#0f172a" }}
            >
              UA
            </div>
            <div>
              <div className="font-bold text-sm" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
                USIU-Africa
              </div>
              <div className="text-xs" style={{ color: "#94a3b8" }}>Student Assistant</div>
            </div>
          </div>

          {/* Card */}
          <div
            className="rounded-2xl p-8"
            style={{
              background: "#ffffff",
              boxShadow: "0 4px 40px rgba(0,0,0,0.08)",
              border: "1px solid #e2e8f0",
            }}
          >
            {/* Tab switcher */}
            <div className="flex rounded-xl p-1 mb-6" style={{ background: "#f1f5f9" }}>
              {(["login", "register"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setMode(tab)}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all duration-200 capitalize"
                  style={{
                    background: mode === tab ? "#ffffff" : "transparent",
                    color: mode === tab ? "#0f172a" : "#64748b",
                    fontFamily: "'DM Sans', sans-serif",
                    boxShadow: mode === tab ? "0 1px 6px rgba(0,0,0,0.08)" : "none",
                  }}
                >
                  {tab === "login" ? "Sign In" : "Register"}
                </button>
              ))}
            </div>

            {/* Heading */}
            <div className="mb-6">
              <h1
                className="text-2xl font-bold leading-tight"
                style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}
              >
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="text-sm mt-1" style={{ color: "#64748b" }}>
                {mode === "login"
                  ? "Sign in to access your USIU student assistant"
                  : "Join thousands of USIU-Africa students"}
              </p>
            </div>

            {/* Form */}
            {mode === "login"
              ? <LoginForm onSwitch={() => setMode("register")} />
              : <RegisterForm onSwitch={() => setMode("login")} />
            }
          </div>

          {/* Footer */}
          <p className="text-center text-xs mt-4" style={{ color: "#94a3b8" }}>
            By continuing, you agree to USIU-Africa's terms of service.
          </p>
        </div>
      </div>
    </div>
  );
}
