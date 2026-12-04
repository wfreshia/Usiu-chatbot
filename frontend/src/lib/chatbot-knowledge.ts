/**
 * USIU-Africa Student Chatbot Knowledge Base
 * Design: Warm Modernism — structured FAQ data for the AI chatbot
 */

export interface FAQ {
  question: string;
  answer: string;
  category: string;
  keywords: string[];
}

export interface Category {
  id: string;
  label: string;
  icon: string;
  color: string;
  description: string;
}

export const CATEGORIES: Category[] = [
  {
    id: "admissions",
    label: "Admissions",
    icon: "🎓",
    color: "bg-green-100 text-green-800 border-green-200",
    description: "Entry requirements, applications, and enrollment",
  },
  {
    id: "academics",
    label: "Academics",
    icon: "📚",
    color: "bg-amber-100 text-amber-800 border-amber-200",
    description: "Programs, courses, grades, and transcripts",
  },
  {
    id: "finance",
    label: "Finance & Fees",
    icon: "💰",
    color: "bg-blue-100 text-blue-800 border-blue-200",
    description: "Tuition, scholarships, and payment plans",
  },
  {
    id: "registration",
    label: "Registration",
    icon: "📋",
    color: "bg-purple-100 text-purple-800 border-purple-200",
    description: "Course registration, add/drop, and timetables",
  },
  {
    id: "campus",
    label: "Campus Life",
    icon: "🏫",
    color: "bg-orange-100 text-orange-800 border-orange-200",
    description: "Housing, clubs, facilities, and student services",
  },
  {
    id: "library",
    label: "Library & IT",
    icon: "💻",
    color: "bg-teal-100 text-teal-800 border-teal-200",
    description: "Library resources, IT support, and online systems",
  },
];

export const KNOWLEDGE_BASE: FAQ[] = [
  // ADMISSIONS
  {
    category: "admissions",
    question: "What are the admission requirements for undergraduate programs?",
    answer:
      "To be admitted to USIU-Africa for an undergraduate program, you generally need:\n\n• **Kenya Certificate of Secondary Education (KCSE)** with a minimum mean grade of C+ (plus), or equivalent\n• **A-Level results** with at least 2 principal passes, or\n• **International Baccalaureate (IB)** diploma\n\nSpecific programs may have additional requirements. For example, Business programs may require a minimum grade in Mathematics. You should also submit:\n1. Completed application form\n2. Official transcripts/certificates\n3. Copy of national ID or passport\n4. Two passport-size photographs\n5. Application fee payment receipt",
    keywords: ["admission", "requirements", "apply", "kcse", "entry", "undergraduate", "enroll"],
  },
  {
    category: "admissions",
    question: "How do I apply to USIU-Africa?",
    answer:
      "You can apply to USIU-Africa through the following steps:\n\n1. **Visit the admissions portal** at admissions.usiu.ac.ke\n2. **Create an account** and fill in the online application form\n3. **Upload required documents** (transcripts, ID, photos)\n4. **Pay the application fee** of KES 2,000 (non-refundable)\n5. **Submit your application** and await a response\n\nApplications are reviewed on a rolling basis. You will receive an email notification with the admission decision within 2–3 weeks of submitting a complete application.",
    keywords: ["apply", "application", "how to apply", "admission process", "portal"],
  },
  {
    category: "admissions",
    question: "When are the application deadlines?",
    answer:
      "USIU-Africa operates on a trimester system with three intakes per year:\n\n| Intake | Application Deadline | Classes Begin |\n|--------|---------------------|---------------|\n| **September** | July 31 | Early September |\n| **January** | November 30 | Early January |\n| **May** | March 31 | Early May |\n\nLate applications may be considered on a case-by-case basis depending on available space. It is strongly recommended to apply early to secure your place.",
    keywords: ["deadline", "intake", "when", "semester", "trimester", "dates"],
  },
  {
    category: "admissions",
    question: "Does USIU-Africa accept international students?",
    answer:
      "Yes! USIU-Africa is a highly international university with students from over 70 countries. International students are welcome and the admissions process is similar to local students, with the following additions:\n\n• **Equivalency assessment** of foreign qualifications\n• **Student visa** (Class G) for non-Kenyan students — the admissions office will guide you\n• **Health insurance** coverage is required\n• **English proficiency** proof if your previous education was not in English (TOEFL/IELTS)\n\nContact the International Students Office at international@usiu.ac.ke for personalized guidance.",
    keywords: ["international", "foreign", "visa", "overseas", "non-kenyan"],
  },

  // ACADEMICS
  {
    category: "academics",
    question: "What undergraduate programs does USIU-Africa offer?",
    answer:
      "USIU-Africa offers a wide range of undergraduate programs across five schools:\n\n**Chandaria School of Business**\n• Bachelor of Science in Business Administration (BSBA)\n• Bachelor of Commerce (BCom)\n• Bachelor of Science in Hospitality Management\n\n**School of Science & Technology**\n• Bachelor of Science in Computer Science (CS)\n• Bachelor of Science in Applied Computer Technology (APT)\n• Bachelor of Business Information Technology (BBIT)\n• Bachelor of Science in Management Information Technology (BMIT)\n\n**School of Humanities & Social Sciences**\n• Bachelor of Arts in Communication\n• Bachelor of Arts in Psychology\n• Bachelor of Arts in International Relations\n\n**School of Pharmacy & Health Sciences**\n• Bachelor of Pharmacy\n\n**School of Law**\n• Bachelor of Laws (LLB)\n\nFor a complete and up-to-date list, visit usiu.ac.ke/academics.",
    keywords: ["programs", "courses", "degrees", "majors", "what can i study", "bachelor"],
  },
  {
    category: "academics",
    question: "How does the grading system work at USIU-Africa?",
    answer:
      "USIU-Africa uses a 4.0 GPA grading scale:\n\n| Grade | Percentage | GPA Points | Description |\n|-------|-----------|------------|-------------|\n| A | 90–100% | 4.0 | Excellent |\n| A- | 85–89% | 3.7 | |\n| B+ | 80–84% | 3.3 | |\n| B | 75–79% | 3.0 | Good |\n| B- | 70–74% | 2.7 | |\n| C+ | 65–69% | 2.3 | |\n| C | 60–64% | 2.0 | Satisfactory |\n| C- | 55–59% | 1.7 | |\n| D+ | 50–54% | 1.3 | |\n| D | 45–49% | 1.0 | Passing |\n| F | Below 45% | 0.0 | Failing |\n\nA minimum CGPA of 2.0 is required to remain in good academic standing.",
    keywords: ["grades", "gpa", "grading", "marks", "score", "academic standing"],
  },
  {
    category: "academics",
    question: "How do I get my official transcripts?",
    answer:
      "To request official transcripts:\n\n1. **Log in** to the student portal at my.usiu.ac.ke\n2. Navigate to **Academic Records → Transcript Request**\n3. Fill in the request form specifying the number of copies and destination\n4. **Pay the transcript fee** (KES 500 per copy for local; KES 1,000 for international)\n5. Allow **3–5 working days** for processing\n\nTranscripts can be collected from the Registrar's Office or sent directly to institutions via official mail. For urgent requests, contact the Registrar at registrar@usiu.ac.ke.",
    keywords: ["transcript", "records", "academic records", "certificate", "official document"],
  },

  // FINANCE
  {
    category: "finance",
    question: "What are the tuition fees at USIU-Africa?",
    answer:
      "Tuition fees vary by program and are charged per credit hour. As a general guide:\n\n| Program Level | Fee per Credit Hour |\n|--------------|--------------------|\n| Undergraduate | KES 14,000 – 18,000 |\n| Graduate | KES 18,000 – 25,000 |\n\nA typical undergraduate course is 3 credit hours. Most students take 15–18 credit hours per trimester.\n\n**Additional fees include:**\n• Registration fee: KES 5,000 per trimester\n• Student activity fee: KES 3,500 per trimester\n• Library fee: KES 2,500 per trimester\n\nFor the exact fee schedule for your specific program, visit the Finance Office or check usiu.ac.ke/fees. Fees are reviewed annually.",
    keywords: ["fees", "tuition", "cost", "how much", "payment", "charges"],
  },
  {
    category: "finance",
    question: "Are there scholarships available?",
    answer:
      "Yes, USIU-Africa offers several scholarship and financial aid opportunities:\n\n**Merit-Based Scholarships**\n• Academic Excellence Scholarship (for students with CGPA ≥ 3.5)\n• Dean's List Scholarship\n\n**Need-Based Aid**\n• USIU Bursary Fund\n• Government Higher Education Loans Board (HELB) — for Kenyan students\n\n**External Scholarships**\n• Mastercard Foundation Scholars Program\n• Various corporate and NGO scholarships\n\n**How to Apply:**\n1. Visit the Financial Aid Office or the student portal\n2. Submit a scholarship application with supporting documents\n3. Deadlines are typically 4–6 weeks before each trimester\n\nContact financialaid@usiu.ac.ke for more information.",
    keywords: ["scholarship", "financial aid", "bursary", "helb", "funding", "discount"],
  },
  {
    category: "finance",
    question: "What are the payment options for tuition?",
    answer:
      "USIU-Africa offers flexible payment options:\n\n**Payment Methods:**\n• **M-Pesa Paybill:** Business No. 522522, Account: Your Student ID\n• **Bank Transfer:** Equity Bank — USIU-Africa Account\n• **Credit/Debit Card:** Via the student portal\n• **Cash/Cheque:** At the Finance Office (Ground Floor, Main Building)\n\n**Payment Plans:**\n• Full payment before the semester begins (5% early payment discount)\n• 50% at registration, 50% by mid-semester\n• Installment plan (requires approval from Finance Office)\n\nStudents with outstanding balances exceeding KES 50,000 may be deregistered from courses. Contact finance@usiu.ac.ke for payment plan arrangements.",
    keywords: ["payment", "mpesa", "bank", "how to pay", "installment", "balance"],
  },

  // REGISTRATION
  {
    category: "registration",
    question: "How do I register for courses?",
    answer:
      "Course registration at USIU-Africa is done online through the student portal:\n\n1. **Log in** to my.usiu.ac.ke with your student credentials\n2. Navigate to **Registration → Course Registration**\n3. **Clear any financial holds** — you must have paid at least 50% of fees\n4. **Select your courses** from the available sections\n5. **Confirm your registration** and print/save your timetable\n\n**Important Notes:**\n• Registration opens 2 weeks before each trimester begins\n• Consult your academic advisor before registering\n• Maximum load is 21 credit hours per trimester (requires Dean's approval)\n• Minimum load for full-time status is 12 credit hours\n\nFor registration issues, contact the Registrar's Office at registrar@usiu.ac.ke.",
    keywords: ["register", "registration", "courses", "enroll", "sign up", "timetable"],
  },
  {
    category: "registration",
    question: "What is the add/drop policy?",
    answer:
      "USIU-Africa has a defined add/drop period each trimester:\n\n**Add Period:** First 2 weeks of the trimester\n• You can add courses without academic penalty\n• Subject to space availability and prerequisites\n\n**Drop Period:** Weeks 1–4 of the trimester\n• Dropping in weeks 1–2: No record on transcript\n• Dropping in weeks 3–4: 'W' (Withdrawal) appears on transcript\n• After week 4: Course remains on transcript with the earned grade\n\n**Process:**\n1. Complete the Add/Drop form (available on the portal or Registrar's Office)\n2. Get your academic advisor's signature\n3. Submit to the Registrar's Office before the deadline\n\nWithdrawing from all courses in a trimester requires a formal Leave of Absence application.",
    keywords: ["add", "drop", "withdraw", "change courses", "leave", "w grade"],
  },

  // CAMPUS LIFE
  {
    category: "campus",
    question: "Is there student housing available on campus?",
    answer:
      "Yes, USIU-Africa offers on-campus housing for students:\n\n**Available Accommodation:**\n• Single rooms\n• Double rooms (shared)\n• Self-catering apartments\n\n**Facilities Include:**\n• High-speed Wi-Fi\n• 24-hour security\n• Laundry facilities\n• Common rooms and study areas\n\n**How to Apply:**\n1. Submit a housing application via the student portal\n2. Pay the housing deposit (KES 20,000)\n3. Housing is allocated on a first-come, first-served basis\n\n**Costs:** Approximately KES 25,000–45,000 per trimester depending on room type.\n\nFor more information, contact the Student Affairs Office at studentaffairs@usiu.ac.ke or visit the Housing Office in the Student Center.",
    keywords: ["housing", "hostel", "accommodation", "dormitory", "where to stay", "residence"],
  },
  {
    category: "campus",
    question: "What student clubs and organizations are available?",
    answer:
      "USIU-Africa has a vibrant campus life with over 50 student clubs and organizations:\n\n**Academic & Professional:**\n• Computer Science Society\n• Business Students Association\n• Law Society\n• Medical & Pharmacy Society\n\n**Cultural & Social:**\n• African Students Association\n• International Students Club\n• Drama & Arts Club\n• Music Society\n\n**Sports:**\n• Football, Basketball, Volleyball teams\n• Athletics Club\n• Swimming Club\n\n**Community Service:**\n• USIU Rotaract Club\n• Environmental Club\n• Peer Counseling Club\n\nTo join a club, attend the annual **Club Fair** held at the beginning of each academic year, or contact the Student Affairs Office. Starting a new club requires a minimum of 10 members and approval from the Student Government.",
    keywords: ["clubs", "organizations", "activities", "sports", "social", "extracurricular"],
  },

  // LIBRARY & IT
  {
    category: "library",
    question: "How do I access the library and online resources?",
    answer:
      "USIU-Africa has a well-equipped library and extensive online resources:\n\n**Physical Library (Freida Brown Memorial Library):**\n• Located in the Main Academic Building\n• Open: Monday–Friday 7:30am–10:00pm, Saturday 8:00am–6:00pm\n• Over 80,000 physical volumes\n\n**Online Resources (accessible 24/7):**\n• **JSTOR, EBSCOhost, ProQuest** — academic journals and databases\n• **eBooks** via the library portal\n• Access via: library.usiu.ac.ke using your student credentials\n\n**How to Access:**\n1. Use your student ID and password\n2. On-campus: direct access\n3. Off-campus: use the VPN or library proxy link\n\nFor research assistance, book a session with a librarian at library@usiu.ac.ke.",
    keywords: ["library", "books", "research", "journals", "database", "online resources", "jstor"],
  },
  {
    category: "library",
    question: "How do I get IT support?",
    answer:
      "The USIU-Africa IT Help Desk provides comprehensive technical support:\n\n**Services Available:**\n• Student email setup and password reset\n• Wi-Fi connectivity issues\n• Student portal access problems\n• Software installation guidance\n• Computer lab support\n\n**Contact IT Support:**\n• **Email:** itsupport@usiu.ac.ke\n• **Phone:** +254 730 116 000 Ext. 1234\n• **Walk-in:** IT Help Desk, Ground Floor, Library Building\n• **Hours:** Monday–Friday, 8:00am–6:00pm\n\n**Self-Service Resources:**\n• IT knowledge base at it.usiu.ac.ke\n• Password reset portal at password.usiu.ac.ke\n\nFor urgent issues outside business hours, email itsupport@usiu.ac.ke and mark the subject as URGENT.",
    keywords: ["it", "tech support", "computer", "wifi", "password", "email", "portal access", "help desk"],
  },
];

export const SUGGESTIONS = [
  "What are the admission requirements?",
  "How do I register for courses?",
  "What scholarships are available?",
  "How does the grading system work?",
  "Is there student housing on campus?",
  "How do I access library resources?",
];

/**
 * Simple keyword-based search to find relevant FAQs
 */
export function searchKnowledgeBase(query: string, category?: string): FAQ[] {
  const lowerQuery = query.toLowerCase();
  const words = lowerQuery.split(/\s+/).filter((w) => w.length > 2);

  return KNOWLEDGE_BASE.filter((faq) => {
    if (category && faq.category !== category) return false;

    const searchText =
      `${faq.question} ${faq.answer} ${faq.keywords.join(" ")}`.toLowerCase();

    return words.some((word) => searchText.includes(word));
  }).sort((a, b) => {
    // Score by keyword matches
    const scoreA = words.filter((w) =>
      a.keywords.some((k) => k.includes(w))
    ).length;
    const scoreB = words.filter((w) =>
      b.keywords.some((k) => k.includes(w))
    ).length;
    return scoreB - scoreA;
  });
}

/**
 * Generate a chatbot response based on the query
 */
export function generateResponse(query: string, category?: string): string {
  const results = searchKnowledgeBase(query, category);

  if (results.length === 0) {
    return `I'm sorry, I couldn't find specific information about that in my knowledge base. Here are some things I can help you with:\n\n• **Admissions** — requirements, applications, deadlines\n• **Academics** — programs, grading, transcripts\n• **Finance** — fees, scholarships, payment options\n• **Registration** — course registration, add/drop policy\n• **Campus Life** — housing, clubs, facilities\n• **Library & IT** — resources, technical support\n\nFor more specific queries, please contact the relevant office directly or visit **usiu.ac.ke**. You can also reach the main switchboard at **+254 730 116 000**.`;
  }

  const primary = results[0];
  let response = primary.answer;

  if (results.length > 1) {
    const related = results
      .slice(1, 3)
      .map((r) => `• ${r.question}`)
      .join("\n");
    response += `\n\n---\n**Related questions you might find helpful:**\n${related}`;
  }

  return response;
}
