const PROMPT_HISTORY_KEY = "zen:user_prompt_history";
const MAX_PROMPT_HISTORY = 50;

const getStoredPromptHistory = (): string[] => {
  try {
    const raw = localStorage.getItem(PROMPT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const savePromptToHistory = (prompt: string) => {
  if (!prompt || !prompt.trim()) return;
  const clean = prompt.trim();
  try {
    const history = getStoredPromptHistory().filter((p) => p !== clean);
    history.push(clean);
    if (history.length > MAX_PROMPT_HISTORY) {
      history.splice(0, history.length - MAX_PROMPT_HISTORY);
    }
    localStorage.setItem(PROMPT_HISTORY_KEY, JSON.stringify(history));
  } catch {}
};
