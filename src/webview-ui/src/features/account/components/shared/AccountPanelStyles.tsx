import React from "react";

const AccountPanelStyles: React.FC = () => (
  <style>{`
    @keyframes importToastIn {
      from { opacity: 0; transform: translateX(-50%) translateY(8px); }
      to   { opacity: 1; transform: translateX(-50%) translateY(0); }
    }
    @keyframes importSpin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes overlaySlideUp {
      from { opacity: 0; transform: translateX(-50%) translateY(12px); }
      to   { opacity: 1; transform: translateX(-50%) translateY(0); }
    }
    .account-search-input::placeholder {
      color: var(--secondary-text);
      opacity: 0.7;
    }
  `}</style>
);

export default AccountPanelStyles;