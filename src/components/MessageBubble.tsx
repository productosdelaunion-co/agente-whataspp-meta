interface MessageBubbleProps {
  role: "user" | "assistant" | "human";
  content: string;
  createdAt: number;
}

export default function MessageBubble({ role, content, createdAt }: MessageBubbleProps) {
  const isUser = role === "user";
  const isHuman = role === "human";

  const time = new Date(createdAt * 1000).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className={`flex ${isUser ? "justify-start" : "justify-end"}`}>
      <div
        className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
          isUser
            ? "border border-gray-200 bg-white text-gray-900"
            : isHuman
              ? "bg-amber-500 text-white"
              : "bg-emerald-600 text-white"
        }`}
      >
        <p className="whitespace-pre-wrap break-words">{content}</p>
        <p className={`mt-1 text-[11px] ${isUser ? "text-gray-400" : "text-white/70"}`}>
          {time}
        </p>
      </div>
    </div>
  );
}
