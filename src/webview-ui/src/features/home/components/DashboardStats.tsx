import React from "react";
import { motion } from "motion/react";
import { listItem } from "@/shared/motion/motion.presets";
import type { ConversationItem } from "@/features/history/history.exports";
import type { StatsPeriod } from "../hooks/useStatsPeriod";
import StatsGrid from "./StatsGrid";
import ModelDistribution from "./ModelDistribution";
import UsageChart from "./UsageChart";
import HistoryConversation from "./HistoryConversation";
import ProjectInfoSection from "./ProjectInfoSection";

interface DashboardStatsProps {
  todayTokens: number;
  todayRequests: number;
  favoriteModel: string;
  totalAccounts: number;
  modelDistribution: any[];
  providerFavicons: Record<string, string>;
  dailyUsage: any[];
  statsPeriod: StatsPeriod;
  conversations: ConversationItem[];
  isLoadingConversations: boolean;
  onLoadConversation?: (
    conversationId: string,
    tabId: number,
    folderPath: string | null,
  ) => void;
}

const DashboardStats = React.memo(
  ({
    todayTokens,
    todayRequests,
    favoriteModel,
    totalAccounts,
    modelDistribution,
    providerFavicons,
    dailyUsage,
    statsPeriod,
    conversations,
    isLoadingConversations,
    onLoadConversation,
  }: DashboardStatsProps) => {
    const percentChanges = React.useMemo(() => {
      const sorted = [...dailyUsage].sort((a, b) =>
        b.date.localeCompare(a.date),
      );
      const today = sorted[0];
      const yesterday = sorted[1];
      const tokenChange =
        yesterday?.tokens && today?.tokens
          ? ((today.tokens - yesterday.tokens) / yesterday.tokens) * 100
          : null;
      const requestChange =
        yesterday?.requests && today?.requests
          ? ((today.requests - yesterday.requests) / yesterday.requests) * 100
          : null;
      return [tokenChange, requestChange, null, null];
    }, [dailyUsage, modelDistribution, favoriteModel]);

    return (
      <div style={{ display: "contents" }}>
        <motion.div className="zen-home-stats" {...listItem(1)}>
          <StatsGrid
            todayTokens={todayTokens}
            todayRequests={todayRequests}
            favoriteModel={favoriteModel}
            totalAccounts={totalAccounts}
            percentChanges={percentChanges}
          />
        </motion.div>

        <motion.div className="zen-home-dist" {...listItem(2)}>
          <ModelDistribution
            modelDistribution={modelDistribution}
            providerFavicons={providerFavicons}
            title="AI Model Distribution"
            emptyText="Loading history..."
          />
        </motion.div>

        <motion.div className="zen-home-usage" {...listItem(3)}>
          <UsageChart usage={dailyUsage} title="Usage" period={statsPeriod} />
        </motion.div>

        <motion.div className="zen-home-history" {...listItem(4)}>
          <HistoryConversation
            conversations={conversations}
            isLoading={isLoadingConversations}
            onLoadConversation={onLoadConversation}
            providerFavicons={providerFavicons}
          />
        </motion.div>

        <motion.div className="zen-home-tools" {...listItem(5)}>
          <ProjectInfoSection />
        </motion.div>
      </div>
    );
  },
);

export default DashboardStats;