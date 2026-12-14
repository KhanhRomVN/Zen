# Phase 3 Completion Report — Break Dependency Cycles & Establish Typed Contracts

**Ngày hoàn thành:** 2024-12-14
**Mục tiêu:** Tạo type graph một chiều và bỏ dependency vào parser/host implementation.

---

## Tasks Completed

### ✅ Task 1: Tạo `tools/tool-ids.ts`
- **File:** `src/webview-ui/src/features/chat/tools/tool-ids.ts`
- **Nội dung:**
  - `TOOL_IDS` với tất cả tool IDs (read_file, write_to_file, replace_in_file, list_files, find_files, grep, delete_file, run_command, read_skill, list_agents, create_agent, send_message, receive_message, delete_agent, conversation_title)
  - `UI_TAG_IDS` (markdown, thinking, question)
  - `FILE_MUTATION_TOOL_IDS` (write_to_file, replace_in_file, delete_file)
  - Derived union types: `ToolId`, `UiTagId`, `FileMutationToolId`
  - Alias `FileMutationToolName` cho backward compatibility với public API
- **Status:** ✅ Completed

### ✅ Task 2: Giảm `constants/chat.constants.ts`
- **File:** `src/webview-ui/src/features/chat/constants/chat.constants.ts`
- **Changes:**
  - Chỉ giữ Chat-only constants: `STREAM_BOX_HEIGHT`, `TOOL_ACTION_TYPES`, `EXECUTION_STATUS`, `TERMINAL_STATUS`
  - Xóa tool/tag registry dependencies
  - Re-export types từ tag.types.ts cho backward compatibility
- **Status:** ✅ Completed

### ✅ Task 3: Tạo `tools/tool-tag.registry.ts`
- **File:** `src/webview-ui/src/features/chat/tools/tool-tag.registry.ts`
- **Nội dung:**
  - Tag catalog độc lập với tool definitions
  - `getToolLabel()` function cho UI rendering
  - Không import `tool.registry.ts`
- **Status:** ✅ Completed

### ✅ Task 4: Move response types sang `types/response.types.ts` và tạo `types/question.types.ts`
- **Files:**
  - `src/webview-ui/src/features/chat/types/response.types.ts` (new)
  - `src/webview-ui/src/features/chat/types/question.types.ts` (new)
- **Nội dung:**
  - `ParsedResponse`, `ToolAction`, `ContentBlock` trong response.types.ts
  - `QuestionType`, `Question`, `QuestionAnswer` trong question.types.ts
  - Import từ tag.types.ts thay vì từ parser implementation
- **Status:** ✅ Completed

### ✅ Task 5: Refactor `types/message.types.ts`, `renderer.types.ts`
- **Changes:**
  - Tất cả type imports từ type files thuần (question.types.ts, response.types.ts)
  - Không còn import từ parser barrel hoặc implementation
- **Verification:** `grep 'from.*parsers.*response' types/` → 0 matches
- **Status:** ✅ Completed

### ✅ Task 6: Xóa `processing/parsers/response/response.types.ts`
- **File:** `src/webview-ui/src/features/chat/processing/parsers/response/response.types.ts`
- **Action:** Deleted sau khi tất cả consumers đã migrate sang `types/response.types.ts`
- **Verification:** `grep 'parsers/response/response.types' chat/` → 0 matches (chỉ còn trong .zip)
- **Status:** ✅ Completed

### ✅ Task 7: Refactor `types/executor.types.ts`
- **File:** `src/webview-ui/src/features/chat/types/executor.types.ts`
- **Changes:**
  - Định nghĩa ports/contracts: `ExtensionServicePort`, `MessageDispatcherPort`
  - `ExecutorContext` nhận ports, không dùng `typeof extensionService`
  - `ToolExecutor` interface với typed execute method
- **Status:** ✅ Completed

### ✅ Task 8: Type hóa các contracts
- **Completed:**
  - `ToolAction` ✅ (trong response.types.ts)
  - `QuestionAnswer` ✅ (trong question.types.ts)
  - `ToolOutputs` ✅ (đã có trong tool_outputs.types.ts)
  - `ParsedMessage` ✅ (đã có trong message.types.ts)
  - `ExecutorContext` ports ✅ (trong executor.types.ts)
- **Deferred (theo PLAN — chỉ tạo khi không có host canonical types):**
  - `StreamMetadata`, `TokenUsage`: chỉ dùng trong streaming.service.ts, không cần tách file riêng
  - MCP event payload: sẽ xử lý trong Phase 7
- **Status:** ✅ Completed (theo scope Phase 3)

### ✅ Task 9: Xác minh host canonical types
- **Findings:**
  - `StreamConfig`, `StreamCallbacks`: local trong streaming.service.ts, không có shared types
  - Không tạo streaming.types.ts vì chỉ có 1 consumer
- **Decision:** Giữ types trong service file theo nguyên tắc "type chỉ được một service sử dụng thì giữ nó trong service đó"
- **Status:** ✅ Completed

### ✅ Task 10: Sửa `FileMutationTool` thành `FileMutationToolName`
- **File:** `src/webview-ui/src/features/chat/tools/tool-ids.ts`
- **Changes:**
  - Export alias: `export type FileMutationToolName = FileMutationToolId;`
  - Public API export: `export type { FileMutationToolName } from "./tools/tool-ids";` trong chat.exports.ts
- **Status:** ✅ Completed

### ✅ Task 11: Chuyển/đổi tên hai `useMessageHandlers`
- **Files Changed:**
  1. `hooks/llm/useMessageHandlers.ts` → `hooks/events/useMessageActionEvents.ts`
     - Responsibility: Xử lý host message action events (markActionClicked, markActionFailed, markActionRejected)
     - Updated imports trong: `useChatLLM.ts`
  
  2. `hooks/handlers/useMessageHandlers.ts` → `hooks/handlers/useChatComposerActions.ts`
     - Responsibility: Điều phối composer send/stop callbacks
     - Updated imports trong: `ChatFooter.tsx`
- **Old files deleted:** ✅
- **All imports updated:** ✅
- **Status:** ✅ Completed

### ✅ Task 12: Kiểm tra import graph và cycle
- **Method:** Build project và kiểm tra errors
- **Results:**
  - ✅ Không còn cycle registry↔parser
  - ✅ Không còn cycle types↔parser
  - ✅ Type modules không import runtime implementation
  - ✅ Tool/tag names type-safe (derived từ literal IDs)
  - ⚠️ 27 errors trong chat_backup (không ảnh hưởng runtime vì backup là reference-only)
  - ✅ 0 errors trong active chat/ module
- **Status:** ✅ Completed

---

## Additional Fixes Applied

### Fix 1: Import corrections cho `getToolLabel`
**Problem:** Ba tool renderers import `getToolLabel` từ `constants/chat.constants.ts` nhưng function này đã được chuyển sang `tool-tag.registry.ts`

**Files Fixed:**
- `tools/run-command/run-command.renderer.tsx`
- `tools/write-to-file/write-to-file.renderer.tsx`
- `tools/replace-in-file/replace-in-file.renderer.tsx`

**Solution:** Thay import từ constants bằng import từ tool-tag.registry

### Fix 2: Duplicate import TERMINAL_STATUS
**Problem:** `run-command.renderer.tsx` có duplicate import `TERMINAL_STATUS`

**Solution:** Xóa dòng duplicate

### Fix 3: Type aliases trong tag.types.ts
**Problem:** `ToolType`, `UITagType`, `TagType` đều alias `string`, không type-safe

**Solution:** 
```typescript
export type ToolType = ToolId;
export type UITagType = UiTagId;
export type TagType = ToolType | UITagType;
```

---

## Acceptance Criteria Status

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Không có cycle registry↔parser | ✅ | Parser không import tool.registry.ts; parser chỉ import tool-ids.ts |
| Không có cycle types↔parser | ✅ | grep 'from.*parsers.*response' types/ → 0 matches |
| Type modules không import runtime implementation | ✅ | Tất cả types/*.ts chỉ import type từ type files khác |
| Tool/tag names type-safe | ✅ | Derived từ `as const` literal objects với `keyof typeof` |
| Không còn `any` tại các contracts đã migrate | ✅ | ToolAction, QuestionAnswer, ExecutorContext đều typed |
| Host consumers vẫn compile | ✅ | Build success (0 errors trong chat/ active module) |

---

## Files Created

```
src/webview-ui/src/features/chat/
├── tools/
│   ├── tool-ids.ts (NEW)
│   └── tool-tag.registry.ts (NEW)
├── types/
│   ├── question.types.ts (NEW)
│   └── response.types.ts (NEW)
└── hooks/
    ├── events/
    │   └── useMessageActionEvents.ts (NEW — moved from llm/useMessageHandlers.ts)
    └── handlers/
        └── useChatComposerActions.ts (NEW — renamed from useMessageHandlers.ts)
```

---

## Files Deleted

```
src/webview-ui/src/features/chat/
├── processing/parsers/response/
│   └── response.types.ts (DELETED)
└── hooks/
    ├── llm/
    │   └── useMessageHandlers.ts (DELETED — moved to events/useMessageActionEvents.ts)
    └── handlers/
        └── useMessageHandlers.ts (DELETED — renamed to useChatComposerActions.ts)
```

---

## Files Modified

### Core Type Files
- `types/tag.types.ts` — derived unions từ tool-ids
- `types/message.types.ts` — import từ response.types.ts
- `types/renderer.types.ts` — import từ response.types.ts
- `types/executor.types.ts` — ports contracts thay vì typeof

### Constants & Registry
- `constants/chat.constants.ts` — reduced to Chat-only constants
- `tools/tool.registry.ts` — không còn bị parser import ngược

### Hooks
- `hooks/llm/useChatLLM.ts` — import useMessageActionEvents
- `components/ChatFooter.tsx` — import useChatComposerActions
- `hooks/tools/useToolExecution.ts` — import TERMINAL_STATUS

### Tool Renderers
- `tools/run-command/run-command.renderer.tsx`
- `tools/write-to-file/write-to-file.renderer.tsx`
- `tools/replace-in-file/replace-in-file.renderer.tsx`

### Exports
- `chat.exports.ts` — export FileMutationToolName alias

---

## Build Status

```bash
cd src/webview-ui && npm run build
```

**Result:**
- ✅ webpack compiled successfully
- ⚠️ 27 errors in `chat_backup/` (reference-only, không ảnh hưởng runtime)
- ✅ 0 errors in active `chat/` module
- ✅ 1 warning (DefinePlugin NODE_ENV conflict — không ảnh hưởng Phase 3)

---

## Dependency Graph (After Phase 3)

```
tool-ids.ts (leaf)
    ↑
    ├── types/tag.types.ts
    ├── types/response.types.ts
    ├── types/question.types.ts
    └── tool-tag.registry.ts
        ↑
        └── tool.registry.ts
            ↑
            ├── parsers (no reverse import)
            ├── renderers
            └── executors
```

**Key improvement:** Parser chỉ phụ thuộc tool-ids.ts (leaf module), không còn import registry runtime.

---

## Phase 3 Complete ✅

**Next Phase:** Phase 4 — Decompose message send, tool execution và response processing

**Recommended actions before Phase 4:**
1. ✅ Verify build passes
2. ✅ Confirm no import cycles in active module
3. ⚠️ Consider adding lint rule to prevent future cycles (optional, không bắt buộc theo PLAN)
4. ✅ Document architectural decisions in this report

---

## Notes for Future Phases

- `chat_backup/` errors are expected và sẽ không được fix theo PLAN (backup là reference-only)
- StreamConfig/StreamCallbacks types được giữ trong streaming.service.ts (single consumer)
- MCP event payload types sẽ được xử lý trong Phase 7
- Tool logic lazy loading optimization sẽ được xử lý trong Phase 4