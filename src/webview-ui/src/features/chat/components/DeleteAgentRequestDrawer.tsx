import React from "react";
import { Trash2 } from "lucide-react";
import { useDeleteAgentConfirmStore } from "../stores/delete_agent_confirm.store";
import DeleteAgentConfirmDrawer from "./DeleteAgentConfirmDrawer";

const DeleteAgentRequestDrawer: React.FC = () => {
  const request = useDeleteAgentConfirmStore((state) => state.pending[0]);

  return (
    <DeleteAgentConfirmDrawer
      open={!!request}
      icon={<Trash2 size={18} />}
      title={`Delete agent ${request?.name ?? ""}?`}
      description="The AI requested to delete this agent. It will be closed and removed from the current workflow."
      confirmLabel="Delete"
      tone="danger"
      onCancel={() => request?.decide(false)}
      onConfirm={() => request?.decide(true)}
    />
  );
};

export default DeleteAgentRequestDrawer;