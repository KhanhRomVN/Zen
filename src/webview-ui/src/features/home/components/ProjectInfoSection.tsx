import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useWorkflowStore } from '@/features/chat/stores/workflow.store';
import { getActiveMcpToolNames } from '@/features/chat/mcp/mcp-tool-sets';
import { getMcpProjectId } from '@/features/chat/utils/mcp-project-id.util';
import { useSettings } from '@/context/SettingsContext';

type Status = 'checking' | 'ok' | 'error';

const STATUS_COLOR: Record<Status, string> = {
  checking: 'var(--vscode-descriptionForeground)',
  ok: 'var(--vscode-testing-iconPassed, #3fb950)',
  error: 'var(--vscode-errorForeground, #f85149)',
};

const readWorkspacePath = (): string | null => (window as any).__zenWorkspaceFolderPath || null;

const ProjectInfoSection: React.FC = () => {
  const { apiUrl } = useSettings();
  const openAgentIds = useWorkflowStore((s) => s.openAgentIds);
  // ASSUMED: toggle skill đọc từ localStorage không reactive nên poll 1s để bám theo thay đổi
  const [tools, setTools] = useState<string[]>(getActiveMcpToolNames);
  const [path, setPath] = useState<string | null>(readWorkspacePath);
  const [server, setServer] = useState<Status>('checking');

  useEffect(() => {
    const refresh = () => {
      const next = getActiveMcpToolNames();
      setTools((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      setPath(readWorkspacePath());
    };
    refresh();
    const timer = setInterval(refresh, 1000);
    return () => clearInterval(timer);
  }, [openAgentIds]);

  const projectId = path ? getMcpProjectId(path) : null;

  useEffect(() => {
    if (!apiUrl) {
      setServer('error');
      return;
    }
    let cancelled = false;
    setServer('checking');
    fetch(`${apiUrl}/v1/mcp/tools`)
      .then((res) => {
        if (!cancelled) setServer(res.ok ? 'ok' : 'error');
      })
      .catch(() => {
        if (!cancelled) setServer('error');
      });
    return () => {
      cancelled = true;
    };
  }, [apiUrl, path, projectId]);

  const issues: string[] = [];
  if (!path) issues.push('Unable to get project path');
  if (!projectId) issues.push('Unable to get project ID');
  if (tools.length === 0) issues.push('No tools enabled');
  if (server === 'error') issues.push('Unable to fetch tool list from server');

  const status: Status = issues.length > 0 ? 'error' : server === 'checking' ? 'checking' : 'ok';
  const color = STATUS_COLOR[status];
  const label =
    status === 'ok'
      ? `Project ready · ${tools.length} tools`
      : status === 'checking'
        ? 'Checking project connection…'
        : `Project has ${issues.length} issue${issues.length > 1 ? 's' : ''}`;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '10px 12px',
        borderRadius: '8px',
        width: '100%',
        boxSizing: 'border-box',
        backgroundColor: 'var(--vscode-editor-background, #1e1e1e)',
        border: `1px solid color-mix(in srgb, ${color} 25%, transparent)`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        <span style={{ display: 'flex', flexShrink: 0, color }}>
          {status === 'ok' && <CheckCircle2 size={14} />}
          {status === 'error' && <AlertCircle size={14} />}
          {status === 'checking' && <Loader2 size={14} className="spin-animation" />}
        </span>
        <span
          style={{
            fontSize: '12px',
            fontWeight: 500,
            color: status === 'error' ? color : 'var(--vscode-foreground)',
          }}
        >
          {label}
        </span>
      </div>
      {issues.length > 0 && (
        <ul
          style={{
            margin: 0,
            padding: '0 0 0 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            fontSize: '11px',
            color: 'var(--vscode-descriptionForeground)',
          }}
        >
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default React.memo(ProjectInfoSection);