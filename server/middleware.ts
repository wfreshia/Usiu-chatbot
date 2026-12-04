// ── Auth middleware: JWT verification and role checks shared by all route files
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User } from "../db/userModel.js";

export const JWT_SECRET =
  process.env.JWT_SECRET || "usiu-chatbot-secret-change-in-production";

export interface AuthedRequest extends Request {
  userId?: string;
}

function readToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return (req as any).cookies?.token ?? null;
}

function decode(token: string): string | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: string };
    return payload.userId;
  } catch {
    return null;
  }
}

/** Rejects the request with 401 unless a valid token is supplied. */
export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: "Authentication required" });

  const userId = decode(token);
  if (!userId) return res.status(401).json({ error: "Invalid or expired token" });

  req.userId = userId;
  next();
}

/** Attaches req.userId when a valid token exists, but never blocks the request. */
export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = readToken(req);
  const userId = token ? decode(token) : null;
  if (userId) req.userId = userId;
  next();
}

/** Requires a valid token AND an active account with the admin role (checked in the DB). */
export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, async () => {
    try {
      const user = await User.findById(req.userId).select("role isActive").lean();
      if (!user || !user.isActive || user.role !== "admin") {
        return res.status(403).json({ error: "Admin access required" });
      }
      next();
    } catch (err) {
      console.error("requireAdmin error:", err);
      res.status(500).json({ error: "Authorization check failed" });
    }
  });
}
