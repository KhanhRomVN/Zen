const AGENT_MESSAGE_REGEX =
  /<agent-message from="([^"]+)">\n([\s\S]*?)\n<\/agent-message>/;

export const wrapAgentMessage = (from: string, content: string): string =>
  `<agent-message from="${from}">\n${content}\n</agent-message>`;

export const parseAgentMessage = (
  content: string,
): { from: string; body: string } | null => {
  const match = content.match(AGENT_MESSAGE_REGEX);
  return match ? { from: match[1], body: match[2] } : null;
};