# Phase 1: External Consumers of @/features/chat

**Baseline commit**: 46fbfe15959d8ec576ab9ed604bc6228d929585a
**Analysis date**: Phase 1 investigation

## Summary

- **Total imports**: 116 matches across 63 files
- **chat_backup imports from chat**: 6 files (ARCHITECTURE VIOLATION — backup importing from target)
- **External feature consumers**: 11 files from 3 features (composer, marketplace, home)
- **Internal chat/ self-imports**: 46 files

---

## 1. External Feature Consumers (Outside chat/)

### 1.1. Composer Feature (8 files)

**File**: `src/webview-ui/src/features/composer/Composer.tsx`
- Import: `ProviderConnectionStore` from `@/features/chat/stores/provider_connection.store`
- Usage: Provider connection state

**File**: `src/webview-ui/src/features/composer/hooks/useMessageTokenCount.ts`
- Imports:
  - `combinePromptsForMode` from `@/features/chat/chat.exports`
  - `SystemInfo` type from `@/features/chat/chat.exports`
  - Agent prompt types from `@/features/chat/prompts/agent-prompts`
- Usage: Token counting for prompt preview

**File**: `src/webview-ui/src/features/composer/hooks/useMentionEditor.ts`
- Import: `useWorkspaceData` from `@/features/chat/chat.exports`
- Usage: Workspace context for mentions

**File**: `src/webview-ui/src/features/composer/hooks/useComposerController.ts`
- Import: Agent scope types from `@/features/chat/stores/agent-scope.context`
- Usage: Agent scope management

**File**: `src/webview-ui/src/features/composer/hooks/useModelPromptSettings.ts`
- Import: Prompt mode types from `@/features/chat/chat.exports`
- Usage: Model-specific prompt configuration

**File**: `src/webview-ui/src/features/composer/components/ModelAccountPickerDrawer.tsx`
- Import: `startMcpBridge` from `@/features/chat/mcp/mcp_bridge`
- Usage: MCP initialization on model/account selection

**File**: `src/webview-ui/src/features/composer/components/PromptLengthDropdown.tsx`
- Import: `PromptLengthMode` type from `@/features/chat/chat.exports`
- Usage: Prompt length selector UI

**File**: `src/webview-ui/src/features/composer/components/PromptSettingsDropdown.tsx`
- Import: `SystemPromptMode` type from `@/features/chat/chat.exports`
- Usage: System prompt mode selector UI

**File**: `src/webview-ui/src/features/composer/types/composer.types.ts`
- Import: `FileMutationTool` type from `@/features/chat/chat.exports`
- Usage: Type definition for file mutation tracking

### 1.2. Marketplace Feature (1 file)

**File**: `src/webview-ui/src/features/marketplace/components/Skill/SkillDetail/SkillDetailAbout.tsx`
- Import: `MarkdownBlock` from `@/features/chat/chat.exports`
- Usage: Markdown rendering for skill description

### 1.3. Home Feature (2 files)

**File**: `src/webview-ui/src/features/home/components/ProjectInfoSection.tsx`
- Imports:
  - `useWorkflowStore` from `@/features/chat/stores/workflow.store`
  - `getActiveMcpToolNames` from `@/features/chat/mcp/mcp-tool-sets`
  - `getMcpProjectId` from `@/features/chat/mcp/project-id`
- Usage: Display active MCP tools and project ID in home view

**File**: `src/webview-ui/src/features/home/components/ComposerSection.tsx`
- Import: `useMcpHeartbeat` from `@/features/chat/hooks/api/useMcpHeartbeat`
- Usage: MCP connection status monitoring

---

## 2. chat.exports.ts Public API

Current exports from `src/webview-ui/src/features/chat/chat.exports.ts`:

```typescript
export type { FileMutationTool } from "./constants/chat.constants";
export type {
  SystemPromptMode,
  PromptLengthMode,
  SystemInfo,
} from "./prompts/code";
export { combinePromptsForMode } from "./prompts/code";

export { useWorkspaceData } from "./hooks/workspace/useWorkspaceData";
export { MarkdownBlock } from "./tools/markdown/MarkdownBlock";
```

**Consumers by export**:
- `FileMutationTool`: composer/types/composer.types.ts
- `SystemPromptMode`: composer PromptSettingsDropdown
- `PromptLengthMode`: composer PromptLengthDropdown
- `SystemInfo`: composer useMessageTokenCount
- `combinePromptsForMode`: composer useMessageTokenCount
- `useWorkspaceData`: composer useMentionEditor
- `MarkdownBlock`: marketplace SkillDetailAbout

**Direct imports NOT via chat.exports.ts** (architecture violation — bypassing public API):
- `ProviderConnectionStore` (Composer.tsx)
- `startMcpBridge` (ModelAccountPickerDrawer.tsx)
- `useWorkflowStore` (ProjectInfoSection.tsx)
- `getActiveMcpToolNames`, `getMcpProjectId` (ProjectInfoSection.tsx)
- `useMcpHeartbeat` (ComposerSection.tsx)
- Agent prompt types (useMessageTokenCount.ts)
- Agent scope types (useComposerController.ts)

---

## 3. chat_backup Imports from chat/ (ARCHITECTURE VIOLATION)

**Critical issue**: chat_backup/ is documented as read-only reference but contains 6 files that import runtime code from chat/. This creates circular dependency risk and violates the backup-as-reference principle.

### Files importing from chat/:

1. **chat_backup/hooks/llm/useChatLLM.ts**
   - Import: `TOOL_REGISTRY` from `@/features/chat/tools/tool.registry`

2. **chat_backup/hooks/messages/useConversationInsights.ts**
   - Import: `TOOL_REGISTRY` from `@/features/chat/tools/tool.registry`

3. **chat_backup/hooks/workflow/useWorkflowInbox.ts**
   - Import: `TOOL_REGISTRY` from `@/features/chat/tools/tool.registry`

4. **chat_backup/hooks/tools/useToolGroupState.ts**
   - Import: `TOOL_REGISTRY` from `@/features/chat/tools/tool.registry`

5. **chat_backup/hooks/tools/useToolExecution.ts**
   - Import: `TOOL_REGISTRY` from `@/features/chat/tools/tool.registry`

6. **chat_backup/mcp/mcp_bridge.ts**
   - Import: `TOOL_REGISTRY` from `@/features/chat/tools/tool.registry`

**Plus 51 more imports from chat_backup to chat/ for types, constants, stores, utils**

**Root cause**: chat_backup/ was likely created by copying chat/, then chat/ continued evolving, creating this dependency.

**Recommendation**: This is not a Phase 1 blocker since chat_backup/ is not in the build target (webpack excludes it). However, this confirms chat_backup/ MUST remain excluded from bundler and runtime to prevent pulling production chat/ code into the backup reference folder.

---

## 4. Dynamic Imports

No dynamic imports detected in grep results. Static analysis only; runtime lazy loading may exist via tool.registry.ts lazy loaders.

---

## 5. Phase 1 Recommendations

1. **Verify bundler exclusion**: Confirm webpack/build config does NOT include chat_backup/ in output
2. **Document public API boundary**: All external features SHOULD import via chat.exports.ts, not deep imports
3. **MCP as shared concern**: Consider whether MCP bridge/stores belong in chat/ or should be elevated to shared platform
4. **Workflow store coupling**: home/ and composer/ depend on workflow.store — evaluate if this is appropriate or needs refactoring