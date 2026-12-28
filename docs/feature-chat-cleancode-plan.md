# Audit & PLAN: feature-chat (zen-webview-ui/src/features/chat)

## 1. Tóm tắt

- **Đã đọc: 269/270 file** (269 file `.ts`/`.tsx`; 1 file bị loại trừ: `__mock__/mock-response.txt` — file dữ liệu mock rỗng 0 byte, không phải mã nguồn). 270 file ≈ 33.000 dòng.
- **Số lỗi (gộp nhóm theo vị trí): S1: 1 · S2: 9 · S3: 33 · S4: 3** — phủ ~200 vị trí riêng lẻ.
- **Vấn đề gốc lớn nhất (3):**
  1. **Ranh giới tầng bị đảo**: tầng dùng chung (`types/`, `constants/`, `utils/`, `mcp/`) import ngược từ module nghiệp vụ `agents/` và từ component UI (`tool-definition.ts` → `ToolCallItem`); import trong feature trộn lẫn self-alias `@/features/chat/...` với đường tương đối (60+ chỗ) — đây là nguyên nhân của vòng phụ thuộc type và trùng lặp khai báo.
  2. **Quy tắc nghiệp vụ lặp và đã drift**: "tool nào được phép dùng" viết ở 6 nguồn; prompt-text rule copy 5–8 chỗ giữa các agent; boilerplate executor ×7, renderer ×8; `agent_id` bị 2 bộ validate khác nhau — đã xảy ra drift hành vi thật.
  3. **God-hook / god-component + callback identity vỡ**: `sendMessage` 757 dòng/9 tham số, `ChatBody` 1196 dòng; inline callback ở `useChatSession` làm vỡ chuỗi memo toàn cây, custom comparator ở `AIMessageBox` bỏ sót props gây stale closure.
- **Kết quả mong muốn (đo được):** parse JSON tool không còn cắt cụt nội dung file; xoá conversation phải qua confirm; mọi tool-timeout đọc từ một nguồn; số import `@/features/chat` trong nội bộ feature = 0; không còn log `[DEBUG]`/`[QuestionLayout]`; `tsc` sạch về vòng type `ToolIconKey`.
- **Trong phạm vi:** toàn bộ zip `zen-webview-ui-src-feature-chat.zip` (feature chat + agents + blocks + tools + processing + hooks + components + stores/utils/types/constants/mcp/services/contexts + `__mock__`).
  **Ngoài phạm vi:** app gốc bên ngoài feature (`@/shared/...`, `@/features/*` khác, extension host, `context/ProjectContext`), `package.json`/`tsconfig`/build, test.
- **Baseline:** không có git repo trong zip (không ghi được commit) · build **CHƯA CHẠY** (không có `package.json`/`node_modules` trong phạm vi) · type-check **CHƯA CHẠY** (không có `tsconfig`) · test **CHƯA CHẠY** (không có test nào trong phạm vi).
- **Phương pháp:** lõi (`types/constants/utils/stores/contexts/mcp/services/registry`) đọc tay 100%; 5 lô còn lại (`agents/`, `blocks/`, `components/`, `hooks/`, `processing`+`tools`+`__mock__`) đọc 100% qua 5 subagent độc lập; **mọi lỗi S1–S2 đều được kiểm chứng lại tay trên mã nguồn** trước khi ghi vào báo cáo này; các claim dead-code đều được grep toàn cây để chứng minh.

## 2. Lỗi

> Mỗi mục: vị trí · bằng chứng tóm tắt · hậu quả · cách sửa · cỡ (S: 1 file; M: vài file; L: nhiều module). Vị trí là tương đối với gốc feature.

### F-001 · S1 · SEC-04/BUG-03 · Dựng pseudo-XML từ JSON params không escape → cắt cụt/nhiễm nội dung file

- Vị trí: `processing/parsers/response/formats/json-format.parser.ts:26-34` (`paramsToXmlInner`); nhân bản cùng lỗi: `processing/transformers/deepseek-dsml.transformer.ts:134-144` (`toXml`).
- Bằng chứng: `return `<${key}>${text}</${key}>`` — nối thẳng giá trị vào thẻ XML, không escape `& < >`. Chuỗi này được đưa qua `createToolAction` (`processing/parsers/tool-calls/tool-action.factory.ts:27-29`) → parser từng tool → `extractParamValue` (`utils/tool_parser.util.ts:83-137`) dùng balanced matching tìm `</param>` + `decodeHtmlEntities`.
- Hậu quả (đã kiểm chứng chuỗi gọi): khi provider dùng `toolFormat=json`, nội dung `content` chứa chuỗi `</content>` (file XML/HTML thật) ⇒ closing tag dừng sớm ⇒ **file được ghi bị cắt cụt, im lặng**. Nội dung chứa `&amp;`/`&lt;` literal ⇒ bị decode 2 lần ⇒ **nội dung ghi ra khác dữ liệu gốc**. DeepSeek DSML path dính cùng lỗi.
- Cách sửa: escape `& < >` (và `"` ở attribute nếu có) khi dựng pseudo-XML ở cả 2 nơi; kiểm chứng round-trip qua `extractParamValue`. · Cỡ: **S** · Phá vỡ tương thích: không (rawXml JSON gốc giữ nguyên).

### F-002 · S2 · INF-09 · Xoá conversation không có xác nhận

- Vị trí: `hooks/conversation/useConversationMenuActions.ts:86-122` (đã đọc lại toàn bộ hàm).
- Bằng chứng: `handleDeleteConversation` postMessage `deleteConversation` ngay khi click menu; không drawer confirm nào. So sánh: delete-agent có `delete_agent_confirm.store`, revert có `RevertConfirmDrawer`.
- Hậu quả: một click nhầm ở menu 3 chấm xoá hội thoại không hồi phục.
- Cách sửa: bọc qua drawer confirm dùng chung (xem F-026), chỉ postMessage khi user xác nhận. · Cỡ: **S** · Phá vỡ: không.

### F-003 · S2 · BUG-04/UTL-10 · find-files nhét diagnostic vào path ⇒ renderer mở path bẩn

- Vị trí: `tools/find-files/find-files.executor.ts:75-90` (ghép `- ${matchPath}${diagnosticInfo}`) vs `tools/find-files/find-files.renderer.tsx:128-138` (mỗi dòng `- ` được push nguyên văn vào `filePaths` → `buildTreeFromPaths` + `onFileClick`).
- Hậu quả: path dạng `src/a.ts (3 errors, 1 warning)` vào cây file và lệnh mở file — mở sai path.
- Cách sửa: executor xuất path sạch (diagnostic để cột riêng/JSON), hoặc renderer strip hậu tố ` \(\d+ errors?.*\)$`. Nên chuyển output có cấu trúc (xem F-045). · Cỡ: **S**.

### F-004 · S2 · BUG-09/CLN-06 · create-agent: 2 bộ validate `agent_id`/`agent_type` mâu thuẫn

- Vị trí: `blocks/create-agent/create-agent.parser.ts:19-20` (`VALID_AGENT_ID=/^[a-z][a-z0-9_]*$/`, `VALID_AGENT_TYPES` const) vs `blocks/create-agent/create-agent.executor.ts:58-61` (`/^[a-z0-9]+(_[a-z0-9]+)*$/`, list inline `['executor',...]`).
- Bằng chứng (đã đối chiếu trực tiếp): `a__b`/`agent_` hợp lệ theo parser + theo doc `create-agent.definition.ts:33` nhưng bị executor `fail("must be snake_case")`. Doc hứa "lowercase letters, digits and underscores" ⇒ model tuân doc vẫn bị từ chối.
- Cách sửa: một constant + một hàm validate dùng chung (đặt cạnh executor), parser và executor cùng gọi; list agent_type dùng nguồn meta/`AgentType`. · Cỡ: **S**.

### F-005 · S2 · INF-07/CLN-18 · AIMessageBox custom comparator bỏ sót props

- Vị trí: `components/chatbody/messagebox/aimessagebox/AIMessageBox.tsx:389-464` (đã đọc lại toàn bộ comparator).
- Bằng chứng: comparator chỉ so `message.id/content/thinking, isGenerating, toolOutputs, dispatchedActionIds, parsedContent, isLastMessage, hasNextAssistantMessage, responseNumber, selectedOption, canRegenerate, rejectedActions, failedActions, isRestored, nextUserMessage` — **không so** `conversationId, allMessages, onToolClick, onSendMessage, onSelectOption, onRetryRequest, onRevertConversation, executionState`. `MessageBox.tsx:247-248` đã gỡ comparator tương tự kèm comment "P0-03 FIX ... omitted onEditRequest, conversationId".
- Hậu quả: đổi `conversationId`/callback identity mà `message.id` giữ nguyên ⇒ render bằng prop cũ (stale closure, UI sai ngữ cảnh).
- Cách sửa: bỏ comparator custom, dùng default shallow (theo tiền lệ P0-03); nếu cần giữ thì so đủ toàn bộ props. · Cỡ: **S**.

### F-006 · S2 · INF-07 · Inline callback ở useChatSession làm vỡ identity chuỗi hook

- Vị trí: `hooks/llm/useChatSession.ts:212-216` (`onToolRequest: (…) => handleToolRequest(…)`, `onConversationTitleChange: (title) => {…}` — arrow mới mỗi render) → `hooks/llm/useChatLLM.ts:1006-1020` (deps `sendMessage` chứa `onToolRequest, onConversationTitleChange`) → `wrappedSendMessage` (`hooks/llm/useChatSendMessage.ts:98` deps `[sendMessage]`) → ChatBody/ChatFooter memo vỡ liên tục.
- Bằng chứng: `useChatSession.ts:346-351` đã có `memoizedHandleToolRequest` nhưng chỉ dùng cho ChatPanel, không dùng cho useChatLLM — chứng tỏ biết vấn đề và chỉ sửa một nửa.
- Cách sửa: wrap 2 callback bằng `useCallback` (hoặc đưa qua ref như `onTurnCompleteRef`). · Cỡ: **S**.

### F-007 · S2 · CLN-06/INF-07 · Flush tool-result: 2 bản drift + stale `toolFormat`

- Vị trí: `hooks/tools/useToolExecution.ts:348-436` (flush đồng bộ inline) vs `:441-521` (flush trong useEffect) — cùng quy tắc "gom buffer → finalContent → gửi" nhưng: inline truyền `skipFirstRequestLogic = !hasAnyError || hasMalformedToolError`, `uiHidden = !hasAnyError` (409-417); effect truyền `true, true` (502-510); effect thêm điều kiện `hasAllResults` mà inline không có. deps `[executeSingleAction, messagesRef]` (438) và `[messagesRef?.current, availableToolResultsBuffer]` (521) **thiếu `toolFormat`** dù dùng ở 356/458.
- Hậu quả: 2 đường flush hành vi khác nhau; đổi tool format giữa chừng ⇒ parse bằng format cũ. Kèm `catch (err) { throw err; }` (422-424) vô nghĩa.
- Cách sửa: tách một hàm `flushToolResults(messageId)` dùng chung, tham số hoá 2 cờ; thêm `toolFormat` vào deps. · Cỡ: **M**.

### F-008 · S2 · CCY-01/CCY-05 · 2 saveConversation song song không await → lost update

- Vị trí: `hooks/llm/useChatLLM.ts:849-862` và `:895-908` (đã đọc lại trực tiếp): hai lần gọi `saveConversation` liên tiếp trong cùng lượt response, lần 2 mang `conversationTitle`; `saveConversation` (`services/conversation.service.ts:115-190`) là read-modify-write trên storage.
- Hậu quả: bản không title hoàn thành sau có thể đè mất title; cùng mẫu fire-and-forget không `.catch` ở 9 call-site khác (`useChatLLM.ts:466,988,1074`, `useMessageActionEvents.ts:97,131,166`, `useChatComposerActions.ts:242`, `useConversationPersistence.ts:42,67`).
- Cách sửa: `await` tuần tự 2 save trong `sendMessage` (hoặc gộp thành 1 save); thêm `.catch` có log cho các call-site còn lại. · Cỡ: **M**.

### F-009 · S2 · BUG-10/CCY-03 · sendAnswer polling không gắn conversation, không cleanup

- Vị trí: `hooks/llm/useChatLLM.ts:1092-1119` (đã đọc lại trực tiếp): `setTimeout(() => sendAnswer(attempt+1), 200)` lặp tối đa 600 lần (~2 phút), giữ closure `selectedTab`/`sendMessage` cũ.
- Hậu quả: đổi conversation/unmount giữa chừng ⇒ khi `isProcessingRef` rỗi, answer gửi vào conversation mới bằng closure cũ. `CẦN XÁC NHẬN` bằng kịch bản runtime (đổi tab trong lúc answer pending).
- Cách sửa: timer ref + guard theo `currentConversationIdRef`, cleanup khi unmount. · Cỡ: **S**.

### F-010 · S2 · INF-01/BUG-03 · "Click to open" nhưng handler rỗng

- Vị trí: `blocks/markdown/MarkdownBlock.tsx:195-206` (đã đọc lại trực tiếp): `handleClick` chỉ `preventDefault/stopPropagation`, span có `className="file-link"`, `title="Click to open: …"`.
- Cách sửa: gọi `extensionService.postMessage({command:"openFile", path:text})` như `path-chip.tsx:79-83`, hoặc bỏ affordance. · Cỡ: **S**.

### F-011 · S3 · DEP-03 · Tầng dùng chung import ngược từ nghiệp vụ `agents/`

- Vị trí (5 nhóm,均已 kiểm chứng import):
  - `types/agent/agents.types.ts:18-22` — file **types** import 5 meta từ `agents/*` để suy `AgentType`.
  - `constants/agents.constants.ts:18` — file **constants** import `ORCHESTRATOR_META`.
  - `utils/handoff.util.ts:17` — **utils** import `ToolFormat` từ `agents/shared/tool-format` (type `ToolFormat` còn tồn tại chuẩn ngoài: `@/shared/types/tool-format` đã dùng ở `services/conversation.service.ts:14`).
  - `mcp/mcp-tool-sets.ts:20-24` — deep-import 5 list tool từ `agents/*/prompt/*` (internals của prompt-builder).
  - `tools/tool-docs.ts:15` import `MAX_READ_LINES_PER_TURN` từ `agents/shared/types` → chuỗi `agents/shared/types → mcp-connector → tool-names → tools/tool-docs` khép **vòng type-level** (runtime an toàn vì cạnh type bị xoá, nhưng madge/graph báo cycle).
- Cách sửa: đảo chiều — `AgentType`/hằng định danh ở tầng types (literal union) + guard compile ở `agents/registry.ts` (`Record<AgentType, AgentDescriptor>`); `handoff.util` import ToolFormat từ `@/shared/types/tool-format`; role tool lists gom về một file (xem F-027/F-015). · Cỡ: **M–L**.

### F-012 · S3 · DEP-01 (type-level) · `ToolIconKey` sống trong component UI, contract tool引用 ngược

- Vị trí: `tools/tool-definition.ts:12` (`import type { ToolIconKey } from '@/features/chat/components/chatbody/toolcallitem/ToolCallItem'`) ↔ `components/chatbody/toolcallitem/ToolCallItem.tsx:33` (`import { getToolDef } from "../../../tools/tool.registry"`).
- Bằng chứng: chuỗi `ToolCallItem → tool.registry → tool-definition → ToolCallItem` khép vòng type; domain type của registry do UI component nắm.
- Cách sửa: chuyển `TOOL_ICONS` + `ToolIconKey` sang `tools/tool-icons.ts`; ToolCallItem import từ đó. · Cỡ: **S**.

### F-013 · S3 · CLN-18/DEP-04 · Import path lẫn lộn self-alias `@/features/chat/...` vs relative (60+ vị trí)

- Vị trí đại diện: `types/tool/renderer.types.ts:22` (`@/features/chat/types/tool/tool_outputs.types` — import chính **file types kề bên** qua alias vòng ra app); `utils/renderer.util.ts:15`; `tools/tool-definition.ts:12`; `components/chatbody/ChatBody.tsx:39` vs `:41`; `tools/*/​*.renderer.tsx` (9 file) import `@/features/chat/tools/tool-tag.registry` trong khi hooks import `../../tools/tool-tag.registry`; `blocks/question/question.renderer.tsx:16` vs `question.parser.ts:15`; `mcp-bridge.ts:16` và `:23` (hai import statement cùng module `tools/tool.registry`).
- Hậu quả: cùng một module có 2 "danh tính" import; bất đối xứng với phần còn lại của feature; khó grep/đổi cấu trúc.
- Cách sửa: quy ước **relative trong nội bộ feature, `@/` chỉ cho cross-feature/shared**; sửa cơ khí 60+ import. · Cỡ: **M**.

### F-014 · S3 · CLN-06/TYP-02 · `tool-tag.registry.ts` là projection thứ cấp của TOOL_DEFS

- Vị trí: `tools/tool-tag.registry.ts` toàn file: `TAG_REGISTRY` copy `{id, title, timeout, features}` từ `TOOL_DEFS`; predicate "hiện được và có executor" `!def.hidden && !!def.loadExecutor` viết 2 lần trong cùng file (45, 73); `isToolClickable` quét `TOOL_DEFS.some(...)` O(n) dù có map; `getToolTimeout` dùng fallback `?? 60000` viết cứng — trùng `TOOL_TIMEOUT.default` ở `tools/tool-definition.ts:37-42` nhưng **không import** nó.
- Cách sửa: xoá lớp projection; dời `getToolLabel/getToolTimeout/getAllToolTypes/isToolClickable/shouldShowFileStats` vào `tool.registry.ts` đọc trực tiếp `TOOL_DEF_BY_ID`, fallback = `TOOL_TIMEOUT.default`; cập nhật ~20 import. · Cỡ: **M**.

### F-015 · S3 · CLN-06/SOL-05 · Quy tắc "tool nào được dùng/timeout bao nhiêu" rải 6 nguồn

- Vị trí: (a) `tools/tool-docs.ts:65-72` `TOOL_DOCS = [...FILE_TOOLS, TOOL_REGISTRY.conversationTitle.id]` — list single-agent hardcode; (b) `tools/tool-tag.registry.ts:44-45` `getAllToolTypes` = filter `!hidden && loadExecutor`; (c) `mcp/mcp-tool-sets.ts:27-46` `SINGLE_AGENT_TOOLS`/`ROLE_TOOLS` (keys hardcode `'orchestrator'`…); (d) role tool list của 5 agent đặt ở 3 kiểu nhà (xem F-027); (e) timeout: `TOOL_TIMEOUT` (definition), `getToolTimeout ?? 60000` (tag-registry), `run-command.executor.ts:71-77` watchdog `15 * 60 * 1000` bỏ qua `context.getToolTimeout`, `read-skill.executor.ts:55` `20000` cứng, `mcp/mcp-bridge.ts:28` `TOOL_TIMEOUT_MS = 120000`; (f) `ToolRole` (`tools/tool-definition.ts:48-54`) hardcode 5 role literal trùng meta ids.
- Cách sửa: một module `agents/shared/role-tools.ts` là nguồn duy nhất role → tools; mọi timeout đọc qua `TOOL_TIMEOUT`/`getToolTimeout`; role literal suy từ `AgentType`. · Cỡ: **M–L** (kèm quyết định D2).

### F-016 · S3 · SOL-07/CLN-10 · Literal `"orchestrator"` rải 8+ nơi

- Vị trí: `contexts/agent-scope.context.ts:37` (`agentId !== "orchestrator"` — nên dùng `isPrimaryAgent`); `blocks/send-message/send-message.executor.ts:49,53,58`; `blocks/delete-agent/delete-agent.executor.ts:33`; `mcp/mcp-tool-sets.ts:30`; `tools/tool-definition.ts:48-54` (ToolRole); `agents/reviewer/prompt/tools-reference.ts:22` (`HANDOFF_AGENT = "orchestrator"`); `hooks/llm/useChatSession.ts:220` (`deliver(workflowAgentId, 'orchestrator', …)`).
- Bằng chứng: `PRIMARY_AGENT.id` = meta `'orchestrator'` tồn tại (`agents/orchestrator/meta.ts`).
- Cách sửa: thay bằng `PRIMARY_AGENT.id`/`isPrimaryAgent()`/`AgentType`. · Cỡ: **S**.

### F-017 · S3 · TYP-02/CLN-06 · MCP tool schema khai báo 3 lần

- Vị trí: `types/tool/mcp.types.ts:12-22` (`McpToolDefinition`) ≡ `types/tool/tag.types.ts:31-40` (field `mcp` của `TagDefinition` — cùng shape title/description/inputSchema/annotations) ≡ `tools/tool-definition.ts:108` (`mcp?: Omit<McpToolDefinition, 'name'>`).
- Cách sửa: giữ `McpToolDefinition`; `TagDefinition.mcp` đổi thành `Omit<McpToolDefinition, "name" | "title"> & { title?: string }` hoặc xoá `TagDefinition` nếu registry đã là nguồn (không ai dùng `TagDefinition.mcp` — F-014 gộp). · Cỡ: **S**.

### F-018 · S3 · CON-04/COH-03 · Hàm nghiệp vụ và hằng workflow nằm trong constants

- Vị trí: `constants/agents.constants.ts:21-26` — `PRIMARY_AGENT` (đối tượng workflow) + `isPrimaryAgent()` (quy tắc nghiệp vụ) đặt trong file constants; 3 event hằng UI (`OPEN/FOCUS/CLOSE_AGENT_PANEL_EVENT`, 28-30) không nằm trong header "Main constants" (DOC-01 nhẹ).
- Cách sửa: `PRIMARY_AGENT`/`isPrimaryAgent` dời về `agents/registry.ts` (cùng AGENT_REGISTRY); constants giữ event names. · Cỡ: **S**.

### F-019 · S3 · DOC-01 · Header file sai thực tế (lõi)

- Vị trí: `constants/execution-status.constants.ts:1-13` (header mô tả "chat constants: chiều cao stream, loại hành động, trạng thái terminal, re-export tag" — file chỉ có `EXECUTION_STATUS` + 3 re-export); `types/tool/tag.types.ts:9` (header liệt kê `TagCategory` không tồn tại trong file; comment "Được tách ra từ constants.ts" chỉ còn giá trị lịch sử); `tools/tool-docs.ts:7-11` (header chỉ liệt kê 3 hàm nhỏ, thiếu `TOOL_DOCS/buildMcpToolList/renderToolDocs/LINE_BUDGET_NOTE`…); `constants/agents.constants.ts:6` (ghi nhầm đường dẫn `types/agents.types.ts`, thực tế `types/agent/agents.types.ts`).
- Cách sửa: viết lại header theo nội dung hiện tại. · Cỡ: **S**.

### F-020 · S3 · CLN-01 · Dead exports / dead code (gộp 4 nhóm, tất cả đã grep toàn cây)

- Nhóm utils/processing/registry: `parseToolAction` (`utils/tool_parser.util.ts:158-174` — tự mô tả "no-op passthrough", chỉ được gọi ở nhánh fallback không thể tới được `xml-format.parser.ts:259-261` vì mọi tool có `parse` hoặc `fromXml`; comment header mô tả sai); `formatActionForDisplay` (`processing/parsers/response/response.parser.ts:66`, 0 usage); `hasRegisteredTag` (`processing/validators/response.validator.ts:52`, 0 usage); `shouldValidateFuzzyMatch` (`tools/tool-tag.registry.ts:57`, 0 usage) + flag chết `validateFuzzyMatch: true` (`tools/replace-in-file/replace-in-file.definition.ts:38`); `export const getFilename` (`tools/delete-file/delete-file.renderer.tsx:147`, chỉ dùng nội bộ); `FileMutationToolId` (`tools/tool-ids.ts:41`, không ai import trong scope — `FileMutationToolName` xuất qua public API, xem CẦN XÁC NHẬN).
- Nhóm agents: 4 barrel `agents/{orchestrator,planner,reviewer,executor}/index.ts` re-export 20+ symbol không ai import (người tiêu dùng duy nhất `registry.ts`/`prompt_builder` chỉ lấy build-prompt); `xmlCall` (`agents/shared/tool-format.ts:18`); `BASE_MODE_BEHAVIORS` (`agents/shared/mode-behaviors.ts:15`); chuỗi re-export `ModeBehaviorConfig` 4 tầng không consumer; `McpEndpointInfo` re-export (`agents/code/prompt/prompt-modes.ts:16`).
- Nhóm components/blocks: `components/chatheader/SqButton.tsx` toàn file 41 dòng **không có export** (0 usage — xóa file); named export `MessageBar` (`components/chatbody/MessageBar.tsx:329`, chỉ default được dùng); re-export `ChatBodyProps` (`components/chatbody/ChatBody.tsx:58`, 0 usage); `QuestionRenderer` (`blocks/question/question.renderer.tsx:44`); `ErrorBlockProps`/`MarkdownBlockProps`/`ConversationTitleParams` (0 external import).
- Nhóm hooks: `export { parseQuestionAnswerTag }` (`hooks/llm/useChatLLM.ts:56`); import chết `React` (`useChatLLM.ts:4`), `TOOL_REGISTRY` (`useToolExecution.ts:30`); state/var chết: `lastStreamEndRef`, `renderStartTime` (useChatLLM), `_startTime` (useMessageParsing), `effectStartTime` (useConversationPersistence), `setToolOutputsRef` (useChatSession), `isContinuingRef`, `prevDepsRef`; prop chết `onConversationIdChange` (useChatLLM:68 — caller không truyền, effect luôn no-op).
- Cách sửa: xoá theo từng nhóm nhỏ, chạy grep tên symbol lần nữa trước khi xoá. · Cỡ: **M** (nhiều file, mỗi thay đổi nhỏ).

### F-021 · S3 · CLN-02 · Props/tham số chết xuyên tầng

- `types/chat/chat-body.types.ts` + `ChatBody.tsx` + `ChatPanel.tsx`: `onRegenerateRequest` (types:61 — không destructure, không truyền); `previousAssistantMessage` (types:75 — ChatBody tự tính, chết 3 tầng tới AIMessageBox); `activeTerminalIds`/`attachedTerminalIds` (types:71-72 — không caller nào truyền, 0 consumer toàn cây); ngược lại `isContinuing`, `onLoadConversation`, `hasInitialMessage`, `toolFormat` được ChatPanel truyền (111-139) nhưng ChatBody **không destructure**.
- `GroupRouter.tsx:36-69` + `AIMessageBox.tsx:286,323-337`: 4 props (`executionState`, `failedActions`, `isBlockedByPrecedingInteraction`, `allActions`) khai báo + truyền nhưng không dùng — toàn bộ tính toán `isInteractionBlocked` (286, 348-377) là dead computation.
- `MessageBox.tsx:49` `requestNumber` 0 caller; `GrepBlock.tsx:28-33` (`conversationId`, `allMessages`, `onToggleCollapse` truyền nhưng không dùng); `run-command.renderer.tsx:74` `isActiveGroup` bỏ; 4 executor khai báo `options: ExecutorOptions = {}` không đọc (`delete-file:28`, `find-files:27`, `grep:30`, `run-command:41`).
- `services/conversation.service.ts:60` `currentChat` — tham số thứ 5 **không được đọc trong thân hàm** (đã đọc lại toàn file) nhưng 8 call-site vẫn truyền (`useChatLLM.ts:849-862` truyền `selectedTab || undefined`).
- Cách sửa: gỡ field chết khỏi interface + ngừng truyền; nhóm "truyền nhưng không dùng" cần quyết định là tính năng dở hay bỏ (CẦN XÁC NHẬN-1). · Cỡ: **M**.

### F-022 · S3 · CLN-03 · Nhánh chết / tính toán bỏ đi

- `hooks/messages/useMessageParsing.ts:106-134` — hai nhánh có body giống hệt (`messages.map(...)`).
- `hooks/handlers/useChatComposerActions.ts:126-135` và `hooks/conversation/useConversationMenuActions.ts:88-92` — `if (hostApi) … else alert/onBack`: `hostApi = extensionService` (singleton import) luôn truthy → else chết.
- `processing/parsers/response/formats/xml-format.parser.ts:266-267` — `if (DEBUG_PARSER) { }` block rỗng; `:59` filter `t !== "thinking"` không loại được gì (thinking không có `loadExecutor` nên đã bị `getAllToolTypes` loại trước).
- `components/chatbody/messagebox/aimessagebox/AIMessageBox.tsx:170-176` push group `thinking` nhưng render `return null` (315) — tạo rồi không bao giờ hiển thị; `MessageBar.tsx:347-349` useEffect chỉ chứa early-return.
- `blocks/question/question.parser.ts:159-160` — `optional` tính trên inner không thể chứa tag mở của chính nó (đường `parse` luôn nhận inner) → luôn vô tác dụng; nhánh fallback regex `send-message.parser.ts:22-26` cùng lý do, không reachable.
- `agents/code/prompt/prompt-modes.ts:73-92` — `LENGTH_PLANS.medium` ≡ `long` từng phần tử (chế độ medium không tạo khác biệt).
- `tools/replace-in-file/replace-in-file.renderer.tsx:67` & `write-to-file.renderer.tsx:57` — `const isPartial = false;` hằng chết.
- `agents/shared/mode-behaviors.ts:10,21,30,39` — `readBeforeEdit: true` set 100%, 0 nơi đọc.
- Cách sửa: xoá từng nhánh (mỗi cái S). · Cỡ gộp: **S–M**.

### F-023 · S3 · LOG-04/LOG-03 · Debug log sót + log spam + log cả response đầy

- `components/chatbody/ChatBody.tsx:372,926,1008` — 3 `console.log("[QuestionLayout] …")` kèm comment "Bạn có thể xóa nếu chắc chắn không còn cần" (chính là TODO-xoá để lại).
- `tools/index.ts:41` `[DEBUG][lazyToolRenderer]`; `hooks/llm/useChatLLM.ts:357` `[DEBUG][Mock]`; `hooks/llm/pipeline/response_finalizer.service.ts:57,62` `[DEBUG][NoTagRetry]`.
- `processing/parsers/response/formats/xml-format.parser.ts:48-54,344-351` — `console.warn` kèm **fullContent/toàn bộ response** (rò nội bộ); parser các tool log `console.error` không gate: `grep.parser.ts:71-109`, `read-skill.parser.ts:36-39`, `replace-in-file.parser.ts:106-145` (chỉ 2/5 file có gate `zen_debug_parser` — không nhất quán).
- `services/conversation_cache.service.ts:78-85` — `console.warn` khi cache >15 (với MAX_CACHE=20 ⇒ spam cảnh báo trong vận hành bình thường).
- `tools/grep/GrepBlock.tsx:103-104,172-174` — `_loggedOutputs` Set module-level "avoid spam" nhưng **không log gì cả** + không bao giờ clear (rò nhỏ).
- Cách sửa: xoá log debug; thống nhất logger + gate; bỏ warn size bình thường. · Cỡ: **S–M**.

### F-024 · S3 · CLN-06 · Prompt-text: cùng quy tắc nghiệp vụ copy 5–8 chỗ giữa các agent

- 11 nhóm đã đối chiếu từng dòng (agents batch): READ-LINE-BUDGET (`code/prompt/constraints.ts:130` ≡ `executor/prompt/constraints.ts:54` ≡ 3 chỗ khác); MAX-WRITE-FILES; authoring-target logic (~20 dòng code); encoding rules (5 nơi); self-check checklist; JSON-mistakes; Code Philosophy; SECRET-REDACT / NO-INJECTED-INSTRUCTIONS / NO-PREDICTING-RESULTS / RUNTIME-VERIFY (5–6 nơi); identity bullets; ngưỡng "2 minutes/500 lines"; DESTRUCTIVE cần USER_CONFIRMED (4 biến thể); CORE vs full lặp trong cùng file (`orchestrator/prompt/constraints.ts:28-51` vs `:71-101`; `reviewer` tương tự — planner làm đúng bằng `buildCoreRuleLines` dùng chung).
- Hậu quả: sửa 1 rule phải sửa 5–8 chỗ; bản CORE đã có dấu hiệu gãy (dòng mồ côi `orchestrator/prompt/constraints.ts:40` — đuôi rule ASK-USER bị dán thiếu đầu bullet).
- Cách sửa: module `agents/shared/prompt-fragments.ts` theo tên rule, tham số hoá theo role. · Cỡ: **L**.

### F-025 · S3 · CLN-06 · Executor boilerplate nhân bản ×7

- Vị trí: 7 executor cùng khung `new Promise → requestId = \`${tool}-${Date.now()}-${Math.random()}\` → messageDispatcher.register(requestId, handler, timeout, onTimeout) → postMessage → resolve/timeout` : `delete-file.executor.ts:32-64`, `find-files.executor.ts:31-106`, `grep.executor.ts:34-102`, `list-files.executor.ts:62-163`, `read-file.executor.ts:35-80`, `replace-in-file.executor.ts:49-105`, `write-to-file.executor.ts:39-84`; chuỗi timeout-error `Operation timed out after ${timeout/1000}s…` copy 7 lần.
- Cách sửa: extractor `requestAndAwait(command, payload, formatResult, context)`; mỗi executor chỉ còn phần format. · Cỡ: **M**.

### F-026 · S3 · CLN-06 · Renderer/UI nhân bản (preamble status ×8, drawer ×3 hệ, meta-line ×2)

- Preamble "actionId/output/isCompleted/tone" copy ở 8 renderer (`create-agent.renderer.tsx:90-96,203`, `delete-agent.renderer.tsx:51-58,73`, `list-agents.renderer.tsx:212-220,237`, `send-message.renderer.tsx:61-68,131` + 5 renderer tools khác) — nên thành hook `useToolActionStatus`.
- 3 hệ drawer song song: `RetryConfirmDrawer.tsx:11-75` ≡ `DeleteAgentConfirmDrawer.tsx:15-97` (STYLES + layout copy, khác prefix class); `RevertConfirmDrawer.tsx:416-441` ≡ `MessageBar.tsx RawDrawer:202-231` (portal + keyframes trùng giá trị khác tên); trong khi `DeleteAgentRequestDrawer` lại dùng shared `Drawer` của app.
- `send-message.renderer.tsx:75-129` ≈ `receive-message.renderer.tsx:56-105` (favicon + badge + join " · ") — nên tách `AgentLineMeta`.
- Cách sửa: hook dùng chung + 1 ConfirmDrawer generic + đưa hết về shared `Drawer`. · Cỡ: **M**.

### F-027 · S3 · CLN-06/COH-09 · Helper & khai báo nghiệp vụ lặp/nằm rải

- `SystemInfo` định nghĩa 3 lần lệch field (`agents/shared/types.ts:10-17`, `agents/code/prompt/system-context.ts:10-27`, `agents/executor/prompt/system-context.ts:5-12`) — caller phải `as any` để luồn (`prompt_builder.service.ts:149,173`).
- Role tool lists đặt 3 kiểu nhà: `orchestrator/prompt/tools-reference.ts:18`, `planner/…:21`, `reviewer/…:19`, `executor/prompt/tools-list.ts:3`, `runner/index.ts:11` — `mcp-tool-sets.ts` phải deep-import 4 đường internal.
- Helper copy: `tick` ×2 (`agents/shared/tool-format.ts:12`, `tools/tool-docs.ts:32`); `assemble` ×2 (`code/prompt/tools-reference.ts:255-256` ≡ `code/prompt/tool-validation.ts:141-142`); wrapper `callText/fenceCall` ×3 (orchestrator/planner/reviewer tools-reference); "join tick" 4 cách; `DOC_TOOLS` ≡ runner inline filter.
- Wrap/unwrap `<user-message>` rải 5 nơi (`prompt_builder.service.ts:95-98`, `useChatSendMessage.ts:66-69`, `useMessageActions.ts:51-53,223-225`, `conversation_restore.service.ts:19-24`); `"## User Message"` literal 6 nơi (ChatBody 855, UserMessageBox 179/185, user-message.util 14, prompt_builder 98, useChatSendMessage 68).
- `window.postMessage markAction…` ×4 (`useChatLLM.ts:665-683`, `useToolExecution.ts:212-218,307-313`); "revert → setTimeout(500) → send" ×5 (`useMessageActions.ts:89-244`); 3 khối giống nhau `useMessageActionEvents.ts:75-177`; filter sub-agent trùng `StatsRow.tsx:29-38` ≡ `OtherAgentsActivity.tsx:157-162`; gộp file-change theo path ×2; `sessionId || -1` ×9.
- Cách sửa: mỗi cụm một nguồn dùng chung. · Cỡ: **L** (chia nhiều task).

### F-028 · S3 · TYP-03 · `any` ở biên model/account/files xuyên suốt

- Vị trí tiêu biểu: `types/chat/chat-body.types.ts:35-37` (`files?: any[]; model?: any; account?: any` — chảy vào ChatHeader/ChatFooter/GroupRouter/AIMessageBox/MessageBox); `stores/workflow.store.ts:12-15,51-52` (`WorkflowAgentConfig.model/account: any` — buộc `model?.providerId ?? model?.provider_id` tại :80 do không biết shape); `stores/queued_message.store.ts:22,27` (`files: any[]`); `hooks/llm/useChatLLM.ts:268-270`; `streaming.service.ts:21-22,42,45`; `chat_request.service.ts:29-32,73-76` (+`chat_request.service.ts:107-109` log `JSON.stringify(finalAccount)` — CẦN XÁC NHẬN PII); `utils/user-message.util.ts:30` (`messages: any[]` — `Message` có sẵn); 8 vị trí parse `(b: any)`; `conversation-title.parser.ts:29-30`; `services/revert_preview.service.ts:9` (`Promise<any[] | null>`).
- Cách sửa: định nghĩa `ChatModel/ChatAccount/UploadedFile` type dùng chung rồi thay dần. · Cỡ: **M–L** (theo đợt).

### F-029 · S3 · TYP-04 · Cast để tắt kiểm tra + React namespace không import

- `stores/workflow.store.ts:332` `as unknown as WorkflowState` (partialize); `as any` ×9+ ở components (`ChatFooter.tsx:355`, `ChatBody.tsx:378,572`, `AIMessageBox.tsx:366-371,460`, `MessageBox.tsx:235,238` — prop "vô hình" `onEditRequest` truyền xuyên qua không có trong interface); `(currentChat as any)?.conversationId` ×6 (`useConversationRestore.ts:91,137`, `useConversationOverrides.ts:56,100,106,120` — `ChatSession` thiếu field, nên sửa type gốc); `list-files.executor.ts:106` `listResults as unknown as string`; `xml-format.parser.ts:139` gắn `index` vào Array giả match; `run-command.renderer.tsx:158` `(window as any).__zenWorkspaceFolderPath`; `tool_parser.util.ts:170` `toolName as any`.
- `types/tool/executor.types.ts:46-49`, `hooks/tools/useToolExecution.ts:45-48`, `hooks/conversation/useConversationRestore.ts:33-49` — dùng `React.Dispatch/React.MutableRefObject` **không import React** trong file `.ts` (CẦN XÁC NHẬN bằng `tsc` — tuỳ `allowUmdGlobalAccess`).
- Cách sửa: khai báo prop `onEditRequest` vào interface; thay `!`/cast bằng guard; import type React. · Cỡ: **M**.

### F-030 · S3 · TYP-05/SEC-02 · Dữ liệu ngoài không kiểm tra tại biên

- `mcp/mcp-bridge.ts:151-179` — `handleCall(apiUrl, data: any)` destruct `call_id/scope/name/arguments` không validate; `args` → `params` với `as any`.
- Extension events: `useToolHostEvents.ts:70-73` (`message.command` nổ TypeError nếu `event.data` null); `useMessageActionEvents.ts:72` (destructure không guard); `useToolGroupState.ts:39-41`; `useConversationOverrides.ts:125` (nhánh `?.` vs `.` không nhất quán).
- UI parse chuỗi tự build rồi cast: `GrepBlock.tsx:190-193` (`parsed as GrepViewData`); `list-agents.renderer.tsx:105` (`parsed.agents` không validate); `question.parser.ts:92`/`question.definition.ts:35` (`as QuestionType` không whitelist — type lạ đi xuyên, renderer `default: null`).
- `conversation_restore.service.ts:59-65` — dựng `account = { id: lastAssistantWithMeta.accountId!, … }` khi thiếu accountId ⇒ account giả `id: undefined` vẫn được `setCurrentAccount` (BUG-01).
- Cách sửa: guard `const d = event.data ?? {}`, validate shape JSON renderers, chỉ set account khi có accountId. · Cỡ: **M**.

### F-031 · S3 · TYP-02 · Trùng định nghĩa "indexed action" + 2 đường import cùng type

- `services/tool_action.service.ts:19` `IndexedToolAction = ToolAction & { _index: number }` vs `types/tool/executor.types.ts:23-27` `ExecutableToolAction` có `_index?: number` — 2 typed shape cho cùng khái niệm.
- `ToolAction` được import từ 2 nguồn: `types/chat/response.types` (chuẩn) vs `processing/parsers/response/response.parser` (re-export — `run-command.renderer.tsx:26`, `tool_action.service.ts:16`).
- `types/tool/renderer.types.ts:22` import `ToolOutputs` qua self-alias `@/features/chat/...` + `:58` re-export `ContentBlock` — 2 đường cho cùng type.
- Cách sửa: giữ 1 typed shape (`ExecutableToolAction` bắt buộc `_index`); import type từ file gốc. · Cỡ: **S**.

### F-032 · S3 · CLN-22/CLN-21 · Marker TODO/P0-FIX/ASSUMED không ngữ cảnh

- TODO duy nhất: `hooks/messages/useMessageActions.ts:88` ("Request host to add 'conversationReverted' event…") — có ngữ cảnh, kèm hack delay 500ms liên quan.
- Marker `P0-03 FIX`/`P0-10 FIX` (`ChatPanel.tsx:158`, `MessageBox.tsx:247`, `conversation_cache.service.ts:72,91,97`), `ASSUMED:` (`mcp-bridge.ts:28,134,164`, `useChatLLM.ts:1091`, `find-files.executor.ts`, `list-files.executor.ts:105`…), `[DEBUG]` — trỏ hệ thống phiên ngoài, người đọc mới không hiểu nguồn gốc.
- Cách sửa: chuyển các marker này thành comment giải thích lý do/giới hạn hiện tại. · Cỡ: **S**.

### F-033 · S3 · STR-10 · Mock nạp tĩnh, không gate môi trường

- Vị trí: `__mock__/mock-response.txt` (0 byte, import tĩnh qua bundler) + `__mock__/mock-response.util.ts:1` + `hooks/llm/pipeline/streaming.service.ts:167-168` — `getMockResponse() ?? (await fetch(...))` **vô điều kiện**.
- Hậu quả: ai ghi nội dung vào file này (công cụ dev) ⇒ mọi response chat của build đó thành mock, không cần biến môi trường.
- Cách sửa: gate bằng env/build flag (vd `import.meta.env.DEV && getMockResponse()`); hoặc tách mock khỏi luồng production. · Cỡ: **S**.

### F-034 · S3 · INF-06/INT-04/CCY-02 · Cleanup thiếu

- Timers không clear khi unmount/đổi context: `UserMessageBox.tsx:206,212`; `RevertConfirmDrawer.tsx:410-413` (`onConfirm` vẫn bắn sau khi đóng nhanh); `useQuestionDraft.ts:149-163`; `useMessageActions.ts` ×5 (500ms); `useScrollBehavior.ts:75-77,142-144`; polling F-009.
- `requestRevertPreview(...).then(...)` không guard huỷ (`UserMessageBox.tsx:241-258,282-287` — RevertConfirmDrawer có guard `cancelled` mẫu đúng 375-385).
- 7 executor không giữ/called handle unregister mà `MessageDispatcherPort.register` trả về (`delete-file:40-58`, `find-files:43-104`, `grep:68-100`, `list-files:77-161`, `read-file:48-71`, `replace-in-file:65-91`, `write-to-file:53-74`) — CẦN XÁC NHẬN implementation dispatcher (ngoài scope) có tự dọn không.
- Cách sửa: lưu timer id + clear trong cleanup; gọi unregister trong `.finally()`. · Cỡ: **S–M**.

### F-035 · S3 · ERR-01/ERR-06 · Nuốt lỗi + lộ lỗi nội bộ

- Nuốt: `useChatLLM.ts:511,813,839,1048` (`catch {}`); `.catch(() => {})` ở `useApiConfiguration.ts:67` (providers rỗng âm thầm — không error state), `useConversationMenuActions.ts:46,59` (clipboard fail người dùng không biết), `useConversationTokenPeak.ts:85`, `useAccountUsageRefresh.ts:75`, `useToolExecution.ts:420`, `useMcpBrowserSessionWatch.ts:68`; `SearchBar.tsx:80-82` — regex sai (flag regex bật mặc định) ⇒ "No results" thay vì báo "Invalid regex"; `useToolExecution.ts:422-424` `catch (err) { throw err; }`.
- Lộ nội bộ: `useChatLLM.ts:970-976` (`Error: ${error.message}` thẳng vào message UI); `assistant_parse.service.ts:34` (`Details: …`).
- Cách sửa: log lý do trong catch hoặc comment chủ đích; SearchBar thêm error state; message UI hoá lỗi thân thiện. · Cỡ: **S–M**.

### F-036 · S3 · FUN-03 · Tham số vị trí quá 4

- `services/conversation.service.ts:55-76` — `saveConversation` **12 tham số** (2 boolean ở vị trí khác nhau + `currentChat` không dùng — F-021); 8 call-site phải đếm dấu phẩy.
- `onSendMessage` contract 9 tham số (`types/chat/chat-body.types.ts:33-46`); `sendMessage` nội bộ 9 tham số (useChatLLM); `buildSystemPrompt` 6 (`prompt_builder.service.ts:107-118`); `uploadLocalFiles` 4 (`chat_request.service.ts:95-100`).
- Cách sửa: object param (`{sessionId, folderPath, messages, …}`) — giữ overload tạm cho di chuyển êm. · Cỡ: **M**.

### F-037 · S3 · SOL-01/SOL-03/INF-03 · God file / god hàm (danh sách kèm kích thước)

- `components/chatbody/ChatBody.tsx` **1196** (IIFE layout ~716 dòng 434-1150; nesting while-trong-while 812-1085); `hooks/llm/useChatLLM.ts` **1174** (`sendMessage` 757 dòng, 9 tham số, ~8 trách nhiệm); `components/chatbody/messagebox/usermessagebox/UserMessageBox.tsx` **777**; `components/RevertConfirmDrawer.tsx` **677**; `hooks/tools/useToolExecution.ts` **529** (`handleToolRequest` 267 dòng, nesting ~7 tại 348-436); `blocks/question/QuestionBlock.tsx` **525** (component 447 dòng); `components/chatbody/MessageBar.tsx` **495**; `tools/grep/GrepBlock.tsx` **475**; `SearchBar.tsx` **470**; `AIMessageBox.tsx` **466**; `TerminalBlock.tsx` **447**; `StatsRow.tsx` **434**; `ChatFooter.tsx` **431**; `xml-format.parser.ts` **376** (hàm 358 dòng); `question.parser.ts` **350** (3 trách nhiệm: parse + format prompt + derive draft UI); `MarkdownBlock.tsx` **349** (`domNodeToReact` 182); `workflow.store.ts` **359**; `list-agents.renderer.tsx` **313**.
- Cách sửa: từng file một tách theo trách nhiệm (chi tiết trong task P2/P4). Không yêu cầu "phải 300 dòng" — ngưỡng là tín hiệu xem xét; các file trên đều vượt kèm nhiều trách nhiệm trộn lẫn. · Cỡ: **L** (nhiều task nhỏ).

### F-038 · S3 · INF-07 · useEffect deps sai

- `useConversationRestore.ts:137` — deps `[currentChat?.sessionId, (currentChat as any)?.conversationId]` thiếu ~10 hàm/dep dùng trong `load()`; effect revert `:223-278` thiếu `onBack`.
- `useMessageActionEvents.ts:191-197` — deps chứa `messages` dù handler đọc `messagesRef` ⇒ listener re-subscribe mỗi message đổi (streaming churn).
- `useChatSession.ts:101` deps `providers` thừa; `useDraftManagement.ts:42` đọc `revertInput?.value` không dep; `useConversationCache.ts:47-68` — pattern "bump revision ref trong effect rồi đọc signature tính trong render" ⇒ cache write trễ 1 render.
- Cách sửa: chuẩn hoá deps; chuyển handler vào ref. · Cỡ: **M**.

### F-039 · S3 · INT-01 · fetch không timeout / timeout không trùm connect

- `streaming.service.ts:167-174` — `FIRST_CHUNK_TIMEOUT` chỉ start **sau** khi `fetch` resolve ⇒ giai đoạn connect/TTFB không có timeout; magic `305_000` (208).
- Không AbortSignal.timeout: `useFileUpload.ts:114`, `useApiConfiguration.ts:58`, `useBrowserSession.ts:49,76,122`, `useAccountUsageRefresh.ts:31-32`, `useMcpBrowserSessionWatch.ts:47`.
- Cách sửa: `AbortSignal.timeout(ms)` + `signal` gộp với abort sẵn có. · Cỡ: **M**.

### F-040 · S3 · INF-10/INF-11 · A11y + token màu/hover

- `onClick` trên div/span không role/tabIndex/keyboard: `QueuedMessageBar.tsx:27-28`, `ToolGroupSection.tsx:81`, `ToolCallItem.tsx:179-187,209,225`, `RevertConfirmDrawer.tsx:181,279`, `ConversationMenu.tsx:148-189` (dropdown không Escape/arrow) — trong khi `OtherAgentsActivity.tsx:70-79` và `StatsRow.tsx:277-286` làm đúng (`role="button" tabIndex onKeyDown`) — copy mẫu đó.
- Hex/rgba hardcode ~40+ vị trí (ngoại trừ `TOOL_ICONS` map có lý do): `DeleteAgentConfirmDrawer.tsx:25`, `StatsBadge.tsx:11,46`, `OtherAgentsActivity.tsx:14-17`, `ChatHeader.tsx:108-113`, `ConversationMenu.tsx:199-202,235`, `RevertConfirmDrawer.tsx:65-67` + loạt rgba, `SearchBar.tsx:146-177,236`, `MessageBox.tsx:122`, `UserMessageBox.tsx:635`, `StatsRow.tsx:156,299`, `MessageBar.tsx:209-226`…
- Hover làm 4 cách (state `hov`, mutate `e.currentTarget.style` trong JSX, CSS class, focus style); divider hack `'-'​.repeat(500)` ×2; `maxWidth: 900` ×2; textarea max-height `240` ×3.
- Cách sửa: class `.zen-hover-*` + token màu mở rộng + hằng UI dùng chung. · Cỡ: **M**.

### F-041 · S3 · SEC-03/SEC-04 · (CẦN XÁC NHẬN) Validation path/command nằm ngoài webview

- `delete-file.executor.ts:59-63`, `write-to-file.executor.ts:75-83`, `replace-in-file.executor.ts:92-104` — webview truyền path thẳng vào postMessage, không normalize/kiểm tra chứa-workspace; kiểm soát thực ở extension host (ngoài scope — cần đọc handler host để kết luận).
- `run-command.executor.ts:49-54` — `commandText` model-controlled truyền nguyên văn; `run-command.definition.ts` **không** khai `hideUntilApproved` trong khi write/replace có — CẦN XÁC NHẬN chính sách duyệt lệnh của host.
- Đã xác minh trong scope: **không có** `dangerouslySetInnerHTML` (grep 0 hit toàn cây); MarkdownBlock dùng DOMPurify; không có secret/API key trong mã nguồn (SEC-01 đạt).

### F-042 · S3 · COH-03/COH-08/STR-02 · Sai chỗ / side-effect import

- `tools/delete-file/delete-file.renderer.tsx:147-159` — `getFilename` util dùng chung mọi tool (kèm logic run_command) nằm trong renderer của delete-file và còn `export`.
- `components/chatbody/toolcallitem/ToolCallItem.tsx:35-73` — `document.head.appendChild(<style>)` chạy tại import-time; 4 file chỉ import để lấy CSS này: `blocks/error/error.renderer.tsx:13`, `blocks/error/ErrorBlock.tsx:14` (đã chứng minh thừa — CSS tự inject riêng), `blocks/question/LegacyOptionsQuestion.tsx:14`, `tools/run-command/TerminalBlock.tsx:13` (thừa — không dùng gì). 4 file khác tự append `<style>` module-scope (`ErrorBlock:15`, `MarkdownBlock:21`, `QuestionBlock:27`, `list-agents.renderer:15`).
- `mcp/mcp-tool-sets.ts:49` — `getActiveMcpToolNames = () => getModeMcpToolNames()` thuần chuyển tiếp không giá trị.
- `types/tool/tool.types.ts` — tên file "tool.types" nhưng chỉ chứa `RunCommandParams` + field kép `folder_path`/`folderPath` (17-22).
- Cách sửa: tách CSS terminal-shared ra file riêng; xoá 2 import thừa; dời getFilename vào `tools/shared/`; đổi tên tool.types → run-command.types. · Cỡ: **M**.

### F-043 · S3 · CLN-12/CLN-13 · Nesting sâu & chuỗi boolean dài

- `hooks/tools/useToolExecution.ts:348-436` (if/else rỗng + 7 tầng); `ChatBody.tsx:812-1085` (while trong while + callback lồng); `find-files.executor.ts:63-91` (5 tầng); `list-files.executor.ts:101-137`; `AIMessageBox.tsx:442-460` (9 điều kiện && + every); `ChatBody.tsx:655-669`; `UserMessageBox.tsx:549-565` (ternary lặp 6 lần trong style); `ChatHeader.tsx:130-235` (JSX 5-6 tầng).
- Cách sửa: guard clause + named boolean (`const canSubmit = …`). · Cỡ: **M** (làm cùng các task tách file).

### F-044 · S4 · CLN-09/CLN-10 · Hardcode & magic số

- `hooks/api/useApiConfiguration.ts:27` `useState("http://localhost:8888")` (fallback dev lẫn luồng production); `prompt_builder.service.ts:122` `ide: "Zen IDE"`; `streaming.service.ts:208` `305_000`; `sessionId || -1` ×9 (sentinel lặp); delay `500` ×5 (`useMessageActions`); `useChatLLM.ts:1094` `600`; `run-command.executor.ts:77` `15*60*1000`; `read-skill.executor.ts:55` `20000`; `UserMessageBox.tsx:746` & `MessageBar.tsx:432` divider repeat(500); title 60/57 (`user-message.util.ts:41-44`); `ConversationMenu.tsx:118-121` 3000.
- Cách sửa: hằng có tên, để fallback URL vào config có nguồn duy nhất. · Cỡ: **S**.

### F-045 · S4/S3 · CLN-11/UTL-10 · Parse ngược chuỗi hiển thị để lấy dữ liệu

- `create-agent.renderer.tsx:108-118` — bóc provider/model/account từ chuỗi tiếng Anh executor sinh (`create-agent.executor.ts:104-106`); `list-agents.renderer.tsx:80-110,221-226` (`indexOf("[list_agents] Result:")` + extractJson tự viết); `grep.renderer.tsx:76-79` + `GrepBlock.tsx:49-101` (regex lại chuỗi XML tự build); `find-files.renderer.tsx:131-137`; `run-command.renderer.tsx:150` (`/Error - Exit code (\d+)/`); `utils/renderer.util.ts:39-47` (`collectConvFilePaths` regex `<file_path>` trên raw content dù parser đã có params); `GrepBlock.tsx:272-276` (`includes("not found")` coi là lỗi).
- Kèm lệch prefix answer: `useQuestionDraft.ts:289` lưu confirm-custom answer dạng `Ý kiến: …` trong khi `question.parser.ts:302,324` chỉ strip `"Other:"` ⇒ restore draft hiển thị thừa chữ "Ý kiến: " trong ô input.
- Cách sửa: executor ghi kèm JSON có cấu trúc vào toolOutputs, renderer đọc key; chuẩn hoá prefix. · Cỡ: **M–L**.

### F-046 · S4 · DOC-01/CLN-20/21 · Comment sai/stale (gộp)

- `hooks/tools/useToolHostEvents.ts:5-7` (header claim "review lệnh nguy hiểm" — không có); `tools/read-file/read-file.executor.ts:5-6` (claim "hỏi khi file nhị phân/nhạy cảm" — không có logic); `blocks/create-agent/create-agent.executor.ts:10` (header liệt kê FOCUS event không import); `create-agent.renderer.tsx:67` (nút "Hủy" không tồn tại); `question.parser.ts:1-11` (header liệt kê 1/5 hàm export); `ChatFooter.tsx:212-215,268-269` (comment PERF/TEMPORARY mâu thuẫn — không có memo; nhánh `text-snippet` rỗng); `ChatBody.tsx:11` (header claim "caching parse" — việc parse nằm ở useChatSession); `QuestionSummary.tsx:65` nhánh chết; `agents/code/index.ts:4` ("xem README.md" — không có); `agents/code/prompt/tools-reference.ts:4` + `tool-validation.ts:4` ("Cùng khung với example.ts" — không có); `agents/executor/prompt/constraints.ts:5` (breadcrumb path cũ); `ChatHeader.tsx:249` (`{/* end row 2 */}` sai vị trí); `GroupRouter.tsx:126` comment refactor mòn; `conversation-title.parser.ts` header path; `replace-in-file.parser.ts:58-66` (comment mô tả fallback old/new chưa implement); `write-to-file.parser.ts:72-75` vs `:49` (comment "distinguish null from ''" mâu thuẫn `if (!content)`).
- Cách sửa: đồng bộ comment với code. · Cỡ: **S**.

## 3. Cấu trúc thư mục đề xuất

| Từ | Tới | Lý do |
| --- | --- | --- |
| `constants/agents.constants.ts` (PRIMARY_AGENT, isPrimaryAgent) | `agents/registry.ts` | Business rule của workflow agents, không phải constant chia sẻ (F-018, DEP-03) |
| `tools/tool.types.ts` | `tools/run-command/run-command.types.ts` | File chỉ chứa RunCommandParams (F-042, COH-05) |
| `tools/delete-file/delete-file.renderer.tsx` (`getFilename`) | `tools/shared/filename.util.ts` | Util dùng chung mọi tool (F-042, COH-03) |
| TOOLS list của 5 agent (3 kiểu vị trí) | `agents/shared/role-tools.ts` | Một nguồn role → tools (F-015/F-027, COH-09) |
| `TOOL_ICONS` + `ToolIconKey` (trong `ToolCallItem.tsx`) | `tools/tool-icons.ts` | Cắt vòng type registry ↔ UI (F-012, DEP-01) |
| `stores/provider_connection_type.store.ts` | `services/provider_connection.cache.ts` | Không phải zustand store, là singleton cache; đổi tên `get` → `getConnectionType` (F-045 kèm, NAM-07) |
| `agents/shared/mcp.ts` | `agents/shared/role-mcp.ts` | Tránh nhầm với `mcp-connector.ts` (NAM-05) |
| `MAX_READ_LINES_PER_TURN` (đang trong `agents/shared/mode-behaviors.ts`) | `agents/shared/role-tools.ts` hoặc constants agents | Không liên quan mode-behavior (F-019 agents sub) |

## 4. Kết quả theo nhóm quy tắc

| Nhóm | Kết quả | Ghi chú |
| --- | --- | --- |
| BUG | Có lỗi | F-001, F-003, F-004, F-005, F-009, F-030 (account giả), F-046 phụ |
| SEC | Có lỗi (một phần CẦN XÁC NHẬN) | SEC-01 đạt (không secret); SEC-02/04 = F-001, F-030, F-041 |
| ERR | Có lỗi | F-035 |
| CCY | Có lỗi | F-008, F-009, F-007, F-034 |
| DAT | Có lỗi nhẹ | F-024 agents (parse json+xml double: `useFileStats.ts:90-94`); không có N+1 query |
| INT | Có lỗi | F-039, F-034 (unregister) |
| SOL | Có lỗi | F-037 (god units), F-015 (SOL-05), F-016 (SOL-07) |
| DEP | Có lỗi | F-011 (DEP-03 ×5), F-012 (DEP-01 type), F-013 (DEP-04 self-alias), vòng type tools↔agents/shared (F-011) |
| COH/STR | Có lỗi | F-042, F-018, F-027; STR-10 = F-033 |
| API | Có lỗi nhẹ | F-036 (12 tham số), F-021 (props chết) |
| INF | Có lỗi | F-005/006 (INF-07), F-002 (INF-09), F-040 (INF-10/11), F-034 (INF-06) |
| CLN | Có lỗi | F-013, F-020, F-021, F-022, F-023, F-024, F-025, F-026, F-027, F-044, F-045 |
| TYP | Có lỗi | F-028, F-029, F-030, F-031, F-017 |
| CON | Có lỗi | F-018 (CON-04), F-019 |
| UTL | Có lỗi | F-045 (UTL-10 parse ngược), F-003 |
| NAM | Có lỗi (S4) | F-045 kèm naming lẻ: setter `handleRetryRequest` (`ChatBody.tsx:344`), `provider_connection_type.store.get()` không rõ ý (NAM-08), `mcp.ts` vs `mcp-connector.ts` (NAM-05) |
| FUN | Có lỗi | F-036, F-007 (FUN-08 tách flush), F-020 agents (`_toolFormat` prefix nhưng có dùng) |
| LAY | Đạt/không áp dụng | Cấu trúc trong file khá nhất quán nhờ formatter thủ công; không chạy lint được |
| PER | Có lỗi nhẹ | F-006 (re-render storm), `MarkdownBlock.tsx:286` `new Map()` mỗi render phá memo, `useFileStats` parse ×2 |
| LOG | Có lỗi | F-023; LOG-01: ≥7 prefix log khác nhau ([ConversationService], [WorkflowStore], [McpBridge], [DEBUG], [Zen], [find_files], [RunCommand]) |
| TST | KHÔNG ÁP DỤNG | Không có test/infra test nào trong phạm vi zip |
| DOC | Có lỗi | F-019, F-046 |
| CFG/OPS | KHÔNG ÁP DỤNG | Không có build/lint/tsconfig trong phạm vi; OPS-02 không kiểm chứng được |

## 5. Cần xác nhận

| Nội dung | Cách xác nhận |
| --- | --- |
| 1. `index.ts` / `chat.exports.ts` không ai import trong scope — có phải public API cho app ngoài? | Grep `from "…/features/chat"` trong repo gốc ngoài feature; nếu đúng thì giữ nguyên, không xoá |
| 2. `ChatBodyProps` truyền mà không dùng (`isContinuing`, `onLoadConversation`, `hasInitialMessage`, `toolFormat`) — tính năng dở hay bỏ? | Hỏi người chủ trì; thử chạy app bỏ field xem có hành vi nào hỏng |
| 3. Single-agent MCP tool set = FILE_TOOLS + conversation_title (không có run_command) — chủ đích? | Đọc spec/ADR; hỏi owner (liên quan F-015) |
| 4. `promptLengthMode` short/none còn là tính năng sống? (caller luôn truyền "long") | Grep UI bật/tắt chế độ prompt length trong app gốc |
| 5. `React.MutableRefObject` dùng không import React trong 3 file `.ts` — tsc có lỗi không? | Chạy `tsc --noEmit` ở repo gốc (tuỳ `allowUmdGlobalAccess`) |
| 6. `extensionService.addMessageListener` có lọc `event.data` null? | Đọc `@/shared/platform/extension.service` ngoài scope |
| 7. `messageDispatcher.register` có tự dọn handler sau resolve/timeout? | Đọc implementation dispatcher (ngoài scope) — quyết định cách fix F-034 |
| 8. `deleteConversation` host ack: app có 2 cơ chế song song (`useConversationRestore.ts:245` vs `useConversationMenuActions.ts:97-121`) | Đọc handler `deleteConversation` phía host |
| 9. `chat_request.service.ts:107-109` log `JSON.stringify(finalAccount)` — account chứa PII? | Đọc shape account từ `/v1/providers` |
| 10. `run_command` không `hideUntilApproved` — host có duyệt lệnh? | Đọc extension host approval; liên quan F-041 |
| 11. Watchdog run_command 15 phút — business rule cố ý? (comment ASSUMED) | Hỏi owner; liên quan F-015/F-044 |
| 12. GrepBlock double `openFile` (post line/selection rồi setTimeout 200ms post lại) — cần giữ? | Test runtime mở file từ grep result |
| 13. SearchBar DOM-mark vs React re-render khi stream — counter stale? | Test runtime: tìm trong lúc AI đang trả lời |
| 14. `model?.providerId ?? model?.provider_id` (workflow.store:80) — shape model thật là gì? | Đọc type model của app (`@/shared` hoặc feature khác) |

## 6. Độ phủ

| File/Nhóm | Số file | Trách nhiệm (một câu) | Trạng thái |
| --- | --- | --- | --- |
| `index.ts`, `chat.exports.ts`, `ChatPanel.tsx` | 3 | Điểm vào + public barrel + component gốc ghép header/body/footer | ĐÃ ĐỌC (tay) |
| `types/**` (agent 1, chat 5, tool 8) | 14 | Kiểu dữ liệu dùng chung của feature | ĐÃ ĐỌC (tay) |
| `constants/**` | 3 | Hằng số agents/retry/execution-status | ĐÃ ĐỌC (tay) |
| `utils/**` | 8 | Hàm thuần: diff, grep format, handoff, html decode, mcp id, renderer, tool parser, user message | ĐÃ ĐỌC (tay) |
| `stores/**` | 4 | Zustand stores (workflow, queued, delete-confirm) + cache provider connection | ĐÃ ĐỌC (tay) |
| `contexts/**` | 1 | Agent scope context | ĐÃ ĐỌC (tay) |
| `mcp/**` | 3 | MCP bridge/action-id/tool-sets | ĐÃ ĐỌC (tay) |
| `services/**` | 4 | Lưu/xoá conversation, cache, revert preview, tool action index | ĐÃ ĐỌC (tay) |
| `tools/` lõi (index, registry, tag-registry, ids, definition, docs) | 6 | Registry tool + contract + docs prompt | ĐÃ ĐỌC (tay) |
| `agents/**` | 63 | 5 agent (meta/prompt/index) + code agent + shared helpers + registry | ĐÃ ĐỌC (subagent A, 100%) |
| `blocks/**` | 43 | 10 block UI-tool (definition/parser/executor/renderer) | ĐÃ ĐỌC (subagent B, 100%) |
| `components/**` | 23 | Header/footer/body/drawers/search/message boxes | ĐÃ ĐỌC (subagent C, 100%) |
| `hooks/**` | 49 | 13 nhóm hook điều phối chat/tool/persist | ĐÃ ĐỌC (subagent D, 100%) |
| `processing/**` | 8 | Parser response xml/json + transformer + validator | ĐÃ ĐỌC (subagent E, 100%) |
| `tools/**` per-tool (9 tool + GrepBlock + TerminalBlock + mcp-schema + agent-info) | 40 | Định nghĩa/executor/parser/renderer từng tool | ĐÃ ĐỌC (subagent E, 100%) |
| `__mock__/mock-response.util.ts` | 1 | Dựng Response SSE giả từ mock-response.txt | ĐÃ ĐỌC (subagent E) |
| `__mock__/mock-response.txt` | 1 | Dữ liệu mock (0 byte) | LOẠI TRỪ — file dữ liệu rỗng, không phải mã nguồn |

Tổng: **269/269 file mã nguồn đã đọc · 1 file loại trừ (dữ liệu)**. Mọi lỗi S1–S2 đã được đọc lại trực tiếp bởi auditor chính trước khi ghi báo cáo.

---

# PLAN (sinh sau audit)

> Cách dùng: xem mục 10; mỗi task là một phiên AI độc lập, tự đủ ngữ cảnh.

## 7. Bất biến nghiệp vụ

| Mã | Quy tắc | Nguồn | Cách kiểm tra |
| --- | --- | --- | --- |
| INV-01 | Id tool (`read_file`, `write_to_file`, …) là hợp đồng wire với model + extension host — không đổi chuỗi | Suy từ code: `tools/tool-ids.ts` + `IDS_PATTERN` (`response.validator.ts:23`) + prompt docs | `TOOL_IDS` không đổi sau task; grep chuỗi cũ vẫn còn |
| INV-02 | localStorage key `zen-agent-workflow` và schema persisted phải đọc được bản đã lưu (field cũ thiếu vẫn chạy) | Suy từ code: `workflow.store.ts` `merge()` | Nạp app có state cũ trong localStorage không mất agents |
| INV-03 | Storage key conversation `zen-chat:<sessionId>:<folder\|global>:<convId>` — dữ liệu đã lưu phải đọc được | Suy từ code: `conversation.service.ts:40-53` | Mở conversation cũ sau đổi code vẫn restore |
| INV-04 | Định dạng `## User Message\n<user-message>…</user-message>` được persist trong message content và model đọc — không đổi không migration | Suy từ code: `user-message.util.ts:14` + `prompt_builder.service.ts:98` | Grep format sau task: vẫn 1 nguồn duy nhất |
| INV-05 | Chuỗi output tool `Output: [tool for 'x'] …` / `[tool] Result: Error - …` được parse ngược (`isToolResultError`, validators) — đổi phải đồng bộ 2 chiều | Suy từ code: `tool-result.service.ts:20-22`, `useToolExecution.ts:383-388` | Grep cả 2 chiều khi đụng format |
| INV-06 | SEARCH/REPLACE regex trong `diff.util.ts:34` là chuẩn parse tool `replace_in_file` theo format model phát — giữ hành vi parse | Suy từ code | Test thủ công tool replace trên diff chuẩn |
| INV-07 | Watchdog run_command 15 phút là chủ đích ("lệnh không bị kill, chỉ ngừng chờ") — CHƯA XÁC NHẬN bởi người dùng | Comment ASSUMED `run-command.executor.ts:70` | Hỏi owner trước khi đổi số này |
| INV-08 | MCP bridge chỉ chấp nhận call khi `scope === conversationScope` hiện tại | Suy từ code: `mcp-bridge.ts:161-163` | Không được nới lỏng scope check khi refactor |
| INV-09 | Answer question có prefix `"Other: "` được persist trong questionAnswers — dữ liệu cũ vẫn phải strip được | Suy từ code: `question.parser.ts:302,324` | Restore conversation cũ có answer custom |
| INV-10 | Cache conversation (LRU 20) xoá questionAnswers khi evict — hành vi đã fix (P0-10), không được làm mất | Suy từ code: `conversation_cache.service.ts:72-74` | Mở >20 conversation rồi quay lại: answers còn |

## 8. Roadmap

| Phase | Mục tiêu | Điều kiện vào | Điều kiện ra |
| --- | --- | --- | --- |
| P0 | Lưới an toàn + chuẩn bị nghiệm thu tay | Audit xong (file này) | Checklist nghiệm thu được viết; đã liệt kê các kịch bản thủ công cho hành vi sắp đụng |
| P1 | Bug, dữ liệu, bảo mật (S1 + S2) | P0 | Các F-001..F-010 + account/event boundary đã sửa; kịch bản nghiệm thu tay pass |
| P2 | Ranh giới, trách nhiệm, hướng phụ thuộc | P1 | Không còn import ngược tầng dùng chung → agents; vòng ToolIconKey cắt; quy tắc tool-availability 1 nguồn |
| P3 | Xoá code chết, gộp trùng lặp | P2 | Dead exports/props/nhánh/log debug = 0; executor/renderer dùng helper chung |
| P4 | Di chuyển file, đổi tên, đổi hợp đồng hàm | P3 | Bảng mục 3 hoàn tất; grep tên cũ = 0 hit |
| P5 | Comment, tài liệu, format, naming | P4 | Header file khớp nội dung; marker P0/ASSUMED có ngữ cảnh |

## 9. Tiến độ

| Task | Tên | Mức | Cỡ | Phụ thuộc | Trạng thái | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| P0-T1 | Checklist nghiệm thu tay + snapshot | — | S | — | TODO | |
| P1-T1 | Escape XML shim JSON/DSML | S1 | S | P0-T1 | TODO | |
| P1-T2 | Confirm trước khi xoá conversation | S2 | S | P0-T1, D1 | TODO | |
| P1-T3 | find-files: path sạch/structured | S2 | S | P0-T1 | TODO | |
| P1-T4 | Thống nhất validate create-agent | S2 | S | P0-T1 | TODO | |
| P1-T5 | Gỡ comparator AIMessageBox | S2 | S | P0-T1 | TODO | |
| P1-T6 | Memoize callback useChatSession | S2 | S | P0-T1 | TODO | |
| P1-T7 | Gộp flush tool-result + toolFormat deps | S2 | M | P0-T1 | TODO | |
| P1-T8 | Tuần tự hoá saveConversation | S2 | M | P0-T1 | TODO | |
| P1-T9 | Guard sendAnswer theo conversation | S2 | S | P0-T1 | TODO | |
| P1-T10 | file-link mở file thật | S2 | S | P0-T1 | TODO | |
| P1-T11 | Guard dữ liệu biên (event.data, account) | S2 | M | P0-T1 | TODO | |
| P2-T1 | Đảo chiều types/constants/utils ↔ agents | S3 | M | P1 | TODO | |
| P2-T2 | Tách ToolIconKey sang tools | S3 | S | P1 | TODO | |
| P2-T3 | Chuẩn hoá import path trong feature | S3 | M | P2-T2 | TODO | |
| P2-T4 | Gộp tool-tag.registry vào tool.registry | S3 | M | P2-T3 | TODO | |
| P2-T5 | Một nguồn role-tools + timeout | S3 | M | P2-T4, D2 | TODO | |
| P2-T6 | Thay literal "orchestrator" | S3 | S | P2-T1 | TODO | |
| P2-T7 | Gộp McpToolDefinition / typed shapes | S3 | S | P2-T4 | TODO | |
| P2-T8 | Tách god-hook sendMessage + ChatBody | S3 | L | P2-T3 | TODO | |
| P2-T9 | Tách question.parser + QuestionBlock | S3 | M | P2-T3 | TODO | |
| P3-T1 | Xoá dead exports nhóm A–D | S3 | M | P2 | TODO | |
| P3-T2 | Dọn props chết ChatBodyProps/GroupRouter | S3 | M | P3-T1, XC-1, XC-2 | TODO | |
| P3-T3 | Xoá nhánh chết | S3 | M | P3-T1 | TODO | |
| P3-T4 | Dọn debug log + chuẩn logger | S3 | S | P3-T1 | REVIEW | Chờ test tay |
| P3-T5 | Extractor chung executor (×7) | S3 | M | P2-T5 | REVIEW | Chờ test tay |
| P3-T6 | Hook status renderer + drawer unified | S3 | M | P3-T5 | REVIEW | Chờ test tay |
| P3-T7 | Prompt fragments hoá | S3 | L | P2-T5, D4 | IN_PROGRESS | Xong phần code/executor; còn phần khác và D4 |
| P3-T8 | Gộp helper lặp (user-message, markAction, revert-send…) | S3 | M | P3-T1 | TODO | |
| P3-T9 | Gate mock theo môi trường | S3 | S | P3-T1 | TODO | |
| P3-T10 | Nuốt lỗi: SearchBar regex + providers + clipboard | S3 | S | P3-T1 | TODO | |
| P3-T11 | Thay `any`/cast ở biên + guard JSON renderers | S3 | M | P3-T1 | TODO | |
| P3-T12 | Bổ sung cleanup timer/then-guard | S3 | S | P3-T1 | TODO | |
| P3-T13 | Sửa useEffect deps (5 hook) | S3 | M | P3-T1 | TODO | |
| P4-T1 | Di chuyển/đổi tên theo bảng mục 3 | S3 | M | P2-T5 | TODO | |
| P4-T2 | saveConversation chuyển object param | S3 | M | P3-T8 | TODO | |
| P5-T1 | Sửa header file sai thực tế | S4 | S | P3 | TODO | |
| P5-T2 | Chuẩn hoá marker P0/ASSUMED/TODO | S4 | S | P3 | TODO | |
| P5-T3 | Naming/format: setter, prefix log, magic số | S4 | S | P4 | TODO | |
| P5-T4 | A11y (role/keyboard) + token màu/hover | S3 | M | P4 | TODO | |

Trạng thái: TODO, DOING, REVIEW, DONE, BLOCKED, DROPPED.

## 10. Cách dùng

1. Chọn task TODO đầu tiên đã đủ phụ thuộc (theo bảng mục 9 và mục 15).
2. Mở phiên AI mới, dán «Prompt thực thi» (mục 11) + cho biết mã task.
3. Tự chạy phần nghiệm thu thủ công (checklist P0-T1).
4. Đạt thì commit và ghi DONE vào bảng tiến độ; không đạt thì hoàn tác hoặc yêu cầu sửa.

## 11. Prompt thực thi

> Đọc file `docs/plans/feature-chat-cleancode-plan.md` này, làm task <MÃ>.
>
> 1. Kiểm chứng lại vấn đề trên code hiện tại; không còn đúng thì báo NOT CONFIRMED và dừng.
> 2. Trước khi sửa, ghi trạng thái build, type-check, test (nếu repo gốc chạy được; nếu không chạy được thì ghi CHƯA CHẠY + lý do).
> 3. Chỉ sửa trong phạm vi task và giữ các INV được nêu ở mục 7. Phát hiện thêm thì ghi nhận, không sửa.
> 4. Sửa theo đợt nhỏ; không trộn đổi cấu trúc với đổi hành vi (REP-07).
> 5. Nếu đổi tên hay chuyển file, grep tên và đường dẫn cũ, kể cả cấu hình, tài liệu, chuỗi (`grep -r "<tên-cũ>"`).
> 6. Gặp mâu thuẫn hoặc cần quyết định nghiệp vụ (mục 14 chưa chốt) thì dừng và hỏi.
> 7. Chạy nghiệm thu; báo file đã đổi, kết quả thật (gồm cả thất bại), việc còn lại; cập nhật bảng tiến độ (mục 9) thành REVIEW.

## 12. Không làm

| Lỗi | Lý do |
| --- | --- |
| F-041 (path traversal / approval run_command) | Nằm ngoài phạm vi webview — cần kiểm chứng extension host ở repo gốc trước khi kết luận; đã ghi vào "Cần xác nhận" 9/10 |
| F-045 phần structured tool output (executor xuất JSON, renderer đọc key thay parse text) | Đổi contract output tool — cần thiết kế schema + migration toolOutputs đã lưu; để đợt riêng khi có baseline build. Phần prefix answer đã gộp vào P3-T8 |
| F-043 (nesting sâu/boolean chain) | Gom cùng các task tách file đang có: P1-T7 (guard clause flush), P2-T8/P2-T9 (tách god file) — không làm task riêng để tránh trùng đợt sửa cùng file |
| F-039 (timeout connect phase streaming) | Đụng hành vi stream LLM — cần môi trường chạy thật để nghiệm thu; để P2/P4 khi có repo |
| TST (thiếu test) | Không có infra test trong scope; không bịa test framework mới trong task refactor |
| F-037 toàn bộ god-file | Chỉ làm P2-T8/P2-T9 (2 cụm giá trị nhất); phần còn lại để đợt riêng khi có baseline build |
| SearchBar DOM-mark runtime (XC-13) | Cần test runtime; ghi nhận để theo dõi |
| GrepBlock double openFile (XC-12) | Cần test runtime trên app thật; không sửa mù |

## 13. Rủi ro và hoàn tác

| Rủi ro | Dấu hiệu | Cách xử lý |
| --- | --- | --- |
| Escape XML shim (P1-T1) thay đổi round-trip giá trị có entity | Tool write_to_file JSON format ghi file khác trước/sau | Unit-thử `extractParamValue(paramsToXmlInner({content:"&amp; </content>"}))` == gốc; nếu lệch, escape cả decode path |
| Gỡ comparator AIMessageBox (P1-T5) làm tăng re-render khi stream | FPS/CPU tăng khi streaming | Chỉ bỏ comparator, không thêm memo khác; đo bằng React DevTools |
| Gộp flush tool-result (P1-T7) đổi thời điểm gửi kết quả | Tool không tự gửi tiếp / gửi 2 lần | Giữ nguyên thứ tự điều kiện của bản effect (có `hasAllResults`); nghiệm thu kịch bản tool-multi |
| Gộp tool-tag.registry (P2-T4) quên import path cũ | Import broken ở file không grep tới | `rg "tool-tag.registry"` phải = 0 sau khi đổi; giữ file cũ re-export 1 phiên rồi xoá |
| Di chuyển file (P4-T1) quên tham chiếu chuỗi/đường dẫn | Build/lint fail hoặc import rỗng | `rg "<đường-dẫn-cũ>"` toàn repo (kể cả không chỉ feature chat) |
| Prompt fragments (P3-T7) đổi nội dung prompt gửi LLM | Hành vi model khác | Task yêu cầu diff prompt trước/sau == trùng văn bản (chỉ gom, không biên tập) |

## 14. Quyết định

| Câu hỏi | Đề xuất | Đã chốt | Task bị chặn |
| --- | --- | --- | --- |
| D1: Xoá conversation cần confirm? | Có — dùng ConfirmDrawer chung như delete-agent | ☐ | P1-T2 |
| D2: Single-agent MCP tool set không có run_command — chủ đích? | Giữ nguyên tập hiện tại, ghi rõ ở 1 nguồn duy nhất | ☑ Phải có run_command. Code hiện tại đã có (`isFile: true` → `FILE_TOOLS`), giữ nguyên | P2-T5 |
| D3: Chuẩn import trong feature | Relative trong nội bộ feature; `@/` chỉ cross-feature | ☐ | P2-T3 |
| D4: promptLengthMode short/none còn dùng? | Nếu UI không bật: gỡ nhánh chết; nếu có: đưa vào nguồn chung | ☐ | P3-T7 |
| D5: Ngôn ngữ chuỗi UI | Thống nhất theo tiếng Việt (hiện tại trộn) | ☐ | P5-T3 |
| D6: `currentChat` (tham số 5 saveConversation) | Xoá khỏi signature (không ai đọc) | ☐ | P4-T2 |

## 15. Chi tiết task

### P0-T1: Lập checklist nghiệm thu tay + snapshot

**Giá trị:** Mọi task sau có tiêu chí kiểm tra thống nhất khi repo gốc không có build/test trong scope.
**Mức / Cỡ:** — / S · **Lỗi:** (chuẩn bị) · **INV:** (tham chiếu)
**Quy tắc:** `PRO-15` (mỗi lỗi phải có bằng chứng), `REP-05` (ghi trạng thái build/type-check/test trước khi sửa).
**Phụ thuộc:** không.
**File:** `docs/plans/feature-chat-cleancode-plan.md` (bổ sung phụ lục checklist).
**Hiện trạng:** Không có package.json/tsconfig/test trong phạm vi zip; baseline build/type-check/test = CHƯA CHẠY.
**Đích:** Phụ lục liệt kê kịch bản tay: (1) gửi message XML tool → tool chạy → kết quả flush; (2) toolFormat=json với content chứa `</content>`; (3) restore conversation cũ; (4) answer question multi; (5) xoá conversation; (6) MCP bridge scope; mỗi kịch bản ghi kết quả mong đợi.
**Các bước:**

1. Viết 6 kịch bản trên vào cuối file plan (phần "Phụ lục nghiệm thu").
   **Không được:** sửa mã nguồn.
   **Kiểm chứng trước khi sửa:** không áp dụng.
   **Nghiệm thu:**
- [ ] Phụ lục tồn tại với 6 kịch bản + kết quả mong đợi.
      **Hoàn tác:** xoá phụ lục.

### P1-T1: Escape XML shim khi dựng pseudo-XML từ JSON params

**Giá trị:** Không còn cắt cụt/nhiễm nội dung file khi provider dùng JSON tool format hoặc DeepSeek DSML — rủi ro mất dữ liệu thật.
**Mức / Cỡ:** S1 / S · **Lỗi:** F-001 · **INV:** INV-01, INV-05
**Quy tắc:** `SEC-04` chống injection/malformed: "Dữ liệu đầu vào bên ngoài không tin cậy — không ghép thẳng vào cấu trúc đánh cú pháp"; `BUG-03` điều kiện sai ở chuỗi ghép.
**Phụ thuộc:** P0-T1.
**File:** `processing/parsers/response/formats/json-format.parser.ts` (`paramsToXmlInner`, dòng 26-34); `processing/transformers/deepseek-dsml.transformer.ts` (`toXml`, 134-144).
**Hiện trạng:** Đã kiểm chứng: `paramsToXmlInner` nối thẳng `<key>${text}</key>` không escape; `extractParamValue` balanced-matching dừng sớm gặp `</content>` literal + decode entities 2 lần.
**Đích:** Cả 2 hàm escape `& < >` (và `'`/`"` nếu render vào attribute) trước khi nhét vào thẻ; round-trip qua `extractParamValue` trả đúng giá trị gốc.
**Các bước:**

1. Thêm hàm `escapeXmlText` (private) ở `json-format.parser.ts`; áp cho `text` trước khi nối.
2. Áp cùng escaping trong `toXml` của deepseek transformer (escape ở 1 chỗ chung nếu 2 file cùng dùng — có thể export từ `utils/tool_parser.util.ts`).
3. Viết kịch bản nghiệm thu: JSON tool call `write_to_file` với `content` chứa `</content>` và `&amp;` → parse → params.content nguyên vẹn.
   **Không được:** đổi format output tool (INV-05); sửa hành vi parser XML gốc.
   **Kiểm chứng trước khi sửa:** chạy kịch bản với code cũ để thấy cắt cụt (ghi lại làm baseline).
   **Nghiệm thu:**
- [ ] Tự động (nếu repo gốc có vitest/jest): thêm unit test cho `paramsToXmlInner` + parse round-trip; nếu không: kịch bản tay ở P0-T1 (2) pass.
- [ ] Thủ công: response mock có JSON tool + content `a</content>b &amp; c` → file ghi đúng `a</content>b &amp; c`.
      **Hoàn tác:** git checkout 2 file.

### P1-T2: Thêm confirm trước khi xoá conversation

**Giá trị:** Một click nhầm không còn xoá mất hội thoại.
**Mức / Cỡ:** S2 / S · **Lỗi:** F-002 · **INV:** (không đụng)
**Quy tắc:** `INF-09`: "Thao tác phá huỷ có xác nhận hoặc hoàn tác".
**Phụ thuộc:** P0-T1, D1.
**File:** `hooks/conversation/useConversationMenuActions.ts:86-122`; component confirm dùng chung (sau P3-T6 dùng ConfirmDrawer generic, trước đó dùng `DeleteAgentConfirmDrawer` pattern).
**Hiện trạng:** `handleDeleteConversation` postMessage xoá ngay khi click; delete-agent/revert đều có confirm.
**Đích:** Click menu → mở drawer confirm → chỉ khi xác nhận mới đăng ký listener + postMessage; giữ timeout cleanup hiện có.
**Các bước:**

1. Thêm state `pendingDelete` trong hook hoặc caller; chuyển `handleDeleteConversation` thành `requestDeleteConversation`.
2. UI: nút "Xoá hội thoại" mở drawer; "Xác nhận" gọi hàm xoá thật.
   **Không được:** đổi lệnh wire `deleteConversation`/`deleteConversationResult` (giữ requestId flow).
   **Kiểm chứng trước khi sửa:** đọc lại `ConversationMenu.tsx` wiring action onDelete.
   **Nghiệm thu:**
- [ ] Thủ công: bấm xoá → drawer xuất hiện; cancel không xoá; confirm → `onBack` sau ack/timeout.
      **Hoàn tác:** git checkout 2 file.

### P1-T3: find-files xuất path sạch (tách diagnostic khỏi path)

**Giá trị:** Cây file và "click mở file" nhận path thật, không mở sai.
**Mức / Cỡ:** S2 / S · **Lỗi:** F-003 · **INV:** INV-05
**Quy tắc:** `BUG-04` nơi gọi/nơi được gọi hiểu khác nhau về dữ liệu; `UTL-10` heuristic đoán dữ liệu.
**Phụ thuộc:** P0-T1.
**File:** `tools/find-files/find-files.executor.ts:75-94` (ghép output); `tools/find-files/find-files.renderer.tsx:128-144` (parse `- ` lines).
**Hiện trạng:** Executor ghép `- ${matchPath} (3 errors, 1 warning)`; renderer đẩy nguyên dòng vào `filePaths` → `buildTreeFromPaths`/`openFile`.
**Đích:** Output vẫn human-readable cho model, nhưng renderer không còn đoán: executor ghi path sạch ở dòng `- path`, diagnostic ở phần đuôi sau khoảng trắng (giữ format cho LLM), renderer strip hậu tố ` (…)` khi bóc path; hoặc chuyển hẳn structured (nếu đã có P3-T13).
**Các bước:**

1. Renderer: `const filePath = line.substring(2).trim().replace(/\s+\([^)]*errors?[^)]*\)$/, "")` — hoặc tách theo vị trí parentheses do executor xuất.
2. Kiểm tra model vẫn nhận đủ thông tin diagnostic (INV-05 không đổi phần chữ model đọc).
   **Không được:** xoá diagnostic khỏi output model.
   **Kiểm chứng trước khi sửa:** chạy find-files trên folder có file lỗi TypeScript để thấy path bẩn trong UI.
   **Nghiệm thu:**
- [ ] Thủ công: find_files có diagnostic → click file mở đúng path; cây không còn node "(3 errors)".
      **Hoàn tác:** checkout 2 file.

### P1-T4: Thống nhất bộ validate create-agent

**Giá trị:** Model tuân theo doc không còn bị executor từ chối id hợp lệ.
**Mức / Cỡ:** S2 / S · **Lỗi:** F-004 · **INV:** INV-01 (agent_type không nằm trong TOOL_IDS nhưng là literal meta — không đổi chuỗi)
**Quy tắc:** `CLN-06`: "Cùng một quy tắc nghiệp vụ viết ở từ 2 nơi" là lỗi; `BUG-09` lỗi sao chép.
**Phụ thuộc:** P0-T1.
**File:** `blocks/create-agent/create-agent.parser.ts:19-38` (VALID_AGENT_TYPES, VALID_AGENT_ID); `blocks/create-agent/create-agent.executor.ts:52-63`.
**Hiện trạng:** 2 regex khác nhau (`[a-z][a-z0-9_]*` vs `[a-z0-9]+(_[a-z0-9]+)*`) + 2 danh sách agent_type; doc cho phép underscore liên tiếp/trailing.
**Đích:** 1 module validate dùng chung (đặt `blocks/create-agent/create-agent.validation.ts`): 1 regex + 1 list (list suy từ meta agents hoặc hằng cạnh executor); parser + executor cùng gọi; **chọn regex của parser** (khớp doc) trừ khi D-quyết định ngược.
**Các bước:**

1. Tạo file validate chung; parser/executor import; xoá 2 bản cũ.
2. Cập nhật doc `create-agent.definition.ts:33` nếu regex được siết (phải khớp regex — một nguồn sự thật).
   **Không được:** đổi doc mà không đổi validator (hoặc ngược lại).
   **Kiểm chứng trước khi sửa:** thử `agent_id = "a__b"` qua luồng parse → executor để tái hiện lỗi bị từ chối.
   **Nghiệm thu:**
- [ ] Thủ công: tạo agent với id `a__b`/`agent_` theo doc → executor chấp nhận (không fail "must be snake_case"); id `"A-b"` vẫn bị chặn.
      **Hoàn tác:** checkout 3 file.

### P1-T5: Gỡ custom comparator của AIMessageBox

**Giá trị:** Không còn stale prop khi đổi conversation/callback; đồng bộ với fix P0-03 đã làm ở MessageBox.
**Mức / Cỡ:** S2 / S · **Lỗi:** F-005 · **INV:** (không)
**Quy tắc:** `INF-07` cơ chế phản ứng đủ phụ thuộc, không dùng giá trị cũ.
**Phụ thuộc:** P0-T1.
**File:** `components/chatbody/messagebox/aimessagebox/AIMessageBox.tsx:388-464`.
**Hiện trạng:** Comparator bỏ sót `conversationId`, các callback, `executionState` (đã đọc lại trực tiếp); `MessageBox.tsx:247-248` đã bỏ comparator tương tự (P0-03).
**Đích:** `export default React.memo(AIMessageBoxInternal)` — default shallow; theo tiền lệ P0-03.
**Các bước:**

1. Xoá hàm comparator, giữ `React.memo` không đối số thứ 2.
2. Đo re-render khi stream (React DevTools Profiler) để xác nhận không tệ hoá đáng kể.
   **Không được:** thêm memo mới kèm comparator khác.
   **Kiểm chứng trước khi sửa:** đổi conversationId giữ message.id (restore) — UI cũ dùng prop cũ.
   **Nghiệm thu:**
- [ ] Thủ công: restore conversation khác → badge/attachment hiển thị đúng ngữ cảnh mới; stream vẫn mượt.
      **Hoàn tác:** checkout file.

### P1-T6: Memoize 2 callback đang inline ở useChatSession

**Giá trị:** `sendMessage`/`wrappedSendMessage` ổn định identity → giảm re-render toàn cây chat và mở lại hiệu lực memo của ChatBody/ChatFooter.
**Mức / Cỡ:** S2 / S · **Lỗi:** F-006 · **INV:** (không)
**Quy tắc:** `INF-07`; `CLN-18` cùng loại vấn đề giải một cách.
**Phụ thuộc:** P0-T1.
**File:** `hooks/llm/useChatSession.ts:212-216` (inline `onToolRequest`, `onConversationTitleChange`).
**Hiện trạng:** 2 arrow mới mỗi render vào deps `sendMessage` (useChatLLM:1018-1019) → identity đổi liên tục; `memoizedHandleToolRequest` (346-351) tồn tại nhưng không dùng cho useChatLLM.
**Đích:** 2 callback bọc `useCallback` (deps đúng) hoặc chuyển qua ref như `onTurnCompleteRef`.
**Các bước:**

1. `const cbOnToolRequest = useCallback((a,m,auto)=>handleToolRequest(a,m,auto),[handleToolRequest])`; tương tự title.
2. Đưa vào object config `useChatLLM`.
3. DevTools Profiler trước/sau: đếm render AIMessageBox trong 1 lượt stream.
   **Không được:** đổi hành vi handleToolRequest.
   **Kiểm chứng trước khi sửa:** Profiler cho thấy re-render chain hiện tại.
   **Nghiệm thu:**
- [ ] Thủ công: identity `sendMessage` ổn định qua 2 render liên tiếp (log `useRef` counter hoặc React DevTools "why re-render").
      **Hoàn tác:** checkout file.

### P1-T7: Gộp 2 bản flush tool-result + thêm toolFormat vào deps

**Giá trị:** Xoá divergence hành vi (2 đường gửi kết quả tool với cờ khác nhau) và stale closure toolFormat.
**Mức / Cỡ:** S2 / M · **Lỗi:** F-007 · **INV:** INV-05
**Quy tắc:** `CLN-06` quy tắc lặp; `INF-07`; `CLN-12` (if/else rỗng 348-436) gom bằng guard clause.
**Phụ thuộc:** P0-T1.
**File:** `hooks/tools/useToolExecution.ts:348-439` (flush inline), `:441-521` (flush effect).
**Hiện trạng:** Đã đọc trực tiếp: inline truyền `skipFirstRequestLogic = !hasAnyError || hasMalformedToolError`, `uiHidden = !hasAnyError`; effect truyền `true, true` + thêm điều kiện `hasAllResults`; deps thiếu `toolFormat` (438, 521); `catch{throw}` (422-424).
**Đích:** Một hàm `flushToolResults(messageId, {hasAllResults})` dùng chung cả 2 đường; `toolFormat` vào deps cả hai `useCallback`/`useEffect`; guard clause thay if/else rỗng.
**Các bước:**

1. Tách hàm chung nhận `(messageId, buffer, parsed, flags)`.
2. Hai nơi gọi với tham số hoá; giữ ngưỡng an toàn: dùng điều kiện `hasAllResults` cho cả hai đường (bản chặt hơn).
3. Bổ `toolFormat` vào deps; xoá `catch (err) { throw err; }`.
   **Không được:** đổi format finalContent gửi lên LLM (INV-05).
   **Kiểm chứng trước khi sửa:** kịch bản tool-multi (2 tool 1 response) ghi lại thời điểm gửi hiện tại.
   **Nghiệm thu:**
- [ ] Thủ công: response 2 tool → cả 2 kết quả về mới flush, gửi đúng 1 lần; đổi toolFormat giữa session → parse dùng format mới.
      **Hoàn tác:** checkout file.

### P1-T8: Tuần tự hoá saveConversation trong sendMessage

**Giá trị:** Không còn lost-update (title/metadata đè mất); lỗi save được thấy thay vì im lặng.
**Mức / Cỡ:** S2 / M · **Lỗi:** F-008 · **INV:** INV-03
**Quy tắc:** `CCY-01` không race trên trạng thái chia sẻ; `CCY-02` tác vụ async được xử lý lỗi rõ ràng; `DAT-05` nhiều thao tác phải cùng thành công.
**Phụ thuộc:** P0-T1.
**File:** `hooks/llm/useChatLLM.ts:849-862, 895-908`; các call-site fire-and-forget: `466,988,1074`, `useMessageActionEvents.ts:97,131,166`, `useChatComposerActions.ts:242`, `useConversationPersistence.ts:42,67`.
**Hiện trạng:** 2 save liên tiếp không await, cùng read-modify-write; call-site không catch.
**Đích:** Trong `sendMessage`: `await` save 1 (hoặc gộp 2 save thành 1 lần với title nếu có); các call-site còn lại thêm `.catch(err => console.error("[ConversationService] save failed", err))` (hoặc logger chuẩn sau P3-T4).
**Các bước:**

1. Gộp/await 2 save trong sendMessage.
2. Quét 9 call-site thêm catch có log.
3. Không đổi logic storage (giữ key format INV-03).
   **Không được:** thêm queue persistence mới (scope creep).
   **Kiểm chứng trước khi sửa:** đọc `saveConversation` để chắc không эффект phụ theo thứ tự khác.
   **Nghiệm thu:**
- [ ] Thủ công: stream 1 response có conversation_title → mở lại app/storage: title tồn tại; log không có unhandled rejection.
      **Hoàn tác:** checkout các file.

### P1-T9: Guard sendAnswer theo conversation + cleanup polling

**Giá trị:** Answer không còn gửi nhầm conversation khác sau khi đổi tab; timer dừng khi unmount.
**Mức / Cỡ:** S2 / S · **Lỗi:** F-009 · **INV:** INV-09
**Quy tắc:** `CCY-03` kết quả cũ không đè kết quả mới; `INF-06` sự kiện/timer được huỷ.
**Phụ thuộc:** P0-T1.
**File:** `hooks/llm/useChatLLM.ts:1090-1123`.
**Hiện trạng:** Đã đọc trực tiếp: `setTimeout` đệ quy tới 600 lần, closure giữ `selectedTab` cũ, không cleanup.
**Đích:** Timer giữ trong ref; guard `currentConversationIdRef.current === conversationId lúc đặt` trước khi gửi; clear trong cleanup unmount (hoặc khi `resetSession`).
**Các bước:**

1. Thêm `answerTimerRef`; mỗi lần lặp check conversation id; unmount cleanup.
   **Không được:** đổi format promptText (INV-09).
   **Kiểm chứng trước khi sửa:** XC — kịch báo đổi tab khi answer pending (báo QC nếu không tái hiện được).
   **Nghiệm thu:**
- [ ] Thủ công: trả lời question, đổi conversation trước khi answer gửi → answer KHÔNG xuất hiện ở conversation mới.
      **Hoàn tác:** checkout file.

### P1-T10: MarkdownBlock file-link mở file thật

**Giá trị:** Tooltip "Click to open" nói thật; trải nghiệm path-click nhất quán với PathChip.
**Mức / Cỡ:** S2 / S · **Lỗi:** F-010 · **INV:** (không)
**Quy tắc:** `INF-01` UI chuyển tiếp ý định; `FUN-02` hành vi khớp tên.
**Phụ thuộc:** P0-T1.
**File:** `blocks/markdown/MarkdownBlock.tsx:192-214`.
**Hiện trạng:** `handleClick` rỗng (chỉ preventDefault); `path-chip.tsx:79-83` có sẵn mẫu openFile.
**Đích:** Click gọi `extensionService.postMessage({command:"openFile", path: cleanPath})` (dùng đúng biến path đã làm sạch phía trên hàm handleClick — giữ logic tiền tố `src/renderer/src/` nếu có).
**Các bước:**

1. Thêm postMessage openFile trong handleClick với path đã clean.
   **Không được:** đổi luồng cleanPath hiện có.
   **Kiểm chứng trước khi sửa:** click 1 path trong bảng markdown → không có gì xảy ra.
   **Nghiệm thu:**
- [ ] Thủ công: click file path trong bảng markdown → file mở trong editor.
      **Hoàn tác:** checkout file.

### P1-T11: Guard dữ liệu biên (event.data, account restore)

**Giá trị:** Không còn TypeError trên event lạ; không set account giả.
**Mức / Cỡ:** S2 / M · **Lỗi:** F-030 (phần event + account) · **INV:** (không)
**Quy tắc:** `SEC-02` mọi đầu vào bên ngoài là không tin cậy; `TYP-05` dữ liệu từ bên ngoài được kiểm tra tại biên; `BUG-01` null được xử lý đúng.
**Phụ thuộc:** P0-T1.
**File:** `hooks/tools/useToolHostEvents.ts:70-73`; `hooks/events/useMessageActionEvents.ts:72`; `hooks/tools/useToolGroupState.ts:39-41`; `hooks/conversation/useConversationOverrides.ts:125`; `hooks/conversation/conversation_restore.service.ts:59-65` + `hooks/conversation/useConversationRestore.ts:178-181`.
**Hiện trạng:** `message.command` nổ khi `event.data` null; destructure không guard; account dựng `id: undefined` vẫn set.
**Đích:** `const data = event.data ?? {}` ở mọi listener (hoặc helper `safeEventData`); account chỉ set khi có `accountId`, ngược lại trả `null`.
**Các bước:**

1. Helper nhỏ tại 1 chỗ (vd `utils/event.util.ts`) rồi áp 4 listener.
2. Account: thêm điều kiện `accountId` trước khi dựng object.
   **Không được:** nới lỏng guard scope MCP (INV-08).
   **Kiểm chứng trước khi sửa:** XC-6 (đọc extension.service ngoài scope) — nếu nó đã lọc thì task còn giá trị phòng thủ.
   **Nghiệm thu:**
- [ ] Tự động: nếu có repo test — unit cho safeEventData; nếu không: review code + kịch bản post message lạ qua console (`window.postMessage(null, "*")`) không crash webview.
      **Hoàn tác:** checkout các file.

### P2-T1: Đảo chiều phụ thuộc tầng dùng chung ↔ agents

**Giá trị:** types/constants/utils hết import từ nghiệp vụ — cắt gốc rễ của vòng type và trùng nguồn AgentType.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-011 (DEP-03 ×5) · **INV:** (không đổi hành vi)
**Quy tắc:** `DEP-03`: "Tầng chung (shared, utils) không import từ module nghiệp vụ"; `TYP-02` không định nghĩa trùng, suy ra từ một nguồn.
**Phụ thuộc:** P1 (để tránh trộn đợt).
**File:** `types/agent/agents.types.ts:18-22`; `constants/agents.constants.ts:16-26`; `utils/handoff.util.ts:17`; `mcp/mcp-tool-sets.ts:20-24`; `tools/tool-docs.ts:15` + `agents/shared/types.ts:34` (MAX_READ_LINES_PER_TURN).
**Hiện trạng:** 5 nhóm import ngược (liệt kê ở F-011); vòng type tools↔agents/shared.
**Đích:** (a) `AgentType` = union literal ngay tại types (một nguồn), `AGENT_REGISTRY: Record<AgentType, AgentDescriptor>` ở registry làm guard compile đầy đủ; (b) `PRIMARY_AGENT`/`isPrimaryAgent` dời sang `agents/registry.ts` (constants giữ event names); (c) handoff.util import `ToolFormat` từ `@/shared/types/tool-format`; (d) role-tools gom 1 file (đề xuất P2-T5 làm chung — ở đây chỉ cắt import mcp-tool-sets khỏi prompt internals tạm bằng import từ role-tools file mới); (e) `MAX_READ_LINES_PER_TURN` dời khỏi mode-behaviors/types.
**Các bước:**

1. Sửa types/agent: union literal + xoá 5 import meta (meta files có thể typing `id: AgentType` — chiều đúng).
2. Dời PRIMARY_AGENT/isPrimaryAgent; cập nhật ~10 import (ChatHeader, StatsRow, OtherAgentsActivity, workflow.store, mcp-tool-sets, useChatSession...).
3. handoff.util đổi nguồn ToolFormat.
4. MAX_READ_LINES_PER_TURN sang `agents/shared/role-tools.ts` (hoặc constants); tool-docs import từ đó.
   **Không được:** đổi giá trị USER_ID/AgentType chuỗi; giữ tên export cũ ở constants bằng re-export 1 phiên nếu cần chuyển tiếp êm (rồi xoá ở P4).
   **Kiểm chứng trước khi sửa:** `rg "from ['\"]\.\./agents" types/ constants/ utils/` = 5 hit (baseline); sau = 0.
   **Nghiệm thu:**
- [ ] `rg "agents/" types/ constants/ utils/` → 0 import ngược.
- [ ] app chạy: workflow multi-agent mở tab agent, màu/snapshot đúng (snapshotParticipant dùng meta).
      **Hoàn tác:** checkout các file.

### P2-T2: Tách TOOL_ICONS + ToolIconKey ra khỏi ToolCallItem

**Giá trị:** Cắt vòng type registry ↔ UI; icon key là một phần contract tool (registry dữ liệu), không thuộc component.
**Mức / Cỡ:** S3 / S · **Lỗi:** F-012 · **INV:** (không)
**Quy tắc:** `DEP-01` không phụ thuộc vòng; `COH-01` khai báo đúng chỗ theo trách nhiệm.
**Phụ thuộc:** P1.
**File:** `components/chatbody/toolcallitem/ToolCallItem.tsx:93-111` (TOOL_ICONS, ToolIconKey); `tools/tool-definition.ts:12` (import đổi nguồn).
**Hiện trạng:** tool-definition import type từ UI component; ToolCallItem import getToolDef từ registry → vòng.
**Đích:** File mới `tools/tool-icons.ts`: `TOOL_ICONS` + `export type ToolIconKey` (dời y nguyên, giữ lucide imports); ToolCallItem import từ đó; tool-definition import từ đó.
**Các bước:**

1. Tạo `tools/tool-icons.ts` (move, không đổi giá trị màu/icon).
2. Sửa 2 import; xoá phần cũ trong ToolCallItem.
3. Grep `ToolIconKey` — còn đúng 3 nơi dùng.
   **Không được:** đổi ánh xạ icon/màu (rủi ro UI).
   **Kiểm chứng trước khi sửa:** map icon hiện tại screenshot 1 tool row (read_file = icon file).
   **Nghiệm thu:**
- [ ] Icon tool vẫn render đúng (read/write/grep/terminal...); không còn import type từ ToolCallItem trong tools/.
      **Hoàn tác:** xoá file mới + checkout 2 file.

### P2-T3: Chuẩn hoá import path trong feature

**Giá trị:** Mỗi module một danh tính import; grep cấu trúc hoạt động; giảm rối khi di chuyển.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-013 · **INV:** (không)
**Quy tắc:** `CLN-18` cùng loại vấn đề giải một cách; `DEP-04` module không import internals module khác.
**Phụ thuộc:** P2-T2 (tránh conflict), D3.
**File:** ~60 vị trí (liệt kê ở F-013; gồm `types/tool/renderer.types.ts:22`, `utils/renderer.util.ts:15`, `tools/tool-definition.ts:12` (sau T2), 9 `*.renderer.tsx`, ChatBody/ChatHeader/AIMessageBox/UserMessageBox...).
**Hiện trạng:** Trộn `@/features/chat/...` (60+) và relative cùng lúc, kể cả trong cùng file.
**Đích:** Quy ước D3 (đề xuất: relative nội bộ, `@/` cross-feature) — cơ khí thay đổi + bỏ import statement trùng module (`mcp-bridge.ts:16/23`, `workflow.store.ts:3/8`, `StatsRow.tsx:6-9`, `ChatHeader.tsx:28-33`).
**Các bước:**

1. Script/regex thay `@/features/chat/` → relative theo vị trí file (làm từng thư mục, commit nhỏ).
2. Gộp import trùng module.
3. `rg "@/features/chat" --glob '!*.tsx'` (trong feature) → 0 hit (trừ file public API nếu D1 công khai).
   **Không được:** đổi `@/shared/...`, `@/features/<khác>` (cross-feature đúng chuẩn).
   **Kiểm chứng trước khi sửa:** đếm baseline: `rg -c "@/features/chat"` ≈ 60+.
   **Nghiệm thu:**
- [ ] Grep = 0 trong nội bộ (hoặc theo D3 chốt); app render đủ trang chat.
      **Hoàn tác:** commit nhỏ theo thư mục.

### P2-T4: Gộp tool-tag.registry vào tool.registry

**Giá trị:** Một nguồn dữ liệu tool; xoá lớp projection copy + predicate lặp + default timeout lặp.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-014 (+ phần F-017/F-031) · **INV:** INV-01
**Quy tắc:** `CLN-06`; `DES-05` một nguồn sự thật; `CLN-17`.
**Phụ thuộc:** P2-T3 (đường import sạch trước).
**File:** `tools/tool-tag.registry.ts` (cả file); đích `tools/tool.registry.ts`; ~20 consumer (liệt kê F-014 grep: renderers ×9, useToolExecution, useToolActions, useToolGroupState, useWorkflowInbox, deepseek transformer, response.validator, xml/json parser, thinking.parser...).
**Hiện trạng:** TAG_REGISTRY copy field từ TOOL_DEFS; `getToolTimeout ?? 60000` trùng TOOL_TIMEOUT.default không import; `isToolClickable` O(n); predicate hidden+loadExecutor lặp 2 lần.
**Đích:** `tool.registry.ts` xuất thêm: `getTagDef` (= getToolDef), `getToolLabel`, `getToolTimeout` (fallback `TOOL_TIMEOUT.default`), `getAllToolTypes`, `isToolClickable`, `shouldShowFileStats` (dùng TOOL_DEF_BY_ID); xoá `tools/tool-tag.registry.ts` (giữ re-export 1 phiên nếu muốn chuyển tiếp — xoá hẳn ở P4); `shouldValidateFuzzyMatch` không dời (đã dead — P3 xoá).
**Các bước:**

1. Thêm helper vào tool.registry (đọc TOOL_DEF_BY_ID).
2. Bulk-update import ở consumer từ `tool-tag.registry` → `tool.registry` (theo F-014 list).
3. Xoá file cũ (hoặc để re-export tạm).
   **Không được:** đổi giá trị trả về nào (label/timeout/hidden).
   **Kiểm chứng trước khi sửa:** `rg -l "tool-tag.registry"` list N file (baseline ~20).
   **Nghiệm thu:**
- [ ] `rg "tool-tag.registry"` = 0 (hoặc chỉ re-export tạm); label timeout tool row hiển thị như cũ; validator/xml-parser chạy (response có tool vẫn parse).
      **Hoàn tác:** checkout.

### P2-T5: Một nguồn role-tools + chính sách timeout

**Giá trị:** "Tool nào được dùng theo role/mode" và "timeout mỗi tool" đọc từ 1 chỗ — hết 6 nguồn drift.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-015 (+ F-027 phần role-list) · **INV:** INV-07, D2
**Quy tắc:** `CLN-06`, `SOL-05`, `CLN-10`.
**Phụ thuộc:** P2-T4, D2.
**File:** mới `agents/shared/role-tools.ts`; đổi: `mcp/mcp-tool-sets.ts:20-46` (ROLE_TOOLS keys → `Record<AgentType, …>`), `tools/tool-docs.ts:65-72` (TOOL_DOCS từ nguồn), `tools/tool-definition.ts:48-54` (ToolRole suy từ AgentType), `tools/run-command/run-command.executor.ts:70-77` + `tools/read-skill/read-skill.executor.ts:55` (timeout qua `TOOL_TIMEOUT` hằng có tên).
**Hiện trạng:** 6 nguồn (liệt kê F-015); run-command watchdog 15' hardcode; read-skill 20000 hardcode.
**Đích:** `role-tools.ts` xuất: `ROLE_TOOLS: Record<AgentType, readonly string[]>` (giữ nguyên giá trị các list hiện tại), `SINGLE_AGENT_TOOLS` (giữ nguyên FILE_TOOLS+conversationTitle cho đến khi D2 chốt), `MAX_READ_LINES_PER_TURN`; mcp-tool-sets import từ đó; watchdog 15' → `RUN_COMMAND_WATCHDOG_MS = 15 * 60 * 1000` (tên hằng, giá trị giữ theo INV-07); read-skill `20000` → `TOOL_TIMEOUT.agent`.
**Các bước:**

1. Tạo role-tools.ts với các list move-y-nguyên (giá trị không đổi).
2. Sửa 5 file import/nguồn; xoá bản cũ.
3. Ghi rõ comment nguồn sự thật ở role-tools.
   **Không được:** thay đổi tập tool nào được expose (D2 chưa chốt thì giữ nguyên tập).
   **Kiểm chứng trước khi sửa:** ghi lại các list hiện tại (diff == 0 sau gom).
   **Nghiệm thu:**
- [ ] Diff văn bản các list trước/sau == 0 (chỉ vị trí khác); MCP register tools như cũ (single-agent mode); timeout tool row như cũ.
      **Hoàn tác:** checkout + xoá file mới.

### P2-T6: Thay literal "orchestrator" bằng nguồn chuẩn

**Giá trị:** Đổi id/khác biệt agent không còn rủi ro sai lệch âm thầm ở 8 chỗ.
**Mức / Cỡ:** S3 / S · **Lỗi:** F-016 · **INV:** (AgentType literal giữ nguyên giá trị)
**Quy tắc:** `SOL-07` không so sánh định danh cụ thể ở nhiều nơi; `CLN-10`.
**Phụ thuộc:** P2-T1 (PRIMARY_AGENT/isPrimaryAgent đã về registry).
**File:** 8 vị trí (liệt kê F-016).
**Các bước:**

1. Thay từng literal bằng `PRIMARY_AGENT.id`/`isPrimaryAgent()`/`AgentType` tuỳ ngữ cảnh.
   **Không được:** đổi chuỗi wire trong prompt-text cho LLM (những literal trong nội dung prompt là văn bản, giữ nguyên).
   **Kiểm chứng trước khi sửa:** `rg -n '"orchestrator"'` baseline list.
   **Nghiệm thu:**
- [ ] Grep literal trong code logic = 0 (chỉ còn trong prompt string template); hành vi deliver/send-message như cũ.
      **Hoàn tác:** checkout.

### P2-T7: Gộp typed shapes (MCP schema, indexed action, ToolAction import)

**Giá trị:** 1 định nghĩa cho 1 khái niệm; hết 2 đường import cùng type.
**Mức / Cỡ:** S3 / S · **Lỗi:** F-017, F-031 · **INV:** (không)
**Quy tắc:** `TYP-02` không định nghĩa trùng, suy ra từ một nguồn.
**Phụ thuộc:** P2-T4.
**File:** `types/tool/tag.types.ts:31-40` (mcp field), `types/tool/mcp.types.ts`; `services/tool_action.service.ts:19` vs `types/tool/executor.types.ts:23-27`; import ToolAction từ `processing/parsers/response/response.parser` (`run-command.renderer.tsx:26`, `tool_action.service.ts:16`); `types/tool/renderer.types.ts:22` (self-alias import).
**Các bước:**

1. `TagDefinition` bỏ field `mcp` hoặc tham chiếu `Omit<McpToolDefinition,…>` (nếu P2-T4 đã làm tag registry chết thì xoá luôn TagDefinition).
2. `IndexedToolAction` đổi thành alias của `ExecutableToolAction` (hoặc xoá nếu chỉ còn 1 user).
3. Đổi 2 import ToolAction về `types/chat/response.types`; bỏ self-alias import ToolOutputs.
   **Không được:** đổi runtime shape của ToolAction.
   **Nghiệm thu:**
- [ ] `rg "from ['\"].*response.parser" | rg ToolAction` = 0; type-check (nếu repo chạy được) sạch.
      **Hoàn tác:** checkout.

### P2-T8: Tách god-hook sendMessage và ChatBody layout (đợt 1: ranh giới, không đổi hành vi)

**Giá trị:** Vùng thay đổi co lại; pipeline đọc được từng bước; sửa tool/question không đụng stream.
**Mức / Cỡ:** S3 / L · **Lỗi:** F-037 (useChatLLM, ChatBody) · **INV:** INV-03, INV-04, INV-05
**Quy tắc:** `SOL-01` mỗi đơn vị một lý do đổi; `SOL-03` file/hàm vượt ngưỡng phải được xem xét; `SRV-06` luồng điều phối đọc được từng bước.
**Phụ thuộc:** P2-T3.
**File:** `hooks/llm/useChatLLM.ts` (sendMessage 757 dòng); `components/chatbody/ChatBody.tsx` (IIFE layout ~716 dòng).
**Đích (đợt này):**
- useChatLLM: bung `sendMessage` thành các bước trong pipeline (đã có sẵn `hooks/llm/pipeline/*.service.ts`) — move code, không viết lại logic: tách phần build-prompt/save/upload vào service tương ứng, phần stream giữ, phần dispatch tool về callback có sẵn.
- ChatBody: tách IIFE layout thành `useChatLayout()` (pure function trong file riêng `chatbody/chat-layout.service.ts`) + component `QuestionRow`/`IncomingRow`.
**Các bước:**

1. Move-code thuần (cut/paste + truyền tham số y nguyên), mỗi bước chạy app thử.
2. Ưu tiên thứ tự: (a) buildPrompt → prompt_builder; (b) save calls → persistence; (c) stream reader giữ; (d) ChatBody layout hook.
   **Không được:** đổi hành vi/biểu thức điều kiện trong lúc move (REP-07); đợi P1-T7/P1-T8 xong để tránh conflict.
   **Kiểm chứng trước khi sửa:** app e2e tay — 1 lượt chat tool đầy đủ (gửi → tool → kết quả → followup).
   **Nghiệm thu:**
- [ ] File useChatLLM < ~600 dòng, ChatBody < ~700; kịch bản chat-tool-full pass như cũ.
      **Hoàn tác:** checkout (commit nhỏ từng bước).

### P2-T9: Tách question.parser + QuestionBlock theo trách nhiệm

**Giá trị:** Parse / format-prompt / derive-draft tách bơi; QuestionBlock < 300 dòng.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-037 (question.parser 350, QuestionBlock 525) + blocks F9/F10 · **INV:** INV-09
**Quy tắc:** `SOL-01/03`; `SOL-06` switch theo loại lặp → bảng handler.
**Phụ thuộc:** P2-T3.
**File:** `blocks/question/question.parser.ts` (parseQuestion/formatQuestionAnswerPrompt/deriveQuestionDraft/isQuestionFullyAnswered); `blocks/question/QuestionBlock.tsx` (component 447 dòng).
**Đích:** `question.parser.ts` chỉ parse; `question-answer-formatter.ts` (format prompt); `question-draft.ts` (derive/isFullyAnswered); QuestionBlock tách `QuestionAnswerBlock` sub-components + bảng `Record<QuestionType, Handler>` cho 4 loại câu hỏi (bỏ switch ×3 nơi).
**Các bước:**

1. Move hàm nguyên vẹn sang file mới; cập nhật import (useQuestionDraft, useToolExecution, ChatBody dùng các hàm này).
2. QuestionBlock: bung sub-component theo loại (SingleChoice/Multi/Text/Confirm đã có sẵn file!) — dùng map thay switch.
   **Không được:** đổi regex/prefix answer (INV-09).
   **Nghiệm thu:**
- [ ] Kịch bản answer multi+text+confirm chạy như cũ; restore conversation có answers hiển thị đúng.
      **Hoàn tác:** checkout.

### P3-T1: Xoá dead exports (nhóm A–D) và dead state

**Giá trị:** Bớt ~15 symbol chết; người đọc không tưởng thứ chết còn sống.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-020 · **INV:** XC-1 (index/chat.exports giữ)
**Quy tắc:** `CLN-01` export/hàm/type không ai dùng là lỗi; `PRO-10` kiểm tra dùng gián tiếp trước khi kết luận chết.
**Phụ thuộc:** P2 (đường import sạch rồi mới xoá an toàn).
**File:** danh sách đầy đủ trong F-020 (4 nhóm: utils/processing/registry; agents barrels; components/blocks; hooks).
**Các bước (mỗi nhóm một commit):**

1. Grep lại từng symbol lần cuối (kể cả string/dynamic) trước khi xoá.
2. Giữ: `index.ts`, `chat.exports.ts`, `FileMutationToolName` (public API — XC-1).
3. Xoá `SqButton.tsx` cả file (không export).
   **Không được:** xoá public API barrel; xoá gì trong "Không làm".
   **Kiểm chứng trước khi sửa:** bảng symbol → 0 hit đã có ở F-020; chạy lại grep ghi vào kết quả.
   **Nghiệm thu:**
- [ ] `rg` từng symbol đã xoá = 0 hit; app build/render (check tay).
      **Hoàn tác:** checkout.

### P3-T2: Dọn props chết ChatBodyProps / GroupRouter

**Giá trị:** Interface hợp đồng nói thật; hết dead computation.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-021 · **INV:** XC-2
**Quy tắc:** `CLN-02` biến/tham số/prop thừa; `CLN-03` giá trị tính ra rồi bỏ.
**Phụ thuộc:** P3-T1, XC-1, XC-2 chốt.
**File:** `types/chat/chat-body.types.ts`; `components/chatbody/ChatBody.tsx`; `ChatPanel.tsx`; `GroupRouter.tsx`; `AIMessageBox.tsx:286,348-377`; `MessageBox.tsx:49`; `GrepBlock.tsx:28-33`; `run-command.renderer.tsx:74`; `services/conversation.service.ts` (currentChat — thuộc P4-T2 nhưng xoá luôn nếu D6 chốt).
**Các bước:**

1. Nhóm "không ai dùng" (`activeTerminalIds`, `attachedTerminalIds`, `onRegenerateRequest`, `previousAssistantMessage`, `requestNumber`, 4 props GroupRouter + isInteractionBlocked computation): xoá.
2. Nhóm "truyền mà không destructure" (`isContinuing`, `onLoadConversation`, `hasInitialMessage`, `toolFormat`): theo XC-2 — nếu tính năng dở thì wire, nếu bỏ thì gỡ.
3. `currentChat` param: gỡ khỏi signature + 8 call-site (D6).
   **Không được:** đụng props đang dùng thật.
   **Kiểm chứng trước khi sửa:** từng field đã có grep-proof ở F-021.
   **Nghiệm thu:**
- [ ] Type-check sạch (nếu chạy được); render chat không đổi.
      **Hoàn tác:** checkout.

### P3-T3: Xoá nhánh chết (12 vị trí F-022)

**Giá trị:** Bớt nhiễu logic; hết code "giống hệt" gây hoang mang.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-022 · **INV:** (không)
**Quy tắc:** `CLN-03` điều kiện luôn đúng/sai, nhánh không tới được.
**Phụ thuộc:** P3-T1.
**File:** liệt kê đầy đủ F-022 (useMessageParsing 106-134, useChatComposerActions 126-135, useConversationMenuActions 88-92, xml-format 59/266-267, AIMessageBox 170-176, MessageBar 347-349, question.parser 159-160, send-message.parser 22-26, prompt-modes 73-92, replace/write isPartial, mode-behaviors readBeforeEdit).
**Các bước:**

1. Mỗi vị trí: xác minh lại điều kiện luôn đúng/sai bằng code (không chạy được thì để lại 2 vị trí khó (send-message fallback, question optional) thành comment đánh dấu — không xoá mù).
   **Không được:** xoá nhánh chỉ vì "trông dư" nếu chưa chứng minh.
   **Nghiệm thu:**
- [ ] Mỗi xoá có ghi bằng chứng trong commit message; render không đổi.
      **Hoàn tác:** checkout.

### P3-T4: Dọn debug log + thống nhất logger

**Giá trị:** Console sạch trong production; không rò nội dung response.
**Mức / Cỡ:** S3 / S · **Lỗi:** F-023, LOG-01 · **INV:** (không)
**Quy tắc:** `LOG-04` xoá log debug tạm; `LOG-01` dùng logger chung; `LOG-03` không spam.
**Phụ thuộc:** P3-T1.
**File:** danh sách F-023 (ChatBody 3 log, tools/index 41, useChatLLM 357, response_finalizer 57/62, xml-format 48-54/344-351, 3 parser grep/read-skill/replace, conversation_cache 78-85, GrepBlock _loggedOutputs).
**Các bước:**

1. Xoá các log debug; giữ warn/error đúng mức.
2. Gate parser log còn lại bằng `zen_debug_parser` thống nhất (tất cả hoặc không).
3. Quy ước prefix log `[Chat]`/`[Tool]`/`[Mcp]` (hoặc logger app nếu có).
   **Không được:** xoá warn/error chính đáng (timeout, register failed).
   **Nghiệm thu:**
- [ ] Grep `console.log` trong feature = 0 (trừ chỗ có chủ đích ghi chú); mở app chat 1 lượt: console không có log QuestionLayout/[DEBUG].
      **Hoàn tác:** checkout.

### P3-T5: Extractor chung cho 7 executor

**Giá trị:** Thêm tool thứ 10 chỉ cần viết format, không copy 40 dòng dispatch.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-025 · **INV:** INV-05 (giữ format chuỗi output/timeouts)
**Quy tắc:** `CLN-06` quy tắc lặp; `REP-03` ưu tiên gộp thứ đã có.
**Phụ thuộc:** P2-T5.
**File:** 7 executor (danh sách F-025) + helper mới `tools/shared/executor-request.ts`.
**Đích:** `requestAndAwait(command, payload, {formatResult, context, toolId})` đóng gói: requestId, register/timeout/error message; mỗi executor chỉ còn phần build payload + formatResult.
**Các bước:**

1. Viết helper với format timeout-error giữ nguyên văn bản `Operation timed out after ${timeout/1000}s. …`.
2. Chuyển từng executor (mỗi cái một commit), diff output string trước/sau == 0.
   **Không được:** đổi chuỗi output (model đọc — INV-05).
   **Kiểm chứng trước khi sửa:** capture output 1 tool (read_file) làm mẫu.
   **Nghiệm thu:**
- [ ] Diff output string từng tool trước/sau == 0; tool chạy bình thường.
      **Hoàn tác:** checkout từng executor.

### P3-T6: Hook status renderer + drawer unified

**Giá trị:** 8 renderer bớt khối preamble; 1 hệ drawer; bớt ~200 dòng copy UI.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-026 · **INV:** (không)
**Quy tắc:** `CLN-06`; `INF-11` không lặp khối giao diện.
**Phụ thuộc:** P3-T5.
**File:** 8 renderer blocks + 4 renderer tools (preamble); `RetryConfirmDrawer` + `DeleteAgentConfirmDrawer` (gộp); `send/receive renderer` (AgentLineMeta); hook mới `hooks/tools/useToolActionStatus.ts`; component `AgentLineMeta`.
**Các bước:**

1. Hook `useToolActionStatus({messageId, actionIndex, toolOutputs, isActionClicked, validationError, allMessages})` trả `{actionId, output, isError, isCompleted, tone}` — move biểu thức y nguyên.
2. `ConfirmDrawer` generic (title, desc, tone, onConfirm) thay 2 drawer; giữ class name riêng để CSS không vỡ (hoặc đổi cả CSS).
3. AgentLineMeta move JSX chung.
   **Không được:** đổi style hiển thị.
   **Nghiệm thu:**
- [ ] Render 3 tool blocks + confirm delete-agent + retry drawer hiển thị như trước (screenshot so sánh).
      **Hoàn tác:** checkout.

### P3-T7: Prompt-fragments hoá (gom, không biên tập)

**Giá trị:** Sửa 1 quy tắc prompt sửa 1 chỗ; CORE/full một nguồn; hết dòng mồ côi orchestrator.
**Mức / Cỡ:** S3 / L · **Lỗi:** F-024 (F14 kèm dòng mồ côi), agents F22 · **INV:** INV-01, D4
**Quy tắc:** `CLN-06`; `DES-05` một nguồn sự thật; `CLN-21` comment khớp code.
**Phụ thuộc:** P2-T5, D4.
**File:** `agents/shared/prompt-fragments.ts` (mới) + 6 folder prompt constraints/system-context/workflow/tool-validation/identity.
**Đích:** Mỗi rule (SECRET-REDACT, DESTRUCTIVE-USER_CONFIRMED, READ-LINE-BUDGET, encoding, self-check, JSON-mistakes, Code Philosophy, identity bullets, thresholds) thành hằng/section builder tham số hoá theo role; CORE = tập con của full (theo mẫu `buildCoreRuleLines` của planner). Xoá dòng mồ côi `orchestrator/prompt/constraints.ts:40`.
**Các bước:**

1. Trích từng rule nguyên văn (không biên tập chữ) vào fragments; các prompt build bằng tham số role.
2. Sinh prompt cũ từ nguồn mới → **diff chuỗi trước/sau == 0** cho 5 agent (trừ dòng mồ côi cố ý xoá và CORE trùng full).
3. promptLengthMode: theo D4 — nếu xoá nhánh, xoá cả field config liên quan.
   **Không được:** đổi ý nghĩa/văn bản prompt (rủi ro hành vi model); chỉ gom.
   **Kiểm chứng trước khi sửa:** hàm dump prompt 5 agent ra file (baseline) trước khi refactor.
   **Nghiệm thu:**
- [ ] Diff sinh prompt trước/sau == 0 (5 agent, 2 mode); buildOrchestratorPrompt vẫn trả chuỗi như cũ (snapshot test nếu repo có test).
      **Hoàn tác:** checkout (giữ baseline dump để so).

### P3-T8: Gộp helper nghiệp vụ lặp

**Giá trị:** Mỗi quy tắc (user-message wrapper, markAction, revert-send, SystemInfo, tick/callText, sub-agent filter) một nguồn.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-027 · **INV:** INV-04, INV-09
**Quy tắc:** `CLN-06`; `CLN-07` không viết lại thứ đã có.
**Phụ thuộc:** P3-T1.
**File:** chi tiết trong F-027 (12 cụm).
**Các bước (chọn 6 cụm giá trị nhất trước):**

1. `USER_MESSAGE_HEADER = "## User Message"` + wrap/unwrap util (`utils/user-message.util.ts` mở rộng) — thay 6 chỗ.
2. `markActionStatus(actionId, event)` helper — thay 4 chỗ postMessage.
3. `revertThenSend(messageId, content)` — thay 5 chỗ (kèm TODO useMessageActions:88 ghi chú lý do 500ms).
4. `SystemInfo` 1 định nghĩa — caller bỏ `as any`.
5. `tick/callText/fenceCall` dùng chung từ `agents/shared/tool-format` (xoá bản copy ×3 + tick trùng tool-docs).
6. `selectOpenSubAgents` selector trong workflow.store — thay 2 chỗ filter.
7. Chuẩn hoá prefix answer custom: lưu và strip cùng hằng `OTHER_PREFIX` — hiện `useQuestionDraft.ts:289` lưu `Ý kiến: …` trong khi `question.parser.ts:302,324` chỉ strip `"Other:"` ⇒ restore draft hiển thị thừa chữ trong ô input. Hằng phải strip được cả dữ liệu cũ `"Other: "` (INV-09).
   **Không được:** đổi regex format (INV-04).
   **Nghiệm thu:**
- [ ] Grep `"## User Message"` = 1 nguồn; kịch bản edit+revert+resend chạy như cũ.
      **Hoàn tác:** checkout.

### P3-T9: Gate mock theo môi trường

**Giá trị:** Không còn "mọi response thành mock" chỉ vì 1 file có nội dung.
**Mức / Cỡ:** S3 / S · **Lỗi:** F-033 · **INV:** (không)
**Quy tắc:** `STR-10` không artifact/dữ liệu dev lọt production; `CLN-09` môi trường không hardcode.
**Phụ thuộc:** P3-T1.
**File:** `hooks/llm/pipeline/streaming.service.ts:167-168`; `__mock__/mock-response.util.ts`.
**Các bước:**

1. `const mock = import.meta.env.DEV ? getMockResponse() : null;` (hoặc build-define tương đương repo dùng).
   **Không được:** xoá cơ chế mock (dùng khi dev debug).
   **Nghiệm thu:**
- [ ] Build production: response thật; dev + mock-response.txt có nội dung: response mock.
      **Hoàn tác:** checkout.

### P3-T10: Khắc phục nuốt lỗi thấy được (SearchBar regex, providers, clipboard)

**Giá trị:** Người dùng thấy lỗi "Invalid regex"/"không tải providers" thay vì im lặng sai.
**Mức / Cỡ:** S3 / S · **Lỗi:** F-035 · **INV:** (không)
**Quy tắc:** `ERR-01` không nuốt lỗi; `INF-08` đủ trạng thái lỗi.
**Phụ thuộc:** P3-T1.
**File:** `components/chatbody/searchbar/SearchBar.tsx:80-82` (regex invalid → state error + hint); `hooks/api/useApiConfiguration.ts:67` (providers fail → error state); clipboard catch → toast/console có ngữ cảnh (2 chỗ).
**Các bước theo từng file; giữ fallback hành vi cũ khi lỗi (empty results/providers rỗng) nhưng hiển thị thông điệp.**
**Nghiệm thu:**
- [ ] Gõ `(` với flag regex → thấy "Invalid regex"; providers fetch fail → UI có thông báo.
      **Hoàn tác:** checkout.

### P3-T11: Thay `any`/cast ở biên + guard JSON renderers

**Giá trị:** Hợp đồng type nói thật ở đúng nơi rủi ro nhất (model/account/event/JSON parse ngược); giảm cast`tắt trình kiểm tra`.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-028, F-029, F-030 (phần renderers) · **INV:** (không)
**Quy tắc:** `TYP-03` không dùng kiểu quá rộng khi biết tập giá trị; `TYP-04` không ép kiểu để tắt trình kiểm tra; `TYP-05` dữ liệu ngoài kiểm tra tại biên.
**Phụ thuộc:** P3-T1.
**File:** ưu tiên: `types/chat/chat-body.types.ts:35-37`, `stores/workflow.store.ts:12-15` (kèm `model?.providerId ?? model?.provider_id`), `stores/queued_message.store.ts:22`, `hooks/llm/useChatLLM.ts:268-270`, `streaming.service.ts:21-22`, `chat_request.service.ts:29-32` — định nghĩa `ChatModel/ChatAccount/UploadedFile` (shape suy từ usage thực, XC-14); `GrepBlock.tsx:190-193` + `list-agents.renderer.tsx:105` + `question.parser.ts:92`/`question.definition.ts:35` — validate shape/whitelist trước cast; `types/tool/executor.types.ts:46-49` + `useToolExecution.ts:45-48` + `useConversationRestore.ts:33-49` — `import type React from "react"` (XC-5).
**Các bước:**

1. Định nghĩa 3 type dùng chung tại `types/chat/`; thay theo từng nhóm file (mỗi nhóm commit riêng).
2. Whitelist validate trước từng cast JSON renderers.
3. Thêm `import type React` cho 3 file `.ts` dùng namespace React.
   **Không được:** invent field chưa chắc (XC-14): field nào không xác định để `unknown` + guard, không `any`.
   **Nghiệm thu:**
- [ ] Grep `: any` trong danh sách trên giảm ≥ 80%; app chạy, restore conversation vẫn set model/account đúng.
      **Hoàn tác:** checkout.

### P3-T12: Bổ sung cleanup timer/then-guard

**Giá trị:** Không còn setState/onConfirm bắn sau unmount/đóng drawer.
**Mức / Cỡ:** S3 / S · **Lỗi:** F-034 (phần timer/then) · **INV:** (không)
**Quy tắc:** `INF-06` sự kiện, timer, subscription đều được huỷ.
**Phụ thuộc:** P3-T1 (P1-T9 đã làm sendAnswer).
**File:** `UserMessageBox.tsx:206,212` + then-guard 241-258/282-287; `RevertConfirmDrawer.tsx:410-413`; `useQuestionDraft.ts:149-163`; `useMessageActions.ts` ×5; `useScrollBehavior.ts:75-77,142-144`. Phần dispatcher-unregister của 7 executor **chặn bởi XC-7** (đọc implementation dispatcher trước).
**Các bước:** theo mẫu đúng đã có trong code (`RevertConfirmDrawer` guard `cancelled`; `WaitingIndicator:27`).
**Nghiệm thu:**
- [ ] Unmount giữa chừng (đổi conversation trong lúc checking revert) không warn setState-unmounted; onConfirm không bắn sau khi drawer đóng bằng nút X.
      **Hoàn tác:** checkout.

### P3-T13: Sửa useEffect deps (5 hook)

**Giá trị:** Hết re-subscribe không cần thiết và stale closure trong restore/draft.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-038 · **INV:** (không)
**Quy tắc:** `INF-07` cơ chế phản ứng đủ phụ thuộc, không dùng giá trị cũ.
**Phụ thuộc:** P3-T1.
**File:** `useConversationRestore.ts:137,223-278`; `useMessageActionEvents.ts:191-197`; `useChatSession.ts:101`; `useDraftManagement.ts:42`; `useConversationCache.ts:47-68`.
**Các bước:** chuẩn hoá deps hoặc chuyển handler vào ref (mẫu đúng: `useConversationRestore` đã có `loadRequestIdRef` chống stale — tái sử dụng). Kịch bản tay: restore 2 conversation liên tiếp nhanh → nội dung không lẫn.
**Nghiệm thu:**
- [ ] Kịch bản tay pass; React DevTools không còn re-subscribe listener mỗi message stream.
      **Hoàn tác:** checkout.

### P4-T1: Di chuyển/đổi tên theo bảng mục 3

**Giá trị:** Cấu trúc phản ánh trách nhiệm; NAM-01 đạt.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-042, F-018 phần dời · **INV:** (không)
**Quy tắc:** `REP-09` grep tên/đường dẫn cũ kể cả cấu hình, tài liệu, chuỗi; `COH-05/06`.
**Phụ thuộc:** P2-T5.
**File:** bảng mục 3 (7 dòng).
**Các bước:**

1. Move từng dòng bảng + grep đường dẫn cũ (`rg "<old>"` toàn repo gốc).
2. `provider_connection_type.store.ts` → `services/provider_connection.cache.ts`: đổi `get` → `getConnectionType`, cập nhật ~4 caller.
   **Không được:** đổi key localStorage/persisted (chỉ đổi tên file module).
   **Nghiệm thu:**
- [ ] `rg "provider_connection_type.store"` = 0; `rg "tool.types"` = 0 (nếu đổi); app chạy, màu kết nối hiện đúng.
      **Hoàn tác:** checkout + xoá file mới.

### P4-T2: saveConversation chuyển object param

**Giá trị:** Call-site đọc được tham số tên; gỡ được nhầm lẫn thứ tự boolean.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-036 + D6 · **INV:** INV-03
**Quy tắc:** `FUN-03` quá 3–4 tham số → object; `API-03` đổi hợp đồng có lộ trình (giữ overload chuyển tiếp 1 phiên).
**Phụ thuộc:** P3-T8 (đã gộp các call-site gần nhau).
**File:** `services/conversation.service.ts:55-76` + 8 call-site.
**Các bước:**

1. Signature mới `saveConversation({sessionId, folderPath, messages, conversationId, …})`; giữ overload cũ deprecated 1 phiên (log deprecation không spam).
2. Đổi từng call-site (mỗi cái một commit nhỏ).
   **Không được:** đổi thứ tự thao tác storage (INV-03 — key format giữ nguyên).
   **Nghiệm thu:**
- [ ] Grep call-site mới = 8/8; lưu/restore conversation vẫn đúng.
      **Hoàn tác:** checkout.

### P5-T1: Sửa header file sai thực tế

**Giá trị:** Người đọc mới tin được header; giảm grep-mù.
**Mức / Cỡ:** S4 / S · **Lỗi:** F-019, F-046 · **INV:** (không)
**Quy tắc:** `DOC-01` header theo quy ước và khớp code; `CLN-21`.
**Phụ thuộc:** P3 (nội dung ổn định rồi mới sửa header).
**File:** danh sách F-046 (~17 vị trí) + F-019 (4 file lõi).
**Các bước:** cập nhật từng header theo nội dung hiện tại sau khi các task trước xong (nội dung đã đổi).
**Nghiệm thu:**
- [ ] Đọc 5 header ngẫu nhiên khớp export thật.
      **Hoàn tác:** checkout.

### P5-T2: Chuẩn hoá marker P0/ASSUMED/TODO

**Giá trị:** Marker có ngữ cảnh độc lập; TODO duy nhất được theo dõi.
**Mức / Cỡ:** S4 / S · **Lỗi:** F-032 · **INV:** (không)
**Quy tắc:** `CLN-22` TODO/FIXME phải có ngữ cảnh; `CLN-20` comment giải thích lý do.
**Phụ thuộc:** P3-T1.
**File:** danh sách F-032.
**Các bước:** viết lại marker thành comment mô tả ràng buộc hiện tại (vd "P0-10 FIX:" → "Xoá questionAnswers khi evict để không giữ state của conversation đã rời"); TODO conversationReverted giữ và mở issue.
**Nghiệm thu:**
- [ ] Grep "P0-03|P0-10|ASSUMED:" còn lại chỉ với chú thích đầy đủ.
      **Hoàn tác:** checkout.

### P5-T3: Naming/format lẻ + magic số còn lại

**Giá trị:** Đọc code không vấp tên sai nghĩa; magic số có tên.
**Mức / Cỡ:** S4 / S · **Lỗi:** F-044, F-045 (naming phần), LOG-01 phần prefix · **INV:** (không)
**Quy tắc:** `NAM-02` (tên setter/handler), `NAM-08`, `CLN-10`, `CLN-18`.
**Phụ thuộc:** P4-T1.
**File:** `ChatBody.tsx:344` (`const [pendingRetryId, handleRetryRequest]` → setter tên đúng); 4 import-statement-trùng-module; hằng `REVERT_SEND_DELAY_MS = 500`, `FALLBACK_API_URL`, `SESSION_ID_NONE = -1`; prefix log thống nhất; ngôn ngữ UI theo D5.
**Nghiệm thu:**
- [ ] Grep `handleRetryRequest` không còn là tên setter; magic số trong list F-044 còn lại đều có tên.
      **Hoàn tác:** checkout.

### P5-T4: A11y + token màu/hover thống nhất

**Giá trị:** Bàn phím dùng được các vùng click; màu tập trung vào token, theme đổi không phải sửa 40 chỗ.
**Mức / Cỡ:** S3 / M · **Lỗi:** F-040 · **INV:** (không)
**Quy tắc:** `INF-10` truy cập được: bàn phím, nhãn, focus; `INF-11` màu, khoảng cách, chữ lấy từ token.
**Phụ thuộc:** P4-T1.
**File:** danh sách F-040 (7 vùng onClick div/span; ~40 vị trí hex/rgba; 4 cách hover; divider repeat(500) ×2).
**Các bước:**

1. Copy mẫu đúng trong chính codebase (`OtherAgentsActivity.tsx:70-79`: role/tabIndex/onKeyDown) cho 7 vùng click.
2. Hex → biến CSS mở rộng (fallback hex chỉ khi biến thiếu); class `.zen-hover-*` thay hover-JS.
   **Không được:** đổi TOOL_ICONS map màu (có lý do riêng).
   **Nghiệm thu:**
- [ ] Tab/Enter điều hướng được 7 vùng; grep hex trong danh sách giảm ≥ 70%.
      **Hoàn tác:** checkout.

---

## Phụ lục: Nghiệm thu thủ công (P0-T1)

1. **Gửi message có tool XML**: gõ yêu cầu đọc file → tool read_file chạy → kết quả về model → model trả tiếp. Mong đợi: 1 lượt flush đúng 1 lần, không lặp.
2. **toolFormat=json với nội dung xấu**: cấu hình conversation dùng JSON format; response có ```json {"tool":"write_to_file","params":{"content":"a</content>b &amp; c"}}``` → file ghi đúng nguyên văn (baseline: bị cắt).
3. **Restore conversation cũ**: mở conversation đã lưu (có question answers, toolOutputs) → hiển thị đúng, không mất answers sau khi mở >20 conversation (INV-10).
4. **Answer question multi**: chọn nhiều lựa chọn + Other → submit 1 lần → prompt gửi model có dạng mong đợi (INV-09).
5. **Xoá conversation**: qua menu → sau P1-T2 phải có confirm; storage record biến mất; quay về trang chủ.
6. **MCP bridge**: mở MCP session đúng project scope → tool list register đúng mode; gọi tool từ gateway ngoài scope bị từ chối (INV-08).

<!-- end of plan -->
