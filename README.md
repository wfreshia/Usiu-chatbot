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
| Admin | **Import File / Website:** import a PDF, Word, text, CSV or JSON file, or paste a link to a web page or PDF (e.g. a page on www.usiu.ac.ke); it is split into FAQ entries automatically |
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
pnpm add mammoth pdf-parse@1.1.1                       # only needed to upload Word / PDF files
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
| `ADMIN_SIGNUP_CODE` | secret code; entering it on the Register page creates an **admin** account |
| `ESCALATION_EMAIL` | who receives escalation emails (defaults to all admins) |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` | email sending. Gmail: `smtp.gmail.com`, `587`, your address, an **App Password** |

If SMTP is not configured the email is printed in the server console and the case is still saved,
so the system never breaks because of email.

### Creating an admin

Restart the server after editing `.env`. Then either put your email in `ADMIN_EMAILS` before registering, or set `ADMIN_SIGNUP_CODE` and enter it under *Registering as staff or administrator?* on the Register page, or promote an existing user:

```bash
pnpm db:make-admin you@example.com
```

## Importing knowledge (files and websites)

The chatbot answers only from the FAQs saved in its database; it does not browse the internet while chatting. To use real information from the university website, import it:

Admin → Knowledge Base → **Import File / Website**, choose a category, then upload a file or paste one or more links (one per line). Tick the box to also import the other pages linked from them on the same website. Each page is read once and saved with a link back to it, so re-import when the website changes. Always review imported entries.

File types:

| File | How it becomes FAQs |
|------|---------------------|
| `.pdf` `.docx` `.txt` `.md` | each heading becomes a question and the text under it the answer; files without headings are cut into sections; `Q:` / `A:` lines are recognised |
| `.csv` | columns `question, answer` (optional `category, keywords`) |
| `.json` | list of `{ "question", "answer", "keywords" }` |

Imported entries can be edited or deleted like any other FAQ. Duplicate questions are skipped.

## Department admin accounts

`pnpm db:seed-admins "YourPassword123"` creates (or resets) four admin accounts:
`it@usiu.ac.ke`, `library@usiu.ac.ke`, `admission@usiu.ac.ke`, `general@usiu.ac.ke`.

Escalated questions are routed by topic: IT (wifi, password, portal, email…) → it@, library (books, journals…) → library@,
admissions (apply, intake, requirements…) → admission@, anything else → general@. `general@` is copied on every case.
Rules are in `server/routing.ts`. While testing, set `ESCALATION_TEST_EMAIL` to your own address so no real USIU mailbox is emailed.

## How the chatbot answers

1. **Small talk** (hello, thanks, who are you) gets a friendly reply and is never sent to staff.
2. Otherwise the question is searched in the knowledge base: first strict FAQ matching, then a flexible passage search that finds answers inside long text imported from the website. Answers from imported pages end with a link to the source page.
3. Nothing found → the question is sent to staff automatically.

## When a question goes to staff (and who gets the email)

| Situation | What happens |
|-----------|--------------|
| No answer found for a real question | case created, staff emailed, student gets a reference number |
| Personal / own records ("my fee balance is wrong") | case created (the bot cannot see student records) |
| Insults or swearing | polite reply, case created for follow-up |
| Urgent or sensitive topic, or "speak to a person" | case created at once (urgent = high priority) |

Cases are routed to `it@`, `library@`, `admission@` or `general@usiu.ac.ke` (see Department admin accounts above). Rules live in `server/triage.ts` and `server/routing.ts`.

## API overview

| Endpoint | Access |
|----------|--------|
| `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/me` | public / token |
| `POST /api/chat`, `GET /api/categories`, `/api/conversations`, `POST /api/feedback` | logged-in student |
| `POST /api/escalations`, `GET /api/escalations/mine` | logged-in student |
| `/api/admin/*` (stats, users, faqs, conversations, escalations) | **admin only** |
