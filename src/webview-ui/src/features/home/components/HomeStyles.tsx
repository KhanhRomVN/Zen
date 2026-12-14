import React from "react";

const HomeStyles: React.FC = () => (
  <style>{`
    .zen-home-grid {
      display: grid;
      gap: 16px;
      width: 100%;
      align-content: start;
      margin: 0 auto;
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: "header" "tools" "stats" "dist" "usage" "history";
    }
    .zen-home-header { grid-area: header; min-width: 0; }
    .zen-home-stats { grid-area: stats; min-width: 0; }
    .zen-home-dist { grid-area: dist; min-width: 0; }
    .zen-home-usage { grid-area: usage; min-width: 0; }
    .zen-home-history { grid-area: history; min-width: 0; }
    .zen-home-tools { grid-area: tools; min-width: 0; }
    .zen-home-dynamic-slot {
      display: contents;
    }
    .zen-home-dist > div,
    .zen-home-usage > div { height: 100%; }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(8px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes slideUp {
      from { opacity: 0; transform: translateY(16px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    .spin-animation { animation: spin 1s linear infinite; }
    @keyframes spin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
    .dashboard-card:hover {
      transform: translateY(-2px);
      border-color: var(--vscode-focusBorder) !important;
      box-shadow: 0 4px 12px rgba(0,0,0,0.12);
    }
  `}</style>
);

export default HomeStyles;