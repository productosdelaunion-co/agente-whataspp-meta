interface MessageBubbleProps {
  role: "user" | "assistant" | "human";
  content: string;
  mediaUrl?: string | null;
  mediaContentType?: string | null;
  createdAt: number;
}

export default function MessageBubble({
  role,
  content,
  mediaUrl,
  mediaContentType,
  createdAt,
}: MessageBubbleProps) {
  const isUser = role === "user";
  const isHuman = role === "human";
  const isImage = Boolean(mediaUrl && mediaContentType?.startsWith("image/"));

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
        {mediaUrl && isImage && (
          <a href={mediaUrl} target="_blank" rel="noreferrer">
            <img
              src={mediaUrl}
              alt="Adjunto"
              className="mb-1 max-h-60 w-full rounded-lg object-cover"
            />
          </a>
        )}
        {mediaUrl && !isImage && (
          <a
            href={mediaUrl}
            target="_blank"
            rel="noreferrer"
            className={`mb-1 flex items-center gap-1 underline ${isUser ? "text-gray-700" : "text-white"}`}
          >
            📎 Ver archivo adjunto
          </a>
        )}
        {content && <p className="whitespace-pre-wrap break-words">{content}</p>}
        <p className={`mt-1 text-[11px] ${isUser ? "text-gray-400" : "text-white/70"}`}>
          {time}
        </p>
      </div>
    </div>
  );
}
