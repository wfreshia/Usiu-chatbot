import "dotenv/config";
import { connectDB } from "./connection";
import { Category, FAQ } from "./model";

const CATEGORIES = [
  { _id: "admissions",   label: "Admissions",     icon: "🎓", color: "bg-green-100 text-green-800 border-green-200",    description: "Entry requirements, applications, and enrollment",   sortOrder: 1 },
  { _id: "academics",    label: "Academics",      icon: "📚", color: "bg-amber-100 text-amber-800 border-amber-200",    description: "Programs, courses, grades, and transcripts",        sortOrder: 2 },
  { _id: "finance",      label: "Finance & Fees", icon: "💰", color: "bg-blue-100 text-blue-800 border-blue-200",       description: "Tuition, scholarships, and payment plans",          sortOrder: 3 },
  { _id: "registration", label: "Registration",   icon: "📋", color: "bg-purple-100 text-purple-800 border-purple-200", description: "Course registration, add/drop, and timetables",      sortOrder: 4 },
  { _id: "campus",       label: "Campus Life",    icon: "🏫", color: "bg-orange-100 text-orange-800 border-orange-200", description: "Housing, clubs, facilities, and student services",   sortOrder: 5 },
  { _id: "library",      label: "Library & IT",   icon: "💻", color: "bg-teal-100 text-teal-800 border-teal-200",       description: "Library resources, IT support, and online systems", sortOrder: 6 },
];

const FAQS = [
  {
    categoryId: "admissions",
    question: "What are the admission requirements for undergraduate programs?",
    answer: "To be admitted to USIU-Africa for an undergraduate program, you generally need:\n\n• **Kenya Certificate of Secondary Education (KCSE)** with a minimum mean grade of C+ (plus), or equivalent\n• **A-Level results** with at least 2 principal passes, or\n• **International Baccalaureate (IB)** diploma\n\nYou should also submit:\n1. Completed application form\n2. Official transcripts/certificates\n3. Copy of national ID or passport\n4. Two passport-size photographs\n5. Application fee payment receipt",
    keywords: ["admission", "requirements", "apply", "kcse", "entry", "undergraduate", "enroll"],
  },
  {
    categoryId: "admissions",
    question: "How do I apply to USIU-Africa?",
    answer: "You can apply to USIU-Africa through the following steps:\n\n1. **Visit the admissions portal** at admissions.usiu.ac.ke\n2. **Create an account** and fill in the online application form\n3. **Upload required documents** (transcripts, ID, photos)\n4. **Pay the application fee** of KES 2,000 (non-refundable)\n5. **Submit your application** and await a response\n\nYou will receive an email notification within 2–3 weeks.",
    keywords: ["apply", "application", "how to apply", "admission process", "portal"],
  },
  {
    categoryId: "admissions",
    question: "When are the application deadlines?",
    answer: "USIU-Africa operates on a trimester system with three intakes per year:\n\n| Intake | Deadline | Classes Begin |\n|--------|----------|---------------|\n| September | July 31 | Early September |\n| January | November 30 | Early January |\n| May | March 31 | Early May |",
    keywords: ["deadline", "intake", "when", "semester", "trimester", "dates"],
  },
  {
    categoryId: "admissions",
    question: "Does USIU-Africa accept international students?",
    answer: "Yes! USIU-Africa has students from over 70 countries. International students need:\n\n• Equivalency assessment of foreign qualifications\n• Student visa (Class G) for non-Kenyan students\n• Health insurance coverage\n• English proficiency proof (TOEFL/IELTS) if needed\n\nContact: international@usiu.ac.ke",
    keywords: ["international", "foreign", "visa", "overseas", "non-kenyan"],
  },
  {
    categoryId: "academics",
    question: "What undergraduate programs does USIU-Africa offer?",
    answer: "USIU-Africa offers programs across five schools:\n\n**Chandaria School of Business:** BSBA, BCom, Hospitality Management\n\n**School of Science & Technology:** Computer Science, BBIT, BMIT, Applied Computer Technology\n\n**School of Humanities & Social Sciences:** Communication, Psychology, International Relations\n\n**School of Pharmacy & Health Sciences:** Bachelor of Pharmacy\n\n**School of Law:** Bachelor of Laws (LLB)\n\nVisit usiu.ac.ke/academics for the full list.",
    keywords: ["programs", "courses", "degrees", "majors", "what can i study", "bachelor"],
  },
  {
    categoryId: "academics",
    question: "How does the grading system work at USIU-Africa?",
    answer: "USIU-Africa uses a 4.0 GPA grading scale:\n\n| Grade | Percentage | GPA |\n|-------|-----------|-----|\n| A | 90–100% | 4.0 |\n| A- | 85–89% | 3.7 |\n| B+ | 80–84% | 3.3 |\n| B | 75–79% | 3.0 |\n| C | 60–64% | 2.0 |\n| D | 45–49% | 1.0 |\n| F | Below 45% | 0.0 |\n\nMinimum CGPA of 2.0 required to remain in good standing.",
    keywords: ["grades", "gpa", "grading", "marks", "score", "academic standing"],
  },
  {
    categoryId: "academics",
    question: "How do I get my official transcripts?",
    answer: "To request official transcripts:\n\n1. Log in to my.usiu.ac.ke\n2. Go to Academic Records → Transcript Request\n3. Fill in the form and pay the fee (KES 500/copy local, KES 1,000 international)\n4. Allow 3–5 working days for processing\n\nContact: registrar@usiu.ac.ke for urgent requests.",
    keywords: ["transcript", "records", "academic records", "certificate", "official document"],
  },
  {
    categoryId: "finance",
    question: "What are the tuition fees at USIU-Africa?",
    answer: "Tuition is charged per credit hour:\n\n| Level | Fee per Credit Hour |\n|-------|--------------------|\n| Undergraduate | KES 14,000 – 18,000 |\n| Graduate | KES 18,000 – 25,000 |\n\nAdditional per-trimester fees:\n• Registration: KES 5,000\n• Student activity: KES 3,500\n• Library: KES 2,500\n\nVisit usiu.ac.ke/fees for the exact schedule.",
    keywords: ["fees", "tuition", "cost", "how much", "payment", "charges"],
  },
  {
    categoryId: "finance",
    question: "Are there scholarships available?",
    answer: "Yes, USIU-Africa offers several options:\n\n**Merit-Based:** Academic Excellence Scholarship (CGPA ≥ 3.5), Dean's List Scholarship\n\n**Need-Based:** USIU Bursary Fund, HELB loans (Kenyan students)\n\n**External:** Mastercard Foundation Scholars Program, corporate and NGO scholarships\n\nContact: financialaid@usiu.ac.ke",
    keywords: ["scholarship", "financial aid", "bursary", "helb", "funding", "discount"],
  },
  {
    categoryId: "finance",
    question: "What are the payment options for tuition?",
    answer: "USIU-Africa accepts:\n\n• **M-Pesa Paybill:** Business No. 522522, Account: Your Student ID\n• **Bank Transfer:** Equity Bank — USIU-Africa Account\n• **Card:** Via the student portal\n• **Cash/Cheque:** Finance Office, Ground Floor, Main Building\n\nPayment Plans: Full payment (5% discount), 50/50 split, or installment plan.\n\nContact: finance@usiu.ac.ke",
    keywords: ["payment", "mpesa", "bank", "how to pay", "installment", "balance"],
  },
  {
    categoryId: "registration",
    question: "How do I register for courses?",
    answer: "Course registration is done online:\n\n1. Log in to my.usiu.ac.ke\n2. Go to Registration → Course Registration\n3. Clear financial holds (must have paid ≥ 50% of fees)\n4. Select your courses\n5. Confirm and save your timetable\n\nRegistration opens 2 weeks before each trimester. Full-time = minimum 12 credit hours.\n\nContact: registrar@usiu.ac.ke",
    keywords: ["register", "registration", "courses", "enroll", "sign up", "timetable"],
  },
  {
    categoryId: "registration",
    question: "What is the add/drop policy?",
    answer: "**Add Period:** Weeks 1–2 — add courses without penalty\n\n**Drop Period:** Weeks 1–4\n• Weeks 1–2: No record on transcript\n• Weeks 3–4: W (Withdrawal) recorded\n• After week 4: Earned grade stays\n\nComplete the Add/Drop form, get advisor signature, and submit to the Registrar before the deadline.",
    keywords: ["add", "drop", "withdraw", "change courses", "leave", "w grade"],
  },
  {
    categoryId: "campus",
    question: "Is there student housing available on campus?",
    answer: "Yes, on-campus housing includes:\n\n• Single rooms\n• Double rooms (shared)\n• Self-catering apartments\n\nFacilities: Wi-Fi, 24hr security, laundry, common rooms\n\nCosts: KES 25,000–45,000 per trimester\n\nApply via the student portal and pay a KES 20,000 deposit. Allocated first-come, first-served.\n\nContact: studentaffairs@usiu.ac.ke",
    keywords: ["housing", "hostel", "accommodation", "dormitory", "where to stay", "residence"],
  },
  {
    categoryId: "campus",
    question: "What student clubs and organizations are available?",
    answer: "USIU-Africa has over 50 clubs:\n\n**Academic:** CS Society, Business Students Association, Law Society\n\n**Cultural:** African Students Association, International Students Club, Drama & Arts\n\n**Sports:** Football, Basketball, Volleyball, Athletics, Swimming\n\n**Community:** Rotaract Club, Environmental Club, Peer Counseling\n\nAttend the annual Club Fair or contact Student Affairs to join.",
    keywords: ["clubs", "organizations", "activities", "sports", "social", "extracurricular"],
  },
  {
  categoryId: "campus",
  question: "Tell me about campus life at USIU-Africa",
  answer: "Campus life at USIU-Africa is vibrant and diverse. Students enjoy a mix of academic and social activities including clubs, sports, and cultural events. The university has modern facilities, student organizations, and social spaces that create a lively campus environment. Students can also relax at nearby places like Two Rivers Mall.",
  keywords: [
    "campus life",
    "student life",
    "life at usiu",
    "campus experience",
    "university life",
    "social life"
  ]
},
  {
    categoryId: "campus",
    question: "What facilities are available on campus?",
    answer: "USIU-Africa offers:\n\n• **Library:** 80,000+ volumes, study spaces, online databases\n• **Computer Labs:** 24/7 access with printing services\n• **Sports Complex:** Gym, courts, fields, swimming pool\n• **Health Center:** Medical services and counseling\n• **Cafeteria:** Multiple dining options with meal plans\n\nAll facilities are included in student fees. Contact Student Affairs for access and hours.",
    keywords: ["facilities", "library", "sports complex", "health center", "cafeteria", "what's on campus"],
  },
  {
    categoryId: "library",
    question: "What are the library hours and resources?",
    answer: "**Freida Brown Memorial Library:**\n• Mon–Fri: 7:30am–10:00pm\n• Saturday: 8:00am–6:00pm\n• 80,000+ volumes\n\n**Online (24/7):** JSTOR, EBSCOhost, ProQuest, eBooks\nAccess at library.usiu.ac.ke with your student credentials.\n\nOff-campus: use the VPN or library proxy link.\n\nContact: library@usiu.ac.ke",
    keywords: ["library", "hours", "resources", "journals", "database", "online resources", "jstor"],
  },
  {
    categoryId: "library",
    question: "How do I access the library and online resources?",
    answer: "**Freida Brown Memorial Library:**\n• Mon–Fri: 7:30am–10:00pm\n• Saturday: 8:00am–6:00pm\n• 80,000+ volumes\n\n**Online (24/7):** JSTOR, EBSCOhost, ProQuest, eBooks\nAccess at library.usiu.ac.ke with your student credentials.\n\nOff-campus: use the VPN or library proxy link.\n\nContact: library@usiu.ac.ke",
    keywords: ["library", "books", "research", "journals", "database", "online resources", "jstor"],
  },
  {
    categoryId: "library",
    question: "How do I get IT support?",
    answer: "**IT Help Desk:**\n• Email: itsupport@usiu.ac.ke\n• Phone: +254 730 116 000 Ext. 1234\n• Walk-in: Ground Floor, Library Building\n• Hours: Mon–Fri, 8:00am–6:00pm\n\nServices: email setup, password reset, Wi-Fi issues, portal access, computer labs\n\nSelf-service: it.usiu.ac.ke | password.usiu.ac.ke",
    keywords: ["it", "tech support", "computer", "wifi", "password", "email", "portal access", "help desk"],
  },
];

async function seed() {
  console.log("🌱 Seeding MongoDB — USIU Chatbot...\n");
  await connectDB();
  await Promise.all([Category.deleteMany({}), FAQ.deleteMany({})]);
  console.log("✅ Cleared existing data");
  await Category.insertMany(CATEGORIES);
  console.log(`✅ Inserted ${CATEGORIES.length} categories`);
  await FAQ.insertMany(FAQS);
  console.log(`✅ Inserted ${FAQS.length} FAQs`);
  console.log("\n🎉 Seed complete! Your MongoDB is ready.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});