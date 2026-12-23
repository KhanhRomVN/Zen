/**
 * ------------------------------------------------------------------
 * Create Agent Renderer
 * ------------------------------------------------------------------
 * Render tool create_agent: thông tin agent và chọn model/account.
 *
 * Main features:
 * - CreateAgentRenderer : Render tool create_agent
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React, { useState } from 'react';

// ── Context ──
import { useSettings } from '@/context/SettingsContext';

// ── Constants ──
import { getToolLabel } from '@/features/chat/tools/tool-tag.registry';
import { TOOL_IDS } from "../tool-ids";

// ── Hooks ──
import { useDbFetch } from '@/shared/hooks/useDbFetch';
import { useProviders } from '@/features/composer/hooks/useProviders';

// ── Types ──
import { BaseRendererProps } from '@/features/chat/types/tool/renderer.types';

// ── Utils ──
import { getNextUserMessage } from '@/features/chat/utils/renderer.util';

// ── Components ──
import ModelAccountPickerDrawer from '@/features/composer/components/ModelAccountPickerDrawer';
import ErrorBlock from '../error/ErrorBlock';
import { ToolRow } from '../shared/tool-row';
import { FOCUS_AGENT_PANEL_EVENT } from '@/features/chat/constants/agents.constants';
import type { AgentType } from '../../types/agent/agents.types';
import { AGENT_TYPE_COLORS } from '../../constants/agents.constants';

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface ModelSelection {
  providerId: string;
  modelId: string;
  accountId: string;
  email?: string;
}

const buttonStyle = (primary: boolean, disabled = false): React.CSSProperties => ({
  padding: '4px 12px',
  fontSize: '12px',
  borderRadius: 'var(--border-radius, 6px)',
  border: 'none',
  cursor: disabled ? 'not-allowed' : 'pointer',
  opacity: disabled ? 0.5 : 1,
  color: primary ? 'var(--vscode-button-foreground)' : 'var(--vscode-foreground)',
  background: primary
    ? 'var(--vscode-button-background)'
    : 'color-mix(in srgb, var(--vscode-foreground) 10%, transparent)',
});

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Renderer cho tool create_agent.
 * Dòng 1: badge + tool label + tên agent. Dòng 2: loại · provider/model · email.
 * Chờ người dùng bấm Tạo agent / Hủy; có thể chọn model + account trước khi tạo.
 */
export const CreateAgentRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
  onToolClick,
  isDisplayOnly,
}) => {
  const {
    agent_type: agentType = '',
    agent_name: agentName = '',
    provider_id: providerId,
    model_id: modelId,
    account_id: accountId,
    account_email: accountEmail,
    _validationError: validationError,
  } = action.params || {};

  const actionId = `${messageId}-action-${actionIndex}`;
  const outputEntry = toolOutputs?.[actionId];
  const output = outputEntry?.output || '';
  const isError = !!outputEntry?.isError || !!validationError;
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);
  const isCompleted = !!outputEntry || isActionClicked || isError || !!nextUserMessage;
  const isCreating = isActionClicked && !outputEntry;

  const { apiUrl } = useSettings();
  const dbFetch = useDbFetch();
  const [showModelDrawer, setShowModelDrawer] = useState(false);
  const [selection, setSelection] = useState<ModelSelection | null>(null);
  const { providers, isLoadingProviders, refreshProviders, providersScope } = useProviders({
    dbFetch,
    showModelDrawer,
  });

  // Params parsed from history lack the picked model, so read it back from the persisted tool result.
  const saved = (output || nextUserMessage?.content || '')
    .split(`(id: ${action.params?.agent_id}) with `)[1]
    ?.match(/^([^/\s]+)\/(\S+) \(account: ([^,)]+)(?:, email: ([^)]+))?\)/);

  const effective: ModelSelection | null =
    selection ??
    (providerId && modelId && accountId
      ? { providerId, modelId, accountId, email: accountEmail }
      : saved
        ? { providerId: saved[1], modelId: saved[2], accountId: saved[3], email: saved[4] }
        : null);

  const canAct = !isCompleted && !isError && !isDisplayOnly;
  const canConfirm = canAct && !!agentType && !!agentName;

  const handleSelectModel = (model: {
    providerId: string;
    modelId: string;
    accountId?: string;
    email?: string;
  }) => {
    if (!model.accountId) return;
    setSelection({
      providerId: model.providerId,
      modelId: model.modelId,
      accountId: model.accountId,
      email: model.email,
    });
    setShowModelDrawer(false);
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    const updatedAction = {
      ...action,
      params: {
        ...action.params,
        ...(effective && {
          provider_id: effective.providerId,
          model_id: effective.modelId,
          account_id: effective.accountId,
          account_email: effective.email,
        }),
      },
    };
    onToolClick(updatedAction, messageId, actionIndex);
  };


  const handleNoModelClick = () => {
    if (canAct) {
      setShowModelDrawer(true);
      return;
    }
    window.dispatchEvent(
      new CustomEvent(FOCUS_AGENT_PANEL_EVENT, {
        detail: {
          agentId: action.params?.agent_id,
          title: agentName,
        },
      }),
    );
  };

  const status = isError
    ? 'Create failed'
    : isCreating
      ? 'Creating'
      : isCompleted
        ? ''
        : 'Pending approval';

  const modelText = effective
    ? `${effective.providerId} / ${effective.modelId}`
    : null;

  const subText = (
    <>
      {status ? `${status} · ` : ''}
      <span
        style={{
          cursor: 'pointer',
          ...(modelText ? {} : { fontStyle: 'italic', textDecoration: 'underline' }),
        }}
        onClick={(e) => {
          e.stopPropagation();
          handleNoModelClick();
        }}
      >
        {modelText ?? (canAct ? 'no model — pick one' : 'no model')}
      </span>
      {effective?.email ? ` · ${effective.email}` : ''}
    </>
  );

  const tone = isError ? 'error' : isCompleted ? 'success' : 'pending';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        paddingBottom: '4px',
        marginBottom: isLastItemInList ? '0' : '2px',
      }}
    >
      <ToolRow
        toolIcon='agent-add'
        name={getToolLabel(TOOL_IDS.CREATE_AGENT)}
        value={
          <>
            {agentName || '—'}
            {agentType && (
              <span
                style={{
                  marginLeft: 6,
                  padding: '1px 6px',
                  borderRadius: 4,
                  fontSize: 10,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  color: AGENT_TYPE_COLORS[agentType as AgentType] ?? '#A78BFA',
                  background: `color-mix(in srgb, ${AGENT_TYPE_COLORS[agentType as AgentType] ?? '#A78BFA'} 18%, transparent)`,
                }}
              >
                {agentType}
              </span>
            )}
          </>
        }
        subText={subText}
        tone={tone}
        isPartial={isCreating}
      >
        {isError && (
          <ErrorBlock
            content={output || validationError || 'Create agent failed'}
            compact={true}
            maxHeight='300px'
          />
        )}
      </ToolRow>

      {canAct && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>

          <button
            type='button'
            style={{
              ...buttonStyle(false, !effective || !canConfirm),
              color: 'var(--vscode-button-background)',
              background:
                'color-mix(in srgb, var(--vscode-button-background) 18%, transparent)',
            }}
            disabled={!effective || !canConfirm}
            onClick={handleConfirm}
          >
            Create agent
          </button>
        </div>
      )}

      {showModelDrawer && (
        <ModelAccountPickerDrawer
          isOpen={showModelDrawer}
          onClose={() => setShowModelDrawer(false)}
          providers={providers}
          isLoadingProviders={isLoadingProviders}
          apiUrl={apiUrl}
          onRefresh={refreshProviders}
          cacheScope={providersScope}
          currentProviderId={effective?.providerId}
          currentModelId={effective?.modelId}
          currentAccountId={effective?.accountId}
          onSelect={handleSelectModel}
          showEffortPicker
        />
      )}
    </div>
  );
};