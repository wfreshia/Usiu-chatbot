//
import { Streamdown } from "streamdown";

interface ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

const BOT_AVATAR =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663405700134/SCoa7jgsg7KKhumC6aQ3f9/chatbot-avatar-dFPd5JHnHmSnuBYuCnQjbe.webp";

export function ChatMessage({ role, content, timestamp }: ChatMessageProps) {
  const isUser = role === "user";
  const timeStr = timestamp.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (isUser) {
    return (
      <div className="flex justify-end gap-2.5 px-4 py-1.5">
        <div className="max-w-[75%] flex flex-col items-end gap-1">
          <div
            className="rounded-2xl rounded-tr-sm px-4 py-3 text-sm leading-relaxed"
            style={{
              background: "linear-gradient(135deg, #1e3a5f, #0f172a)",
              color: "#f1f5f9",
              fontFamily: "'DM Sans', sans-serif",
              boxShadow: "0 2px 12px rgba(15,23,42,0.15)",
            }}
          >
            {content}
          </div>
          <span
            className="text-xs px-1"
            style={{ color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}
          >
            {timeStr}
          </span>
        </div>
        {/* User avatar */}
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 mt-1"
          style={{
            background: "linear-gradient(135deg, #c9a84c, #f0d080)",
            color: "#0f172a",
            fontFamily: "'DM Sans', sans-serif",
            boxShadow: "0 2px 8px rgba(201,168,76,0.3)",
          }}
        >
          S
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start gap-2.5 px-4 py-1.5">
      {/* Bot avatar */}
      <img
        src={BOT_AVATAR}
        alt="USIU Assistant"
        className="w-8 h-8 rounded-xl object-cover shrink-0 mt-1"
        style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.12)", border: "1.5px solid #e2e8f0" }}
      />
      <div className="max-w-[80%] flex flex-col items-start gap-1">
        <div
          className="rounded-2xl rounded-tl-sm px-4 py-3 text-sm leading-relaxed"
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderLeft: "3px solid #c9a84c",
            color: "#1e293b",
            fontFamily: "'DM Sans', sans-serif",
            boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
          }}
        >
          <div className="prose prose-sm max-w-none prose-headings:font-semibold prose-p:my-1 prose-ul:my-1 prose-li:my-0"
            style={{ fontFamily: "'DM Sans', sans-serif" }}
          >
            <Streamdown>{content}</Streamdown>
          </div>
        </div>
        <span
          className="text-xs px-1"
          style={{ color: "#94a3b8", fontFamily: "'DM Sans', sans-serif" }}
        >
          USIU Assistant · {timeStr}
        </span>
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex justify-start gap-2.5 px-4 py-1.5">
      <img
        src={BOT_AVATAR}
        alt="USIU Assistant"
        className="w-8 h-8 rounded-xl object-cover shrink-0 mt-1"
        style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.12)", border: "1.5px solid #e2e8f0" }}
      />
      <div
        className="rounded-2xl rounded-tl-sm px-4 py-3.5 flex items-center gap-1.5"
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderLeft: "3px solid #c9a84c",
          boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
        }}
      >
        <span className="typing-dot w-2 h-2 rounded-full" style={{ background: "#c9a84c" }} />
        <span className="typing-dot w-2 h-2 rounded-full" style={{ background: "#c9a84c" }} />
        <span className="typing-dot w-2 h-2 rounded-full" style={{ background: "#c9a84c" }} />
      </div>
    </div>
  );
}
