/**
 * ------------------------------------------------------------------
 * Conversation Title Utils
 * ------------------------------------------------------------------
 * Trích nội dung người dùng và tiêu đề conversation từ message.
 *
 * Main functions:
 * - parseUserContent()        : Lấy nội dung gốc từ thẻ <user-message>
 * - extractFirstUserMessage() : Tiêu đề ngắn từ message user đầu tiên
 * ------------------------------------------------------------------
 */

// ─── Functions ──────────────────────────────────────────────────────────
export const USER_MESSAGE_REGEX = /## User Message\n<user-message>\n([\s\S]*?)\n<\/user-message>/;

export const parseUserContent = (content: string): string => {
  const match = content.match(USER_MESSAGE_REGEX);
  if (match) return match[1];

  let cleaned = content
    .replace(/^<user-message>\n?/, "")
    .replace(/\n?<\/user-message>[\s\S]*$/, "");

  if (cleaned.startsWith("```") && cleaned.includes("```", 3)) {
    cleaned = cleaned.split("```")[1]?.trim() || cleaned;
  }
  return cleaned || "";
};

export const extractFirstUserMessage = (messages: any[]): string => {
  if (!messages || !messages.length) return "";
  const firstUserMsg = messages.find((msg) => msg.role === "user");
  if (!firstUserMsg) return "";

  const rawContent =
    typeof firstUserMsg.content === "string" ? firstUserMsg.content : "";
  const parsed = parseUserContent(rawContent).trim();

  // Take first line or truncate to reasonable length for title
  const lines = parsed.split("\n").filter((l) => l.trim());
  const titleCandidate = lines[0] || parsed.substring(0, 60);

  return titleCandidate.length > 60
    ? titleCandidate.substring(0, 57) + "..."
    : titleCandidate;
};