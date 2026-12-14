import React from "react";
import { Users } from "lucide-react";
import { motion } from "motion/react";
import { FADE_UP } from "@/shared/motion/motion.presets";

interface AccountListEmptyStateProps {
  filtered: boolean;
}

const AccountListEmptyState: React.FC<AccountListEmptyStateProps> = ({
  filtered,
}) => (
  <motion.div
    {...FADE_UP}
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      height: "200px",
      color: "var(--secondary-text)",
      gap: "12px",
      textAlign: "center",
    }}
  >
    <Users size={40} style={{ opacity: 0.3 }} />
    <div>
      <p style={{ fontSize: "14px", fontWeight: 500, margin: "0 0 4px" }}>
        {filtered ? "No matching accounts" : "No accounts yet"}
      </p>
      <p style={{ fontSize: "11px", margin: 0, opacity: 0.7 }}>
        {filtered
          ? "Try a different search or filter"
          : "Click the + button to add one"}
      </p>
    </div>
  </motion.div>
);

export default AccountListEmptyState;