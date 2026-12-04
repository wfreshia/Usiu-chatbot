// ── Intent helpers: pure functions (no database) that decide how a message should be handled.
//  - urgent / abusive / human_requested / personal messages are escalated to staff;
//  - greetings, thanks and goodbyes get a friendly reply and are never escalated;
//  - everything else goes through the FAQ search (see chatRoutes.ts for the full flow).

export type TriggerReason = "urgent" | "abusive" | "human_requested" | "personal";
export interface Trigger {
  reason: TriggerReason;
  priority: "normal" | "high";
}

// ── Patterns ─────────────────────────────────────────────────────────────────

const HUMAN_REQUEST =
  /\b(talk|speak|chat|connect|transfer)\b.{0,25}\b(human|person|agent|staff|someone|advis[eo]r|counsel+or|representative|officer)\b|\b(real|live) (person|human|agent)\b|\bescalate\b|\bhuman (agent|support|help)\b/i;

const URGENT =
  /\b(urgent(ly)?|emergency|asap|harass\w*|abus(e|ed|ing|ive)\b|assault\w*|threat\w*|bully\w*|discriminat\w*|complain\w*|fraud\w*|scam\w*|stolen|suicid\w*|self[- ]?harm|unsafe|rape\w*|expelled|suspended)\b/i;

// Swearing, or an insult aimed at the bot, staff or the university.
const PROFANITY = /\b(fuck\w*|shit\w*|bitch\w*|bastard\w*|asshole\w*|dickhead|piss off|screw you|go to hell|shut up|stfu)\b/i;
const INSULT_WORD =
  "stupid|idiot\\w*|useless|dumb|moron\\w*|trash|garbage|rubbish|worthless|pathetic|clueless|incompetent|suck\\w*|joke|waste of";
const INSULT_AT_TARGET = new RegExp(
  `\\b(you|u|ur|you'?re|youre|this (bot|chatbot|thing|system)|the (bot|chatbot)|usiu|staff|lecturers?|admin\\w*)\\b.{0,25}\\b(${INSULT_WORD})\\b`,
  "i"
);
const INSULT_BEFORE_TARGET = new RegExp(
  `\\b(${INSULT_WORD})\\s+(bot|chatbot|assistant|staff|lecturers?|admin\\w*)\\b`,
  "i"
);
const HATE_YOU = /\bi hate (you|this bot|this chatbot|usiu)\b/i;

// Questions about the student's OWN record or case: only a person with access can answer these.
const PERSONAL: RegExp[] = [
  /\bmy (fee |school fees? |tuition )?(balance|statement|invoice)\b/i,
  /\bmy (exam |cat |semester |final )?(results?|marks|grades?|cgpa|gpa|transcript)\b.{0,40}\b(missing|wrong|incorrect|error|not (showing|reflect\w*|released|there|appear\w*)|disappear\w*|yet|low|dispute)\b/i,
  /\b(my|i)\b.{0,30}\b(application|admission|scholarship|bursary|clearance|registration)\b.{0,25}\b(status|rejected|denied|declined|pending|stuck|delayed|not (approved|received|processed))\b/i,
  /\bi (have |had |already |just )?(paid|sent|deposited|transferred)\b/i,
  /\bi (was|am|got|have been|were) (wrongly |double |over)?(charged|billed|rejected|denied|declined|blocked|locked out|dismissed|withdrawn|deregistered|dropped)\b/i,
  /\bwhy (was|is|did|has|have|am) (my|i)\b/i,
  /\bmy (student |admission |reg(istration)? )(number|no\.?|id)\b.{0,30}\b(wrong|missing|not|lost|forgot\w*|change)\b/i,
  /\bmy (account|portal|student account)\b.{0,25}\b(locked|blocked|suspended|disabled|hacked|compromised)\b/i,
  /\bi (have|am having|'?m having|got) (a |an )?(problem|issue|complaint|dispute|case|disability|medical|health)\b/i,
  /\b(my|i)\b.{0,30}\b(sick|ill|hospital|bereave\w*|died|death|pregnan\w*|depress\w*|anxiety|struggling|stressed)\b/i,
  /\bmy (lecturer|instructor|professor|supervisor|advis[eo]r|roommate|classmate)\b/i,
  /\b(deferral|defer|withdraw|appeal|re-?mark|re-?sit|retake)\b.{0,30}\b(my|me|i)\b|\b(my|i)\b.{0,30}\b(deferral|defer|withdraw|appeal|re-?mark|re-?sit|retake)\b/i,
];

export function isAbusive(message: string): boolean {
  return (
    PROFANITY.test(message) ||
    INSULT_AT_TARGET.test(message) ||
    INSULT_BEFORE_TARGET.test(message) ||
    HATE_YOU.test(message)
  );
}

export function isPersonal(message: string): boolean {
  return PERSONAL.some((p) => p.test(message));
}

/**
 * Returns the reason a message must go to staff straight away, or null.
 * Priority order: urgent (safety) > abusive > asked for a human > personal case.
 * Questions that simply have no FAQ answer are handled separately in the chat route.
 */
export function detectTrigger(message: string): Trigger | null {
  if (URGENT.test(message)) return { reason: "urgent", priority: "high" };
  if (isAbusive(message)) return { reason: "abusive", priority: "normal" };
  if (HUMAN_REQUEST.test(message)) return { reason: "human_requested", priority: "normal" };
  if (isPersonal(message)) return { reason: "personal", priority: "normal" };
  return null;
}

// ── Small talk ───────────────────────────────────────────────────────────────

export type SmallTalk = "greeting" | "thanks" | "goodbye" | "capabilities";

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Short social messages that are not questions. Only used when the FAQ search found nothing. */
export function detectSmallTalk(message: string): SmallTalk | null {
  const m = message.trim().toLowerCase().replace(/[!.?,]+$/g, "");
  if (!m) return null;
  if (/\b(who are you|what are you|what can you (do|help)|what do you do|how can you help|help me|help)\b/.test(m) && wordCount(m) <= 8) {
    return "capabilities";
  }
  if (wordCount(m) > 6) return null;
  if (/^(hi|hello|hey|hallo|hiya|howdy|sasa|niaje|habari|mambo|good (morning|afternoon|evening|day))\b/.test(m)) return "greeting";
  if (/^(thanks?|thank you|thx|asante|cheers|great|ok(ay)?|cool|nice|perfect|awesome|got it|alright)\b/.test(m)) return "thanks";
  if (/^(bye|goodbye|see you|cya|later|good night|tutaonana)\b/.test(m)) return "goodbye";
  return null;
}

export const TOPIC_LIST =
  "• **Admissions** — requirements, applications, deadlines\n" +
  "• **Academics** — programs, grading, transcripts\n" +
  "• **Finance** — fees, scholarships, payment options\n" +
  "• **Registration** — course registration, add/drop policy\n" +
  "• **Campus Life** — housing, clubs, facilities\n" +
  "• **Library & IT** — resources, technical support";

export function smallTalkReply(kind: SmallTalk): string {
  switch (kind) {
    case "greeting":
      return "Hello! 👋 I'm the USIU-Africa student assistant. Ask me anything about the university, for example:\n\n" + TOPIC_LIST;
    case "thanks":
      return "You're welcome! Is there anything else I can help you with?";
    case "goodbye":
      return "Goodbye, and good luck with your studies! Come back any time.";
    case "capabilities":
      return "I answer questions about USIU-Africa using the university's own information. I can help with:\n\n" +
        TOPIC_LIST +
        "\n\nIf your question is about your personal account or I can't find an answer, I'll pass it to the right staff team by email.";
  }
}

/** True when the message has enough letters to be a real question (not "asdf" or "??"). */
export function looksLikeRealQuestion(message: string): boolean {
  return message.replace(/[^a-z]/gi, "").length >= 5;
}
