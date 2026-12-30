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
import { getToolLabel } from '../../registries/tool_catalog';

// ── Hooks ──
import { useDbFetch } from '@/shared/hooks/useDbFetch';
import { useProviders } from '@/features/composer/hooks/useProviders';

// ── Types ──
import { BaseRendererProps } from '../../types/tool/renderer.types';

// ── Utils ──
import { getToolActionStatus } from "../../utils/tool_action_status.util";

// ── Components ──
import ModelAccountPickerDrawer from '@/features/composer/components/ModelAccountPickerDrawer';
import ErrorBlock from '../../blocks/error/ErrorBlock';
import { ToolCallItem } from '../../components/chatbody/toolcallitem/ToolCallItem';
import { FOCUS_AGENT_PANEL_EVENT } from '../../constants/agents.constants';
import type { AgentType } from '../../types/agent/agents.types';
import { AGENT_REGISTRY } from '../../agents/agent.registry';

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

  const { outputEntry, output, isError, nextUserMessage, isCompleted } = getToolActionStatus({
    messageId,
    actionIndex,
    toolOutputs,
    isActionClicked,
    validationError: validationError,
    allMessages,
  });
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
  // id thật có thể mang hậu tố _2, _3 nên đọc từ kết quả tool
  const resultText = output || nextUserMessage?.content || '';
  const created = String(resultText).match(
    new RegExp(`\\(id: (${action.params?.agent_id}(?:_\\d+)?)\\)`),
  );
  const createdId = created?.[1] ?? action.params?.agent_id;
  const saved = String(resultText)
    .split(`(id: ${createdId}) with `)[1]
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
          agentId: createdId,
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
      <ToolCallItem
        toolType="create_agent"
        name={getToolLabel('create_agent')}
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
                  color: AGENT_REGISTRY[agentType as AgentType]?.color ?? '#A78BFA',
                  background: `color-mix(in srgb, ${AGENT_REGISTRY[agentType as AgentType]?.color ?? '#A78BFA'} 18%, transparent)`,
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
      </ToolCallItem>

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