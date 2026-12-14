export const PROMPT_LENGTH_COLOR: Record<string, string> = {
  none: "#64748b",
  short: "#14b8a6",
  medium: "#f59e0b",
  long: "#8b5cf6",
};
export const PROMPT_LENGTH_LABEL: Record<string, string> = {
  none: "No Prompt",
  short: "Short",
  medium: "Medium",
  long: "Long",
};

export const fmt = (num: number) => {
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M";
  if (num >= 1_000) return (num / 1_000).toFixed(1) + "K";
  return num.toString();
};

export const parseUserContent = (content: string): string => {
  const regex = /## User Message\n<user-message>\n([\s\S]*?)\n<\/user-message>/;
  const match = content.match(regex);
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

export const getFaviconUrl = (providerId: string, fallback?: string): string => {
  if (fallback) return fallback;
  const pid = providerId.toLowerCase();
  const domain = (() => {
    if (
      pid.includes("openai") ||
      pid.includes("chatgpt") ||
      pid.includes("gpt")
    )
      return "openai.com";
    if (pid.includes("anthropic") || pid.includes("claude"))
      return "anthropic.com";
    if (pid.includes("google") || pid.includes("gemini")) return "google.com";
    if (pid.includes("openrouter")) return "openrouter.ai";
    if (pid.includes("deepseek")) return "deepseek.com";
    if (pid.includes("grok") || pid.includes("xai") || pid.includes("x.ai"))
      return "x.ai";
    if (pid.includes("zenmux")) return "zenmux.ai";
    if (pid.includes("moonshot") || pid.includes("kimi")) return "moonshot.cn";
    if (
      pid.includes("qwen") ||
      pid.includes("alibaba") ||
      pid.includes("aliyun") ||
      pid.includes("dashscope")
    )
      return "qwen.ai";
    if (pid.includes("groq")) return "groq.com";
    if (pid.includes("mistral")) return "mistral.ai";
    if (
      pid.includes("glm") ||
      pid.includes("zai") ||
      pid.includes("z-ai") ||
      pid.includes("zhipu") ||
      pid.includes("bigmodel")
    )
      return "bigmodel.cn";
    if (pid.includes("cohere")) return "cohere.com";
    if (pid.includes("perplexity")) return "perplexity.ai";
    if (pid.includes("together")) return "together.ai";
    if (pid.includes("fireworks")) return "fireworks.ai";
    if (pid.includes("meta") || pid.includes("llama")) return "meta.com";
    if (pid.includes("siliconflow")) return "siliconflow.cn";
    if (pid.includes("baichuan")) return "baichuan-ai.com";
    if (pid.includes("minimax")) return "minimaxi.com";
    if (pid.includes("01wanwu") || pid.includes("yi-")) return "01.ai";
    return `${pid}.com`;
  })();
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
};