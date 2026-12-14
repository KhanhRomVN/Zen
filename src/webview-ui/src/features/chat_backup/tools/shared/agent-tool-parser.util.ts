const readTag = (raw: string, tag: string): string | undefined => {
  const m = raw.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : undefined;
};

export const readJsonParams = (
  raw: string,
  tool: string,
): Record<string, any> | null => {
  const jsonMatch = raw.match(/```json\s*({[\s\S]*?})\s*```/);
  if (!jsonMatch) return null;
  try {
    const parsed = JSON.parse(jsonMatch[1]);
    return parsed.tool === tool && parsed.params ? parsed.params : null;
  } catch {
    return null;
  }
};

export const pickParam = (
  raw: string,
  jsonParams: Record<string, any> | null,
  name: string,
): string | undefined => {
  const v = jsonParams
    ? jsonParams[name]
    : (readTag(raw, name) ?? raw.match(new RegExp(`${name}="([^"]+)"`))?.[1]);
  return typeof v === "string" ? v.trim() : undefined;
};