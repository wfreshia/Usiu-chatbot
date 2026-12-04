import express from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { createHash, timingSafeEqual } from "crypto";
import { User } from "../db/userModel.js";
import { JWT_SECRET, requireAuth } from "./middleware.js";

export const authRouter = express.Router();

const JWT_EXPIRES = "7d";

// Emails listed in ADMIN_EMAILS (comma separated, in .env) become admins when they register.
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

// ── Validation schemas

const RegisterSchema = z.object({
  firstName: z.string().min(2, "First name must be at least 2 characters").max(50),
  lastName:  z.string().min(2, "Last name must be at least 2 characters").max(50),
  email:     z.string().email("Please enter a valid email address"),
  studentId: z.string().min(3).max(20).optional(),
  program:   z.string().max(100).optional(),
  adminCode: z.string().max(100).optional(),
  password:  z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

const LoginSchema = z.object({
  email:    z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

// Constant-time comparison for the admin access code.
function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

// ── Helper: generate token 

function generateToken(userId: string) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

// ── POST /api/auth/register ───────────────────────────────────────────────────

authRouter.post("/register", async (req, res) => {
  // Optional fields left blank in the form arrive as "" — treat them as "not provided"
  // (otherwise an empty Student ID fails validation, which is what blocked admin sign-up).
  const body = { ...req.body };
  for (const key of ["studentId", "program", "adminCode"]) {
    if (typeof body[key] === "string" && body[key].trim() === "") delete body[key];
  }
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { firstName, lastName, email, studentId, program, password, adminCode } = parsed.data;

  try {
    // Check if email already exists
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }

    // Check student ID uniqueness if provided
    if (studentId) {
      const existingId = await User.findOne({ studentId });
      if (existingId) {
        return res.status(409).json({ error: "This student ID is already registered" });
      }
    }

    // Role: student by default; admin via ADMIN_EMAILS or the ADMIN_SIGNUP_CODE access code.
    let role: "student" | "admin" = ADMIN_EMAILS.includes(email.toLowerCase()) ? "admin" : "student";
    if (adminCode) {
      const expected = process.env.ADMIN_SIGNUP_CODE;
      if (!expected) {
        return res.status(403).json({ error: "Admin sign-up is not enabled. Set ADMIN_SIGNUP_CODE in .env and restart the server." });
      }
      if (!safeEqual(adminCode, expected)) {
        return res.status(403).json({ error: "Invalid admin access code." });
      }
      role = "admin";
    }

    const user = await User.create({
      firstName,
      lastName,
      email,
      studentId: studentId || undefined,
      program:   program || undefined,
      password,
      role,
    });

    const token = generateToken(String(user._id));

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({
      message: "Account created successfully",
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Registration failed. Please try again." });
  }
});

// ── POST /api/auth/login ──────────────────────────────────────────────────────

authRouter.post("/login", async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { email, password } = parsed.data;

  try {
    const user = await User.findOne({ email, isActive: true });

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const isMatch = await (user as any).comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Update last login
    await User.findByIdAndUpdate(user._id, { lastLogin: new Date() });

    const token = generateToken(String(user._id));

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      message: "Login successful",
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed. Please try again." });
  }
});

// ── POST /api/auth/logout ─────────────────────────────────────────────────────

authRouter.post("/logout", (_req, res) => {
  res.clearCookie("token");
  res.json({ message: "Logged out successfully" });
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────────

authRouter.get("/me", requireAuth, async (req: any, res) => {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch user" });
  }
});
