# Phase 3 Summary — Break Dependency Cycles & Establish Typed Contracts

## Mục tiêu đã đạt được ✅

Tạo type graph một chiều và loại bỏ dependency cycles giữa registry↔parser và types↔parser implementation.

## Các thay đổi chính

### 1. Tool IDs Module (Leaf Node)
**File:** `tools/tool-ids.ts`
- Module lá không import gì khác
- Chứa literal constants: TOOL_IDS, UI_TAG_IDS, FILE_MUTATION_TOOL_IDS
- Derived type-safe unions thay vì `string` alias
- Parser và registry đều import từ đây → phá vỡ circular dependency

### 2. Type Contracts Separation
**Files:**
- `types/response.types.ts` (new) — ParsedResponse, ToolAction, ContentBlock
- `types/question.types.ts` (new) — QuestionType, Question, QuestionAnswer
- `types/tag.types.ts` (refactored) — Derived từ tool-ids, không còn `string` alias
- `types/executor.types.ts` (refactored) — Ports contracts, không dùng `typeof`

**Deleted:** `processing/parsers/response/response.types.ts`

**Result:** Types không còn phụ thuộc parser implementation

### 3. Constants Cleanup
**File:** `constants/chat.constants.ts`
- Chỉ giữ Chat-specific constants
- Tool/tag metadata chuyển sang tool-tag.registry.ts
- Không còn gây circular dependency với tool registry

### 4. Hook Responsibilities Split
**Changes:**
- `hooks/llm/useMessageHandlers.ts` → `hooks/events/useMessageActionEvents.ts`
  - Responsibility: Host message action events
- `hooks/handlers/useMessageHandlers.ts` → `hooks/handlers/useChatComposerActions.ts`
  - Responsibility: Composer send/stop actions

**Benefit:** Tên hook phản ánh đúng responsibility, không còn hai hooks cùng tên

### 5. Import Corrections
- 3 tool renderers: import `getToolLabel` từ tool-tag.registry thay vì constants
- useToolExecution.ts: thêm TERMINAL_STATUS import
- Loại bỏ duplicate imports

## Dependency Graph (Before → After)

### Before (Phase 2)
```
tool.registry.ts ⟷ parsers  ❌ CYCLE
types ⟷ parser implementation  ❌ CYCLE
constants → tool registry → types  ❌ COMPLEX
```

### After (Phase 3)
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
            ├── parsers (no reverse import) ✅
            ├── renderers
            └── executors
```

## Metrics

| Metric | Before | After |
|--------|--------|-------|
| Circular dependencies | 2 (registry↔parser, types↔parser) | 0 |
| `any` in contracts | Multiple | 0 (in migrated contracts) |
| Type-safe tool IDs | No (`string` alias) | Yes (derived unions) |
| Active module errors | Multiple | 0 |
| Hook naming conflicts | 2 hooks named `useMessageHandlers` | 0 |

## Build Status

```bash
npm run build
```

**Result:**
- ✅ 0 errors in active `chat/` module
- ⚠️ 27 errors in `chat_backup/` (expected, reference-only)
- ✅ All acceptance criteria met

## Files Changed

**Created (5):**
- tools/tool-ids.ts
- tools/tool-tag.registry.ts
- types/question.types.ts
- types/response.types.ts
- hooks/events/useMessageActionEvents.ts

**Deleted (2):**
- processing/parsers/response/response.types.ts
- hooks/llm/useMessageHandlers.ts

**Renamed (1):**
- hooks/handlers/useMessageHandlers.ts → useChatComposerActions.ts

**Modified (20+):**
- All type files (message.types, renderer.types, executor.types, tag.types)
- Constants and registry files
- Tool renderers (import corrections)
- Hooks (import updates)
- Other affected imports

## Acceptance Criteria ✅

- [x] Không có cycle registry↔parser
- [x] Không có cycle types↔parser
- [x] Type modules không import runtime implementation
- [x] Tool/tag names type-safe (derived từ literal IDs)
- [x] Không còn `any` tại contracts đã migrate
- [x] Host consumers compile thành công

## Next Phase

**Phase 4:** Decompose message send, tool execution và response processing

**Key tasks ahead:**
- Tạo chat-request.builder.ts, chat-message.factory.ts
- Tạo chat-response.pipeline.ts
- Tách useChatMessageSender từ useChatLLM
- Tách useToolResultBuffer, useDangerousCommandApproval từ useToolExecution
- Refactor XML parser dùng question.parser.ts chung

---

**Phase 3 Completed:** 2024-12-14  
**Commit:** `e53391f`  
**Documentation:** `docs/phase3/PHASE3_COMPLETION_REPORT.md`