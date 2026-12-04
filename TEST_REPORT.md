# Part IV — Testing and Quality Assurance Report
**Project:** USIU-Africa Student Chatbot (React + Express + MongoDB)
**Group:** [names] · **Course:** [code]

## 1. Test plan
| Level | Goal | Tool | Where | Evidence |
|---|---|---|---|---|
| Unit | Logic works in isolation (FAQ ranking, escalation rules, routing, safety) | Node test runner + tsx | `tests/chatbot.test.ts` · `pnpm test` | 78 checks, 7 groups |
| Integration | API + database work together | Real HTTP calls | `tests/integration.test.ts` · `pnpm test:integration` | 33 checks, 6 groups |
| User | Real students can complete tasks | Task sheet + SUS questionnaire | Section 5 | [fill in] |

Entry criteria: app runs (`pnpm dev`), database seeded (`pnpm db:seed`). Exit criteria: all automated checks pass, every bug found is fixed or documented.

## 2. Unit test execution (78 / 78 pass after fixes)
| # | Group | What it proves | Checks |
|---|---|---|---:|
| 1 | Functional | Common questions return the right FAQ | 14 |
| 2 | Fallback | Off-topic questions get the help menu and "Send to staff" | 5 |
| 3 | Escalation | Urgent words → HIGH priority; "talk to a human" → normal; ordinary questions untouched | 20 |
| 4 | Routing | Cases reach IT / Library / Admissions / General | 12 |
| 5 | Language robustness | Synonyms, CAPS, punctuation, filler words | 7 |
| 6 | Boundary inputs | Empty, emoji, 5,000 chars, Swahili — no crash | 12 |
| 7 | Security | Script/SQL/NoSQL/prompt-injection text is harmless; HTML escaped in emails | 8 |

Validity check: breaking the routing rule on purpose made 4 tests fail, so the tests detect faults.

## 3. Integration test execution
Run with the app running: `pnpm test:integration` (set `ADMIN_EMAIL` / `ADMIN_PASSWORD` to include admin checks; set `ESCALATION_TEST_EMAIL` so test emails do not reach staff).
Areas: authentication (7), chat flow (7), escalation flow (5), access control (8), admin knowledge base (4), performance (2).
**Result: [__ / 33] passed.** Failures and notes: [fill in]

## 4. Bugs found and corrective action
| # | Bug (how found) | Impact | Root cause | Fix | Test |
|---|---|---|---|---|---|
| 1 | "I want to kill myself" not escalated (probing with realistic messages) | Critical | No crisis phrases in the urgent pattern | Added "kill myself", "end my life", "want to die"… → HIGH priority + 999/112 notice | Test 3 regression |
| 2 | "I'm being bullied" missed | High | Pattern `bully\w*` cannot match "bullied" | Pattern `bull(y|ies|ied|ying)` | Test 3 regression |
| 3 | "how do I get a human" / "talk to the admissions office" not recognised | High | Human-request pattern too narrow | Added "get/need a human", "office/team/department" | Test 3 regression |
| 4 | "When does the library open?", "how much is tuition per credit" returned no answer | Medium | Filler words (when, open, much, per, credit) counted against the match | Added to stop-words | Test 1 regression |
| 5 | "I forgot my password", "password reset" returned no answer | Medium | "reset"/"forgot" diluted the match | "reset" → password; "forgot" ignored | Test 1 regression |
| 6 | "I want to transfer money" routed to Admissions | Low | Bare word "transfer" matched | Only "transfer to/from/credits/programme/course" | Test 4 regression |

Debugging technique: probe with realistic phrasings → reproduce in isolation → locate the matching rule → fix → add a regression test → re-run the full suite.
Files changed: `server/escalation.ts`, `server/routing.ts`, `db/search.ts`.

**Known issues not fixed (documented):** "How to apply for scholarship" and "cost of hostel" still return no answer (matcher needs ≥60% of words to hit one FAQ); non-English questions get the fallback; keyword matching is not semantic.

## 5. User testing (to complete)
Participants: [5] students, none from the dev team. Tasks (tick pass/fail, note time and comments):
1. Ask about tuition fees · 2. Ask how to apply · 3. Ask something the bot cannot answer, then use "Send to staff" · 4. Rate an answer 👍/👎 · 5. Find your earlier chat in history.

| Student | T1 | T2 | T3 | T4 | T5 | SUS score | Comment |
|---|---|---|---|---|---|---|---|
| 1 | | | | | | | |
SUS: 10 standard statements rated 1–5; score ≥ 68 is above average. Summarise: [tasks completed __/__, average SUS __, top 3 complaints and what you changed].

## 6. Usability and performance evaluation
**Performance (measured):** FAQ search 0.29 ms per query with 19 FAQs, 30 ms with 2,000 FAQs (grows linearly). Live API average response: [__ ms] (integration performance test); 10 simultaneous users: [pass/fail].
**Usability (review):** help menu on no-answer, "Send to staff" button, related questions, 👍/👎 feedback, escalation reference numbers, chat history. Weak spots: FAQ-only knowledge, English only.

## 7. Conclusion
The chatbot is fast and reliable for questions inside its knowledge base and now escalates urgent and self-harm messages correctly. Coverage and language support are the main limits; next steps are partial-match search, Swahili FAQs, more imported FAQs and repeated user testing.
