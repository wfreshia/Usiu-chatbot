# USIU-Africa Student Chatbot

A web chatbot that answers student questions from a managed knowledge base, lets admins update that
knowledge base, and **escalates unanswered or urgent questions to staff by email**.

**Stack:** React + Vite + Tailwind (frontend) · Express + TypeScript (API) · MongoDB + Mongoose · JWT auth · Nodemailer (email)

## Core features

| Role | Feature |
|------|---------|
| Student | Register / log in, ask questions, browse by topic, rate answers (👍 / 👎), see chat history |
| Student | **Escalation:** ask for a human, or tap **Send this to staff** when the bot has no answer / the answer was unhelpful. Track status under *My Requests to Staff* |
| System | **Auto-escalation:** urgent or sensitive messages (harassment, emergency, complaint, "talk to a human"…) create a high-priority case and email staff immediately |
| Admin | **Knowledge Base:** add, edit, delete FAQs and keywords — the chatbot uses changes instantly |
| Admin | **Escalations:** review cases, mark in progress, add a note, resolve (the student is emailed the note) |
| Admin | Manage users and roles, view usage statistics |

## Project structure

```
db/            Mongoose models, queries, seed + make-admin scripts
server/
  index.ts             app setup and route mounting
  middleware.ts        requireAuth / optionalAuth / requireAdmin
  authRoute.ts         register, login, logout, me
  chatRoutes.ts        chat (FAQ search + auto-escalation), conversations, feedback
  escalation.ts        detection rules, case creation, email content
  escalationRoutes.ts  student escalation endpoints
  adminRoutes.ts       admin-only: stats, users, FAQs, escalations
  email.ts             SMTP sender (falls back to console logging)
frontend/src/  React app (pages: Home chat, Auth, StudentDashboard, AdminDashboard)
```

## Setup

```bash
pnpm install
pnpm add nodemailer && pnpm add -D @types/nodemailer   # email support (one time)
cp .env.example .env          # then fill in the values (see below)
pnpm db:seed                  # loads categories + starter FAQs (WARNING: wipes existing FAQs)
pnpm dev                      # frontend :3000, API :5000
```

### Environment (`.env`)

| Variable | Purpose |
|----------|---------|
| `MONGODB_URI` | MongoDB Atlas or local connection string |
| `JWT_SECRET` | secret for login tokens |
| `ADMIN_EMAILS` | comma-separated emails that become **admin** when they register |
| `ESCALATION_EMAIL` | who receives escalation emails (defaults to all admins) |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` | email sending. Gmail: `smtp.gmail.com`, `587`, your address, an **App Password** |

If SMTP is not configured the email is printed in the server console and the case is still saved,
so the system never breaks because of email.

### Creating an admin

Either put your email in `ADMIN_EMAILS` before registering, or promote an existing user:

```bash
pnpm db:make-admin you@example.com
```

## Escalation flow

1. Student asks a question.
2. **Urgent / "talk to a human"** → case created automatically, staff emailed, student gets a reference number.
3. **No FAQ match or 👎** → a *Send this to staff* button appears; clicking it creates the case and emails staff.
4. Admin opens **Escalations**, replies with a note and resolves → the student receives the note by email.

## API overview

| Endpoint | Access |
|----------|--------|
| `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/me` | public / token |
| `POST /api/chat`, `GET /api/categories`, `/api/conversations`, `POST /api/feedback` | logged-in student |
| `POST /api/escalations`, `GET /api/escalations/mine` | logged-in student |
| `/api/admin/*` (stats, users, faqs, conversations, escalations) | **admin only** |
