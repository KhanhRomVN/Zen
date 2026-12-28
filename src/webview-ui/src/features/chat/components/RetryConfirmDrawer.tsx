import React from "react";
import { RotateCw } from "lucide-react";
import ConfirmDrawer from "./DeleteAgentConfirmDrawer";

interface RetryConfirmDrawerProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

const RetryConfirmDrawer: React.FC<RetryConfirmDrawerProps> = (props) => (
  <ConfirmDrawer
    {...props}
    icon={<RotateCw size={18} />}
    title="Retry request?"
    description="This response and every message after it will be removed, then the request is sent again."
    confirmLabel="Retry"
  />
);

export default RetryConfirmDrawer;
