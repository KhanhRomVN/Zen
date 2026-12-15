import { useMemo } from "react";

export interface ChatTokenStats {
  tokens: number | undefined;
  requests: number | undefined;
}

export const useChatTokenStats = (
  messages: any[],
  providers: any[],
  providerId: string | undefined,
): ChatTokenStats =>
  useMemo(() => {
    let tokens = 0;
    let msgs = 0;
    let pendingReqTokens = 0;
    let historyTokens = 0;
    const tokenCountMode =
      providers.find(
        (p: any) => p.provider_id?.toLowerCase() === providerId?.toLowerCase(),
      )?.token_count_mode ?? "incremental";
    for (const msg of messages) {
      if (msg.isCancelled) continue;
      if (msg.role === "user") {
        const uTok = msg.token_usage ?? msg.usage?.prompt_tokens ?? 0;
        pendingReqTokens += uTok;
      } else if (msg.role === "assistant") {
        if (!msg.uiHidden) msgs++;
        const aResTok = msg.usage?.completion_tokens ?? msg.token_usage ?? 0;
        const reqTok =
          tokenCountMode === "cumulative"
            ? (msg.usage?.prompt_tokens ?? historyTokens + pendingReqTokens)
            : pendingReqTokens;
        tokens += reqTok + aResTok;
        historyTokens += pendingReqTokens + aResTok;
        pendingReqTokens = 0;
      }
    }

    return {
      tokens: tokens > 0 ? tokens : undefined,
      requests: msgs > 0 ? msgs : undefined,
    };
  }, [messages, providers, providerId]);