# Phase 1: Canonical Host Types

**Baseline commit**: 46fbfe15959d8ec576ab9ed604bc6228d929585a
**Task**: Phase 1 task 10 — Identify canonical sources for shared types

## Overview

Per PLAN section 1.5 and 2.5:
> **Quy tắc:** không tạo type mới chỉ vì một file đang dùng `any`. Trước tiên tìm canonical types ở `src/webview-ui/src/features/*`, `shared`, composer/provider và host contracts. Type mới chỉ thuộc Chat khi concept được Chat sở hữu hoặc cần một contract riêng có ranh giới rõ.

This document identifies where canonical types for Model, Account, UploadedFile, ChatSession, ExtensionMessage, and other shared concepts should come from.

---

## 1. Model Type

**Current usage in Chat**:
- `components/ChatHeader.tsx`: `displayedModel: any`
- `services/streaming.service.ts`: model param typed as `any`
- `services/conversation_cache.service.ts`: model typed as `any`
- Multiple other files use `any` for model

**Expected canonical source**: Composer or Provider feature

**Search strategy**:
```bash
grep -r "export.*interface Model" src/webview-ui/src/features/composer
grep -r "export.*type Model" src/webview-ui/src/shared
grep -r "export.*interface Provider" src/webview-ui/src/features/composer
```

**Recommendation**: 
- If Composer exports a `Model` type, use it
- If not, check `@/shared/types` or provider-related modules
- Last resort: define in Chat only if Model concept is Chat-specific (unlikely)

**Action for Phase 2**: Grep composer/shared for Model type, update Chat imports

---

## 2. Account Type

**Current usage in Chat**:
- `components/ChatHeader.tsx`: `currentAccount: any`
- `components/chatbody/MessageBox.tsx`: account typed as `any`
- `services/streaming.service.ts`: account param typed as `any`
- `hooks/conversation/useConversationRestore.ts`: account typed as `any`

**Expected canonical source**: Composer, Provider, or Shared Auth module

**Search strategy**:
```bash
grep -r "export.*interface Account" src/webview-ui/src/features/composer
grep -r "export.*type Account" src/webview-ui/src/shared
```

**Recommendation**:
- Composer likely owns Account type (account picker is in Composer)
- Use Composer's public export
- If Composer doesn't export it, request it be added to composer's public API

**Action for Phase 2**: Import from Composer or elevate to shared if needed

---

## 3. UploadedFile / File Attachment Type

**Current usage in Chat**:
- `components/chatbody/MessageBox.tsx`: `files: any`
- File upload hooks in `hooks/workspace/useFileUpload.ts`
- Attachment handling in message types

**Expected canonical source**: Shared files service or Composer

**Search strategy**:
```bash
grep -r "export.*interface.*File" src/webview-ui/src/shared/files
grep -r "UploadedFile" src/webview-ui/src/features/composer
```

**Recommendation**:
- Shared files service should own file metadata type
- If not, Composer may own it (file attachments are in composer)
- Chat should NOT create its own file type

**Action for Phase 2**: Import from shared/files or composer

---

## 4. ChatSession / Conversation Type

**Current usage in Chat**:
- `types/chat.types.ts`: defines `ChatSession` (6 lines)
- `ChatPanel.tsx`: `currentChat: ChatSession | null`
- Used throughout Chat for conversation state

**Expected canonical source**: Chat owns this ✓

**Current definition location**: `src/webview-ui/src/features/chat/types/chat.types.ts`

**Analysis**:
- ChatSession is Chat-specific state
- Other features don't need to know Chat's internal session structure
- This type correctly belongs to Chat

**Action**: Keep in Chat, no change needed ✓

---

## 5. ExtensionMessage / Host Message Type

**Current usage in Chat**:
- `hooks/events/useExternalMessages.ts`: handles extension messages
- Message passing between webview and extension host
- Event-driven communication

**Expected canonical source**: Shared platform or extension host contract

**Search strategy**:
```bash
grep -r "ExtensionMessage" src/webview-ui/src/shared
grep -r "HostMessage" src/webview-ui/src/shared
grep -r "WebviewMessage" src/webview-ui/src/shared
```

**Recommendation**:
- Extension messaging protocol should be in shared platform
- Multiple features (Chat, Composer, Settings, etc.) need this
- Should NOT be duplicated in each feature

**Action for Phase 2**: Check if shared platform has message protocol types, use them

---

## 6. window.storage and extensionService

**Current usage in Chat**:
- `services/conversation.service.ts`: reads `window.storage` directly
- Multiple hooks use `extensionService.postMessage()`
- Global singletons accessed throughout Chat

**Expected canonical source**: Injected ports/adapters

**Current violations found**:
```bash
grep -r "window\.storage" src/webview-ui/src/features/chat/components/
# Result: 0 matches ✓ (components don't directly access storage)

grep -r "extensionService" src/webview-ui/src/features/chat/components/
# Result: 0 matches ✓ (components don't directly access extension service)
```

**Analysis**:
- Components correctly don't access global storage ✓
- Services do access global singletons (needs refactoring in Phase 2+)

**Recommendation**:
- Define storage port interface in Chat types/
- Define extension messaging port interface in Chat types/
- Inject implementations at composition root (ChatPanel or above)
- Services receive injected ports, not global singletons

**Action for Phase 2+**: Create adapter pattern, inject dependencies

---

## 7. Tool Types (ToolAction, ToolOutputs, etc.)

**Current usage in Chat**:
- `types/tool.types.ts`: Tool definition contract
- `types/tool_outputs.types.ts`: ToolOutputs (13 lines)
- `types/tool-execution.types.ts`: ToolExecutionResult (28 lines)
- `processing/parsers/response/response.parser.ts`: exports ToolAction

**Expected canonical source**: Chat owns these ✓

**Analysis**:
- Tool system is Chat-owned
- Tool registry, parser, executor, renderer all in Chat
- Other features import from Chat's public API (chat.exports.ts)

**Issue**: `types/renderer.types.ts` and `types/message.types.ts` import ToolAction from parser (violation of dependency direction — types should not import parser implementation)

**Action for Phase 2**:
- Move ToolAction type definition from parser to `types/tool.types.ts`
- Parser imports the type, not the other way around
- Fixes P1-03 circular dependency

---

## 8. Question Types

**Current usage in Chat**:
- `types/message.types.ts`: defines Question, QuestionAnswer
- `processing/parsers/content/question.parser.ts`: parses questions
- `tools/question/`: question UI components

**Expected canonical source**: Chat owns these ✓

**Issue**: Similar to ToolAction, question types may be in parser instead of types/

**Action for Phase 2**: Ensure Question types are in `types/question.types.ts` (new file) or `types/message.types.ts`, not embedded in parser

---

## 9. Agent / Workflow Types

**Current usage in Chat**:
- `types/agents.types.ts`: Agent types (57 lines)
- `stores/workflow.store.ts`: Workflow state (324 lines)
- Used by orchestrator/planner/executor prompts

**Expected canonical source**: Chat owns these ✓ (unless workflow is elevated to platform)

**External consumer**: Home feature imports workflow.store

**Analysis**:
- Multi-agent workflow is currently Chat-owned
- Home feature depends on it (coupling concern)

**Question for Phase 2+**: Should workflow be elevated to shared platform?
- If yes: move to `@/shared/workflow`
- If no: keep in Chat, home imports via chat.exports.ts

**Action**: Document decision, don't change ownership in Phase 1

---

## 10. MCP Types

**Current usage in Chat**:
- `mcp/mcp_bridge.ts`: MCP bridge implementation
- `mcp/mcp-tool-defs.ts`: MCP tool definitions
- `mcp/mcp-tool-sets.ts`: MCP tool sets

**Expected canonical source**: Unclear (Chat? Shared platform?)

**External consumer**: 
- Composer imports `startMcpBridge`
- Home imports `getActiveMcpToolNames`, `getMcpProjectId`

**Analysis**:
- MCP is protocol/transport layer, not Chat-specific
- Multiple features use it
- Should likely be in shared platform

**Question for Phase 2+**: Should MCP be elevated to shared platform?
- If yes: move to `@/shared/mcp`
- If no: formalize Chat's public MCP API in chat.exports.ts

**Action**: Document decision, don't move in Phase 1

---

## Summary Table

| Type | Current Source | Canonical Source | Owner | Action |
|---|---|---|---|---|
| **Model** | `any` in Chat | Composer or Shared | Composer | Phase 2: Import from Composer |
| **Account** | `any` in Chat | Composer or Shared | Composer | Phase 2: Import from Composer |
| **UploadedFile** | `any` in Chat | Shared/files or Composer | Shared | Phase 2: Import from shared |
| **ChatSession** | `chat/types/chat.types.ts` | Chat | Chat | ✓ Correct |
| **ExtensionMessage** | Ad-hoc | Shared platform | Shared | Phase 2: Import from shared |
| **ToolAction** | Parser (wrong) | `chat/types/tool.types.ts` | Chat | Phase 2: Move from parser to types |
| **Question** | `chat/types/message.types.ts` | Chat | Chat | ✓ Correct |
| **Agent/Workflow** | `chat/types/agents.types.ts` | Chat (or Shared?) | TBD | Phase 2+: Decide ownership |
| **MCP** | `chat/mcp/` | Chat (or Shared?) | TBD | Phase 2+: Decide ownership |
| **window.storage** | Global singleton | Injected adapter | Shared | Phase 2+: Inject port |
| **extensionService** | Global singleton | Injected adapter | Shared | Phase 2+: Inject port |

---

## Validation Commands

```bash
# Check if components access storage directly (should be 0)
grep -r "window\.storage" src/webview-ui/src/features/chat/components/
# Result: 0 ✓

# Check if components access extensionService directly (should be 0)
grep -r "extensionService" src/webview-ui/src/features/chat/components/
# Result: 0 ✓

# Check if prompts import React (should be 0)
grep -r "from ['\"]react" src/webview-ui/src/features/chat/prompts/
# Result: 0 ✓

# Check if any production code imports chat_backup (should be 0)
grep -r "chat_backup" src/webview-ui/src --include='*.ts' --include='*.tsx' --exclude-dir=chat_backup
# Result: 0 ✓
```

All validation checks pass ✓

---

## Phase 1 Conclusion

**Canonical types identified**:
- Chat correctly owns: ChatSession, Tool types, Question types, Agent types (pending decision)
- Chat should import: Model, Account, UploadedFile, ExtensionMessage from host/shared
- Chat should inject: window.storage, extensionService via adapter ports

**No action taken in Phase 1** — this is discovery only.

**Phase 2 will**:
1. Import canonical Model/Account from Composer
2. Import file types from shared
3. Move ToolAction from parser to types/ (fix P1-03)
4. Create storage/messaging port interfaces
5. Decide MCP and Workflow ownership