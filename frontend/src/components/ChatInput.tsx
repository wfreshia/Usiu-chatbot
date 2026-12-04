// ── ChatInput component: Textarea for user input with send button and suggestions
import { ArrowUp, Mic } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  suggestions: string[];
  showSuggestions: boolean;
}

export function ChatInput({
  onSend,
  isLoading,
  suggestions,
  showSuggestions,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    const trimmed = value.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    // Auto-resize
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  };

  const handleSuggestion = (suggestion: string) => {
    onSend(suggestion);
  };

  useEffect(() => {
    if (!isLoading && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isLoading]);

  return (
    <div
      className="border-t px-4 pt-3 pb-4"
      style={{
        borderColor: "oklch(0.88 0.02 85)",
        background: "oklch(0.985 0.012 85)",
      }}
    >
      {/* Suggestion pills */}
      {showSuggestions && (
        <div className="flex flex-wrap gap-2 mb-3">
          {suggestions.slice(0, 4).map((s) => (
            <button
              key={s}
              onClick={() => handleSuggestion(s)}
              disabled={isLoading}
              className="text-xs px-3 py-1.5 rounded-full border font-medium transition-all duration-150 hover:shadow-sm active:scale-95 disabled:opacity-50"
              style={{
                background: "oklch(0.995 0.006 85)",
                borderColor: "oklch(0.88 0.02 85)",
                color: "oklch(0.32 0.09 155)",
              }}
              onMouseEnter={(e) => {
                (e.target as HTMLElement).style.borderColor =
                  "oklch(0.72 0.17 75)";
                (e.target as HTMLElement).style.color = "oklch(0.42 0.12 75)";
              }}
              onMouseLeave={(e) => {
                (e.target as HTMLElement).style.borderColor =
                  "oklch(0.88 0.02 85)";
                (e.target as HTMLElement).style.color = "oklch(0.32 0.09 155)";
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input row */}
      <div
        className="flex items-end gap-2 rounded-2xl border px-4 py-2.5 shadow-sm transition-shadow focus-within:shadow-md"
        style={{
          background: "oklch(0.995 0.006 85)",
          borderColor: "oklch(0.88 0.02 85)",
        }}
        onFocus={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor =
            "oklch(0.72 0.17 75)";
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            (e.currentTarget as HTMLElement).style.borderColor =
              "oklch(0.88 0.02 85)";
          }
        }}
      >
        <Mic
          size={16}
          className="mb-1.5 shrink-0"
          style={{ color: "oklch(0.62 0.05 85)" }}
        />
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder="Ask me anything about USIU-Africa…"
          rows={1}
          disabled={isLoading}
          className="flex-1 resize-none bg-transparent text-sm outline-none leading-relaxed placeholder:text-muted-foreground disabled:opacity-60"
          style={{
            color: "oklch(0.22 0.04 155)",
            minHeight: "24px",
            maxHeight: "120px",
          }}
        />
        <button
          onClick={handleSend}
          disabled={!value.trim() || isLoading}
          className="mb-0.5 w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-150 active:scale-90 disabled:opacity-40"
          style={{
            background:
              value.trim() && !isLoading
                ? "oklch(0.32 0.09 155)"
                : "oklch(0.88 0.02 85)",
            color:
              value.trim() && !isLoading
                ? "oklch(0.97 0.01 85)"
                : "oklch(0.62 0.05 85)",
          }}
        >
          <ArrowUp size={15} />
        </button>
      </div>
      <p
        className="text-xs mt-1.5 text-center"
        style={{ color: "oklch(0.72 0.04 85)" }}
      >
        Press Enter to send · Shift+Enter for new line
      </p>
    </div>
  );
}
