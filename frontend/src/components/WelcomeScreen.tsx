import { CATEGORIES } from "@/lib/chatbot-knowledge";

interface WelcomeScreenProps {
  onCategorySelect: (categoryId: string) => void;
}

const HERO_IMAGE =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663405700134/SCoa7jgsg7KKhumC6aQ3f9/chatbot-hero-YzDp2mv6XSdrvWWbbnP4Eh.webp";
const BOT_AVATAR =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663405700134/SCoa7jgsg7KKhumC6aQ3f9/chatbot-avatar-dFPd5JHnHmSnuBYuCnQjbe.webp";

export function WelcomeScreen({ onCategorySelect }: WelcomeScreenProps) {
  return (
    <div className="flex-1 overflow-y-auto chat-scroll">
      {/* Hero Banner */}
      <div className="relative h-48 overflow-hidden">
        <img
          src={HERO_IMAGE}
          alt="USIU-Africa Campus"
          className="w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, oklch(0.32 0.09 155 / 0.3), oklch(0.22 0.06 155 / 0.7))",
          }}
        />
        <div className="absolute bottom-4 left-5 right-5">
          <div className="flex items-center gap-3">
            <img
              src={BOT_AVATAR}
              alt="USIU Assistant"
              className="w-12 h-12 rounded-full object-cover border-2 border-white/30 shadow-lg"
            />
            <div>
              <h1
                className="text-xl font-bold leading-tight"
                style={{
                  fontFamily: "'DM Serif Display', serif",
                  color: "oklch(0.97 0.01 85)",
                }}
              >
                Hello! I'm your USIU Assistant
              </h1>
              <p className="text-sm" style={{ color: "oklch(0.85 0.04 85)" }}>
                Here to help with all your university queries
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-5">
        <p
          className="text-sm leading-relaxed mb-5"
          style={{ color: "oklch(0.42 0.06 155)" }}
        >
          I can answer questions about admissions, academic programs, fees,
          registration, campus life, and more. Select a topic below or type
          your question to get started.
        </p>

        {/* Category grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onCategorySelect(cat.id)}
              className="flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all duration-150 hover:shadow-md active:scale-98 group"
              style={{
                background: "oklch(0.995 0.006 85)",
                borderColor: "oklch(0.88 0.02 85)",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor =
                  "oklch(0.72 0.17 75)";
                (e.currentTarget as HTMLElement).style.background =
                  "oklch(0.99 0.015 85)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor =
                  "oklch(0.88 0.02 85)";
                (e.currentTarget as HTMLElement).style.background =
                  "oklch(0.995 0.006 85)";
              }}
            >
              <span className="text-xl shrink-0 mt-0.5">{cat.icon}</span>
              <div>
                <div
                  className="text-sm font-semibold leading-tight"
                  style={{ color: "oklch(0.28 0.08 155)" }}
                >
                  {cat.label}
                </div>
                <div
                  className="text-xs mt-0.5 leading-tight"
                  style={{ color: "oklch(0.52 0.05 155)" }}
                >
                  {cat.description}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Info note */}
        <div
          className="mt-5 p-3 rounded-xl border text-xs leading-relaxed"
          style={{
            background: "oklch(0.96 0.02 85)",
            borderColor: "oklch(0.88 0.02 85)",
            color: "oklch(0.42 0.06 155)",
          }}
        >
          <strong>Note:</strong> For complex or personal queries, please
          contact the relevant office directly or visit{" "}
          <a
            href="https://usiu.ac.ke"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "oklch(0.42 0.12 75)" }}
            className="underline"
          >
            usiu.ac.ke
          </a>
          .
        </div>
      </div>
    </div>
  );
}
