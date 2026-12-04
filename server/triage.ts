// ── Triage: decides when a message should go to staff and handles small talk.
// Pure functions (no database) so every rule is easy to test and adjust.
import { tokenize } from "../db/search.js";

export type AutoReason = "urgent" | "human_requested" | "abusive" | "personal";
export interface Detection {
  reason: AutoReason;
  priority: "normal" | "high";
}

const URGENT =
  /\b(urgent(ly)?|emergency|asap|harass\w*|abus(e|ed|ive|ing)\b|assault\w*|threat\w*|bully\w*|discriminat\w*|complain\w*|fraud\w*|scam\w*|stolen|suicid\w*|self[- ]?harm|unsafe|rape\w*|expelled|suspended)\b/i;

const HUMAN_REQUEST =
  /\b(talk|speak|chat|connect|transfer)\b.{0,25}\b(human|person|agent|staff|someone|advis[eo]r|counsel+or|representative|officer)\b|\b(real|live) (person|human|agent)\b|\bescalate\b|\bhuman (agent|support|help)\b/i;

// Insults and swearing aimed at the bot or the university.
const ABUSIVE =
  /\b(stupid|idiot\w*|dumb|moron\w*|useless|worthless|shut ?up|bastard|bitch\w*|f+u+c+k\w*|shit\w*|asshole|dick ?head|retard\w*)\b/i;

// Questions about the student's OWN records, which the bot cannot see.
const FIRST_PERSON =
  /\b(my|i have|i've|i paid|i was|i am|i'm|i cannot|i can't|i didn't|i haven't|i did not|i have not|i got|i received|i submitted|i applied)\b/i;
const PERSONAL_OBJECT =
  /\b(balance|grades?|results?|marks?|transcript|gpa|exam card|student id|id card|admission letter|admission status|application status|clearance|invoice|receipt|refund|scholarship status|helb|loan|registration status|units|account|payment|paid|deducted|charged|statement|reflect\w*|missing)\b/i;
const GENERIC_QUESTION =
  /^\s*(how (do|can|should|to|does)|where (do|can|is|are)|what (is|are) (the|a|an)|when (is|are|do|does)|can you (tell|explain)|tell me about|explain|is there|are there|do you)\b/i;

export function isAbusive(message: string): boolean {
  return ABUSIVE.test(message);
}

export function isPersonal(message: string): boolean {
  return FIRST_PERSON.test(message) && PERSONAL_OBJECT.test(message) && !GENERIC_QUESTION.test(message);
}

/** The escalation that should be created automatically for this message, or null. */
export function detectAutoEscalation(message: string): Detection | null {
  if (URGENT.test(message)) return { reason: "urgent", priority: "high" };
  if (isAbusive(message)) return { reason: "abusive", priority: "normal" };
  if (HUMAN_REQUEST.test(message)) return { reason: "human_requested", priority: "normal" };
  if (isPersonal(message)) return { reason: "personal", priority: "normal" };
  return null;
}

/** A question worth sending to staff when nothing answers it (not "hi", not a single stray word). */
export function isWorthEscalating(message: string): boolean {
  return tokenize(message).length >= 2 || message.trim().length >= 15;
}

// ── Small talk ───────────────────────────────────────────────────────────────

const GREETING = /^\s*(hi+|hello+|hey+|good (morning|afternoon|evening)|habari|jambo|sasa|mambo|howdy|greetings)\b[\s!.,?]*$/i;
const THANKS = /^\s*(thanks?|thank you|asante|cheers|great,? thanks?|ok(ay)? thanks?)\b[\s!.,?]*$/i;
const BYE = /^\s*(bye+|goodbye|see you|good night|cya|later)\b[\s!.,?]*$/i;
const IDENTITY = /\b(who are you|what are you|your name|what can you do|how can you help|what do you do)\b/i;
const BOT_WRONG = /\b(you('re| are)|that('s| is)|this is) (wrong|incorrect|not right|not helpful|useless)\b|\bwrong answer\b|\bnot what i asked\b/i;

export interface SmallTalk {
  reply: string;
}

export function smallTalk(message: string): SmallTalk | null {
  const m = message.trim();
  if (m.length > 60 && !IDENTITY.test(m)) return null;
  if (GREETING.test(m)) {
    return { reply: "Hello! 👋 I'm the **USIU-Africa Student Assistant**. Ask me about admissions, fees, registration, academics, campus life, the library or IT, and I'll look it up for you." };
  }
  if (THANKS.test(m)) return { reply: "You're welcome! 😊 Is there anything else I can help you with?" };
  if (BYE.test(m)) return { reply: "Goodbye! Come back any time you have a question about USIU-Africa." };
  if (IDENTITY.test(m)) {
    return { reply: "I'm the **USIU-Africa Student Assistant**. I answer from the university's published information, and when I can't answer I pass your question to the right staff member by email." };
  }
  if (BOT_WRONG.test(m) && !isAbusive(m)) {
    return { reply: "I'm sorry I got that wrong. Please ask the question again with a few more details (for example the programme or office), or type **speak to a person** and I will pass it to staff." };
  }
  return null;
}
