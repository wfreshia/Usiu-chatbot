// ── Department routing: decides which staff mailbox should receive an escalated question.
// Pure functions (no database) so the rules are easy to test and change.

export type Department = "it" | "library" | "admission" | "general";

/** Mailbox name (the part before the @) of the admin account that handles each department. */
export const DEPARTMENT_MAILBOX: Record<Department, string> = {
  it: "it",
  library: "library",
  admission: "admission",
  general: "general",
};

export const DEPARTMENT_LABEL: Record<Department, string> = {
  it: "IT Support",
  library: "Library",
  admission: "Admissions",
  general: "General",
};

const IT_PATTERN =
  /\b(wi-?fi|password|passcode|portal|e-?mail|computer|laptop|internet|network|log ?in|printer|printing|software|lms|moodle|ict|technical|tech support|it (support|help|desk))\b/i;
const LIBRARY_PATTERN = /\b(library|librarian|journals?|databases?|borrow\w*|thesis|e-?resources?)\b/i;
const ADMISSION_PATTERN =
  /\b(admissions?|apply|applying|application|intake|entry requirements?|kcse|defer\w*|transfer)\b/i;

/**
 * IT first (so "wifi password" never goes to the library), then library, then admissions.
 * When nothing in the question matches, the category the student had selected is used.
 * Everything else goes to the general mailbox.
 */
export function routeDepartment(question: string, categoryId?: string | null): Department {
  if (IT_PATTERN.test(question)) return "it";
  if (LIBRARY_PATTERN.test(question)) return "library";
  if (ADMISSION_PATTERN.test(question)) return "admission";
  if (categoryId === "admissions") return "admission";
  if (categoryId === "library") return "library";
  return "general";
}
