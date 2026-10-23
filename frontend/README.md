# USIU Chatbot — Login & Register Integration Guide

## Files in this package

| File | Replace / Create |
|------|-----------------|
| `db/userModel.ts` | CREATE at project root `db/userModel.ts` |
| `server/authRoutes.ts` | CREATE at `server/authRoutes.ts` |
| `client/src/contexts/AuthContext.tsx` | CREATE |
| `client/src/pages/Auth.tsx` | CREATE |
| `client/src/components/UserMenu.tsx` | CREATE |
| `client/src/App.tsx` | REPLACE existing file |

---

## Step 1 — Install new dependencies

```bash
pnpm add bcryptjs jsonwebtoken cookie-parser
pnpm add -D @types/bcryptjs @types/jsonwebtoken @types/cookie-parser
```

---

## Step 2 — Add JWT secret to .env

Open your `.env` file and add:

```
JWT_SECRET=usiu-chatbot-super-secret-key-change-this-in-production
```

---

## Step 3 — Copy all 6 files into your project

```
db/userModel.ts                              → db/userModel.ts
server/authRoutes.ts                         → server/authRoutes.ts
client/src/contexts/AuthContext.tsx          → client/src/contexts/AuthContext.tsx
client/src/pages/Auth.tsx                    → client/src/pages/Auth.tsx
client/src/components/UserMenu.tsx           → client/src/components/UserMenu.tsx
client/src/App.tsx                           → client/src/App.tsx  (REPLACE)
```

---

## Step 4 — Update server/index.ts

Add these three additions to your existing server/index.ts:

### Addition 1 — Import at the top
```typescript
import cookieParser from "cookie-parser";
import { authRouter } from "./authRoutes.js";
```

### Addition 2 — Add middleware (after app.use(express.json()))
```typescript
app.use(cookieParser());
```

### Addition 3 — Register auth routes (before other routes)
```typescript
app.use("/api/auth", authRouter);
```

---

## Step 5 — Add UserMenu to Home.tsx header

Open `client/src/pages/Home.tsx` and:

### Import at the top
```typescript
import { UserMenu } from "@/components/UserMenu";
```

### Add inside the header, after the action buttons div
```tsx
<UserMenu />
```

---

## Step 6 — Run the app

```bash
pnpm dev
```

Open `http://localhost:3000` — you will be redirected to `/auth` to log in or register.

---

## How it works

**Register flow:**
1. User fills in the form at `/auth` (Register tab)
2. Frontend sends `POST /api/auth/register`
3. Server validates, hashes password with bcrypt, saves to MongoDB `users` collection
4. Server returns a JWT token
5. Token stored in localStorage, user redirected to chatbot

**Login flow:**
1. User fills in email and password at `/auth` (Sign In tab)
2. Frontend sends `POST /api/auth/login`
3. Server finds user, compares password with bcrypt
4. If match — returns JWT token
5. Token stored in localStorage, user redirected to chatbot

**Protected routes:**
- The chatbot at `/` requires a valid token
- On page load, App.tsx checks localStorage for a token and verifies it with `GET /api/auth/me`
- If no token or expired token — user is redirected to `/auth`

**Logout:**
- Click the user avatar in the top right corner of the chatbot
- Select Sign Out
- Token cleared from localStorage and cookie, user redirected to `/auth`

---

## MongoDB — new collection

After a user registers, a new `users` collection appears in your `usiu_chatbot` database with documents like:

```json
{
  "_id": "ObjectId(...)",
  "firstName": "John",
  "lastName": "Doe",
  "email": "john.doe@usiu.ac.ke",
  "studentId": "651234",
  "program": "Bachelor of Science in Computer Science",
  "role": "student",
  "isActive": true,
  "lastLogin": "2026-04-12T...",
  "createdAt": "2026-04-12T...",
  "updatedAt": "2026-04-12T..."
}
```

The password field is never returned in API responses — it is stripped by the Mongoose `toJSON` transform.
